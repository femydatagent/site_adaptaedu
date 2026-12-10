import { NextResponse } from 'next/server';
import { getBookingStore } from '@/lib/scheduling/booking-store';
import { generateAvailability, SCHEDULE } from '@/lib/scheduling/slots';

export const dynamic = 'force-dynamic';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Horários livres para a demonstração. Nunca expõe quem reservou. */
export async function GET() {
  const store = getBookingStore();
  if (!store) {
    return NextResponse.json(
      { error: 'Agendamento online indisponível no momento.', code: 'not_configured' },
      { status: 503 },
    );
  }

  const now = new Date();
  try {
    const busy = await store.listBusy(
      now.toISOString(),
      new Date(now.getTime() + (SCHEDULE.horizonDays + 1) * DAY_MS).toISOString(),
    );
    return NextResponse.json(
      {
        timeZone: SCHEDULE.timeZoneLabel,
        slotMinutes: SCHEDULE.slotMinutes,
        days: generateAvailability({ now, busy }),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('Falha ao listar horários:', error instanceof Error ? error.message : 'erro desconhecido');
    return NextResponse.json(
      { error: 'Não foi possível carregar os horários.', code: 'store_error' },
      { status: 502 },
    );
  }
}
