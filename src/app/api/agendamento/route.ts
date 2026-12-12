import { after, NextResponse } from 'next/server';
import { bookingSchema } from '@/lib/scheduling/booking-schema';
import { getBookingStore } from '@/lib/scheduling/booking-store';
import { demoEvent } from '@/lib/scheduling/calendar-links';
import { guestEventText } from '@/lib/scheduling/confirmation-email';
import { notifyNewBooking, sendBookingConfirmation } from '@/lib/scheduling/notify';
import { isBookableSlot, slotEnd } from '@/lib/scheduling/slots';

export const dynamic = 'force-dynamic';

/** Limite simples por IP (melhor esforço: cada instância serverless tem o seu). */
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const hits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  hits.set(ip, [...recent, now]);
  return recent.length >= RATE_MAX;
}

function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}

function fail(status: number, code: string, error: string, fieldErrors?: Record<string, string>) {
  return NextResponse.json({ error, code, fieldErrors }, { status });
}

export async function POST(req: Request) {
  if (isRateLimited(clientIp(req))) {
    return fail(429, 'rate_limited', 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, 'invalid_json', 'Requisição inválida.');
  }

  const parsed = bookingSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      fieldErrors[key] ??= issue.message;
    }
    return fail(400, 'validation', 'Confira os campos destacados.', fieldErrors);
  }

  const input = parsed.data;

  // Robô preencheu o campo-isca: responde como sucesso, sem gravar nada.
  if (input.website) {
    return NextResponse.json({ id: crypto.randomUUID(), slotStart: input.slotStart, slotEnd: slotEnd(input.slotStart) });
  }

  const slotStart = new Date(input.slotStart).toISOString();
  if (!isBookableSlot(slotStart, new Date())) {
    return fail(409, 'slot_unavailable', 'Esse horário não está mais disponível. Escolha outro.');
  }

  const store = getBookingStore();
  if (!store) {
    return fail(503, 'not_configured', 'Agendamento online indisponível no momento.');
  }

  const booking = {
    slotStart,
    slotEnd: slotEnd(slotStart),
    name: input.name,
    email: input.email,
    whatsapp: input.whatsapp,
    schoolName: input.schoolName,
    notes: input.notes,
    locale: input.locale,
  };

  const result = await store.create(booking);
  if (!result.ok) {
    return result.reason === 'conflict'
      ? fail(409, 'slot_taken', 'Esse horário acabou de ser reservado. Escolha outro.')
      : fail(502, 'store_error', 'Não foi possível concluir o agendamento. Tente novamente.');
  }

  // Os e-mails saem depois da resposta: um Resend lento não pode travar a confirmação na tela.
  // UID próprio: se a equipe e quem agendou usam a mesma agenda, um convite não sobrescreve o outro.
  // O de quem agendou fica com o id da reserva, igual ao .ics baixado na tela de confirmação.
  const teamEvent = demoEvent(`${result.id}-equipe`, booking.slotStart, booking.slotEnd, {
    title: `Demo AdaptaEDU — ${booking.schoolName}`,
    description: `Demonstração para ${booking.name} (${booking.schoolName}). Enviar o link da videochamada para ${booking.email}.`,
  });
  const guestEvent = demoEvent(
    result.id,
    booking.slotStart,
    booking.slotEnd,
    guestEventText(booking.locale, booking.schoolName),
  );
  after(() =>
    Promise.all([notifyNewBooking(booking, teamEvent), sendBookingConfirmation(booking, guestEvent)]),
  );

  return NextResponse.json({ id: result.id, slotStart: booking.slotStart, slotEnd: booking.slotEnd });
}
