import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { extraAllowedElements, watchCompletion } from '../dom/complete';
import { watchField } from '../dom/field';
import { scrollIntoViewIfNeeded, waitForStable, waitForTarget } from '../dom/find';
import { installClickGuard, pathContains } from '../dom/guard';
import { findPopups } from '../dom/related';
import { trackElement, type Rect } from '../dom/track';
import { initialRunState, transition, type MachineContext, type RunEvent, type RunState } from '../engine/machine';
import { isDynamicPage, matchPage } from '../page';
import { defaultGetPathname, watchPathname, windowRouter, type TourGenRouter } from '../router';
import { parseFlows, type Flow, type Step } from '../schema';
import { loadRun, saveRun, type StoredRun } from '../storage';
import { defaultTexts, formatText, type TourGenTexts } from '../texts';
import type { TourGenProps } from '../types';
import { Overlay } from '../ui/Overlay';
import { Panel } from '../ui/Panel';
import { Tooltip } from '../ui/Tooltip';
import { useShadowHost } from '../ui/useShadowHost';

const DEFAULT_Z_INDEX = 10000;
const DEFAULT_TIMEOUT_MS = 5000;
const FINISHED_AUTO_CLOSE_MS = 4000;

const stepKey = (s: RunState): string => `${s.flowId ?? ''}#${s.stepIndex}`;

/** Addım tamamlananda saxlanacaq növbəti vəziyyət (sonuncu addımdan sonra – heç nə). */
function nextStored(state: RunState, flow: Flow | undefined): StoredRun | null {
  if (!flow || state.flowId === null || state.stepIndex + 1 >= flow.steps.length) return null;
  return { flowId: state.flowId, stepIndex: state.stepIndex + 1, redirecting: false };
}

