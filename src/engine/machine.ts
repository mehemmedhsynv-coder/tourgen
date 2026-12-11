import type { Flow, Step } from '../schema';

/**
 * idle        – heç bir flow işləmir
 * redirecting – flow-un startPage-inə keçid gözlənilir
 * resolving   – addımın elementi axtarılır (gözləmə)
 * active      – element tapılıb, istifadəçinin hərəkəti gözlənilir
 * missing     – element vaxtında tapılmadı ("Keç" / "Dayandır")
 * finished    – bütün addımlar bitdi
 */
export type RunStatus = 'idle' | 'redirecting' | 'resolving' | 'active' | 'missing' | 'finished';

export interface RunState {
  status: RunStatus;
  flowId: string | null;
  stepIndex: number;
}

export const initialRunState: RunState = { status: 'idle', flowId: null, stepIndex: 0 };

/**
 * `stepIndex` daşıyan hadisələr yalnız cari addıma aiddirsə qəbul olunur.
 * Bu, gecikmiş (köhnə addımdan gələn) hadisələrin flow-u qarışdırmasının qarşısını alır.
 */
export type RunEvent =
  | { type: 'START'; flowId: string; /** Cari səhifə flow-un startPage-idirmi. */ atStartPage: boolean }
  | { type: 'RESTORE'; flowId: string; stepIndex: number; redirecting: boolean }
  | { type: 'ARRIVED' }
  | { type: 'RESOLVED'; stepIndex: number }
  | { type: 'MISSING'; stepIndex: number }
  | { type: 'LOST'; stepIndex: number }
  | { type: 'COMPLETE'; stepIndex: number }
  | { type: 'SKIP' }
  | { type: 'PREV' }
  | { type: 'STOP' };

export interface MachineContext {
  getFlow: (id: string) => Flow | undefined;
}

function advance(state: RunState, flow: Flow): RunState {
  const next = state.stepIndex + 1;
  if (next >= flow.steps.length) return { status: 'finished', flowId: flow.id, stepIndex: state.stepIndex };
  return { status: 'resolving', flowId: flow.id, stepIndex: next };
}

export function transition(state: RunState, event: RunEvent, ctx: MachineContext): RunState {
  if (event.type === 'STOP') return initialRunState;

  if (event.type === 'START') {
    const flow = ctx.getFlow(event.flowId);
    if (!flow || flow.steps.length === 0) return state;
    const status = flow.startPage !== undefined && !event.atStartPage ? 'redirecting' : 'resolving';
    return { status, flowId: flow.id, stepIndex: 0 };
  }

  if (event.type === 'RESTORE') {
    const flow = ctx.getFlow(event.flowId);
    if (!flow) return initialRunState;
    if (event.redirecting && flow.startPage !== undefined) {
      return { status: 'redirecting', flowId: flow.id, stepIndex: 0 };
    }
    const idx = Math.min(Math.max(0, Math.trunc(event.stepIndex)), flow.steps.length - 1);
    return { status: 'resolving', flowId: flow.id, stepIndex: idx };
  }

  if (state.status === 'idle' || state.flowId === null) return state;
  const flow = ctx.getFlow(state.flowId);
  if (!flow) return initialRunState;

  if (state.status === 'redirecting') {
    // Yönləndirmə zamanı yalnız çatma və ya "Keç" (yönləndirməni ötür) işləyir.
    return event.type === 'ARRIVED' || event.type === 'SKIP'
      ? { status: 'resolving', flowId: flow.id, stepIndex: 0 }
      : state;
  }

  const isCurrent = 'stepIndex' in event && event.stepIndex === state.stepIndex;

  switch (event.type) {
    case 'ARRIVED':
      return state;

    case 'RESOLVED':
      return state.status === 'resolving' && isCurrent ? { ...state, status: 'active' } : state;

    case 'MISSING': {
      if (state.status !== 'resolving' || !isCurrent) return state;
      const step = flow.steps[state.stepIndex];
      return step?.optional ? advance(state, flow) : { ...state, status: 'missing' };
    }

    case 'LOST':
      return state.status === 'active' && isCurrent ? { ...state, status: 'resolving' } : state;

    case 'COMPLETE':
      // resolving da qəbul olunur: klik hədəfi DOM-dan silə bilər (səhifə keçidi,
      // modal bağlanır) və LOST, gecikən COMPLETE-dən əvvəl gələ bilər.
      return (state.status === 'active' || state.status === 'resolving') && isCurrent
        ? advance(state, flow)
        : state;

    case 'SKIP':
      return state.status === 'finished' ? state : advance(state, flow);

    case 'PREV':
      if (state.status === 'finished' || state.stepIndex === 0) return state;
      return { status: 'resolving', flowId: flow.id, stepIndex: state.stepIndex - 1 };
  }
}

export function currentStep(state: RunState, ctx: MachineContext): Step | undefined {
  if (state.flowId === null) return undefined;
  return ctx.getFlow(state.flowId)?.steps[state.stepIndex];
}
