import type { NewBooking } from './booking-store';
import { googleCalendarUrl, type CalendarEvent } from './calendar-links';
import { escapeHtml, formatBrasilia, type BookingLocale } from './email-format';

/**
 * E-mail de confirmação para quem agendou, no idioma em que o site foi usado.
 * Textos do evento iguais aos da tela de confirmação (messages/*.json,
 * chaves scheduler.eventTitle e scheduler.eventDescription).
 */

interface Copy {
  subject: (when: string) => string;
  greeting: (firstName: string) => string;
  intro: (school: string) => string;
  whenLabel: string;
  timeZone: string;
  durationLabel: string;
  duration: string;
  formatLabel: string;
  format: string;
  next: string;
  addGoogle: string;
  reschedule: string;
  signoff: string;
  eventTitle: string;
  eventDescription: (school: string) => string;
  icsFilename: string;
}

const COPY: Record<BookingLocale, Copy> = {
  pt: {
    subject: (when) => `Demonstração AdaptaEDU confirmada: ${when}`,
    greeting: (name) => `Olá, ${name}!`,
    intro: (school) => `Sua demonstração do AdaptaEDU para ${school} está confirmada.`,
    whenLabel: 'Quando',
    timeZone: 'horário de Brasília',
    durationLabel: 'Duração',
    duration: '30 minutos',
    formatLabel: 'Formato',
    format: 'Videochamada',
    next: 'Vamos enviar o link da videochamada para este e-mail antes do horário. O convite (.ics) está em anexo para você guardar na agenda.',
    addGoogle: 'Adicionar ao Google Agenda',
    reschedule: 'Precisa remarcar ou tem alguma dúvida? É só responder este e-mail.',
    signoff: 'Equipe AdaptaEDU',
    eventTitle: 'Demonstração AdaptaEDU',
    eventDescription: (school) =>
      `Demonstração do AdaptaEDU para ${school}. A equipe envia o link da videochamada por e-mail.`,
    icsFilename: 'demonstracao-adaptaedu.ics',
  },
  en: {
    subject: (when) => `AdaptaEDU demo confirmed: ${when}`,
    greeting: (name) => `Hi ${name},`,
    intro: (school) => `Your AdaptaEDU demo for ${school} is confirmed.`,
    whenLabel: 'When',
    timeZone: 'Brasília time, UTC−3',
    durationLabel: 'Duration',
    duration: '30 minutes',
    formatLabel: 'Format',
    format: 'Video call',
    next: "We'll email you the video call link before the meeting. The invite (.ics) is attached so you can save it to your calendar.",
    addGoogle: 'Add to Google Calendar',
    reschedule: 'Need to reschedule or have a question? Just reply to this email.',
    signoff: 'The AdaptaEDU team',
    eventTitle: 'AdaptaEDU demo',
    eventDescription: (school) => `AdaptaEDU demo for ${school}. The team will email you the video call link.`,
    icsFilename: 'adaptaedu-demo.ics',
  },
  es: {
    subject: (when) => `Demostración de AdaptaEDU confirmada: ${when}`,
    greeting: (name) => `¡Hola, ${name}!`,
    intro: (school) => `Tu demostración de AdaptaEDU para ${school} está confirmada.`,
    whenLabel: 'Cuándo',
    timeZone: 'hora de Brasilia, UTC−3',
    durationLabel: 'Duración',
    duration: '30 minutos',
    formatLabel: 'Formato',
    format: 'Videollamada',
    next: 'Te enviaremos el enlace de la videollamada a este correo antes del horario. La invitación (.ics) va adjunta para que la guardes en tu agenda.',
    addGoogle: 'Agregar a Google Calendar',
    reschedule: '¿Necesitas cambiar el horario o tienes alguna duda? Solo responde este correo.',
    signoff: 'Equipo AdaptaEDU',
    eventTitle: 'Demostración de AdaptaEDU',
    eventDescription: (school) =>
      `Demostración de AdaptaEDU para ${school}. El equipo te enviará el enlace de la videollamada por correo.`,
    icsFilename: 'demostracion-adaptaedu.ics',
  },
};

/** Título e descrição do evento na agenda de quem agendou. */
export function guestEventText(locale: BookingLocale, schoolName: string): { title: string; description: string } {
  const copy = COPY[locale];
  return { title: copy.eventTitle, description: copy.eventDescription(schoolName) };
}

export interface ConfirmationEmail {
  subject: string;
  html: string;
  text: string;
  icsFilename: string;
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name.trim();
}

export function buildConfirmationEmail(booking: NewBooking, event: CalendarEvent): ConfirmationEmail {
  const copy = COPY[booking.locale];
  const when = formatBrasilia(booking.slotStart, booking.locale);
  const rows: Array<[string, string]> = [
    [copy.whenLabel, `${when} (${copy.timeZone})`],
    [copy.durationLabel, copy.duration],
    [copy.formatLabel, copy.format],
  ];
  const calendarUrl = googleCalendarUrl(event);

  const p = (content: string) => `<p style="font-family:sans-serif;font-size:14px;line-height:1.5">${content}</p>`;
  const table = rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#78716c">${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`,
    )
    .join('');
  const html = [
    p(escapeHtml(copy.greeting(firstName(booking.name)))),
    p(escapeHtml(copy.intro(booking.schoolName))),
    `<table style="font-family:sans-serif;font-size:14px;margin:8px 0 16px">${table}</table>`,
    p(escapeHtml(copy.next)),
    p(`<a href="${escapeHtml(calendarUrl)}">${escapeHtml(copy.addGoogle)}</a>`),
    p(escapeHtml(copy.reschedule)),
    p(escapeHtml(copy.signoff)),
  ].join('');

  const text = [
    copy.greeting(firstName(booking.name)),
    '',
    copy.intro(booking.schoolName),
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    '',
    copy.next,
    '',
    `${copy.addGoogle}: ${calendarUrl}`,
    '',
    copy.reschedule,
    '',
    copy.signoff,
  ].join('\n');

  return { subject: copy.subject(when), html, text, icsFilename: copy.icsFilename };
}
