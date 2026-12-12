/// <reference types="bun-types" />
import { describe, expect, test } from 'bun:test';
import type { NewBooking } from './booking-store';
import { demoEvent } from './calendar-links';
import { buildConfirmationEmail, guestEventText } from './confirmation-email';

const booking = (locale: NewBooking['locale']): NewBooking => ({
  slotStart: '2026-12-15T12:30:00.000Z',
  slotEnd: '2026-12-15T13:00:00.000Z',
  name: 'Pessoa Sintética da Silva',
  email: 'teste@example.test',
  whatsapp: '11999990000',
  schoolName: 'Escola <Exemplo> & Cia',
  notes: '',
  locale,
});

const eventFor = (b: NewBooking) =>
  demoEvent('id-sintetico', b.slotStart, b.slotEnd, guestEventText(b.locale, b.schoolName));

describe('buildConfirmationEmail', () => {
  test('em português: assunto, saudação pelo primeiro nome e horário de Brasília', () => {
    const b = booking('pt');
    const email = buildConfirmationEmail(b, eventFor(b));
    expect(email.subject).toStartWith('Demonstração AdaptaEDU confirmada: ');
    expect(email.subject).toContain('09:30');
    expect(email.text).toContain('Olá, Pessoa!');
    expect(email.text).toContain('(horário de Brasília)');
    expect(email.text).toContain('https://calendar.google.com/calendar/render?');
    expect(email.icsFilename).toBe('demonstracao-adaptaedu.ics');
  });

  test('em inglês e espanhol, no idioma de quem agendou', () => {
    const en = buildConfirmationEmail(booking('en'), eventFor(booking('en')));
    expect(en.subject).toStartWith('AdaptaEDU demo confirmed: ');
    expect(en.text).toContain('Hi Pessoa,');
    expect(en.text).toContain('Tuesday');

    const es = buildConfirmationEmail(booking('es'), eventFor(booking('es')));
    expect(es.subject).toStartWith('Demostración de AdaptaEDU confirmada: ');
    expect(es.text).toContain('¡Hola, Pessoa!');
    expect(es.text).toContain('martes');
  });

  test('escapa o HTML vindo do formulário e mantém o texto puro intacto', () => {
    const b = booking('pt');
    const email = buildConfirmationEmail(b, eventFor(b));
    expect(email.html).toContain('Escola &lt;Exemplo&gt; &amp; Cia');
    expect(email.html).not.toContain('<Exemplo>');
    expect(email.text).toContain('Escola <Exemplo> & Cia');
  });
});

describe('guestEventText', () => {
  test('usa os mesmos textos do evento da tela de confirmação', () => {
    expect(guestEventText('pt', 'Escola X')).toEqual({
      title: 'Demonstração AdaptaEDU',
      description: 'Demonstração do AdaptaEDU para Escola X. A equipe envia o link da videochamada por e-mail.',
    });
  });
});