export default function TourGenRuntime(props: TourGenProps) {
  const flows = useMemo(() => parseFlows(props.flows), [props.flows]);
  const texts = useMemo<TourGenTexts>(() => ({ ...defaultTexts, ...props.texts }), [props.texts]);
  const timeoutMs = props.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const shadow = useShadowHost(props.zIndex ?? DEFAULT_Z_INDEX);

  // Router hər render-də yeni obyekt ola bilər (useRouter) – ref-də saxlayırıq.
  const routerRef = useRef<TourGenRouter>(props.router ?? windowRouter);
  useLayoutEffect(() => {
    routerRef.current = props.router ?? windowRouter;
  }, [props.router]);
  const getPathname = useCallback(
    (): string => routerRef.current.getPathname?.() ?? defaultGetPathname(),
    [],
  );

  const flowsById = useMemo(() => new Map(flows.map((f) => [f.id, f])), [flows]);
  const ctx = useMemo<MachineContext>(() => ({ getFlow: (id) => flowsById.get(id) }), [flowsById]);
  const reducer = useCallback((s: RunState, e: RunEvent) => transition(s, e, ctx), [ctx]);
  // Səhifə yeniləndikdə / route dəyişdikdə flow sessionStorage-dan davam edir.
  const [state, dispatch] = useReducer(reducer, undefined, (): RunState => {
    const stored = loadRun();
    if (!stored) return initialRunState;
    return transition(initialRunState, { type: 'RESTORE', ...stored }, ctx);
  });

  // Tapılan element (hansı addıma aid olduğu ilə), onun mövqeyi və input-un doluluğu.
  const [found, setFound] = useState<{ key: string; el: Element } | null>(null);
  const [measured, setMeasured] = useState<{ el: Element; rect: Rect } | null>(null);
  const [field, setField] = useState<{ el: Element; filled: boolean } | null>(null);

  const flow: Flow | undefined = state.flowId ? flowsById.get(state.flowId) : undefined;
  const step: Step | undefined = flow?.steps[state.stepIndex];
  const { status, stepIndex } = state;
  const key = stepKey(state);
  const target = status === 'active' && step?.target !== undefined && found?.key === key ? found.el : null;
  const rect = target && measured?.el === target ? measured.rect : null;
  const filled = target !== null && field?.el === target && field.filled;

  // navigate addımı hədəfsizdirsə, istifadəçi səhifəni özü açır – bloklama yoxdur.
  const freeNavigate = status === 'active' && step?.action === 'navigate' && step.target === undefined;
  const blocking = (status === 'resolving' || status === 'active' || status === 'missing') && !freeNavigate;

  // Vəziyyəti saxla (yeniləmə və route dəyişikliyindən sonra davam üçün).
  useEffect(() => {
    if (status === 'idle' || status === 'finished' || state.flowId === null) saveRun(null);
    else saveRun({ flowId: state.flowId, stepIndex, redirecting: status === 'redirecting' });
  }, [status, state.flowId, stepIndex]);

  // Flow-lar dəyişib və aktiv flow artıq yoxdursa – dayandır.
  useEffect(() => {
    if (state.flowId !== null && !flowsById.has(state.flowId)) dispatch({ type: 'STOP' });
  }, [flowsById, state.flowId]);

  // 0) startPage-ə yönləndir və çatmağı gözlə.
  useEffect(() => {
    if (status !== 'redirecting' || !flow?.startPage) return;
    const page = flow.startPage;
    const stop = watchPathname(getPathname, (path) => {
      if (matchPage(page, path)) dispatch({ type: 'ARRIVED' });
    });
    if (!matchPage(page, getPathname())) routerRef.current.push(page);
    return stop;
  }, [status, flow, getPathname]);

  // 1) Elementi axtar (gözləmə + timeout).
  useEffect(() => {
    if (status !== 'resolving' || !step) return;
    // Hədəfsiz addım və ya artıq çatılmış navigate – axtarmağa ehtiyac yoxdur.
    const alreadyThere = step.action === 'navigate' && matchPage(step.page, getPathname());
    if (step.target === undefined || alreadyThere) {
      dispatch({ type: 'RESOLVED', stepIndex });
      return;
    }
    const ac = new AbortController();
    void waitForTarget(step.target, step.nth ?? 0, {
      timeoutMs: step.timeoutMs ?? timeoutMs,
      signal: ac.signal,
    }).then(async (el) => {
      if (ac.signal.aborted) return;
      if (!el) {
        dispatch({ type: 'MISSING', stepIndex });
        return;
      }
      scrollIntoViewIfNeeded(el);
      // Açılma animasiyası / scroll bitsin, sonra spotlight göstər.
      await waitForStable(el, { signal: ac.signal });
      if (ac.signal.aborted) return;
      setFound({ key, el });
      dispatch({ type: 'RESOLVED', stepIndex });
    });
    return () => ac.abort();
  }, [status, stepIndex, step, timeoutMs, key, getPathname]);

  // 2) Elementin mövqeyini izlə; itərsə yenidən axtar.
  useEffect(() => {
    if (!target) return;
    const withPopups = step?.action === 'select';
    return trackElement(target, {
      onRect: (r) => setMeasured({ el: target, rect: r }),
      onLost: () => dispatch({ type: 'LOST', stepIndex }),
      // select: açıq dropdown da işıqlı qalsın
      ...(withPopups ? { getExtra: () => findPopups(target) } : {}),
    });
  }, [target, stepIndex, step]);

  // 3) İstifadəçinin hərəkətini gözlə (click, select, upload).
  useEffect(() => {
    if (status !== 'active' || !step) return;
    return watchCompletion(step, target, () => dispatch({ type: 'COMPLETE', stepIndex }), {
      // Adi <a href> keçidində səhifə yüklənməzdən əvvəl növbəti addımı yaz.
      beforeComplete: () => saveRun(nextStored(state, flow)),
    });
  }, [status, step, target, stepIndex, state, flow]);

  // 3b) input: doldur → "Təsdiqlə" (və ya Enter). Avtomatik keçid yoxdur.
  useEffect(() => {
    if (!target || step?.action !== 'input') return;
    return watchField(target, {
      onChange: (f) => setField({ el: target, filled: f }),
      onSubmit: () => dispatch({ type: 'COMPLETE', stepIndex }),
    });
  }, [target, step, stepIndex]);

  // 3c) navigate: yol uyğun gələndə keçir (link kliki, router.push, geri/irəli).
  useEffect(() => {
    if (status !== 'active' || step?.action !== 'navigate') return;
    const page = step.page;
    return watchPathname(getPathname, (path) => {
      if (matchPage(page, path)) dispatch({ type: 'COMPLETE', stepIndex });
    });
  }, [status, step, stepIndex, getPathname]);

  // 4) Qaranlıq hissəyə klikləri blokla. Guard bir dəfə qurulur, icazələri ref-dən oxuyur.
  // Hədəfdən əlavə icazəlilər: select-in dropdown-u, upload-un input[type=file]-ı.
  const allowRef = useRef<{ host: Element | null; target: Element | null; step: Step | undefined }>({
    host: null,
    target: null,
    step: undefined,
  });
  const host = shadow.host;
  useLayoutEffect(() => {
    allowRef.current = { host, target, step };
  }, [host, target, step]);

  useEffect(() => {
    if (!blocking) return;
    return installClickGuard((path) => {
      const a = allowRef.current;
      if (pathContains(path, a.host)) return true;
      if (!a.target || !a.step) return false;
      if (pathContains(path, a.target)) return true;
      return extraAllowedElements(a.step, a.target).some((el) => pathContains(path, el));
    });
  }, [blocking]);

  // 5) Tamamlandı mesajını bir müddət sonra bağla.
  useEffect(() => {
    if (status !== 'finished') return;
    const t = setTimeout(() => dispatch({ type: 'STOP' }), FINISHED_AUTO_CLOSE_MS);
    return () => clearTimeout(t);
  }, [status]);

  const counter = flow
    ? formatText(texts.stepCounter, { current: stepIndex + 1, total: flow.steps.length })
    : '';
  const next = (): void => dispatch({ type: 'COMPLETE', stepIndex });
  const goTo = (page: string): void => routerRef.current.push(page);

  const startFlow = (flowId: string): void => {
    const f = flowsById.get(flowId);
    const atStartPage = f?.startPage === undefined || matchPage(f.startPage, getPathname());
    dispatch({ type: 'START', flowId, atStartPage });
  };

  return createPortal(
    <>
      {blocking && <Overlay hole={status === 'active' ? rect : null} />}

      {/* Hədəfi olan addımda tooltip ilk ölçmədən sonra çıxır (ortada "sıçramasın"). */}
      {status === 'active' && step && (step.target === undefined || rect) && (
        <Tooltip anchor={step.target !== undefined ? rect : null}>
          <StepContent step={step} counter={counter} texts={texts} filled={filled} onNext={next} onGoTo={goTo} />
        </Tooltip>
      )}

      {status === 'missing' && step && (
        <Tooltip anchor={null} warn>
          <div className="tg-tooltip-head">
            <span className="tg-warn-title">{texts.notFoundTitle}</span>
            <span className="tg-counter">{counter}</span>
          </div>
          <p className="tg-text">{step.text}</p>
          <p className="tg-hint">
            {formatText(texts.notFoundText, { seconds: Math.round((step.timeoutMs ?? timeoutMs) / 1000) })}
          </p>
          <div className="tg-actions">
            <button type="button" className="tg-btn" onClick={() => dispatch({ type: 'STOP' })}>
              {texts.stop}
            </button>
            <button type="button" className="tg-btn tg-btn-primary" onClick={() => dispatch({ type: 'SKIP' })}>
              {texts.skip}
            </button>
          </div>
        </Tooltip>
      )}

      <Panel
        flows={flows}
        state={state}
        texts={texts}
        position={props.position ?? 'bottom-right'}
        onRun={startFlow}
        onPrev={() => dispatch({ type: 'PREV' })}
        onSkip={() => dispatch({ type: 'SKIP' })}
        onStop={() => dispatch({ type: 'STOP' })}
      />
    </>,
    shadow.container,
  );
}

