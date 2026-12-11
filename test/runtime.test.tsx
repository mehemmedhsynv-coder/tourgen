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
    id: 'create',
    name: 'Yeni qeyd',
    description: 'Yeni qeyd yaratmaq',
    steps: [
      { action: 'click', target: "[data-tour='open']", text: 'Formu açın' },
      { action: 'click', target: "[data-tour='save']", text: 'Yadda saxlayın' },
      { action: 'info', text: 'Hazırdır' },
    ],
  },
];

let root: Root;
let app: HTMLElement;
let saveSpy: Mock<() => void>;
let otherSpy: Mock<() => void>;

function shadow(): ShadowRoot {
  const host = document.querySelector('[data-tourgen]');
  if (!host?.shadowRoot) throw new Error('tourgen host tapılmadı');
  return host.shadowRoot;
}
function q(sel: string): Element | null {
  return shadow().querySelector(sel);
}
function buttonByText(text: string): HTMLButtonElement {
  const btn = Array.from(shadow().querySelectorAll('button')).find((b) => b.textContent === text);
  if (!btn) throw new Error(`"${text}" düyməsi yoxdur`);
  return btn;
}
async function click(el: Element): Promise<void> {
  await act(async () => {
    (el as HTMLElement).click();
    await new Promise((r) => setTimeout(r, 20));
  });
}
async function until(check: () => boolean): Promise<void> {
  await vi.waitFor(
    async () => {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 10));
      });
      if (!check()) throw new Error('hələ yox');
    },
    { timeout: 2000 },
  );
}

beforeEach(async () => {
  sessionStorage.clear();
  localStorage.clear();
  saveSpy = vi.fn<() => void>();
  otherSpy = vi.fn<() => void>();
  document.body.innerHTML = `
    <div id="app">
      <button data-tour="open">Aç</button>
      <button id="other">Başqa</button>
    </div>`;
  app = document.getElementById('app') as HTMLElement;
  app.querySelector('[data-tour="open"]')?.addEventListener('click', () => {
    // "modal" body-yə portal kimi əlavə olunur (antd kimi)
    setTimeout(() => {
      const modal = document.createElement('div');
      modal.className = 'ant-modal';
      modal.innerHTML = `<button data-tour="save">Saxla</button>`;
      modal.querySelector('button')?.addEventListener('click', saveSpy);
      document.body.append(modal);
    }, 50);
  });
  document.getElementById('other')?.addEventListener('click', otherSpy);

  root = createRoot(document.createElement('div'));
  await act(async () => {
    root.render(<TourGen flows={flows} enabled />);
  });
  await until(() => document.querySelector('[data-tourgen]')?.shadowRoot?.querySelector('[data-tg-panel]') != null);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
});

describe('<TourGen> – tək səhifədə click flow-u', () => {
  it('enabled=false olanda heç nə render etmir', async () => {
    await act(async () => root.render(<TourGen flows={flows} enabled={false} />));
    expect(document.querySelector('[data-tourgen]')).toBeNull();
  });

  it('panel flow-ları göstərir', () => {
    const options = Array.from(shadow().querySelectorAll('option')).map((o) => o.textContent);
    expect(options).toEqual(['Yeni qeyd']);
    expect(shadow().textContent).toContain('Yeni qeyd yaratmaq');
  });

  it('flow-u əvvəldən sona keçir, kənar klikləri bloklayır', async () => {
    await click(buttonByText('İcra et'));
    await until(() => q('[data-tg-tooltip]')?.textContent?.includes('Formu açın') === true);
    expect(q('[data-tg-overlay]')).not.toBeNull();
    expect(q('[data-tg-ring]')).not.toBeNull();
    expect(q('[data-tg-counter]')?.textContent).toBe('1/3');

    // qaranlıq hissəyə klik bloklanır
    await click(document.getElementById('other') as HTMLElement);
    expect(otherSpy).not.toHaveBeenCalled();

    // düzgün hərəkət → növbəti addım (portal-dakı element)
    await click(app.querySelector('[data-tour="open"]') as HTMLElement);
    await until(() => q('[data-tg-tooltip]')?.textContent?.includes('Yadda saxlayın') === true);
    expect(q('[data-tg-counter]')?.textContent).toBe('2/3');

    await click(document.querySelector('[data-tour="save"]') as HTMLElement);
    expect(saveSpy).toHaveBeenCalledTimes(1);
    await until(() => q('[data-tg-tooltip]')?.textContent?.includes('Hazırdır') === true);

    // info addımı "Növbəti" ilə keçir → tamamlandı, overlay yox olur
    await click(buttonByText('Növbəti'));
    await until(() => shadow().textContent?.includes('Flow tamamlandı') === true);
    expect(q('[data-tg-overlay]')).toBeNull();

    // bitəndən sonra kliklər yenə işləyir
    await click(document.getElementById('other') as HTMLElement);
    expect(otherSpy).toHaveBeenCalledTimes(1);
  });

  it('Dayandır overlay-i bağlayır və klikləri azad edir', async () => {
    await click(buttonByText('İcra et'));
    await until(() => q('[data-tg-overlay]') !== null);
    await click(buttonByText('Dayandır'));
    expect(q('[data-tg-overlay]')).toBeNull();
    await click(document.getElementById('other') as HTMLElement);
    expect(otherSpy).toHaveBeenCalledTimes(1);
  });

  it('element tapılmayanda xəbərdarlıq və "Keç" göstərir', async () => {
    await act(async () =>
      root.render(
        <TourGen
          enabled
          timeoutMs={150}
          flows={[
            {
              id: 'm',
              name: 'Yoxdur',
              steps: [
                { action: 'click', target: '#missing', text: 'Bunu basın' },
                { action: 'info', text: 'İkinci' },
              ],
            },
          ]}
        />,
      ),
    );
    await click(buttonByText('İcra et'));
    await until(() => shadow().textContent?.includes('Element tapılmadı') === true);
    await click(buttonByText('Keç'));
    await until(() => q('[data-tg-tooltip]')?.textContent?.includes('İkinci') === true);
  });

  it('klik hədəfi DOM-dan silsə də (modal bağlanır) növbəti addıma keçir', async () => {
    await act(async () =>
      root.render(
        <TourGen
          enabled
          flows={[
            {
              id: 'close',
              name: 'Bağla',
              steps: [
                { action: 'click', target: '#closer', text: 'Bağlayın' },
                { action: 'info', text: 'Bağlandı' },
              ],
            },
          ]}
        />,
      ),
    );
    const modal = document.createElement('div');
    modal.innerHTML = '<button id="closer">X</button>';
    document.body.append(modal);
    modal.querySelector('button')?.addEventListener('click', () => modal.remove());

    await click(buttonByText('İcra et'));
    await until(() => q('[data-tg-tooltip]')?.textContent?.includes('Bağlayın') === true);
    await click(document.getElementById('closer') as HTMLElement);
    await until(() => q('[data-tg-tooltip]')?.textContent?.includes('Bağlandı') === true);
  });

  it('səhv flow-u konsola yazır, düzgünləri göstərir', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await act(async () =>
      root.render(<TourGen enabled flows={[{ id: 'bad', name: 'Səhv', steps: [{ action: 'click', text: 'x' }] }, ...flows]} />),
    );
    expect(spy).toHaveBeenCalledWith(expect.stringContaining('[tourgen] flows[0] ("bad") steps[0].target'));
    const options = Array.from(shadow().querySelectorAll('option')).map((o) => o.textContent);
    expect(options).toEqual(['Yeni qeyd']);
    spy.mockRestore();
  });
});
