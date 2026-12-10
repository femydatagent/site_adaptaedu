/** Links "adicionar à agenda" e arquivo .ics de uma reunião. Funções puras. */

export interface CalendarEvent {
  uid: string;
  title: string;
  description: string;
  startIso: string;
  endIso: string;
}

/** O evento da demonstração. Textos vêm de fora para sair no idioma de quem lê. */
export function demoEvent(
  id: string,
  startIso: string,
  endIso: string,
  text: { title: string; description: string },
): CalendarEvent {
  return { uid: id, title: text.title, description: text.description, startIso, endIso };
}

/** 2026-12-11T12:00:00.000Z -> 20261211T120000Z */
function toCalendarStamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export function googleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${toCalendarStamp(event.startIso)}/${toCalendarStamp(event.endIso)}`,
    details: event.description,
    ctz: 'America/Sao_Paulo',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Escapa texto conforme a RFC 5545 (vírgula, ponto e vírgula, barra, quebra de linha). */
function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function buildIcs(event: CalendarEvent, now: Date = new Date()): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AdaptaEDU//Agendamento//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.uid}@adaptaedu.com`,
    `DTSTAMP:${toCalendarStamp(now.toISOString())}`,
    `DTSTART:${toCalendarStamp(event.startIso)}`,
    `DTEND:${toCalendarStamp(event.endIso)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
