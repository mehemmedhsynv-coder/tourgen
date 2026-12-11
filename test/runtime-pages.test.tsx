// @vitest-environment happy-dom
// @vitest-environment-options {"url":"http://localhost/"}
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { TourGenRouter } from '../src/router';
import { TourGen } from '../src/TourGen';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/** Kiçik SPA: yol dəyişəndə #app-in məzmunu dəyişir (Next.js kimi, səhifə yenilənmir). */
const pages: Record<string, string> = {
  '/': `<a data-tour="nav-list" href="/list">Siyahı</a>`,
  '/list': `<button data-tour="open" data-href="/detail/5">Aç</button>`,
  '/detail/5': `<button data-tour="save">Saxla</button>`,
  '/done': `<p>Nəticə</p>`,
};

function renderPage(): void {
  const app = document.getElementById('app');
  if (app) app.innerHTML = pages[location.pathname] ?? '<p>404</p>';
}

const flows = [
  {
    id: 'edit',
    name: 'Redaktə',
    startPage: '/list',
    steps: [
      { action: 'click', target: "[data-tour='open']", text: 'Detala keçin' },
      { action: 'navigate', page: '/detail/[id]', text: 'Detal açılır' },
      { action: 'click', target: "[data-tour='save']", text: 'Saxlayın' },
      { action: 'navigate', page: '/done', text: 'Nəticə səhifəsinə keçin' },
      { action: 'info', text: 'Bitdi' },
    ],
  },
  {
    id: 'menu',
    name: 'Menyu',
    steps: [
      { action: 'navigate', page: '/list', target: "[data-tour='nav-list']", text: 'Siyahını açın' },
      { action: 'info', text: 'Siyahıdasınız' },
    ],
  },
];

let root: Root;
let push: Mock<(path: string) => void>;
let router: TourGenRouter;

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
async function mount(): Promise<void> {
  root = createRoot(document.createElement('div'));
  await act(async () => root.render(<TourGen flows={flows} enabled router={router} />));
  await until(() => document.querySelector('[data-tourgen]')?.shadowRoot?.querySelector('[data-tg-panel]') != null);
}
async function selectFlow(id: string): Promise<void> {
  await act$(() => {
    const select = shadow().querySelector('select') as HTMLSelectElement;
    select.value = id;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

beforeEach(async () => {
  sessionStorage.clear();
  localStorage.clear();
  history.replaceState(null, '', '/');
  document.body.innerHTML = `<div id="app"></div>`;
  renderPage();

  push = vi.fn((path: string) => {
    history.pushState(null, '', path);
    renderPage();
  });
  router = { push };

  // Next Link / router.push kimi: klik SPA keçidi edir
  document.getElementById('app')?.addEventListener('click', (e) => {
    const el = (e.target as Element).closest('a[href], [data-href]');
    if (!el) return;
    e.preventDefault();
    router.push(el.getAttribute('href') ?? el.getAttribute('data-href') ?? '/');
  });

  await mount();
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
});

describe('<TourGen> – səhifələr arası flow', () => {
  it('startPage-ə yönləndirir, səhifələr arası keçir, hədəfsiz navigate-də "Keçid et" göstərir', async () => {
    await act$(() => buttonByText('İcra et').click());
    expect(push).toHaveBeenCalledWith('/list');
    await until(() => tooltipText().includes('Detala keçin'));

    // klik başqa səhifəni açır → navigate addımı (/detail/[id]) özü keçir
    await act$(() => (document.querySelector('[data-tour="open"]') as HTMLElement).click());
    await until(() => tooltipText().includes('Saxlayın'));
    expect(location.pathname).toBe('/detail/5');
    expect(q('[data-tg-counter]')?.textContent).toBe('3/5');

    await act$(() => (document.querySelector('[data-tour="save"]') as HTMLElement).click());
    await until(() => tooltipText().includes('Nəticə səhifəsinə keçin'));
    // hədəfsiz navigate: qaranlıq/bloklama yoxdur, "Keçid et" var
    expect(q('[data-tg-overlay]')).toBeNull();
    await act$(() => buttonByText('Keçid et').click());
    expect(push).toHaveBeenLastCalledWith('/done');
    await until(() => tooltipText().includes('Bitdi'));
  });

  it('səhifə yenilənəndən (remount) sonra eyni addımdan davam edir', async () => {
    await act$(() => buttonByText('İcra et').click());
    await until(() => tooltipText().includes('Detala keçin'));
    await act$(() => (document.querySelector('[data-tour="open"]') as HTMLElement).click());
    await until(() => tooltipText().includes('Saxlayın'));
    expect(JSON.parse(sessionStorage.getItem('tourgen:run') ?? 'null')).toEqual({
      flowId: 'edit',
      stepIndex: 2,
      redirecting: false,
    });

    // "yeniləmə": komponent tamamilə silinir və yenidən qurulur
    await act(async () => root.unmount());
    expect(document.querySelector('[data-tourgen]')).toBeNull();
    await mount();
    await until(() => tooltipText().includes('Saxlayın'));
    expect(q('[data-tg-counter]')?.textContent).toBe('3/5');
  });

  it('Dayandır sessionStorage-ı təmizləyir', async () => {
    await act$(() => buttonByText('İcra et').click());
    await until(() => tooltipText().includes('Detala keçin'));
    expect(sessionStorage.getItem('tourgen:run')).not.toBeNull();
    await act$(() => buttonByText('Dayandır').click());
    expect(sessionStorage.getItem('tourgen:run')).toBeNull();
  });

  it('hədəfli navigate: linkə klik route-u dəyişir və addım keçir', async () => {
    await selectFlow('menu');
    await act$(() => buttonByText('İcra et').click());
    expect(push).not.toHaveBeenCalled(); // startPage yoxdur
    await until(() => tooltipText().includes('Siyahını açın'));
    expect(q('[data-tg-overlay]')).not.toBeNull();
    await act$(() => (document.querySelector('[data-tour="nav-list"]') as HTMLElement).click());
    await until(() => tooltipText().includes('Siyahıdasınız'));
    expect(location.pathname).toBe('/list');
  });

  it('artıq startPage-dədirsə yönləndirmir', async () => {
    await act$(() => {
      history.pushState(null, '', '/list');
      renderPage();
    });
    await act$(() => buttonByText('İcra et').click());
    expect(push).not.toHaveBeenCalled();
    await until(() => tooltipText().includes('Detala keçin'));
  });

  it('panel vəziyyəti (gizli, seçilmiş flow) yadda qalır', async () => {
    await selectFlow('menu');
    await act$(() => buttonByText('Gizlət').click());
    expect(JSON.parse(localStorage.getItem('tourgen:panel') ?? '{}')).toMatchObject({
      collapsed: true,
      selectedId: 'menu',
    });
    await act(async () => root.unmount());
    await mount();
    expect(shadow().querySelector('select')).toBeNull(); // gizlidir
    await act$(() => buttonByText('Aç').click());
    expect((shadow().querySelector('select') as HTMLSelectElement).value).toBe('menu');
  });
});
