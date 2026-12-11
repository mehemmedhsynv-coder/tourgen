'use client';

import { useRouter } from 'next/navigation';
import { TourGen } from 'tourgen';
import flows from '@/flows';

export function Guide() {
  const router = useRouter();
  // `enabled` verilməyib: yalnız `next dev`-də görünür. Staging-də açmaq üçün:
  //   <TourGen flows={flows} router={router} enabled={process.env.NEXT_PUBLIC_TOURGEN === '1'} />
  return <TourGen flows={flows} router={router} />;
}
