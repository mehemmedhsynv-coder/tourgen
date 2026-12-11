/** Klik və toxunma hadisələri: hamısı capture fazasında yoxlanılır. */
const POINTER_EVENTS = [
  'pointerdown',
  'pointerup',
  'mousedown',
  'mouseup',
  'click',
  'dblclick',
  'auxclick',
  'contextmenu',
  'touchstart',
  'touchend',
] as const;

const ACTIVATION_KEYS = new Set(['Enter', ' ', 'Spacebar']);

/** `path` (composedPath) icazə verilən elementlərdən birini ehtiva edirmi? */
export type AllowCheck = (path: readonly EventTarget[], event: Event) => boolean;

/**
 * Qaranlıq hissəyə klikləri bloklayır. Overlay özü `pointer-events: none`-dur,
 * bloklama isə window səviyyəsində, capture fazasında olur. Bu üsul body-yə
 * render olunan portal-ları (antd dropdown) da icazəli etməyə imkan verir.
 *
 * Klaviatura: fokus icazəsiz elementdədirsə, Enter/Space bloklanır.
 */
export function installClickGuard(isAllowed: AllowCheck): () => void {
  const onPointer = (event: Event): void => {
    if (isAllowed(event.composedPath(), event)) return;
    // touchstart-da preventDefault telefonda səhifənin scroll-unu dayandırır.
    // Tətbiqə çatmaması üçün yalnız yayılmanı kəsirik; toxunuşun klikə
    // çevrilməsini onsuz da pointerdown/touchend/click bloklayır.
    if (event.type !== 'touchstart') event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  };

  const onKey = (event: KeyboardEvent): void => {
    if (!ACTIVATION_KEYS.has(event.key)) return;
    onPointer(event);
  };

  for (const type of POINTER_EVENTS) {
    window.addEventListener(type, onPointer, { capture: true, passive: type === 'touchstart' });
  }
  window.addEventListener('keydown', onKey, { capture: true });

  return () => {
    for (const type of POINTER_EVENTS) window.removeEventListener(type, onPointer, { capture: true });
    window.removeEventListener('keydown', onKey, { capture: true });
  };
}

/** path içində `el` (və ya onun özü) varmı? Hədəfin uşaqlarına klik də sayılır. */
export function pathContains(path: readonly EventTarget[], el: Element | null | undefined): boolean {
  return el != null && path.includes(el);
}
