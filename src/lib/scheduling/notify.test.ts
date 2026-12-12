/// <reference types="bun-types" />
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { demoEvent } from './calendar-links';
import { buildText, notifyNewBooking, resolveFrom, resolveGuestReplyTo, sendBookingConfirmation } from './notify';
import type { NewBooking } from './booking-store';

const booking: NewBooking = {
  slotStart: '2026-12-15T13:00:00.000Z',
  slotEnd: '2026-12-15T13:30:00.000Z',
  name: 'Pessoa Sintética',
  email: 'teste@example.test',
  whatsapp: '11999990000',
  schoolName: 'Escola <Exemplo>',
  notes: '',
  locale: 'pt',
};

describe('resolveFrom', () => {
  test('usa BOOKING_FROM_EMAIL quando existe', () => {
    expect(resolveFrom({ BOOKING_FROM_EMAIL: 'A <a@adaptaedu.com>', EMAIL_FROM: 'B <b@adaptaedu.com>' })).toBe(
      'A <a@adaptaedu.com>',
    );
  });

  test('aceita EMAIL_FROM, o nome usado no app', () => {
    expect(resolveFrom({ EMAIL_FROM: 'B <b@adaptaedu.com>' })).toBe('B <b@adaptaedu.com>');
  });

  test('sem variáveis, cai no remetente verificado e nunca no resend.dev', () => {
    const from = resolveFrom({ BOOKING_FROM_EMAIL: '  ' });
    expect(from).toBe('Adapta EDU <nao-responda@adaptaedu.com>');
    expect(from).not.toContain('resend.dev');
  });
});

describe('resolveGuestReplyTo', () => {
  test('prefere BOOKING_REPLY_TO, depois EMAIL_REPLY_TO, depois o primeiro e-mail da equipe', () => {
    expect(resolveGuestReplyTo({ BOOKING_REPLY_TO: 'a@x.test', BOOKING_NOTIFY_EMAIL: 'b@x.test' })).toBe('a@x.test');
    expect(resolveGuestReplyTo({ EMAIL_REPLY_TO: 'c@x.test', BOOKING_NOTIFY_EMAIL: 'b@x.test' })).toBe('c@x.test');
    expect(resolveGuestReplyTo({ BOOKING_NOTIFY_EMAIL: ' b@x.test , d@x.test' })).toBe('b@x.test');
    expect(resolveGuestReplyTo({})).toBeUndefined();
  });
});

describe('envio pelo Resend', () => {
  const realFetch = globalThis.fetch;
  const env = { ...process.env };
  let calls: Array<{ headers: Record<string, string>; body: Record<string, unknown> }> = [];

  beforeEach(() => {
    calls = [];
    process.env.RESEND_API_KEY = 'chave-sintetica';
    process.env.BOOKING_NOTIFY_EMAIL = 'equipe@example.test';
    delete process.env.BOOKING_FROM_EMAIL;
    delete process.env.EMAIL_FROM;
    delete process.env.BOOKING_REPLY_TO;
    delete process.env.EMAIL_REPLY_TO;
    globalThis.fetch = (async (_url: string, init: RequestInit) => {
      calls.push({ headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
      return new Response(JSON.stringify({ id: 'id-sintetico' }), { status: 200 });
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    process.env = { ...env };
  });

  const event = demoEvent('reserva-1', booking.slotStart, booking.slotEnd, { title: 't', description: 'd' });

  test('confirmação vai para quem agendou, com resposta para a equipe e chave de idempotência', async () => {
    expect(await sendBookingConfirmation(booking, event)).toBe(true);
    const [call] = calls;
    expect(call.body.to).toEqual(['teste@example.test']);
    expect(call.body.reply_to).toBe('equipe@example.test');
    expect(call.body.from).toBe('Adapta EDU <nao-responda@adaptaedu.com>');
    expect(typeof call.body.text).toBe('string');
    expect(call.headers['Idempotency-Key']).toBe('booking-guest-reserva-1');
  });

  test('confirmação sai mesmo sem BOOKING_NOTIFY_EMAIL, e o aviso à equipe não', async () => {
    delete process.env.BOOKING_NOTIFY_EMAIL;
    expect(await notifyNewBooking(booking, event)).toBe(false);
    expect(await sendBookingConfirmation(booking, event)).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].body.reply_to).toBeUndefined();
  });

  test('aviso à equipe usa outra chave de idempotência', async () => {
    expect(await notifyNewBooking(booking, event)).toBe(true);
    expect(calls[0].body.to).toEqual(['equipe@example.test']);
    expect(calls[0].headers['Idempotency-Key']).toBe('booking-team-reserva-1');
  });

  test('sem RESEND_API_KEY nada sai', async () => {
    delete process.env.RESEND_API_KEY;
    expect(await sendBookingConfirmation(booking, event)).toBe(false);
    expect(calls).toHaveLength(0);
  });
});

describe('buildText', () => {
  test('traz os dados da reserva em texto puro, sem escapar HTML', () => {
    const text = buildText(booking);
    expect(text).toContain('Nova demonstração agendada');
    expect(text).toContain('Escola: Escola <Exemplo>');
    expect(text).toContain('E-mail: teste@example.test');
    expect(text).toContain('Observações: —');
  });
});
