import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Onde as reservas ficam guardadas.
 *
 * Produção: tabela `demo_bookings` no Supabase, acessada só pelo servidor com
 * a service_role (a tabela tem RLS ligado e nenhuma policy para anon).
 * Desenvolvimento sem Supabase configurado: memória do processo, para dar
 * para testar o fluxo inteiro localmente. Em produção sem configuração, o
 * armazenamento fica indisponível e a interface mostra o caminho alternativo.
 */

export interface NewBooking {
  slotStart: string;
  slotEnd: string;
  name: string;
  email: string;
  whatsapp: string;
  schoolName: string;
  notes: string;
  locale: 'pt' | 'en' | 'es';
}

export type CreateResult = { ok: true; id: string } | { ok: false; reason: 'conflict' | 'error' };

export interface BookingStore {
  kind: 'supabase' | 'memory';
  listBusy(fromIso: string, toIso: string): Promise<string[]>;
  create(booking: NewBooking): Promise<CreateResult>;
}

const UNIQUE_VIOLATION = '23505';

function supabaseStore(client: SupabaseClient): BookingStore {
  return {
    kind: 'supabase',
    async listBusy(fromIso, toIso) {
      const { data, error } = await client
        .from('demo_bookings')
        .select('slot_start')
        .eq('status', 'confirmed')
        .gte('slot_start', fromIso)
        .lte('slot_start', toIso);
      if (error) throw new Error(`demo_bookings select falhou: ${error.code}`);
      return (data ?? []).map((row) => new Date(row.slot_start as string).toISOString());
    },
    async create(booking) {
      const { data, error } = await client
        .from('demo_bookings')
        .insert({
          slot_start: booking.slotStart,
          slot_end: booking.slotEnd,
          name: booking.name,
          email: booking.email,
          whatsapp: booking.whatsapp,
          school_name: booking.schoolName,
          notes: booking.notes || null,
          locale: booking.locale,
        })
        .select('id')
        .single();
      if (error) {
        if (error.code === UNIQUE_VIOLATION) return { ok: false, reason: 'conflict' };
        console.error('demo_bookings insert falhou:', error.code);
        return { ok: false, reason: 'error' };
      }
      return { ok: true, id: data.id as string };
    },
  };
}

interface MemoryState {
  bookings: Map<string, string>;
}

function memoryStore(): BookingStore {
  const holder = globalThis as typeof globalThis & { __demoBookings?: MemoryState };
  holder.__demoBookings ??= { bookings: new Map() };
  const state = holder.__demoBookings;

  return {
    kind: 'memory',
    async listBusy(fromIso, toIso) {
      const from = Date.parse(fromIso);
      const to = Date.parse(toIso);
      return [...state.bookings.keys()].filter((iso) => {
        const t = Date.parse(iso);
        return t >= from && t <= to;
      });
    },
    async create(booking) {
      if (state.bookings.has(booking.slotStart)) return { ok: false, reason: 'conflict' };
      const id = crypto.randomUUID();
      state.bookings.set(booking.slotStart, id);
      return { ok: true, id };
    },
  };
}

let cached: BookingStore | null | undefined;

/**
 * Retorna null quando o agendamento online não deve aceitar reservas:
 * produção sem onde gravar, ou sem como avisar a equipe (uma reserva que
 * ninguém vê é pior que mandar a pessoa para o WhatsApp).
 */
export function getBookingStore(): BookingStore | null {
  if (cached !== undefined) return cached;

  const isProduction = process.env.NODE_ENV === 'production';
  const canNotify = Boolean(process.env.RESEND_API_KEY && process.env.BOOKING_NOTIFY_EMAIL);
  if (isProduction && !canNotify) {
    cached = null;
    return cached;
  }

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (url && serviceKey) {
    cached = supabaseStore(
      createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }),
    );
  } else if (process.env.NODE_ENV !== 'production') {
    cached = memoryStore();
  } else {
    cached = null;
  }
  return cached;
}
