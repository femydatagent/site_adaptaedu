/// <reference types="bun-types" />
import { describe, expect, test } from 'bun:test';
import { createClient } from '@libsql/client';
import { tursoStore, type NewBooking } from './booking-store';

const booking = (slotStart: string, slotEnd: string): NewBooking => ({
  slotStart,
  slotEnd,
  name: 'Pessoa Sintética',
  email: 'teste@example.test',
  whatsapp: '11999990000',
  schoolName: 'Escola Exemplo',
  notes: '',
  locale: 'pt',
});

const freshStore = () => tursoStore(createClient({ url: ':memory:' }));

describe('tursoStore', () => {
  test('cria a tabela sozinho e grava a reserva', async () => {
    const store = freshStore();
    const result = await store.create(booking('2026-12-14T13:00:00.000Z', '2026-12-14T13:30:00.000Z'));
    expect(result.ok).toBe(true);
    expect(await store.listBusy('2026-12-14T00:00:00Z', '2026-12-15T00:00:00Z')).toEqual([
      '2026-12-14T13:00:00.000Z',
    ]);
  });

  test('recusa um segundo agendamento no mesmo horário', async () => {
    const store = freshStore();
    await store.create(booking('2026-12-14T13:00:00.000Z', '2026-12-14T13:30:00.000Z'));
    const second = await store.create(booking('2026-12-14T13:00:00Z', '2026-12-14T13:30:00Z'));
    expect(second).toEqual({ ok: false, reason: 'conflict' });
  });

  test('ignora horários fora do intervalo pedido', async () => {
    const store = freshStore();
    await store.create(booking('2026-12-14T13:00:00.000Z', '2026-12-14T13:30:00.000Z'));
    expect(await store.listBusy('2026-12-15T00:00:00Z', '2026-12-16T00:00:00Z')).toEqual([]);
  });

  test('devolve erro, não conflito, quando o dado viola o schema', async () => {
    const store = freshStore();
    const result = await store.create({
      ...booking('2026-12-14T13:00:00.000Z', '2026-12-14T13:30:00.000Z'),
      name: 'A',
    });
    expect(result).toEqual({ ok: false, reason: 'error' });
  });
});
