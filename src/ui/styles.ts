/**
 * Shadow root daxilində yüklənən CSS. Host səhifənin stilləri bura keçmir,
 * buradakı stillər də host-a təsir etmir. `:host { all: initial }` irsi
 * xüsusiyyətləri (font, rəng, line-height) sıfırlayır.
 */
export const styles = /* css */ `
:host {
  all: initial;
  position: fixed;
  inset: 0;
  pointer-events: none;
  --tg-accent: #2563eb;
  --tg-accent-hover: #1d4ed8;
  --tg-text: #0f172a;
  --tg-muted: #64748b;
  --tg-border: #e2e8f0;
  --tg-bg: #ffffff;
  --tg-warn: #b45309;
  --tg-warn-bg: #fffbeb;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  font-size: 14px;
  line-height: 1.45;
  color: var(--tg-text);
}
*, *::before, *::after { box-sizing: border-box; }

.tg-overlay {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
}
.tg-dim { fill: rgba(15, 23, 42, 0.58); }
.tg-ring {
  fill: none;
  stroke: var(--tg-accent);
  stroke-width: 2;
  animation: tg-pulse 1.6s ease-in-out infinite;
}
@keyframes tg-pulse {
  0%, 100% { stroke-opacity: 1; }
  50% { stroke-opacity: 0.35; }
}

.tg-tooltip {
  position: fixed;
  top: 0;
  left: 0;
  width: max-content;
  max-width: min(340px, calc(100vw - 16px));
  padding: 12px 14px;
  background: var(--tg-bg);
  border: 1px solid var(--tg-border);
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.22);
  pointer-events: auto;
}
.tg-tooltip[data-centered] {
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}
.tg-tooltip[data-warn] { border-color: #fcd34d; background: var(--tg-warn-bg); }
.tg-tooltip-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 4px;
}
.tg-title { font-weight: 600; }
.tg-counter {
  flex: none;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--tg-muted);
}
.tg-text { margin: 0; white-space: pre-line; }
.tg-hint { margin: 6px 0 0; font-size: 12px; color: var(--tg-muted); }
.tg-warn-title { font-weight: 600; color: var(--tg-warn); }
.tg-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; }

.tg-btn {
  appearance: none;
  font: inherit;
  font-size: 13px;
  line-height: 1;
  padding: 7px 12px;
  border-radius: 6px;
  border: 1px solid var(--tg-border);
  background: var(--tg-bg);
  color: var(--tg-text);
  cursor: pointer;
}
.tg-btn:hover:not(:disabled) { border-color: var(--tg-accent); color: var(--tg-accent); }
.tg-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.tg-btn:focus-visible { outline: 2px solid var(--tg-accent); outline-offset: 1px; }
.tg-btn-primary { background: var(--tg-accent); border-color: var(--tg-accent); color: #fff; }
.tg-btn-primary:hover:not(:disabled) { background: var(--tg-accent-hover); color: #fff; }
.tg-btn-ghost { border-color: transparent; background: transparent; padding: 4px 6px; }

.tg-panel {
  position: fixed;
  width: 280px;
  background: var(--tg-bg);
  border: 1px solid var(--tg-border);
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.18);
  pointer-events: auto;
  overflow: hidden;
}
.tg-panel[data-collapsed] { width: auto; }
.tg-panel[data-position="bottom-right"] { right: 16px; bottom: 16px; }
.tg-panel[data-position="bottom-left"] { left: 16px; bottom: 16px; }
.tg-panel[data-position="top-right"] { right: 16px; top: 16px; }
.tg-panel[data-position="top-left"] { left: 16px; top: 16px; }
.tg-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 8px 8px 12px;
  border-bottom: 1px solid var(--tg-border);
  font-weight: 600;
  cursor: grab;
  user-select: none;
  touch-action: none;
}
.tg-panel-head:active { cursor: grabbing; }
.tg-panel[data-collapsed] .tg-panel-head { border-bottom: 0; }
.tg-panel-body { padding: 12px; display: grid; gap: 10px; }
.tg-label { display: grid; gap: 4px; font-size: 12px; color: var(--tg-muted); }
.tg-select {
  font: inherit;
  font-size: 14px;
  color: var(--tg-text);
  width: 100%;
  padding: 6px 8px;
  border: 1px solid var(--tg-border);
  border-radius: 6px;
  background: var(--tg-bg);
}
.tg-desc { margin: 0; font-size: 12px; color: var(--tg-muted); }
.tg-run-name { font-weight: 600; }
.tg-row { display: flex; gap: 6px; flex-wrap: wrap; }
.tg-row > .tg-btn { flex: 1 1 auto; }
.tg-done { color: #15803d; font-weight: 600; }
`;
