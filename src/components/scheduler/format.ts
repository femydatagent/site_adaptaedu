/**
 * Formatação dos horários. Datas e horas aparecem sempre no horário de
 * Brasília (onde a equipe está), escritas no idioma da página.
 */

const TIME_ZONE = 'America/Sao_Paulo';

function capitalizeFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatTime(iso: string, lang: string): string {
  return new Intl.DateTimeFormat(lang, { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  );
}

export function formatLongDate(iso: string, lang: string): string {
  return capitalizeFirst(
    new Intl.DateTimeFormat(lang, { timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long' }).format(
      new Date(iso),
    ),
  );
}

/** "2026-12-11" -> Date local à meia-noite (o calendário trabalha com datas locais). */
export function dateKeyToLocalDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function localDateToKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Cabeçalho da coluna de horários, ex.: "Sex., 11 de dez." / "Fri, Dec 11". */
export function formatDayHeading(key: string, lang: string): string {
  return capitalizeFirst(
    new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short' }).format(
      dateKeyToLocalDate(key),
    ),
  );
}
