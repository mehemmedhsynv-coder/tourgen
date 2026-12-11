/**
 * Element görünürdürmü? `display:none` (və ya valideynində) → getClientRects boşdur.
 * Bağlanmış, amma DOM-da qalan antd modalları da beləcə nəzərə alınmır.
 */
export function isVisible(el: Element): boolean {
  if (!el.isConnected) return false;
  if (el.getClientRects().length === 0) return false;
  const style = getComputedStyle(el);
  return style.visibility !== 'hidden' && style.display !== 'none';
}

/**
 * Selector-a uyğun görünən elementlərdən `nth`-ni qaytarır.
 * Axtarış bütün document üzrə gedir, ona görə body-yə render olunan
 * portal-lar (antd Modal, Dropdown, Select) da tapılır.
 */
export function findTarget(selector: string, nth = 0, root: ParentNode = document): Element | null {
  let all: Element[];
  try {
    all = Array.from(root.querySelectorAll(selector));
  } catch {
    return null;
  }
  let seen = 0;
  for (const el of all) {
    if (!isVisible(el)) continue;
    if (seen === nth) return el;
    seen += 1;
  }
  return null;
}

export interface WaitOptions {
  timeoutMs: number;
  signal?: AbortSignal;
  /** Yoxlama intervalı (MutationObserver-in tutmadığı CSS keçidləri üçün). */
  pollMs?: number;
}

/**
 * Element görünənə qədər gözləyir. Tapılmasa `timeoutMs`-dən sonra `null` qaytarır.
 * Dərhal yoxlayır, sonra MutationObserver + interval ilə izləyir.
 */
export function waitForTarget(selector: string, nth: number, options: WaitOptions): Promise<Element | null> {
  const { timeoutMs, signal, pollMs = 200 } = options;

  return new Promise((resolve) => {
    const immediate = findTarget(selector, nth);
    if (immediate || signal?.aborted) {
      resolve(immediate);
      return;
    }

    let settled = false;
    let scheduled = false;

    const finish = (el: Element | null): void => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      clearInterval(interval);
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      resolve(el);
    };

    const check = (): void => {
      scheduled = false;
      if (settled) return;
      const el = findTarget(selector, nth);
      if (el) finish(el);
    };

    const schedule = (): void => {
      if (scheduled) return;
      scheduled = true;
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(check);
      else setTimeout(check, 16);
    };

    const onAbort = (): void => finish(null);

    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'open', 'aria-hidden', 'data-tour'],
    });
    const interval = setInterval(check, pollMs);
    const timer = setTimeout(() => finish(findTarget(selector, nth)), timeoutMs);
    signal?.addEventListener('abort', onAbort);
  });
}

/**
 * Elementin yeri sabitləşənə qədər gözləyir (antd modal/dropdown açılma animasiyası,
 * smooth scroll). Ardıcıl iki kadrda ölçü dəyişməyəndə və ya `maxMs` bitəndə qayıdır.
 * Beləcə spotlight və tooltip animasiyanın ortasında "uçmur".
 */
export function waitForStable(el: Element, { maxMs = 900, signal }: { maxMs?: number; signal?: AbortSignal } = {}): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== 'function') {
      resolve();
      return;
    }
    const deadline = performance.now() + maxMs;
    let last = el.getBoundingClientRect();
    let stableFrames = 0;
    const tick = (): void => {
      if (signal?.aborted || !el.isConnected || performance.now() >= deadline) {
        resolve();
        return;
      }
      const r = el.getBoundingClientRect();
      const same =
        Math.abs(r.top - last.top) < 0.5 &&
        Math.abs(r.left - last.left) < 0.5 &&
        Math.abs(r.width - last.width) < 0.5 &&
        Math.abs(r.height - last.height) < 0.5;
      // antd (rc-motion) animasiyadan əvvəl 1–2 kadr statik "hazırlıq" mərhələsi keçirir –
      // ona görə bir neçə sabit kadr + işləyən animasiya olmaması tələb olunur.
      stableFrames = same && !isAnimating(el) ? stableFrames + 1 : 0;
      last = r;
      if (stableFrames >= 4) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** Elementin özündə və ya valideynlərində bitməmiş CSS animasiyası/keçidi varmı. */
function isAnimating(el: Element): boolean {
  if (typeof document.getAnimations !== 'function') return false;
  return document.getAnimations().some((a) => {
    if (a.playState !== 'running' && a.playState !== 'paused') return false;
    if (a.effect?.getComputedTiming().iterations === Infinity) return false; // spinner və s.
    const animTarget = a.effect instanceof KeyframeEffect ? a.effect.target : null;
    return animTarget instanceof Element && animTarget.contains(el);
  });
}

/** Element görünüş sahəsindən (tam və ya qismən) kənardadırsa, mərkəzə scroll edir. */
export function scrollIntoViewIfNeeded(el: Element): void {
  const r = el.getBoundingClientRect();
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const outside = r.top < 0 || r.left < 0 || r.bottom > vh || r.right > vw;
  if (outside && typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
  }
}
