import type { Step } from '../schema';
import { pathContains } from './guard';
import { findFileInputs, findPopups, isExpanded, optionInPath } from './related';

/**
 * Addım tamamlandımı – istifadəçinin hərəkətini izləyir.
 * `onComplete` hadisə hostun öz handler-lərinə çatdıqdan SONRA çağırılır
 * (məs. klik modalı açsın, sonra növbəti addıma keçək).
 *
 * `info` və `input` burada idarə olunmur – onlar düymə ilə ("Növbəti",
 * "Təsdiqlə") keçir. `navigate` route izləyicisi ilə keçir.
 */
export interface CompletionOptions {
  /**
   * Hərəkət baş verən anda SİNXRON çağırılır (onComplete-dən əvvəl).
   * Klik adi `<a href>` keçidinə səbəb olarsa, səhifə yüklənməzdən əvvəl
   * növbəti addımı yadda saxlamaq üçün.
   */
  beforeComplete?: () => void;
}

export function watchCompletion(
  step: Step,
  target: Element | null,
  onComplete: () => void,
  options: CompletionOptions = {},
): () => void {
  if (!target) return noop;

  let done = false;
  const fire = (): void => {
    if (done) return;
    done = true;
    options.beforeComplete?.();
    setTimeout(onComplete, 0);
  };

  const listeners: Array<[string, (event: Event) => void]> = [];
  const on = (type: string, handler: (event: Event) => void): void => {
    listeners.push([type, handler]);
    window.addEventListener(type, handler, { capture: true });
  };

  switch (step.action) {
    case 'click':
      on('click', (event) => {
        if (pathContains(event.composedPath(), target)) fire();
      });
      break;

    case 'select':
      // Native <select>
      on('change', (event) => {
        if (pathContains(event.composedPath(), target)) fire();
      });
      // antd / MUI / ARIA: popup-dakı (və ya hədəfin içindəki) variantə klik
      on('click', (event) => {
        const option = optionInPath(event.composedPath());
        if (!option) return;
        if (target.contains(option) || findPopups(target, { visibleOnly: false }).some((p) => p.contains(option))) {
          fire();
        }
      });
      // Klaviatura: açıq siyahıda Enter
      on('keydown', (event) => {
        if (event instanceof KeyboardEvent && event.key === 'Enter' && pathContains(event.composedPath(), target)) {
          if (isExpanded(target)) fire();
        }
      });
      break;

    case 'upload':
      on('change', (event) => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement) || input.type !== 'file') return;
        if (!input.files || input.files.length === 0) return;
        if (target.contains(input) || findFileInputs(target).includes(input)) fire();
      });
      // Sürüşdürüb buraxmaq (antd Upload.Dragger)
      on('drop', (event) => {
        const files = event instanceof DragEvent ? event.dataTransfer?.files : undefined;
        if (files && files.length > 0 && pathContains(event.composedPath(), target)) fire();
      });
      break;

    default:
      break;
  }

  return () => {
    for (const [type, handler] of listeners) window.removeEventListener(type, handler, { capture: true });
  };
}

/** Addım aktiv olarkən hədəfdən əlavə klik icazəsi olan elementlər. */
export function extraAllowedElements(step: Step, target: Element | null): Element[] {
  if (!target) return [];
  if (step.action === 'select') return findPopups(target);
  if (step.action === 'upload') return findFileInputs(target);
  return [];
}

function noop(): void {
  /* boş */
}
