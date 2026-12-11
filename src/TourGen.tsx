import { Suspense, lazy, useSyncExternalStore } from 'react';
import type { TourGenProps } from './types';

const subscribeNever = (): (() => void) => () => undefined;
const getTrue = (): boolean => true;
const getFalse = (): boolean => false;

// Modul daxilində elan olunur ki, @types/node tələb olunmasın.
// Bundler-lər (Next, Vite, webpack) `process.env.NODE_ENV`-i build zamanı əvəz edir.
declare const process: { env: { NODE_ENV?: string } };

function isDevelopment(): boolean {
  try {
    return process.env.NODE_ENV === 'development';
  } catch {
    return false;
  }
}

// Ağır hissə (overlay, floating-ui, zod) ayrıca chunk-dadır və yalnız
// `enabled` true olanda yüklənir.
const TourGenRuntime = lazy(() => import('./runtime/TourGenRuntime'));

/**
 * Flow bələdçisi. Layihəyə bir dəfə əlavə olunur:
 *
 *     <TourGen flows={flows} />
 */
export function TourGen(props: TourGenProps) {
  const enabled = props.enabled ?? isDevelopment();
  // SSR və hydration zamanı false, brauzerdə true – uyğunsuzluq olmur.
  const isClient = useSyncExternalStore(subscribeNever, getTrue, getFalse);

  if (!enabled || !isClient) return null;
  return (
    <Suspense fallback={null}>
      <TourGenRuntime {...props} />
    </Suspense>
  );
}
