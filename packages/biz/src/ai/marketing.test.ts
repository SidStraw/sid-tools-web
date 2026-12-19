import { describe, expect, test } from 'vite-plus/test';
import { entries } from '../catalog/ai-marketing';
import { defaultValues, InputError } from '../format';
import { tools } from './marketing';
import { BASE_RULES } from './shared';

const byId = (id: string) => {
  const spec = tools.find((t) => t.id === id);
  if (!spec) throw new Error(`Missing tool ${id}`);
  return spec;
};

describe('marketing AI tools', () => {
  test('catalog entries and specs match one to one', () => {
    expect(tools.map((t) => t.id).sort()).toEqual(entries.map((e) => e.id).sort());
    expect(new Set(tools.map((t) => t.id)).size).toBe(tools.length);
    for (const entry of entries) {
      expect(entry.module).toBe('ai');
      expect(['marketing', 'crm']).toContain(entry.group);
    }
  });

  test.each(tools.map((t) => [t.id, t] as const))(
    '%s starts with the shared rules and includes every default input',
    (_, spec) => {
      const values = defaultValues(spec.fields);
      const { system, user } = spec.prompt(values);
      expect(system.startsWith(BASE_RULES)).toBe(true);
      expect(system.length).toBeGreaterThan(BASE_RULES.length + 100);
      expect(spec.limits?.length).toBeGreaterThan(0);
      const typed = spec.fields
        .filter((f) => f.kind !== 'select' && values[f.key])
        .map((f) => values[f.key] ?? '');
      for (const value of typed) expect(user).toContain(value);
      for (const field of spec.fields) expect(user).toContain(field.label);
    },
  );

  test.each(tools.map((t) => [t.id, t] as const))(
    '%s asks for the missing required field by its label',
    (_, spec) => {
      const blank = Object.fromEntries(spec.fields.map((f) => [f.key, '']));
      expect(() => spec.prompt(blank)).toThrow(InputError);
      expect(() => spec.prompt(blank)).toThrow(/^請填寫「.+」。$|要填數字|不能小於/);
    },
  );

  test('user data typed into a field reaches the prompt', () => {
    const spec = byId('cart-recovery-scripts');
    const values = { ...defaultValues(spec.fields), product: '測試保溫杯 500ml', offer: '' };
    const { user } = spec.prompt(values);
    expect(user).toContain('商品：測試保溫杯 500ml');
    expect(user).toContain('可提供的優惠：未提供');
    expect(user).toContain('棄單原因：價格猶豫');
  });

  test('legal checklist refuses to give a legal conclusion', () => {
    const { system } = byId('lottery-checklist').prompt(
      defaultValues(byId('lottery-checklist').fields),
    );
    expect(system).toContain('不是法律意見');
    expect(system).toContain('不要下「合法」「違法」');
    expect(system).toContain('自行確認最新條文');
  });

  test.each([
    'ad-automation-check',
    'meta-placement-plan',
    'keyword-shortlist',
    'platform-choice',
    'trend-reaction-check',
  ])('%s marks guesses about live data for the user to verify', (id) => {
    const spec = byId(id);
    const { system } = spec.prompt(defaultValues(spec.fields));
    expect(system).toContain('〔需自行查證〕');
    expect(system).toContain('不要捏造數字');
  });

  test('platform choice does not let the model quote commission rates', () => {
    const spec = byId('platform-choice');
    const { system } = spec.prompt(defaultValues(spec.fields));
    expect(system).toContain('不要寫任何佣金百分比');
  });

  test('referral design passes computed numbers instead of asking the model to calculate', () => {
    const spec = byId('referral-program-design');
    const values = {
      ...defaultValues(spec.fields),
      share: '20',
      invites: '5',
      conversion: '40',
      aov: '600',
      margin: '45',
      rewardA: '50',
      rewardB: '70',
    };
    const { user } = spec.prompt(values);
    expect(user).toContain('病毒係數 K = 邀請比例 × 平均邀請人數 × 首購率 = 0.4');
    expect(user).toContain('= 120 元');
    expect(user).toContain('首購毛利 = 客單價 × 毛利率 = 270 元');
    expect(user).toContain('首購毛利扣除獎勵成本 = 150 元');
  });

  test('referral design reports out-of-range numbers', () => {
    const spec = byId('referral-program-design');
    const values = { ...defaultValues(spec.fields), margin: '150' };
    expect(() => spec.prompt(values)).toThrow('「毛利率」不能大於 100。');
  });
});