interface StepContentProps {
  step: Step;
  counter: string;
  texts: TourGenTexts;
  /** input addımında sahə doludurmu. */
  filled: boolean;
  onNext: () => void;
  onGoTo: (page: string) => void;
}

function StepContent({ step, counter, texts, filled, onNext, onGoTo }: StepContentProps) {
  return (
    <>
      <div className="tg-tooltip-head">
        {step.title ? <span className="tg-title">{step.title}</span> : <span />}
        <span className="tg-counter" data-tg-counter="">
          {counter}
        </span>
      </div>
      <p className="tg-text">{step.text}</p>

      {step.action === 'input' && (
        <>
          {!filled && <p className="tg-hint">{texts.inputHint}</p>}
          <div className="tg-actions">
            <button
              type="button"
              className="tg-btn tg-btn-primary"
              data-tg-confirm=""
              disabled={!filled}
              onClick={onNext}
            >
              {texts.confirm}
            </button>
          </div>
        </>
      )}

      {step.action === 'info' && (
        <div className="tg-actions">
          <button type="button" className="tg-btn tg-btn-primary" onClick={onNext}>
            {texts.next}
          </button>
        </div>
      )}

      {/* navigate hədəfsizdir və yol konkretdirsə – birbaşa keçid düyməsi. */}
      {step.action === 'navigate' && step.target === undefined && !isDynamicPage(step.page) && (
        <div className="tg-actions">
          <button type="button" className="tg-btn tg-btn-primary" onClick={() => onGoTo(step.page)}>
            {texts.goTo}
          </button>
        </div>
      )}
    </>
  );
}
