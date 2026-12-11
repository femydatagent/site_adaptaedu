'use client';

import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { enUS, es, ptBR } from 'react-day-picker/locale';
import { Calendar } from '@/components/ui/calendar';
import { HTML_LANG, type Locale } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import type { DayAvailability } from '@/lib/scheduling/slots';
import { dateKeyToLocalDate, formatDayHeading, formatTime, localDateToKey } from './format';

const CALENDAR_LOCALES = { pt: ptBR, en: enUS, es } as const;

type Props = {
  days: DayAvailability[];
  selectedDate: string | null;
  selectedSlot: string | null;
  onSelectDate: (dateKey: string) => void;
  onSelectSlot: (iso: string) => void;
  onConfirmSlot: () => void;
};

/** Calendário do mês + coluna de horários do dia escolhido (formato cal.com). */
export function SlotPicker({
  days,
  selectedDate,
  selectedSlot,
  onSelectDate,
  onSelectSlot,
  onConfirmSlot,
}: Props) {
  const t = useTranslations('scheduler');
  const locale = useLocale() as Locale;
  const lang = HTML_LANG[locale];
  const availableKeys = new Set(days.map((d) => d.date));
  const firstMonth = dateKeyToLocalDate(days[0].date);
  const lastMonth = dateKeyToLocalDate(days[days.length - 1].date);
  const slots = days.find((d) => d.date === selectedDate)?.slots ?? [];

  return (
    <div className="flex flex-col gap-6 md:flex-row md:gap-0">
      <div className="md:pr-6">
        <Calendar
          mode="single"
          locale={CALENDAR_LOCALES[locale]}
          showOutsideDays={false}
          defaultMonth={selectedDate ? dateKeyToLocalDate(selectedDate) : firstMonth}
          startMonth={firstMonth}
          endMonth={lastMonth}
          selected={selectedDate ? dateKeyToLocalDate(selectedDate) : undefined}
          onSelect={(date) => date && onSelectDate(localDateToKey(date))}
          disabled={(date) => !availableKeys.has(localDateToKey(date))}
          modifiers={{ available: (date) => availableKeys.has(localDateToKey(date)) }}
          modifiersClassNames={{
            available:
              '[&>button]:bg-amber-50 [&>button]:font-semibold [&>button]:text-amber-900 [&>button:hover]:bg-amber-100 [&>button[data-selected-single=true]]:bg-teal-700 [&>button[data-selected-single=true]]:text-white',
          }}
          className="mx-auto p-0 [--cell-size:--spacing(10)] bg-transparent"
          classNames={{ caption_label: 'text-base font-semibold capitalize' }}
        />
      </div>

      <section
        aria-labelledby="slot-column-heading"
        className="md:w-52 md:border-l md:pl-6 border-stone-200 flex flex-col min-h-0"
      >
        <h3 id="slot-column-heading" className="text-sm font-semibold text-stone-900 mb-3">
          {selectedDate ? formatDayHeading(selectedDate, lang) : t('pickDay')}
        </h3>

        {!selectedDate && (
          <p className="text-sm text-stone-500">{t('pickDayHint')}</p>
        )}

        {selectedDate && (
          <ul className="flex flex-col gap-2 overflow-y-auto pr-1 md:max-h-[340px]" aria-label={t('availableTimes')}>
            {slots.map((iso) => {
              const isSelected = iso === selectedSlot;
              return (
                <li key={iso} className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectSlot(iso)}
                    aria-pressed={isSelected}
                    className={cn(
                      'h-11 rounded-lg border text-sm font-semibold tabular-nums transition-colors duration-200',
                      'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-amber-400/60',
                      isSelected
                        ? 'flex-1 border-stone-800 bg-stone-800 text-white'
                        : 'w-full border-stone-200 bg-white text-stone-800 hover:border-teal-600 hover:text-teal-800',
                    )}
                  >
                    {formatTime(iso, lang)}
                  </button>
                  {isSelected && (
                    <button
                      type="button"
                      onClick={onConfirmSlot}
                      className="flex-1 h-11 inline-flex items-center justify-center gap-1 rounded-lg bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-amber-400/60 animate-in fade-in slide-in-from-left-2 duration-200"
                    >
                      {t('next')}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
