/// <reference types="bun-types" />
import { describe, expect, test } from 'bun:test';
import {
  brasiliaDateKey,
  generateAvailability,
  isBookableSlot,
  isBrazilianHoliday,
  SCHEDULE,
} from './slots';

// 2026-12-10 é uma quinta-feira. 10:00 em Brasília = 13:00 UTC.
const NOW = new Date('2026-12-10T13:00:00.000Z');

describe('generateAvailability', () => {
  test('gera slots de 30 min das 09:00 às 17:30 (Brasília) em dia útil', () => {
    const days = generateAvailability({ now: NOW, busy: [] });
    const friday = days.find((d) => d.date === '2026-12-11');

    expect(friday).toBeDefined();
    expect(friday!.slots).toHaveLength(18);
    expect(friday!.slots[0]).toBe('2026-12-11T12:00:00.000Z'); // 09:00 BRT
    expect(friday!.slots[17]).toBe('2026-12-11T20:30:00.000Z'); // 17:30 BRT
  });

  test('respeita a antecedência mínima no dia de hoje', () => {
    const days = generateAvailability({ now: NOW, busy: [] });
    const today = days.find((d) => d.date === '2026-12-10');

    // Agora são 10:00; com 2h de antecedência o primeiro slot é 12:00.
    expect(today!.slots[0]).toBe('2026-12-10T15:00:00.000Z');
  });

  test('não oferece sábados, domingos nem feriados', () => {
    const days = generateAvailability({ now: NOW, busy: [] });
    const dates = days.map((d) => d.date);

    expect(dates).not.toContain('2026-12-12'); // sábado
    expect(dates).not.toContain('2026-12-13'); // domingo
    expect(dates).not.toContain('2026-12-25'); // Natal
  });

  test('remove os horários ocupados', () => {
    const busy = ['2026-12-11T12:00:00.000Z', '2026-12-11T12:30:00.000Z'];
    const days = generateAvailability({ now: NOW, busy });
    const friday = days.find((d) => d.date === '2026-12-11');

    expect(friday!.slots).not.toContain(busy[0]);
    expect(friday!.slots).not.toContain(busy[1]);
    expect(friday!.slots).toHaveLength(16);
  });

  test('não passa do horizonte de agendamento', () => {
    const days = generateAvailability({ now: NOW, busy: [] });
    const last = days[days.length - 1];
    const limit = NOW.getTime() + SCHEDULE.horizonDays * 24 * 60 * 60 * 1000;

    expect(new Date(last.slots[last.slots.length - 1]).getTime()).toBeLessThanOrEqual(limit);
  });
});

describe('isBookableSlot', () => {
  test('aceita um slot válido e futuro', () => {
    expect(isBookableSlot('2026-12-11T12:00:00.000Z', NOW)).toBe(true);
  });

  test('rejeita horários fora da grade de 30 min', () => {
    expect(isBookableSlot('2026-12-11T12:15:00.000Z', NOW)).toBe(false);
  });

  test('rejeita fora do horário comercial', () => {
    expect(isBookableSlot('2026-12-11T21:00:00.000Z', NOW)).toBe(false); // 18:00 BRT
    expect(isBookableSlot('2026-12-11T11:30:00.000Z', NOW)).toBe(false); // 08:30 BRT
  });

  test('rejeita passado, antecedência insuficiente e fim de semana', () => {
    expect(isBookableSlot('2026-12-10T12:00:00.000Z', NOW)).toBe(false);
    expect(isBookableSlot('2026-12-10T14:00:00.000Z', NOW)).toBe(false);
    expect(isBookableSlot('2026-12-12T12:00:00.000Z', NOW)).toBe(false);
  });

  test('rejeita texto que não é data', () => {
    expect(isBookableSlot('amanhã cedo', NOW)).toBe(false);
  });
});

describe('feriados', () => {
  test('reconhece feriados fixos e móveis', () => {
    expect(isBrazilianHoliday('2026-12-25')).toBe(true);
    expect(isBrazilianHoliday('2026-04-03')).toBe(true); // Sexta-feira Santa 2026
    expect(isBrazilianHoliday('2026-02-16')).toBe(true); // Carnaval 2026
    expect(isBrazilianHoliday('2026-06-04')).toBe(true); // Corpus Christi 2026
    expect(isBrazilianHoliday('2026-12-11')).toBe(false);
  });
});

describe('brasiliaDateKey', () => {
  test('usa o dia de Brasília, não o UTC', () => {
    // 01:00 UTC do dia 11 ainda é dia 10 em Brasília.
    expect(brasiliaDateKey(new Date('2026-12-11T01:00:00.000Z'))).toBe('2026-12-10');
  });
});
