/**
 * Motor de horários da demonstração.
 *
 * Tudo é calculado no horário de Brasília. O Brasil não tem horário de verão
 * desde 2019, então um deslocamento fixo de -3h é exato. Funções puras: o
 * "agora" e os horários ocupados chegam por parâmetro, para dar para testar.
 */

export const SCHEDULE = {
  timeZoneLabel: 'Horário de Brasília',
  utcOffsetHours: -3,
  slotMinutes: 30,
  /** Primeiro início de reunião (inclusive). */
  dayStartHour: 9,
  /** Fim do expediente: a última reunião termina neste horário. */
  dayEndHour: 18,
  /** Segunda (1) a sexta (5). */
  workDays: [1, 2, 3, 4, 5] as readonly number[],
  minNoticeMinutes: 120,
  horizonDays: 30,
} as const;

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const OFFSET_MS = SCHEDULE.utcOffsetHours * 60 * MINUTE_MS;

export interface DayAvailability {
  /** Data em Brasília, formato YYYY-MM-DD. */
  date: string;
  /** Inícios dos horários livres, em ISO UTC. */
  slots: string[];
}

interface GenerateOptions {
  now: Date;
  busy: readonly string[];
}

const FIXED_HOLIDAYS = new Set([
  '01-01', // Confraternização Universal
  '04-21', // Tiradentes
  '05-01', // Dia do Trabalho
  '09-07', // Independência
  '10-12', // Nossa Senhora Aparecida
  '11-02', // Finados
  '11-15', // Proclamação da República
  '11-20', // Consciência Negra
  '12-24', // Véspera de Natal (expediente reduzido)
  '12-25', // Natal
  '12-31', // Véspera de Ano Novo (expediente reduzido)
]);

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function dateKeyFromUtcParts(y: number, m: number, d: number): string {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher), em UTC à meia-noite. */
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

const movableCache = new Map<number, Set<string>>();

function movableHolidays(year: number): Set<string> {
  const cached = movableCache.get(year);
  if (cached) return cached;

  const easter = easterSunday(year).getTime();
  // Carnaval (seg e ter), Sexta-feira Santa e Corpus Christi.
  const keys = [-48, -47, -2, 60].map((offset) => {
    const date = new Date(easter + offset * DAY_MS);
    return dateKeyFromUtcParts(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  });
  const result = new Set(keys);
  movableCache.set(year, result);
  return result;
}

export function isBrazilianHoliday(dateKey: string): boolean {
  if (FIXED_HOLIDAYS.has(dateKey.slice(5))) return true;
  return movableHolidays(Number(dateKey.slice(0, 4))).has(dateKey);
}

/** Converte um instante para "relógio de Brasília" (campos UTC = hora local). */
function toBrasiliaClock(date: Date): Date {
  return new Date(date.getTime() + OFFSET_MS);
}

export function brasiliaDateKey(date: Date): string {
  const local = toBrasiliaClock(date);
  return dateKeyFromUtcParts(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
}

function isWorkDay(dateKey: string): boolean {
  const [y, m, d] = dateKey.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return SCHEDULE.workDays.includes(weekday) && !isBrazilianHoliday(dateKey);
}

/** Instante UTC de um horário de Brasília. */
function brasiliaToInstant(y: number, m: number, d: number, hour: number, minute: number): number {
  return Date.UTC(y, m, d, hour, minute) - OFFSET_MS;
}

function slotsForDay(dateKey: string): number[] {
  const [y, m, d] = dateKey.split('-').map(Number);
  const start = brasiliaToInstant(y, m - 1, d, SCHEDULE.dayStartHour, 0);
  const end = brasiliaToInstant(y, m - 1, d, SCHEDULE.dayEndHour, 0);
  const step = SCHEDULE.slotMinutes * MINUTE_MS;

  const result: number[] = [];
  for (let t = start; t + step <= end; t += step) result.push(t);
  return result;
}

function bookingWindow(now: Date): { earliest: number; latest: number } {
  return {
    earliest: now.getTime() + SCHEDULE.minNoticeMinutes * MINUTE_MS,
    latest: now.getTime() + SCHEDULE.horizonDays * DAY_MS,
  };
}

/** Dias com pelo menos um horário livre, do dia de hoje até o horizonte. */
export function generateAvailability({ now, busy }: GenerateOptions): DayAvailability[] {
  const busyTimes = new Set(busy.map((iso) => new Date(iso).getTime()));
  const { earliest, latest } = bookingWindow(now);

  const days: DayAvailability[] = [];
  for (let offset = 0; offset <= SCHEDULE.horizonDays; offset += 1) {
    const dateKey = brasiliaDateKey(new Date(now.getTime() + offset * DAY_MS));
    if (!isWorkDay(dateKey)) continue;

    const slots = slotsForDay(dateKey)
      .filter((t) => t >= earliest && t <= latest && !busyTimes.has(t))
      .map((t) => new Date(t).toISOString());

    if (slots.length > 0) days.push({ date: dateKey, slots });
  }
  return days;
}

/** Validação do lado do servidor: o horário existe na grade e ainda pode ser marcado. */
export function isBookableSlot(iso: string, now: Date): boolean {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return false;

  const { earliest, latest } = bookingWindow(now);
  if (time < earliest || time > latest) return false;

  const dateKey = brasiliaDateKey(new Date(time));
  if (!isWorkDay(dateKey)) return false;

  return slotsForDay(dateKey).includes(time);
}

export function slotEnd(iso: string): string {
  return new Date(Date.parse(iso) + SCHEDULE.slotMinutes * MINUTE_MS).toISOString();
}
