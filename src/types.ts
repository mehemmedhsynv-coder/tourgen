import type { TourGenRouter } from './router';
import type { TourGenTexts } from './texts';
import type { PanelPosition } from './ui/Panel';

export interface TourGenProps {
  /**
   * Flow-lar (adətən JSON fayllarından). Runtime-da zod ilə yoxlanılır:
   * səhv flow konsola yazılır və atılır, qalanları işləyir.
   */
  flows: readonly unknown[];
  /** Default: `process.env.NODE_ENV === 'development'`. */
  enabled?: boolean | undefined;
  /** Overlay, tooltip və panelin z-index-i. Default: 10000. */
  zIndex?: number | undefined;
  /** Element üçün gözləmə müddəti (ms). Default: 5000. */
  timeoutMs?: number | undefined;
  /** UI mətnləri. Default: Azərbaycan dili. */
  texts?: Partial<TourGenTexts> | undefined;
  /**
   * startPage və `navigate` addımları üçün yönləndirmə.
   * Next.js: `router={useRouter()}`. Default: `window.location` (səhifə yenilənir).
   */
  router?: TourGenRouter | undefined;
  /** Panelin başlanğıc küncü. Default: 'bottom-right'. */
  position?: PanelPosition | undefined;
}
