// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { validateFlows } from '../src/schema';

describe('selector yoxlaması (brauzer mühiti)', () => {
  it('sintaksisi səhv selector-u tutur', () => {
    const flow = {
      id: 'f',
      name: 'F',
      steps: [{ action: 'click', target: "[data-tour='x'", text: 'x' }],
    };
    const { flows, errors } = validateFlows([flow]);
    expect(flows).toEqual([]);
    expect(errors[0]).toMatchObject({ path: 'steps[0].target' });
    expect(errors[0]?.message).toMatch(/yanlış CSS selector/);
  });

  it('düzgün selector-u buraxır', () => {
    const flow = {
      id: 'f',
      name: 'F',
      steps: [{ action: 'click', target: ".ant-modal [data-tour='confirm']", text: 'x' }],
    };
    expect(validateFlows([flow]).errors).toEqual([]);
  });
});
