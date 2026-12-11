/**
 * Səhifə yolu ilə pattern-i müqayisə edir (DOM-dan asılı deyil).
 *
 * Pattern sintaksisi (Next.js və React Router üslubu):
 *   /users/[id]          – bir seqment
 *   /users/:id           – bir seqment
 *   /docs/[...slug]      – bir və ya daha çox seqment
 *   /docs/[[...slug]]    – sıfır və ya daha çox seqment
 *   /docs/*              – bir və ya daha çox seqment
 * Query (?a=1) və hash (#x) nəzərə alınmır, sondakı "/" fərq etmir.
 */

const ONE = /^(\[[^\].]+\]|:[\w-]+)$/;
const REST = /^(\[\.\.\.[^\]]+\]|\*)$/;
const OPTIONAL_REST = /^\[\[\.\.\.[^\]]+\]\]$/;

export function normalizePath(path: string): string {
  const clean = path.split(/[?#]/)[0] ?? '';
  const collapsed = clean.replace(/\/{2,}/g, '/');
  const trimmed = collapsed.length > 1 ? collapsed.replace(/\/$/, '') : collapsed;
  return trimmed || '/';
}

function segments(path: string): string[] {
  return normalizePath(path)
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
}

/** Pattern-də dinamik seqment varmı (ora birbaşa yönləndirmək mümkün deyil). */
export function isDynamicPage(pattern: string): boolean {
  return segments(pattern).some((s) => ONE.test(s) || REST.test(s) || OPTIONAL_REST.test(s));
}

export function matchPage(pattern: string, pathname: string): boolean {
  const pat = segments(pattern);
  const path = segments(pathname);
  for (let i = 0; i < pat.length; i += 1) {
    const seg = pat[i] as string;
    if (OPTIONAL_REST.test(seg)) return true;
    if (REST.test(seg)) return path.length > i;
    const actual = path[i];
    if (actual === undefined) return false;
    if (ONE.test(seg)) continue;
    if (seg !== actual) return false;
  }
  return pat.length === path.length;
}
