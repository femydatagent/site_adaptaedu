import { createClient, type Client } from '@libsql/client/web';
import { DEMO_BOOKINGS_SCHEMA } from './turso-schema';

/**
 * Onde as reservas ficam guardadas.
 *
 * Produção: tabela `demo_bookings` no Turso (libSQL), acessada só pelo
 * servidor com TURSO_DATABASE_URL e TURSO_AUTH_TOKEN.
 * Desenvolvimento sem Turso configurado: memória do processo, para dar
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
  kind: 'turso' | 'memory';
  listBusy(fromIso: string, toIso: string): Promise<string[]>;
  create(booking: NewBooking): Promise<CreateResult>;
}

/** Tempo máximo de cada chamada HTTP ao Turso. */
const TURSO_TIMEOUT_MS = 8_000;

const toIso = (value: string): string => new Date(value).toISOString();

/**
 * Store sobre um cliente libSQL qualquer. Recebe o cliente pronto para que os
 * testes usem um banco em memória com o mesmo SQL de produção.
 */
export function tursoStore(client: Pick<Client, 'execute' | 'batch'>): BookingStore {
  let schemaReady: Promise<unknown> | null = null;

  const ensureSchema = (): Promise<unknown> => {
    schemaReady ??= client.batch([...DEMO_BOOKINGS_SCHEMA], 'write').catch((error: unknown) => {
      schemaReady = null; // permite nova tentativa na próxima requisição
      throw error;
    });
    return schemaReady;
  };

  return {
    kind: 'turso',
    async listBusy(fromIso, toIsoLimit) {
      await ensureSchema();
      const rs = await client.execute({
        sql: `SELECT slot_start FROM demo_bookings
              WHERE status = 'confirmed' AND slot_start >= ? AND slot_start <= ?`,
        args: [toIso(fromIso), toIso(toIsoLimit)],
      });
      return rs.rows.map((row) => toIso(String(row.slot_start)));
    },
    async create(booking) {
      try {
        await ensureSchema();
        const id = crypto.randomUUID();
        // ON CONFLICT DO NOTHING + rowsAffected = 0 identifica o horário já
        // ocupado sem depender do texto da mensagem de erro do SQLite.
        const rs = await client.execute({
          sql: `INSERT INTO demo_bookings
                  (id, slot_start, slot_end, name, email, whatsapp, school_name, notes, locale)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT DO NOTHING`,
          args: [
            id,
            toIso(booking.slotStart),
            toIso(booking.slotEnd),
            booking.name,
            booking.email,
            booking.whatsapp,
            booking.schoolName,
            booking.notes || null,
            booking.locale,
          ],
        });
        if (rs.rowsAffected === 0) return { ok: false, reason: 'conflict' };
        return { ok: true, id };
      } catch (error: unknown) {
        const code = (error as { code?: unknown })?.code;
        console.error('demo_bookings insert falhou:', typeof code === 'string' ? code : 'sem código');
        return { ok: false, reason: 'error' };
      }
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
    async listBusy(fromIso, toIsoLimit) {
      const from = Date.parse(fromIso);
      const to = Date.parse(toIsoLimit);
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

const fetchWithTimeout = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(TURSO_TIMEOUT_MS) });

let cached: BookingStore | null | undefined;

const REQUIRED_IN_PRODUCTION = [
  'TURSO_DATABASE_URL',
  'TURSO_AUTH_TOKEN',
  'RESEND_API_KEY',
  'BOOKING_NOTIFY_EMAIL',
] as const;

/** Loga só os NOMES das variáveis ausentes (nunca valores), para diagnosticar o 503. */
function warnMissingConfig(): void {
  const missing = REQUIRED_IN_PRODUCTION.filter((name) => !process.env[name]);
  console.warn(`agendamento desligado: variáveis ausentes: ${missing.join(', ') || 'nenhuma'}`);
}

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
    warnMissingConfig();
    cached = null;
    return cached;
  }

  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (url && authToken) {
    cached = tursoStore(createClient({ url, authToken, fetch: fetchWithTimeout }));
  } else if (!isProduction) {
    cached = memoryStore();
  } else {
    warnMissingConfig();
    cached = null;
  }
  return cached;
}
