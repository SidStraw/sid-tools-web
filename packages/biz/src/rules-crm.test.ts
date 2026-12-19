import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from './format';
import {
  archetypeQuestions,
  archetypes,
  audienceListCheck,
  brandArchetype,
  referralFunnel,
  workflowChecklist,
  workflowTemplates,
} from './rules';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });

describe('audience list check', () => {
  test('cleans, fixes and excludes entries by rule', () => {
    const result = run(audienceListCheck);
    expect(result.metrics.map((m) => m.value)).toEqual(['4 筆', '5 筆', '1 筆', '9 筆']);
    expect(result.tables![0]!.rows.map((r) => r[2])).toEqual([
      '重複',
      '網域疑似打錯（gmial.com）',
      '公司共用信箱',
      '疑似假資料',
      '免洗信箱',
      '格式錯誤',
    ]);
    expect(result.tables![2]!.rows.map((r) => r[0])).toEqual([
      'amy.chen@gmail.com',
      'bob.lin@yahoo.com.tw',
      'carol@gmail.com',
      'fiona.huang@hotmail.com',
    ]);
  });
  test('keeps role addresses when asked and treats fixed typos as duplicates', () => {
    const kept = run(audienceListCheck, { excludeRole: 'false' });
    expect(kept.metrics[0]?.value).toBe('5 筆');
    const dup = run(audienceListCheck, { data: 'a@gmail.com, A@GMIAL.COM' });
    expect(dup.tables![0]!.rows.map((r) => r[2])).toEqual(['網域疑似打錯（gmial.com）', '重複']);
    expect(dup.metrics[0]?.value).toBe('1 筆');
  });
  test('rejects malformed addresses and empty lists', () => {
    const bad = run(audienceListCheck, { data: 'a..b@gmail.com\nno-at-sign\nx@y.c' });
    expect(bad.metrics[0]?.value).toBe('0 筆');
    expect(() => run(audienceListCheck, { data: ' ' })).toThrow('請貼上');
  });
});

describe('referral funnel', () => {
  test('computes K, step rates and reward cost', () => {
    const result = run(referralFunnel);
    // K = 120 / 20,000; two-sided reward 200 × 120 = 24,000
    expect(result.metrics.map((m) => m.value)).toEqual([
      '0.006',
      'NT$200',
      'NT$67',
      'NT$24,000',
      'NT$340',
    ]);
    expect(result.tables![0]!.rows.map((r) => r[2])).toEqual(['15.0%', '40.0%', '30.0%', '33.3%']);
    expect(result.notes?.[0]).toContain('註冊率');
  });
  test('uses one-sided rewards and flags multi-level wording', () => {
    const result = run(referralFunnel, {
      sides: '1',
      mechanism: '下線再推薦時，上線也能拿到獎金。',
    });
    expect(result.metrics[1]?.value).toBe('NT$100');
    const check = result.tables![1]!.rows.find((r) => r[0] === '多層次獎勵')!;
    expect(check[2]).toBe('不符合');
    expect(check[3]).toContain('上線、下線');
  });
  test('marks rewards larger than first-order profit', () => {
    const result = run(referralFunnel, { reward: '400' });
    expect(result.metrics[4]).toMatchObject({ value: '-NT$260', tone: 'bad' });
  });
  test('rejects funnels that grow downstream', () => {
    expect(() => run(referralFunnel, { purchases: '400' })).toThrow('首購');
    expect(() => run(referralFunnel, { signups: '2000' })).toThrow('註冊');
    expect(() => run(referralFunnel, { members: '0' })).toThrow(InputError);
  });
});

describe('brand archetype', () => {
  test('gives every archetype the same maximum score', () => {
    const first = new Map<string, number>();
    const second = new Map<string, number>();
    for (const q of archetypeQuestions) {
      expect(q.options).toHaveLength(4);
      for (const { scores } of q.options) {
        expect(scores[0]).not.toBe(scores[1]);
        first.set(scores[0], (first.get(scores[0]) ?? 0) + 1);
        second.set(scores[1], (second.get(scores[1]) ?? 0) + 1);
      }
    }
    for (const key of Object.keys(archetypes)) {
      expect(first.get(key)).toBe(4);
      expect(second.get(key)).toBe(4);
    }
  });
  test('scores the default answers', () => {
    const result = run(brandArchetype);
    expect(result.metrics.map((m) => m.value)).toEqual(['智者', '凡人', '探險家／叛逆者／弄臣']);
    expect(result.tables![0]!.rows[0]).toEqual(['智者', '12 分', '4 次', '知識、真相、理解']);
    // tone: (sage × 2 + everyman) / 3
    expect(result.tables![1]!.rows.map((r) => r[1])).toEqual(['4.3', '3.0', '2.0', '3.7']);
    expect(result.notes?.[0]).toContain('替「山嵐」寫文案時，以智者為主、凡人為輔');
  });
  test('breaks ties by first-choice count and lists remaining ties', () => {
    const allA = Object.fromEntries(archetypeQuestions.map((_, i) => [`q${i + 1}`, 'a']));
    const result = run(brandArchetype, allA);
    // 天真者 and 照顧者 both score 8 with 3 first choices
    expect(result.metrics[0]).toMatchObject({ value: '天真者／照顧者', note: '同分並列' });
    expect(result.metrics[1]?.value).toBe('—');
    expect(result.metrics[2]?.value).toBe('探險家／叛逆者／創造者');
  });
  test('requires every answer', () => {
    expect(() => run(brandArchetype, { q3: '' })).toThrow('請回答第 3 題');
    expect(() => run(brandArchetype, { q3: 'e' })).toThrow(InputError);
  });
});

describe('workflow checklist', () => {
  test('dates each step from the start day', () => {
    const result = run(workflowChecklist, { start: '2027-01-04' });
    expect(result.metrics[0]?.value).toBe('2027-01-18（一）');
    expect(result.tables![0]!.rows[2]?.slice(0, 2)).toEqual(['2027-01-08（五）', 'D+4']);
  });
  test('every template has ordered steps', () => {
    for (const template of Object.values(workflowTemplates)) {
      const days = template.steps.map((s) => s.day);
      expect(days).toEqual([...days].sort((a, b) => a - b));
      expect(template.name).toContain(`${days.at(-1)} 天`);
    }
  });
  test('rejects unknown templates and invalid dates', () => {
    expect(() => run(workflowChecklist, { template: 'x' })).toThrow('範本');
    expect(() => run(workflowChecklist, { start: '2027-13-01' })).toThrow('不是有效的日期');
  });
});
