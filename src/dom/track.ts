import { isVisible } from './find';

export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function sameRect(a: Rect | null, b: Rect): boolean {
  return (
    a !== null &&
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

export interface TrackOptions {
  onRect: (rect: Rect) => void;
  /** Element DOM-dan çıxdı və ya gizləndi (məs. re-render, modal bağlandı). */
  onLost: () => void;
  /** Hər dəyişiklikdən sonra neçə ms kadr-kadr yoxlanılsın (CSS animasiyaları üçün). */
  settleMs?: number;
  /**
   * Spotlight-a əlavə olunacaq elementlər (məs. açıq select dropdown-u).
   * Görünənlərin sahəsi hədəfin sahəsi ilə birləşdirilir.
   */
  getExtra?: () => readonly Element[];
}

function unionRect(base: DOMRect, extra: readonly Element[]): Rect {
  let top = base.top;
  let left = base.left;
  let right = base.right;
  let bottom = base.bottom;
  for (const el of extra) {
    if (!isVisible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    top = Math.min(top, r.top);
    left = Math.min(left, r.left);
    right = Math.max(right, r.right);
    bottom = Math.max(bottom, r.bottom);
  }
  return { top, left, width: right - left, height: bottom - top };
}

/**
 * Elementin ekrandakı mövqeyini izləyir: scroll, resize, ResizeObserver,
 * MutationObserver. Hər tetikdən sonra qısa müddət rAF ilə yoxlayır ki,
 * antd modalının açılma animasiyası kimi transform-lar da izlənsin.
 */
export function trackElement(el: Element, options: TrackOptions): () => void {
  const { onRect, onLost, settleMs = 600, getExtra } = options;
  let last: Rect | null = null;
  let stopped = false;
  let frame = 0;
  let settleUntil = 0;

  const measure = (): boolean => {
    if (!isVisible(el)) {
      stop();
      onLost();
      return false;
    }
    const next = unionRect(el.getBoundingClientRect(), getExtra?.() ?? []);
    if (!sameRect(last, next)) {
      last = next;
      onRect(next);
    }
    return true;
  };

  const loop = (): void => {
    frame = 0;
    if (stopped) return;
    if (!measure()) return;
    if (performance.now() < settleUntil) frame = requestAnimationFrame(loop);
  };

  const trigger = (): void => {
    if (stopped) return;
    settleUntil = performance.now() + settleMs;
    if (frame === 0) frame = requestAnimationFrame(loop);
  };

  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(trigger) : null;
  resizeObserver?.observe(el);

  const mutationObserver = new MutationObserver(trigger);
  mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'hidden', 'open', 'aria-hidden'],
  });

  window.addEventListener('scroll', trigger, { capture: true, passive: true });
  window.addEventListener('resize', trigger, { passive: true });

  function stop(): void {
    if (stopped) return;
    stopped = true;
    if (frame !== 0) cancelAnimationFrame(frame);
    resizeObserver?.disconnect();
    mutationObserver.disconnect();
    window.removeEventListener('scroll', trigger, { capture: true });
    window.removeEventListener('resize', trigger);
  }

  if (measure()) trigger();
  return stop;
}
