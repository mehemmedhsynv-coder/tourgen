// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { TourGen } from '../src/TourGen';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const flows = [
  {
    id: 'apply',
    name: 'Müraciət',
    steps: [
      { action: 'input', target: "[data-tour='name']", text: 'Adınızı yazın' },
      { action: 'select', target: "[data-tour='city']", text: 'Şəhəri seçin' },
      { action: 'upload', target: "[data-tour='file']", text: 'Sənədi yükləyin' },
      { action: 'click', target: ".ant-modal [data-tour='confirm']", text: 'Təsdiqləyin' },
      { action: 'info', text: 'Hazırdır' },
    ],
  },
];

let root: Root;
let spies: Record<'option' | 'fileClick' | 'other' | 'submit' | 'confirm', Mock<() => void>>;

const byId = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
function shadow(): ShadowRoot {
  const host = document.querySelector('[data-tourgen]');
  if (!host?.shadowRoot) throw new Error('tourgen host tapılmadı');
  return host.shadowRoot;
}
const q = (sel: string): HTMLElement | null => shadow().querySelector<HTMLElement>(sel);
const tooltipText = (): string => q('[data-tg-tooltip]')?.textContent ?? '';
function buttonByText(text: string): HTMLButtonElement {
  const btn = Array.from(shadow().querySelectorAll('button')).find((b) => b.textContent === text);
  if (!btn) throw new Error(`"${text}" düyməsi yoxdur`);
  return btn;
}
async function act$(fn: () => void, wait = 20): Promise<void> {
  await act(async () => {
    fn();
    await new Promise((r) => setTimeout(r, wait));
  });
}
async function until(check: () => boolean): Promise<void> {
  await vi.waitFor(
    async () => {
      await act$(() => undefined, 10);
      if (!check()) throw new Error('hələ yox');
    },
    { timeout: 2000 },
  );
}

beforeEach(async () => {
  sessionStorage.clear();
  localStorage.clear();
  spies = {
    option: vi.fn<() => void>(),
    fileClick: vi.fn<() => void>(),
    other: vi.fn<() => void>(),
    submit: vi.fn<() => void>(),
    confirm: vi.fn<() => void>(),
  };
  document.body.innerHTML = `
    <form id="form">
      <span class="ant-input-affix-wrapper" data-tour="name"><input id="name"></span>
      <div class="ant-select" data-tour="city">
        <input role="combobox" aria-controls="city_list" aria-expanded="false" id="combo">
        <span id="city-value"></span>
      </div>
      <span class="ant-upload"><input type="file" id="file" style="display:none"><button type="button" data-tour="file">Yüklə</button></span>
      <button type="button" id="other">Başqa</button>
    </form>`;

  byId('form').addEventListener('submit', (e) => {
    e.preventDefault();
    spies.submit();
  });
  byId('other').addEventListener('click', spies.other);

  // antd Select: klikdə dropdown body-yə (portal) render olunur
  document.querySelector('[data-tour="city"]')?.addEventListener('click', () => {
    if (document.getElementById('dd')) return;
    byId('combo').setAttribute('aria-expanded', 'true');
    const dd = document.createElement('div');
    dd.innerHTML = `<div class="ant-select-dropdown" id="dd">
      <div role="listbox" id="city_list"></div>
      <div class="ant-select-item-option" id="baku"><div class="ant-select-item-option-content">Bakı</div></div>
    </div>`;
    document.body.append(dd);
    byId('baku').addEventListener('click', () => {
      spies.option();
      byId('city-value').textContent = 'Bakı';
      byId('combo').setAttribute('aria-expanded', 'false');
      dd.remove();
    });
  });

  // antd Upload: düymə gizli input-u proqram tərəfindən "klikləyir", sonra modal açılır
  document.querySelector('[data-tour="file"]')?.addEventListener('click', () => byId('file').click());
  byId('file').addEventListener('click', spies.fileClick);
  byId('file').addEventListener('change', () => {
    const modal = document.createElement('div');
    modal.className = 'ant-modal-root';
    modal.innerHTML = `<div class="ant-modal"><button data-tour="confirm" id="confirm">OK</button></div>`;
    document.body.append(modal);
    byId('confirm').addEventListener('click', spies.confirm);
  });

  root = createRoot(document.createElement('div'));
  await act(async () => root.render(<TourGen flows={flows} enabled />));
  await until(() => document.querySelector('[data-tourgen]')?.shadowRoot?.querySelector('[data-tg-panel]') != null);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
});

