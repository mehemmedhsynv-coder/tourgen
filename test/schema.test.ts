import { describe, expect, it, vi } from 'vitest';
import { formatFlowError, parseFlows, validateFlows } from '../src/schema';

const cancelResult = {
  id: 'cancel-result',
  name: 'Nəticəni ləğv et',
  description: 'Tamamlanmış hərracın nəticəsini məhkəmə qərarı ilə ləğv etmək',
  startPage: '/dashboard/auctions-overview',
  steps: [
    { target: "[data-tour='tab-completed']", action: 'click', text: 'Tamamlanmış tabını açın' },
    { target: "[data-tour='row-menu']", action: 'click', text: 'Menyunu açın', nth: 0 },
    { target: "[data-tour='reason']", action: 'input', text: 'Səbəbi yazın' },
    { target: "[data-tour='court']", action: 'select', text: 'Məhkəməni seçin' },
    { target: "[data-tour='court-file']", action: 'upload', text: 'Qərarı yükləyin' },
    { page: '/dashboard/results/[id]', action: 'navigate', text: 'Nəticə səhifəsinə keçin' },
    { action: 'info', text: 'Bu hissədə nəticəni yoxlayın' },
    { target: ".ant-modal [data-tour='confirm']", action: 'click', text: 'Təsdiqləyin', optional: true },
  ],
};

describe('validateFlows', () => {
  it('düzgün flow-u qəbul edir', () => {
    const { flows, errors } = validateFlows([cancelResult]);
    expect(errors).toEqual([]);
    expect(flows).toHaveLength(1);
    expect(flows[0]?.steps).toHaveLength(8);
  });

  it('massiv olmayan girişi rədd edir', () => {
    const { flows, errors } = validateFlows({ id: 'x' });
    expect(flows).toEqual([]);
    expect(errors[0]?.message).toMatch(/massiv/);
  });

  it('target-i olmayan click addımında aydın yol göstərir', () => {
    const bad = { ...cancelResult, steps: [{ action: 'click', text: 'Bas' }] };
    const { errors } = validateFlows([bad]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ flowId: 'cancel-result', path: 'steps[0].target' });
  });

  it('naməlum action-da mümkün dəyərləri sadalayır', () => {
    const bad = { ...cancelResult, steps: [{ action: 'hover', target: 'a', text: 'x' }] };
    const { errors } = validateFlows([bad]);
    expect(errors[0]?.path).toBe('steps[0].action');
    expect(errors[0]?.message).toContain('click | input | select | upload | navigate | info');
  });

  it('navigate addımında page tələb edir və "/" ilə başlamasını yoxlayır', () => {
    const noPage = { ...cancelResult, steps: [{ action: 'navigate', text: 'Keç' }] };
    expect(validateFlows([noPage]).errors[0]?.path).toBe('steps[0].page');

    const relative = { ...cancelResult, steps: [{ action: 'navigate', page: 'dashboard', text: 'Keç' }] };
    expect(validateFlows([relative]).errors[0]?.message).toMatch(/"\/" ilə/);
  });

  it('mənfi və kəsr nth-i rədd edir', () => {
    const neg = { ...cancelResult, steps: [{ action: 'click', target: 'a', text: 'x', nth: -1 }] };
    const frac = { ...cancelResult, steps: [{ action: 'click', target: 'a', text: 'x', nth: 1.5 }] };
    expect(validateFlows([neg]).errors[0]?.path).toBe('steps[0].nth');
    expect(validateFlows([frac]).errors[0]?.path).toBe('steps[0].nth');
  });

  it('naməlum sahəni (yazı səhvi) tutur', () => {
    const typo = { ...cancelResult, steps: [{ action: 'click', targt: 'a', target: 'a', text: 'x' }] };
    const { errors } = validateFlows([typo]);
    expect(errors.some((e) => e.message.includes('targt'))).toBe(true);
  });

  it('boş steps və boş text-i rədd edir', () => {
    expect(validateFlows([{ ...cancelResult, steps: [] }]).errors[0]?.path).toBe('steps');
    const emptyText = { ...cancelResult, steps: [{ action: 'info', text: '   ' }] };
    expect(validateFlows([emptyText]).errors[0]?.path).toBe('steps[0].text');
  });

  it('təkrarlanan id-ni tutur, birincini saxlayır', () => {
    const { flows, errors } = validateFlows([cancelResult, cancelResult]);
    expect(flows).toHaveLength(1);
    expect(errors[0]).toMatchObject({ index: 1, path: 'id' });
  });

  it('səhv flow-u atır, düzgünləri saxlayır', () => {
    const { flows, errors } = validateFlows([{ id: 'bad' }, cancelResult]);
    expect(flows.map((f) => f.id)).toEqual(['cancel-result']);
    expect(errors.every((e) => e.index === 0)).toBe(true);
  });
});

describe('parseFlows', () => {
  it('səhvləri oxunaqlı formada konsola yazır', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const bad = { ...cancelResult, steps: [{ action: 'click', text: 'Bas' }] };
    const flows = parseFlows([bad]);
    expect(flows).toEqual([]);
    expect(spy).toHaveBeenCalledWith(expect.stringMatching(/^\[tourgen\] flows\[0\] \("cancel-result"\) steps\[0\]\.target: /));
    spy.mockRestore();
  });

  it('onError callback-i dəstəkləyir', () => {
    const onError = vi.fn();
    parseFlows('not-an-array', { onError });
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('formatFlowError kök səhvini düzgün formatlayır', () => {
    expect(
      formatFlowError({ index: -1, flowId: undefined, path: '(kök)', message: 'x' }),
    ).toBe('[tourgen] flows (kök): x');
  });
});
