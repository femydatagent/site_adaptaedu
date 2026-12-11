/// <reference types="bun-types" />
import { describe, expect, test } from 'bun:test';
import { buildIcs, googleCalendarUrl } from './calendar-links';

const EVENT = {
  uid: 'abc-123',
  title: 'Demonstração AdaptaEDU',
  description: 'Escola: Colégio A, Unidade 2\nConversa de 30 min',
  startIso: '2026-12-11T12:00:00.000Z',
  endIso: '2026-12-11T12:30:00.000Z',
};

describe('googleCalendarUrl', () => {
  test('monta o intervalo em UTC no formato do Google', () => {
    const url = new URL(googleCalendarUrl(EVENT));
    expect(url.hostname).toBe('calendar.google.com');
    expect(url.searchParams.get('dates')).toBe('20261211T120000Z/20261211T123000Z');
    expect(url.searchParams.get('text')).toBe('Demonstração AdaptaEDU');
  });
});

describe('buildIcs', () => {
  test('gera um VEVENT com início, fim e texto escapado', () => {
    const ics = buildIcs(EVENT, new Date('2026-12-10T13:00:00.000Z'));
    expect(ics).toContain('DTSTART:20261211T120000Z');
    expect(ics).toContain('DTEND:20261211T123000Z');
    expect(ics).toContain('DESCRIPTION:Escola: Colégio A\\, Unidade 2\\nConversa de 30 min');
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });
});
