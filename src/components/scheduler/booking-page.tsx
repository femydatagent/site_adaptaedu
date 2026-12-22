'use client';

import { useRouter } from '@/i18n/navigation';
import BookingScheduler from './booking-scheduler';

/**
 * O agendador numa página própria. Fora do modal não há o que fechar: depois
 * da confirmação, "Fechar" volta para a home.
 */
export default function BookingPage() {
  const router = useRouter();
  return <BookingScheduler onClose={() => router.push('/')} />;
}
