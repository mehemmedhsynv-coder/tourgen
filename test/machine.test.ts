import { describe, expect, it } from 'vitest';
import { initialRunState, transition, type MachineContext, type RunEvent, type RunState } from '../src/engine/machine';
import type { Flow } from '../src/schema';

const flow: Flow = {
  id: 'f',
  name: 'F',
  steps: [
    { action: 'click', target: '#a', text: 'a' },
    { action: 'click', target: '#b', text: 'b', optional: true },
    { action: 'info', text: 'c' },
  ],
};
const ctx: MachineContext = { getFlow: (id) => (id === flow.id ? flow : undefined) };
const run = (events: RunEvent[], from: RunState = initialRunState): RunState =>
  events.reduce((s, e) => transition(s, e, ctx), from);

describe('transition', () => {
  it('START naməlum flow-u nəzərə almır', () => {
    expect(run([{ type: 'START', flowId: 'yoxdur', atStartPage: true }])).toEqual(initialRunState);
  });

  it('START → resolving(0) → RESOLVED → active', () => {
    expect(run([{ type: 'START', flowId: 'f', atStartPage: true }])).toEqual({ status: 'resolving', flowId: 'f', stepIndex: 0 });
    expect(run([{ type: 'START', flowId: 'f', atStartPage: true }, { type: 'RESOLVED', stepIndex: 0 }]).status).toBe('active');
  });

  it('COMPLETE növbəti addıma keçir, sonuncudan sonra finished', () => {
    const s = run([
      { type: 'START', flowId: 'f', atStartPage: true },
      { type: 'RESOLVED', stepIndex: 0 },
      { type: 'COMPLETE', stepIndex: 0 },
    ]);
    expect(s).toEqual({ status: 'resolving', flowId: 'f', stepIndex: 1 });

    const end = run(
      [
        { type: 'RESOLVED', stepIndex: 1 },
        { type: 'COMPLETE', stepIndex: 1 },
        { type: 'RESOLVED', stepIndex: 2 },
        { type: 'COMPLETE', stepIndex: 2 },
      ],
      s,
    );
    expect(end).toEqual({ status: 'finished', flowId: 'f', stepIndex: 2 });
  });

  it('köhnə addımdan gələn hadisələri nəzərə almır', () => {
    const active1 = run([
      { type: 'START', flowId: 'f', atStartPage: true },
      { type: 'RESOLVED', stepIndex: 0 },
      { type: 'COMPLETE', stepIndex: 0 },
      { type: 'RESOLVED', stepIndex: 1 },
    ]);
    expect(run([{ type: 'COMPLETE', stepIndex: 0 }], active1)).toEqual(active1);
    expect(run([{ type: 'MISSING', stepIndex: 0 }], active1)).toEqual(active1);
  });

  it('LOST-dan sonra gələn COMPLETE qəbul olunur (klik hədəfi DOM-dan sildi)', () => {
    const s = run([
      { type: 'START', flowId: 'f', atStartPage: true },
      { type: 'RESOLVED', stepIndex: 0 },
      { type: 'LOST', stepIndex: 0 },
      { type: 'COMPLETE', stepIndex: 0 },
    ]);
    expect(s).toEqual({ status: 'resolving', flowId: 'f', stepIndex: 1 });
  });

  it('missing və finished-də COMPLETE işləmir', () => {
    const missing = run([{ type: 'START', flowId: 'f', atStartPage: true }, { type: 'MISSING', stepIndex: 0 }]);
    expect(run([{ type: 'COMPLETE', stepIndex: 0 }], missing)).toEqual(missing);
    const fin: RunState = { status: 'finished', flowId: 'f', stepIndex: 2 };
    expect(run([{ type: 'COMPLETE', stepIndex: 2 }], fin)).toEqual(fin);
  });

  it('MISSING: məcburi addımda missing, optional addımda avtomatik keçid', () => {
    const missing = run([{ type: 'START', flowId: 'f', atStartPage: true }, { type: 'MISSING', stepIndex: 0 }]);
    expect(missing.status).toBe('missing');

    const atOptional: RunState = { status: 'resolving', flowId: 'f', stepIndex: 1 };
    expect(run([{ type: 'MISSING', stepIndex: 1 }], atOptional)).toEqual({
      status: 'resolving',
      flowId: 'f',
      stepIndex: 2,
    });
  });

  it('SKIP missing-dən növbəti addıma keçir', () => {
    const s = run([{ type: 'START', flowId: 'f', atStartPage: true }, { type: 'MISSING', stepIndex: 0 }, { type: 'SKIP' }]);
    expect(s).toEqual({ status: 'resolving', flowId: 'f', stepIndex: 1 });
  });

  it('LOST active-dən resolving-ə qaytarır (eyni addım)', () => {
    const s = run([{ type: 'START', flowId: 'f', atStartPage: true }, { type: 'RESOLVED', stepIndex: 0 }, { type: 'LOST', stepIndex: 0 }]);
    expect(s).toEqual({ status: 'resolving', flowId: 'f', stepIndex: 0 });
  });

  it('PREV birinci addımda heç nə etmir, sonra bir addım geri qayıdır', () => {
    expect(run([{ type: 'START', flowId: 'f', atStartPage: true }, { type: 'PREV' }]).stepIndex).toBe(0);
    const s: RunState = { status: 'active', flowId: 'f', stepIndex: 2 };
    expect(run([{ type: 'PREV' }], s)).toEqual({ status: 'resolving', flowId: 'f', stepIndex: 1 });
  });

  it('STOP həmişə idle-a qaytarır', () => {
    expect(run([{ type: 'START', flowId: 'f', atStartPage: true }, { type: 'STOP' }])).toEqual(initialRunState);
  });

  it('idle-da START/RESTORE-dan başqa hadisələr işləmir', () => {
    expect(run([{ type: 'SKIP' }, { type: 'PREV' }, { type: 'COMPLETE', stepIndex: 0 }])).toEqual(initialRunState);
  });

  it('RESTORE indeksi sərhədlərə salır, naməlum flow-da idle', () => {
    expect(run([{ type: 'RESTORE', flowId: 'f', stepIndex: 99, redirecting: false }]).stepIndex).toBe(2);
    expect(run([{ type: 'RESTORE', flowId: 'f', stepIndex: -3, redirecting: false }]).stepIndex).toBe(0);
    expect(run([{ type: 'RESTORE', flowId: 'x', stepIndex: 1, redirecting: false }])).toEqual(initialRunState);
  });

  describe('startPage', () => {
    const paged: Flow = { ...flow, id: 'p', startPage: '/start' };
    const ctx2: MachineContext = { getFlow: (id) => (id === 'p' ? paged : ctx.getFlow(id)) };
    const run2 = (events: RunEvent[], from: RunState = initialRunState): RunState =>
      events.reduce((s, e) => transition(s, e, ctx2), from);

    it('başqa səhifədə START → redirecting, ARRIVED → resolving(0)', () => {
      const s = run2([{ type: 'START', flowId: 'p', atStartPage: false }]);
      expect(s).toEqual({ status: 'redirecting', flowId: 'p', stepIndex: 0 });
      expect(run2([{ type: 'ARRIVED' }], s)).toEqual({ status: 'resolving', flowId: 'p', stepIndex: 0 });
    });

    it('startPage-də START birbaşa resolving', () => {
      expect(run2([{ type: 'START', flowId: 'p', atStartPage: true }]).status).toBe('resolving');
    });

    it('redirecting-də addım hadisələri işləmir, SKIP yönləndirməni ötürür', () => {
      const s = run2([{ type: 'START', flowId: 'p', atStartPage: false }]);
      expect(run2([{ type: 'COMPLETE', stepIndex: 0 }, { type: 'PREV' }, { type: 'RESOLVED', stepIndex: 0 }], s)).toEqual(s);
      expect(run2([{ type: 'SKIP' }], s).status).toBe('resolving');
    });

    it('RESTORE redirecting=true → yenə redirecting (startPage varsa)', () => {
      expect(run2([{ type: 'RESTORE', flowId: 'p', stepIndex: 2, redirecting: true }]).status).toBe('redirecting');
      expect(run2([{ type: 'RESTORE', flowId: 'f', stepIndex: 1, redirecting: true }]).status).toBe('resolving');
    });

    it('startPage olmayan flow atStartPage=false ilə də birbaşa başlayır', () => {
      expect(run2([{ type: 'START', flowId: 'f', atStartPage: false }]).status).toBe('resolving');
    });
  });
});
