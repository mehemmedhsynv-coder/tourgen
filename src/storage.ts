/** Aktiv flow: sessionStorage (tab bağlananda silinir). */
const RUN_KEY = 'tourgen:run';
/** Panel vəziyyəti: localStorage (tablar arası qalır). */
const PANEL_KEY = 'tourgen:panel';

export interface StoredRun {
  flowId: string;
  stepIndex: number;
  /** startPage-ə yönləndirmə gözlənilir. */
  redirecting: boolean;
}

export interface StoredPanel {
  collapsed: boolean;
  selectedId: string | null;
  /** Sürüşdürülmüş mövqe (px). null – küncdə. */
  x: number | null;
  y: number | null;
}

export const defaultPanel: StoredPanel = { collapsed: false, selectedId: null, x: null, y: null };

function storage(kind: 'session' | 'local'): Storage | null {
  try {
    return kind === 'session' ? window.sessionStorage : window.localStorage;
  } catch {
    return null; // məxfi rejim, iframe sandbox və s.
  }
}

function read(kind: 'session' | 'local', key: string): unknown {
  try {
    const raw = storage(kind)?.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function write(kind: 'session' | 'local', key: string, value: unknown): void {
  try {
    const s = storage(kind);
    if (!s) return;
    if (value === null) s.removeItem(key);
    else s.setItem(key, JSON.stringify(value));
  } catch {
    /* kvota və s. – sakitcə keç */
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

const finiteOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function loadRun(): StoredRun | null {
  const v = read('session', RUN_KEY);
  if (!isRecord(v) || typeof v['flowId'] !== 'string' || typeof v['stepIndex'] !== 'number') return null;
  return { flowId: v['flowId'], stepIndex: v['stepIndex'], redirecting: v['redirecting'] === true };
}

export function saveRun(run: StoredRun | null): void {
  write('session', RUN_KEY, run);
}

export function loadPanel(): StoredPanel {
  const v = read('local', PANEL_KEY);
  if (!isRecord(v)) return defaultPanel;
  return {
    collapsed: v['collapsed'] === true,
    selectedId: typeof v['selectedId'] === 'string' ? v['selectedId'] : null,
    x: finiteOrNull(v['x']),
    y: finiteOrNull(v['y']),
  };
}

export function savePanel(panel: StoredPanel): void {
  write('local', PANEL_KEY, panel);
}
