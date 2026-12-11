'use client';

import { CalendarPlus, CheckCircle2, Download } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { HTML_LANG, type Locale } from '@/i18n/routing';
import { buildIcs, demoEvent, googleCalendarUrl } from '@/lib/scheduling/calendar-links';
import type { BookingResult } from './booking-form';
import { formatLongDate, formatTime } from './format';

type Props = {
  booking: BookingResult;
  schoolName: string;
  onClose: () => void;
};

const ACTION_CLASS =
  'flex-1 inline-flex items-center justify-center gap-2 h-11 rounded-lg border border-stone-200 bg-white text-sm font-semibold text-stone-800 hover:border-teal-600 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-amber-400/60';

function downloadIcs(content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'adaptaedu-demo.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function BookingConfirmation({ booking, schoolName, onClose }: Props) {
  const t = useTranslations('scheduler');
  const lang = HTML_LANG[useLocale() as Locale];
  const event = demoEvent(booking.id, booking.slotStart, booking.slotEnd, {
    title: t('eventTitle'),
    description: t('eventDescription', { school: schoolName }),
  });

  return (
    <div className="flex flex-col items-center text-center gap-5 py-4" role="status">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-teal-50 ring-8 ring-teal-50/60">
        <CheckCircle2 className="h-8 w-8 text-teal-700" aria-hidden="true" />
      </span>
      <div className="space-y-1">
        <h3 className="text-xl font-bold text-stone-900">{t('doneTitle')}</h3>
        <p className="text-stone-600 tabular-nums">
          {t('doneWhen', {
            date: formatLongDate(booking.slotStart, lang),
            start: formatTime(booking.slotStart, lang),
            end: formatTime(booking.slotEnd, lang),
          })}
          <span className="block text-sm text-stone-500">{t('timeZone')}</span>
        </p>
      </div>
      <p className="max-w-sm text-sm text-stone-600">{t('doneHint')}</p>
      <div className="flex w-full max-w-sm flex-col gap-2 sm:flex-row">
        <a href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer" className={ACTION_CLASS}>
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          {t('addGoogle')}
        </a>
        <button type="button" onClick={() => downloadIcs(buildIcs(event))} className={ACTION_CLASS}>
          <Download className="h-4 w-4" aria-hidden="true" />
          {t('addIcs')}
        </button>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="text-sm font-medium text-stone-500 underline underline-offset-4 hover:text-stone-800"
      >
        {t('close')}
      </button>
    </div>
  );
}
