'use client';

import { useTranslations } from 'next-intl';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import BookingScheduler from './scheduler/booking-scheduler';

interface DemoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function DemoModal({ open, onOpenChange }: DemoModalProps) {
  const t = useTranslations('demoModal');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[94vh] overflow-y-auto p-0 gap-0 bg-[#fffbf5]">
        <DialogTitle className="sr-only">{t('title')}</DialogTitle>
        <DialogDescription className="sr-only">{t('description')}</DialogDescription>
        {/* Só monta com o modal aberto: cada abertura busca horários atualizados. */}
        {open && <BookingScheduler onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
