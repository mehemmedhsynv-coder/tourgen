// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchCompletion } from '../src/dom/complete';
import { findTarget, waitForTarget } from '../src/dom/find';
import { installClickGuard, pathContains } from '../src/dom/guard';

afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('findTarget', () => {
  it('nth-ə görə görünən elementi seçir, gizliləri saymır', () => {
    document.body.innerHTML = `
      <button data-tour="row" id="r0" style="display:none">0</button>
      <button data-tour="row" id="r1">1</button>
      <button data-tour="row" id="r2">2</button>`;
    expect(findTarget("[data-tour='row']")?.id).toBe('r1');
    expect(findTarget("[data-tour='row']", 1)?.id).toBe('r2');
    expect(findTarget("[data-tour='row']", 2)).toBeNull();
  });

  it('visibility:hidden elementi saymır', () => {
    document.body.innerHTML = `<button id="a" style="visibility:hidden">a</button>`;
    expect(findTarget('#a')).toBeNull();
  });

  it('səhv selector-da exception atmır', () => {
    expect(findTarget("[data-tour='x'")).toBeNull();
  });

  it('body-yə render olunan portal-ı (antd modal) tapır', () => {
    document.body.innerHTML = `<div id="app"></div>
      <div class="ant-modal-root"><div class="ant-modal"><button data-tour="confirm">OK</button></div></div>`;
    expect(findTarget(".ant-modal [data-tour='confirm']")?.textContent).toBe('OK');
  });
});

describe('waitForTarget', () => {
  it('sonradan əlavə olunan elementi gözləyir', async () => {
    const promise = waitForTarget('#late', 0, { timeoutMs: 2000 });
    setTimeout(() => {
      const el = document.createElement('div');
      el.id = 'late';
      document.body.append(el);
    }, 30);
    expect((await promise)?.id).toBe('late');
  });

  it('vaxt bitəndə null qaytarır', async () => {
    const started = Date.now();
    expect(await waitForTarget('#never', 0, { timeoutMs: 120 })).toBeNull();
    expect(Date.now() - started).toBeGreaterThanOrEqual(100);
  });

  it('abort olunanda dərhal dayanır', async () => {
    const ac = new AbortController();
    const promise = waitForTarget('#never', 0, { timeoutMs: 5000, signal: ac.signal });
    ac.abort();
    expect(await promise).toBeNull();
  });
});

describe('installClickGuard', () => {
  it('icazəsiz elementə klik host handler-inə çatmır, icazəliyə çatır', () => {
    document.body.innerHTML = `<button id="ok">ok</button><button id="no">no</button>`;
    const ok = document.getElementById('ok') as HTMLButtonElement;
    const no = document.getElementById('no') as HTMLButtonElement;
    const okSpy = vi.fn();
    const noSpy = vi.fn();
    ok.addEventListener('click', okSpy);
    no.addEventListener('click', noSpy);

    const remove = installClickGuard((path) => pathContains(path, ok));
    ok.click();
    no.click();
    expect(okSpy).toHaveBeenCalledTimes(1);
    expect(noSpy).not.toHaveBeenCalled();

    remove();
    no.click();
    expect(noSpy).toHaveBeenCalledTimes(1);
  });

  it('hədəfin içindəki uşağa klik də icazəlidir', () => {
    document.body.innerHTML = `<button id="t"><span id="icon">+</span></button>`;
    const t = document.getElementById('t') as HTMLElement;
    const spy = vi.fn();
    t.addEventListener('click', spy);
    const remove = installClickGuard((path) => pathContains(path, t));
    (document.getElementById('icon') as HTMLElement).click();
    expect(spy).toHaveBeenCalledTimes(1);
    remove();
  });

  it('qaranlıq sahədə touchstart tətbiqə çatmır, amma scroll-u bloklamır', () => {
    document.body.innerHTML = `<div id="bg">bg</div><button id="t">t</button>`;
    const bg = document.getElementById('bg') as HTMLElement;
    const t = document.getElementById('t') as HTMLElement;
    const spy = vi.fn();
    bg.addEventListener('touchstart', spy);
    const remove = installClickGuard((path) => pathContains(path, t));

    const touch = new Event('touchstart', { bubbles: true, cancelable: true });
    bg.dispatchEvent(touch);
    expect(spy).not.toHaveBeenCalled();
    expect(touch.defaultPrevented).toBe(false);

    const end = new Event('touchend', { bubbles: true, cancelable: true });
    bg.dispatchEvent(end);
    expect(end.defaultPrevented).toBe(true);
    remove();
  });
});

describe('watchCompletion (click)', () => {
  it('hədəfə klikdən sonra (host handler-dən sonra) onComplete çağırır', async () => {
    document.body.innerHTML = `<button id="t">t</button><button id="o">o</button>`;
    const t = document.getElementById('t') as HTMLElement;
    const order: string[] = [];
    t.addEventListener('click', () => order.push('host'));
    const stop = watchCompletion({ action: 'click', target: '#t', text: 'x' }, t, () => order.push('complete'));

    (document.getElementById('o') as HTMLElement).click();
    t.click();
    t.click(); // ikinci klik təkrar çağırmamalıdır
    await new Promise((r) => setTimeout(r, 0));
    expect(order).toEqual(['host', 'host', 'complete']);
    stop();
  });
});