describe('<TourGen> – input, select, upload, portal', () => {
  it('bütün addım növlərini ardıcıl keçir', async () => {
    await act$(() => buttonByText('İcra et').click());

    // 1) input: doldurmadan "Təsdiqlə" passivdir, yazmaq özü keçirmir
    await until(() => tooltipText().includes('Adınızı yazın'));
    const confirmBtn = (): HTMLButtonElement => q('[data-tg-confirm]') as HTMLButtonElement;
    expect(confirmBtn().disabled).toBe(true);
    expect(tooltipText()).toContain('Təsdiqlə');

    const name = byId<HTMLInputElement>('name');
    await act$(() => {
      name.value = 'Əli Məmmədov';
      name.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(confirmBtn().disabled).toBe(false);
    expect(tooltipText()).toContain('Adınızı yazın'); // hələ də eyni addım
    await act$(() => confirmBtn().click());

    // 2) select (antd): kənara klik bloklanır, portal-dakı dropdown-a klik keçir
    await until(() => tooltipText().includes('Şəhəri seçin'));
    expect(q('[data-tg-counter]')?.textContent).toBe('2/5');
    await act$(() => byId('other').click());
    expect(spies.other).not.toHaveBeenCalled();

    await act$(() => (document.querySelector('[data-tour="city"]') as HTMLElement).click());
    expect(byId('dd')).not.toBeNull();
    await act$(() => byId('baku').querySelector<HTMLElement>('.ant-select-item-option-content')?.click());
    expect(spies.option).toHaveBeenCalledTimes(1);
    expect(byId('city-value').textContent).toBe('Bakı');

    // 3) upload: düymə proqram tərəfindən input.click() edir – bloklanmamalıdır
    await until(() => tooltipText().includes('Sənədi yükləyin'));
    await act$(() => (document.querySelector('[data-tour="file"]') as HTMLElement).click());
    expect(spies.fileClick).toHaveBeenCalledTimes(1);
    await act$(() => {
      const file = byId<HTMLInputElement>('file');
      Object.defineProperty(file, 'files', { configurable: true, value: [new File(['x'], 'qərar.pdf')] });
      file.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // 4) body-yə render olunan modalda düymə
    await until(() => tooltipText().includes('Təsdiqləyin'));
    await act$(() => byId('confirm').click());
    expect(spies.confirm).toHaveBeenCalledTimes(1);

    await until(() => tooltipText().includes('Hazırdır'));
    expect(spies.submit).not.toHaveBeenCalled();
  });

  it('input addımında Enter təsdiqləyir və formanı göndərmir', async () => {
    await act$(() => buttonByText('İcra et').click());
    await until(() => tooltipText().includes('Adınızı yazın'));
    const name = byId<HTMLInputElement>('name');

    // boş halda Enter heç nə etmir
    await act$(() => name.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));
    expect(tooltipText()).toContain('Adınızı yazın');

    await act$(() => {
      name.value = 'Əli';
      name.dispatchEvent(new Event('input', { bubbles: true }));
      name.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    });
    await until(() => tooltipText().includes('Şəhəri seçin'));
    expect(spies.submit).not.toHaveBeenCalled();
  });

  it('optional addımın elementi yoxdursa, avtomatik keçir', async () => {
    await act(async () =>
      root.render(
        <TourGen
          enabled
          timeoutMs={100}
          flows={[
            {
              id: 'o',
              name: 'Opsional',
              steps: [
                { action: 'click', target: '#yoxdur', text: 'Bəlkə', optional: true },
                { action: 'info', text: 'Sonrakı' },
              ],
            },
          ]}
        />,
      ),
    );
    await act$(() => buttonByText('İcra et').click());
    await until(() => tooltipText().includes('Sonrakı'));
    expect(shadow().textContent).not.toContain('Element tapılmadı');
  });
});
