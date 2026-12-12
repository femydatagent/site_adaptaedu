/// <reference types="bun-types" />
import { describe, expect, test } from 'bun:test';
import { buildText, resolveFrom } from './notify';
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

describe('buildText', () => {
  test('traz os dados da reserva em texto puro, sem escapar HTML', () => {
    const text = buildText(booking);
    expect(text).toContain('Nova demonstração agendada');
    expect(text).toContain('Escola: Escola <Exemplo>');
    expect(text).toContain('E-mail: teste@example.test');
    expect(text).toContain('Observações: —');
  });
});
