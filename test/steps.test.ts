// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { extraAllowedElements, watchCompletion } from '../src/dom/complete';
import { findField, watchField } from '../src/dom/field';
import { installClickGuard, pathContains } from '../src/dom/guard';
import { findFileInputs, findPopups } from '../src/dom/related';
import type { Step } from '../src/schema';

afterEach(() => {
  document.body.innerHTML = '';
});

const tick = (ms = 0): Promise<void> => new Promise((r) => setTimeout(r, ms));
const byId = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

function type(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
function key(el: HTMLElement, k: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, composed: true, ...init });
  el.dispatchEvent(e);
  return e;
}
function setFiles(input: HTMLInputElement, count: number): void {
  const files = Array.from({ length: count }, (_, i) => new File(['x'], `f${i}.pdf`));
  Object.defineProperty(input, 'files', { configurable: true, value: files });
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('input addımı (watchField)', () => {
  it('wrapper içindəki sahəni tapır', () => {
    document.body.innerHTML = `<span id="w" class="ant-input-affix-wrapper"><span>₼</span><input id="i"></span>`;
    expect(findField(byId('w'))?.id).toBe('i');
  });

  it('doluluğu izləyir; avtomatik keçmir, Enter yalnız dolu olanda təsdiqləyir', () => {
    document.body.innerHTML = `<form id="f"><div id="w"><input id="i"></div></form>`;
    const onChange = vi.fn<(filled: boolean) => void>();
    const onSubmit = vi.fn<() => void>();
    const stop = watchField(byId('w'), { onChange, onSubmit });
    const input = byId<HTMLInputElement>('i');

    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(document.activeElement).toBe(input);

    expect(key(input, 'Enter').defaultPrevented).toBe(true); // forma göndərilmir
    expect(onSubmit).not.toHaveBeenCalled();

    type(input, '   ');
    expect(onChange).toHaveBeenLastCalledWith(false);
    type(input, 'Əli');
    expect(onChange).toHaveBeenLastCalledWith(true);
    expect(onSubmit).not.toHaveBeenCalled(); // yazmaq özü keçirmir

    key(input, 'Enter');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    stop();
  });

  it('textarea-da Enter yeni sətirdir, Ctrl+Enter təsdiqdir', () => {
    document.body.innerHTML = `<textarea id="t"></textarea>`;
    const onSubmit = vi.fn<() => void>();
    const stop = watchField(byId('t'), { onChange: () => undefined, onSubmit });
    const ta = byId<HTMLTextAreaElement>('t');
    type(ta, 'mətn');
    expect(key(ta, 'Enter').defaultPrevented).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
    key(ta, 'Enter', { ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    stop();
  });

  it('proqram tərəfindən dəyişən dəyəri (event olmadan) interval ilə tutur', async () => {
    document.body.innerHTML = `<input id="i">`;
    const onChange = vi.fn<(filled: boolean) => void>();
    const stop = watchField(byId('i'), { onChange, onSubmit: () => undefined, pollMs: 20 });
    byId<HTMLInputElement>('i').value = 'form.setFieldsValue';
    await tick(60);
    expect(onChange).toHaveBeenLastCalledWith(true);
    stop();
  });
});

describe('select addımı', () => {
  const step: Step = { action: 'select', target: '#sel', text: 'Seçin' };

  it('native select: change → tamamlanır', async () => {
    document.body.innerHTML = `<select id="sel"><option>a</option><option>b</option></select>`;
    const done = vi.fn<() => void>();
    const stop = watchCompletion(step, byId('sel'), done);
    byId('sel').dispatchEvent(new Event('change', { bubbles: true }));
    await tick();
    expect(done).toHaveBeenCalledTimes(1);
    stop();
  });

  it('antd: aria-controls ilə bağlı popup-u tapır, variantə klik tamamlayır, disabled-ə yox', async () => {
    document.body.innerHTML = `
      <div id="sel" class="ant-select"><input role="combobox" aria-controls="sel_list" aria-expanded="true"></div>
      <div class="portal"><div class="ant-select-dropdown" id="dd">
        <div role="listbox" id="sel_list"></div>
        <div class="ant-select-item-option ant-select-item-option-disabled" id="off"><span>Bağlı</span></div>
        <div class="ant-select-item-option" id="opt"><span id="optText">Bakı</span></div>
      </div></div>`;
    const target = byId('sel');
    expect(findPopups(target).map((p) => p.id)).toEqual(['dd']);

    const done = vi.fn<() => void>();
    const stop = watchCompletion(step, target, done);
    byId('off').click();
    await tick();
    expect(done).not.toHaveBeenCalled();
    byId('optText').click();
    await tick();
    expect(done).toHaveBeenCalledTimes(1);
    stop();
  });

  it('guard: açıq dropdown-a klik icazəlidir, başqa yerə yox', () => {
    document.body.innerHTML = `
      <div id="sel" class="ant-select"><input role="combobox" aria-controls="l"></div>
      <button id="other">x</button>
      <div class="ant-select-dropdown"><div role="listbox" id="l"></div><div class="ant-select-item-option" id="opt">A</div></div>`;
    const target = byId('sel');
    const optSpy = vi.fn<() => void>();
    const otherSpy = vi.fn<() => void>();
    byId('opt').addEventListener('click', optSpy);
    byId('other').addEventListener('click', otherSpy);
    const remove = installClickGuard(
      (path) => pathContains(path, target) || extraAllowedElements(step, target).some((el) => pathContains(path, el)),
    );
    byId('opt').click();
    byId('other').click();
    expect(optSpy).toHaveBeenCalledTimes(1);
    expect(otherSpy).not.toHaveBeenCalled();
    remove();
  });

  it('gizli (bağlı) dropdown spotlight-a daxil olmur', () => {
    document.body.innerHTML = `
      <div id="sel"><input aria-controls="l"></div>
      <div class="ant-select-dropdown" style="display:none"><div role="listbox" id="l"></div></div>`;
    expect(findPopups(byId('sel'))).toEqual([]);
    expect(findPopups(byId('sel'), { visibleOnly: false })).toHaveLength(1);
  });
});

describe('upload addımı', () => {
  const step: Step = { action: 'upload', target: '#btn', text: 'Yükləyin' };

  it('antd Upload: düymənin yanındakı input[type=file]-ı tapır və change ilə tamamlanır', async () => {
    document.body.innerHTML = `
      <span class="ant-upload"><input type="file" id="file" style="display:none"><button id="btn">Yüklə</button></span>
      <input type="file" id="unrelated-far">`;
    const target = byId('btn');
    expect(findFileInputs(target).map((i) => i.id)).toEqual(['file']);

    const done = vi.fn<() => void>();
    const stop = watchCompletion(step, target, done);
    setFiles(byId('file'), 0); // fayl seçilmədi (ləğv edildi)
    await tick();
    expect(done).not.toHaveBeenCalled();
    setFiles(byId('file'), 1);
    await tick();
    expect(done).toHaveBeenCalledTimes(1);
    stop();
  });

  it('guard: proqram tərəfindən input.click() (fayl pəncərəsi) bloklanmır', () => {
    document.body.innerHTML = `
      <span class="ant-upload"><input type="file" id="file"><button id="btn">Yüklə</button></span>`;
    const target = byId('btn');
    const fileClick = vi.fn<() => void>();
    byId('file').addEventListener('click', fileClick);
    target.addEventListener('click', () => byId('file').click());
    const remove = installClickGuard(
      (path) => pathContains(path, target) || extraAllowedElements(step, target).some((el) => pathContains(path, el)),
    );
    target.click();
    expect(fileClick).toHaveBeenCalledTimes(1);
    remove();
  });
});
