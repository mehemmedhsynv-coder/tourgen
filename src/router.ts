/**
 * Yönləndirmə üçün router. Next.js App Router-də:
 *
 *     const router = useRouter();
 *     <TourGen flows={flows} router={router} />
 *
 * Default: `window.location.assign` (səhifə tam yenilənir, flow sessionStorage-dan davam edir).
 */
export interface TourGenRouter {
  push: (path: string) => void;
  /** Cari yol. Default: `window.location.pathname`. */
  getPathname?: () => string;
}

export const windowRouter: TourGenRouter = {
  push: (path) => window.location.assign(path),
  getPathname: () => window.location.pathname,
};

export function defaultGetPathname(): string {
  return window.location.pathname;
}

const LOCATION_EVENT = 'tourgen:locationchange';

interface Patched {
  push: History['pushState'];
  replace: History['replaceState'];
  wrappedPush: History['pushState'];
  wrappedReplace: History['replaceState'];
}

let patchCount = 0;
let patched: Patched | null = null;

/**
 * history.pushState/replaceState-i bürüyür ki, SPA keçidlərini (Next Link, router.push)
 * dərhal görək. Hadisə asinxron göndərilir: Next router pushState-i öz effektinin
 * içində çağırır, orada sinxron state yeniləməsi xəbərdarlıq yaradardı.
 * Son abunəçi gedəndə orijinallar bərpa olunur (başqası üstündən yazmayıbsa).
 */
function patchHistory(): () => void {
  if (patchCount === 0) {
    const push = history.pushState;
    const replace = history.replaceState;
    const notify = (): void => {
      setTimeout(() => window.dispatchEvent(new Event(LOCATION_EVENT)), 0);
    };
    const wrappedPush: History['pushState'] = function (this: History, data, unused, url) {
      push.call(this, data, unused, url);
      notify();
    };
    const wrappedReplace: History['replaceState'] = function (this: History, data, unused, url) {
      replace.call(this, data, unused, url);
      notify();
    };
    history.pushState = wrappedPush;
    history.replaceState = wrappedReplace;
    patched = { push, replace, wrappedPush, wrappedReplace };
  }
  patchCount += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    patchCount -= 1;
    if (patchCount === 0 && patched) {
      if (history.pushState === patched.wrappedPush) history.pushState = patched.push;
      if (history.replaceState === patched.wrappedReplace) history.replaceState = patched.replace;
      patched = null;
    }
  };
}

/**
 * Yol dəyişikliyini izləyir: pushState/replaceState, popstate və ehtiyat üçün interval.
 * `onChange` başlanğıcda bir dəfə və hər dəyişiklikdə çağırılır.
 */
export function watchPathname(
  getPathname: () => string,
  onChange: (pathname: string) => void,
  pollMs = 300,
): () => void {
  let last: string | null = null;
  const check = (): void => {
    const current = getPathname();
    if (current !== last) {
      last = current;
      onChange(current);
    }
  };

  const unpatch = patchHistory();
  window.addEventListener('popstate', check);
  window.addEventListener(LOCATION_EVENT, check);
  const timer = setInterval(check, pollMs);
  check();

  return () => {
    unpatch();
    window.removeEventListener('popstate', check);
    window.removeEventListener(LOCATION_EVENT, check);
    clearInterval(timer);
  };
}
