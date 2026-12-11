import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { RunState } from '../engine/machine';
import type { Flow } from '../schema';
import { loadPanel, savePanel, type StoredPanel } from '../storage';
import { formatText, type TourGenTexts } from '../texts';

export type PanelPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export interface PanelProps {
  flows: readonly Flow[];
  state: RunState;
  texts: TourGenTexts;
  position: PanelPosition;
  onRun: (flowId: string) => void;
  onPrev: () => void;
  onSkip: () => void;
  onStop: () => void;
}

const MARGIN = 8;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function clampTo(x: number, y: number, size: { width: number; height: number }): { x: number; y: number } {
  return {
    x: clamp(x, MARGIN, window.innerWidth - size.width - MARGIN),
    y: clamp(y, MARGIN, window.innerHeight - size.height - MARGIN),
  };
}

export function Panel({ flows, state, texts, position, onRun, onPrev, onSkip, onStop }: PanelProps) {
  const [panel, setPanel] = useState<StoredPanel>(loadPanel);
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{ dx: number; dy: number; id: number } | null>(null);

  useEffect(() => savePanel(panel), [panel]);

  // Pəncərə kiçiləndə panel ekrandan çıxmasın.
  useEffect(() => {
    const onResize = (): void => {
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      setPanel((p) => (p.x === null || p.y === null ? p : { ...p, ...clampTo(p.x, p.y, rect) }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const selected = flows.find((f) => f.id === panel.selectedId) ?? flows[0];
  const runningFlow = state.flowId ? flows.find((f) => f.id === state.flowId) : undefined;
  const inFlow = state.status !== 'idle' && state.status !== 'finished' && runningFlow !== undefined;

  // Sürüşdürmə: başlıqdan tutub aparmaq. Mövqe ekrandan çıxmasın deyə sıxılır.
  const onPointerDown = (e: ReactPointerEvent<HTMLElement>): void => {
    if (e.button !== 0 || (e.target as Element).closest('button')) return;
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    drag.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLElement>): void => {
    const d = drag.current;
    const rect = ref.current?.getBoundingClientRect();
    if (!d || d.id !== e.pointerId || !rect) return;
    const pos = clampTo(e.clientX - d.dx, e.clientY - d.dy, rect);
    setPanel((p) => ({ ...p, ...pos }));
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLElement>): void => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const style =
    panel.x !== null && panel.y !== null
      ? { left: panel.x, top: panel.y, right: 'auto', bottom: 'auto' }
      : undefined;

  return (
    <section
      ref={ref}
      className="tg-panel"
      data-tg-panel=""
      data-position={position}
      data-collapsed={panel.collapsed ? '' : undefined}
      style={style}
    >
      <header
        className="tg-panel-head"
        title={texts.dragHint}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => setPanel((p) => ({ ...p, x: null, y: null }))}
      >
        <span>{texts.panelTitle}</span>
        <button
          type="button"
          className="tg-btn tg-btn-ghost"
          aria-expanded={!panel.collapsed}
          onClick={() => setPanel((p) => ({ ...p, collapsed: !p.collapsed }))}
        >
          {panel.collapsed ? texts.expand : texts.collapse}
        </button>
      </header>

      {!panel.collapsed && (
        <div className="tg-panel-body">
          {inFlow ? (
            <>
              <div>
                <div className="tg-run-name">{runningFlow.name}</div>
                {state.status === 'redirecting' ? (
                  <div className="tg-desc">{formatText(texts.redirecting, { page: runningFlow.startPage ?? '' })}</div>
                ) : (
                  <div className="tg-counter" data-tg-panel-counter="">
                    {formatText(texts.stepCounter, {
                      current: state.stepIndex + 1,
                      total: runningFlow.steps.length,
                    })}
                  </div>
                )}
              </div>
              <div className="tg-row">
                <button
                  type="button"
                  className="tg-btn"
                  disabled={state.stepIndex === 0 || state.status === 'redirecting'}
                  onClick={onPrev}
                >
                  {texts.prev}
                </button>
                <button type="button" className="tg-btn" onClick={onSkip}>
                  {texts.skip}
                </button>
                <button type="button" className="tg-btn" onClick={onStop}>
                  {texts.stop}
                </button>
              </div>
            </>
          ) : (
            <>
              {state.status === 'finished' && <div className="tg-done">{texts.finished}</div>}
              {flows.length === 0 ? (
                <p className="tg-desc">{texts.noFlows}</p>
              ) : (
                <>
                  <label className="tg-label">
                    {texts.selectLabel}
                    <select
                      className="tg-select"
                      value={selected?.id ?? ''}
                      onChange={(e) => {
                        const selectedId = e.target.value;
                        setPanel((p) => ({ ...p, selectedId }));
                      }}
                    >
                      {flows.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {selected?.description && <p className="tg-desc">{selected.description}</p>}
                  <button
                    type="button"
                    className="tg-btn tg-btn-primary"
                    disabled={!selected}
                    onClick={() => selected && onRun(selected.id)}
                  >
                    {texts.run}
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
