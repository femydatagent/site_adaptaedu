'use client';

import { useState } from 'react';
import { AlertCircle, CalendarClock, Clock, Globe2, MessageCircle, RefreshCw, Video } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import { WHATSAPP } from '@/components/legal/empresa';
import { HTML_LANG, type Locale } from '@/i18n/routing';
import { BookingConfirmation } from './booking-confirmation';
import { BookingForm, type BookingResult, type SlotTakenCode } from './booking-form';
import { formatLongDate, formatTime } from './format';
import { SlotPicker } from './slot-picker';
import { useAvailability } from './use-availability';

type Step = 'pick' | 'form' | 'done';

type Props = {
  onClose: () => void;
};

function whatsappUrl(message: string): string {
  return `https://wa.me/${WHATSAPP.numero}?text=${encodeURIComponent(message)}`;
}

/** Agendador de demonstração: escolher horário → dados → confirmação. */
export default function BookingScheduler({ onClose }: Props) {
  const t = useTranslations('scheduler');
  const lang = HTML_LANG[useLocale() as Locale];
  const availability = useAvailability();
  const [step, setStep] = useState<Step>('pick');
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [notice, setNotice] = useState<SlotTakenCode | null>(null);
  const [booked, setBooked] = useState<{ result: BookingResult; schoolName: string } | null>(null);

  const days = availability.status === 'ready' ? availability.days : [];
  // Sem escolha ainda, abre no primeiro dia com horário (como o cal.com).
  const selectedDate = pickedDate ?? days[0]?.date ?? null;

  function handleSlotTaken(code: SlotTakenCode) {
    setNotice(code);
    setSelectedSlot(null);
    setStep('pick');
    availability.reload();
  }

  return (
    <div className="grid md:grid-cols-[230px_1fr] min-h-[460px]">
      <aside className="relative overflow-hidden bg-teal-800 px-6 py-6 text-teal-50 md:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-amber-400/20 blur-2xl"
        />
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-300">{t('brand')}</p>
        <h2 className="mt-2 text-xl font-bold leading-tight text-white">{t('heading')}</h2>
        <ul className="mt-5 space-y-3 text-sm">
          <li className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            {t('duration')}
          </li>
          <li className="flex items-center gap-2.5">
            <Video className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            {t('videoCall')}
          </li>
          <li className="flex items-center gap-2.5">
            <Globe2 className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            {t('timeZone')}
          </li>
        </ul>
        {selectedSlot && step !== 'pick' && (
          <div className="mt-6 rounded-xl bg-teal-900/60 p-3 text-sm ring-1 ring-white/10">
            <CalendarClock className="mb-1.5 h-4 w-4 text-amber-300" aria-hidden="true" />
            <p className="font-semibold text-white">{formatLongDate(selectedSlot, lang)}</p>
            <p className="tabular-nums text-teal-100">{formatTime(selectedSlot, lang)}</p>
          </div>
        )}
        <p className="mt-6 hidden text-xs leading-relaxed text-teal-200 md:block">
          {t('pitch')}
        </p>
      </aside>

      <div className="px-5 py-6 sm:px-7">
        {availability.status === 'loading' && <LoadingState label={t('loading')} />}

        {availability.status === 'error' && (
          <FallbackState
            message={t(`errors.${availability.code}`)}
            onRetry={availability.code === 'not_configured' ? undefined : availability.reload}
          />
        )}

        {availability.status === 'ready' && days.length === 0 && <FallbackState message={t('errors.noSlots')} />}

        {availability.status === 'ready' && days.length > 0 && step === 'pick' && (
          <>
            {notice && (
              <p role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {t(`errors.${notice}`)}
              </p>
            )}
            <SlotPicker
              days={days}
              selectedDate={selectedDate}
              selectedSlot={selectedSlot}
              onSelectDate={(key) => {
                setPickedDate(key);
                setSelectedSlot(null);
              }}
              onSelectSlot={setSelectedSlot}
              onConfirmSlot={() => {
                setNotice(null);
                setStep('form');
              }}
            />
          </>
        )}

        {step === 'form' && selectedSlot && (
          <BookingForm
            slotStart={selectedSlot}
            onBack={() => setStep('pick')}
            onSlotTaken={handleSlotTaken}
            onBooked={(result, schoolName) => {
              setBooked({ result, schoolName });
              setStep('done');
            }}
          />
        )}

        {step === 'done' && booked && (
          <BookingConfirmation booking={booked.result} schoolName={booked.schoolName} onClose={onClose} />
        )}
      </div>
    </div>
  );
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-6 md:flex-row" aria-busy="true" aria-label={label}>
      <div className="space-y-3 md:w-[300px]">
        <Skeleton className="h-6 w-40 mx-auto" />
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 35 }, (_, i) => (
            <Skeleton key={i} className="aspect-square rounded-md" />
          ))}
        </div>
      </div>
      <div className="space-y-2 md:w-52">
        <Skeleton className="h-5 w-28" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-11 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

function FallbackState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useTranslations('scheduler');
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 py-10 text-center" role="alert">
      <AlertCircle className="h-10 w-10 text-amber-500" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-semibold text-stone-900">{message}</p>
        <p className="text-sm text-stone-600">{t('fallbackHint')}</p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <a
          href={whatsappUrl(t('whatsappMessage'))}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 h-11 rounded-lg bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-amber-400/60"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          {t('fallbackWhatsapp')}
        </a>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-2 h-11 rounded-lg border border-stone-200 bg-white px-5 text-sm font-semibold text-stone-800 hover:border-teal-600"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t('retry')}
          </button>
        )}
      </div>
    </div>
  );
}
