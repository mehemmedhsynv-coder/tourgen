import { isVisible } from './find';

/**
 * Kitabxanaların body-yə render etdiyi açılan pəncərələr (dropdown, picker).
 * `select` addımında bunlara klik icazəlidir və spotlight onları da əhatə edir.
 */
export const POPUP_SELECTOR = [
  '.ant-select-dropdown',
  '.ant-picker-dropdown',
  '.ant-cascader-dropdown',
  '.ant-tree-select-dropdown',
  '.ant-dropdown',
  '.MuiPopover-paper',
  '.MuiMenu-paper',
  '.MuiAutocomplete-popper',
  '.MuiPopper-root',
].join(', ');

/** Seçilə bilən variant (option) elementləri. */
export const OPTION_SELECTOR = [
  '[role="option"]',
  '[role="menuitem"]',
  '[role="menuitemradio"]',
  '[role="treeitem"]',
  '.ant-select-item-option',
  '.ant-cascader-menu-item',
  '.ant-select-tree-node-content-wrapper',
  '.ant-picker-cell',
  '.ant-dropdown-menu-item',
  '.MuiMenuItem-root',
  '.MuiAutocomplete-option',
].join(', ');

const DISABLED_OPTION_SELECTOR = [
  '[aria-disabled="true"]',
  '.ant-select-item-option-disabled',
  '.ant-cascader-menu-item-disabled',
  '.ant-picker-cell-disabled',
  '.ant-dropdown-menu-item-disabled',
  '.Mui-disabled',
].join(', ');

function idRefs(el: Element): string[] {
  const ids: string[] = [];
  const nodes = [el, ...Array.from(el.querySelectorAll('[aria-controls], [aria-owns]'))];
  for (const node of nodes) {
    for (const attr of ['aria-controls', 'aria-owns']) {
      const value = node.getAttribute(attr);
      if (value) ids.push(...value.split(/\s+/).filter(Boolean));
    }
  }
  return ids;
}

/**
 * Hədəflə əlaqəli popup-lar:
 * 1) `aria-controls` / `aria-owns` ilə bağlı element (və onun popup konteyneri);
 * 2) tanınan kitabxana popup-ları (antd, MUI).
 *
 * `visibleOnly: false` – bağlanmaqda olan (artıq gizli) popup-lar da daxil olur;
 * klik hadisəsi popup bağlandıqdan sonra gələ bilər.
 */
export function findPopups(target: Element, { visibleOnly = true } = {}): Element[] {
  const result = new Set<Element>();
  for (const id of idRefs(target)) {
    const linked = document.getElementById(id);
    if (linked && !target.contains(linked)) result.add(linked.closest(POPUP_SELECTOR) ?? linked);
  }
  for (const popup of Array.from(document.querySelectorAll(POPUP_SELECTOR))) {
    if (!target.contains(popup)) result.add(popup);
  }
  const list = Array.from(result);
  return visibleOnly ? list.filter(isVisible) : list;
}

/** Hədəf və ya onun içində açıq (aria-expanded="true") combobox varmı? */
export function isExpanded(target: Element): boolean {
  return target.getAttribute('aria-expanded') === 'true' || target.querySelector('[aria-expanded="true"]') !== null;
}

/** Hadisə yolunda ilk option elementi (disabled olmayan). */
export function optionInPath(path: readonly EventTarget[]): Element | null {
  for (const node of path) {
    if (!(node instanceof Element)) continue;
    if (node.matches(OPTION_SELECTOR)) return node.matches(DISABLED_OPTION_SELECTOR) ? null : node;
  }
  return null;
}

/**
 * Hədəflə əlaqəli `input[type=file]`-lar. antd `<Upload><Button/></Upload>`-da
 * input düymənin içində deyil, yanındadır – ona görə bir neçə valideyn yuxarı baxırıq.
 */
export function findFileInputs(target: Element, maxDepth = 3): HTMLInputElement[] {
  if (target instanceof HTMLInputElement && target.type === 'file') return [target];
  let scope: Element | null = target;
  for (let depth = 0; scope && depth <= maxDepth; depth += 1) {
    const inputs = Array.from(scope.querySelectorAll<HTMLInputElement>('input[type="file"]'));
    if (inputs.length > 0) return inputs;
    if (scope === document.body) break;
    scope = scope.parentElement;
  }
  return [];
}
