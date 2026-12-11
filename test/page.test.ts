// @vitest-environment happy-dom
// @vitest-environment-options {"url":"http://localhost/"}
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isDynamicPage, matchPage, normalizePath } from '../src/page';
import { watchPathname } from '../src/router';
import { validateFlows } from '../src/schema';
import { defaultPanel, loadPanel, loadRun, savePanel, saveRun } from '../src/storage';

describe('matchPage', () => {
  it.each([
    ['/dashboard', '/dashboard', true],
    ['/dashboard', '/dashboard/', true],
    ['/dashboard/', '/dashboard?tab=2#x', true],
    ['/dashboard', '/dashboard/x', false],
    ['/dashboard/x', '/dashboard', false],
    ['/', '/', true],
    ['/', '/a', false],
    ['/users/[id]', '/users/42', true],
    ['/users/:id', '/users/42', true],
    ['/users/[id]', '/users', false],
    ['/users/[id]/edit', '/users/42/edit', true],
    ['/users/[id]/edit', '/users/42/view', false],
    ['/docs/[...slug]', '/docs/a/b', true],
    ['/docs/[...slug]', '/docs', false],
    ['/docs/[[...slug]]', '/docs', true],
    ['/docs/[[...slug]]', '/docs/a/b', true],
    ['/docs/*', '/docs/a', true],
    ['/hərrac', '/h%C9%99rrac', true],
  ])('%s ~ %s → %s', (pattern, path, expected) => {
    expect(matchPage(pattern, path)).toBe(expected);
  });

  it('normalizePath və isDynamicPage', () => {
    expect(normalizePath('//a///b/?x=1')).toBe('/a/b');
    expect(normalizePath('')).toBe('/');
    expect(isDynamicPage('/users/[id]')).toBe(true);
    expect(isDynamicPage('/users/:id')).toBe(true);
    expect(isDynamicPage('/users')).toBe(false);
  });

  it('startPage dinamik ola bilməz (ora yönləndirmək mümkün deyil)', () => {
    const { errors } = validateFlows([
      { id: 'a', name: 'A', startPage: '/users/[id]', steps: [{ action: 'info', text: 'x' }] },
    ]);
    expect(errors[0]?.path).toBe('startPage');
  });
});

describe('storage', () => {
  afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('run-u sessionStorage-da saxlayır və silir', () => {
    expect(loadRun()).toBeNull();
    saveRun({ flowId: 'f', stepIndex: 2, redirecting: false });
    expect(loadRun()).toEqual({ flowId: 'f', stepIndex: 2, redirecting: false });
    saveRun(null);
    expect(loadRun()).toBeNull();
  });

  it('korlanmış dəyərlərdə default qaytarır', () => {
    sessionStorage.setItem('tourgen:run', '{bad json');
    expect(loadRun()).toBeNull();
    sessionStorage.setItem('tourgen:run', JSON.stringify({ flowId: 1 }));
    expect(loadRun()).toBeNull();
    localStorage.setItem('tourgen:panel', JSON.stringify({ collapsed: 'yes', x: 'a', y: 5 }));
    expect(loadPanel()).toEqual({ collapsed: false, selectedId: null, x: null, y: 5 });
  });

  it('panel vəziyyətini localStorage-da saxlayır', () => {
    expect(loadPanel()).toEqual(defaultPanel);
    savePanel({ collapsed: true, selectedId: 'f', x: 10, y: 20 });
    expect(loadPanel()).toEqual({ collapsed: true, selectedId: 'f', x: 10, y: 20 });
  });
});

describe('watchPathname', () => {
  afterEach(() => history.replaceState(null, '', '/'));

  it('pushState, replaceState və popstate-i görür; bağlananda history-ni bərpa edir', async () => {
    const originalPush = history.pushState;
    const seen = vi.fn<(path: string) => void>();
    const stop = watchPathname(() => location.pathname, seen, 10_000);
    expect(seen).toHaveBeenLastCalledWith('/');
    expect(history.pushState).not.toBe(originalPush);

    history.pushState(null, '', '/a');
    await vi.waitFor(() => expect(seen).toHaveBeenLastCalledWith('/a'));
    history.replaceState(null, '', '/b');
    await vi.waitFor(() => expect(seen).toHaveBeenLastCalledWith('/b'));

    stop();
    expect(history.pushState).toBe(originalPush);
  });

  it('bir neçə abunəçi: sonuncu gedəndə bərpa olunur', () => {
    const originalPush = history.pushState;
    const a = watchPathname(() => location.pathname, () => undefined);
    const b = watchPathname(() => location.pathname, () => undefined);
    a();
    expect(history.pushState).not.toBe(originalPush);
    b();
    expect(history.pushState).toBe(originalPush);
  });
});
