import { pathContains } from './guard';

const FIELD_SELECTOR = [
  'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])',
  'textarea',
  '[contenteditable=""]',
  '[contenteditable="true"]',
].join(', ');

/** Hədəfin özü və ya içindəki ilk yazıla bilən sahə (antd Input wrapper-ləri üçün). */
export function findField(target: Element): HTMLElement | null {
  if (target.matches(FIELD_SELECTOR)) return target as HTMLElement;
  return target.querySelector<HTMLElement>(FIELD_SELECTOR);
}

export function readFieldValue(field: Element | null): string {
  if (!field) return '';
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) return field.value;
  return field.textContent ?? '';
}

export function isFilled(target: Element): boolean {
  return readFieldValue(findField(target)).trim().length > 0;
}

export interface WatchFieldOptions {
  /** Sahənin doluluğu dəyişəndə (və başlanğıcda) çağırılır. */
  onChange: (filled: boolean) => void;
  /** Enter basılıb və sahə doludur → təsdiq. */
  onSubmit: () => void;
  /** Dəyər proqram tərəfindən dəyişəndə (event olmadan) yoxlama intervalı. */
  pollMs?: number;
}

/**
 * `input` addımı: sahənin doldurulmasını izləyir. Avtomatik keçid YOXDUR –
 * istifadəçi "Təsdiqlə" düyməsini və ya Enter-i basmalıdır.
 *
 * Enter forma göndərilməsinin qarşısını alır (flow davam edərkən forma
 * təsadüfən submit olunmasın). textarea-da Enter yeni sətirdir, təsdiq Ctrl/⌘+Enter-dir.
 */
export function watchField(target: Element, options: WatchFieldOptions): () => void {
  const { onChange, onSubmit, pollMs = 400 } = options;
  let last: boolean | null = null;

  const emit = (): void => {
    const filled = isFilled(target);
    if (filled !== last) {
      last = filled;
      onChange(filled);
    }
  };

  const onInput = (event: Event): void => {
    if (pathContains(event.composedPath(), target)) emit();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' || event.isComposing) return;
    if (!pathContains(event.composedPath(), target)) return;
    const field = findField(target);
    if (field instanceof HTMLTextAreaElement && !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    event.stopPropagation();
    if (isFilled(target)) onSubmit();
  };

  window.addEventListener('input', onInput, { capture: true });
  window.addEventListener('change', onInput, { capture: true });
  window.addEventListener('keydown', onKeyDown, { capture: true });
  const timer = setInterval(emit, pollMs);

  emit();
  findField(target)?.focus({ preventScroll: true });

  return () => {
    window.removeEventListener('input', onInput, { capture: true });
    window.removeEventListener('change', onInput, { capture: true });
    window.removeEventListener('keydown', onKeyDown, { capture: true });
    clearInterval(timer);
  };
}
