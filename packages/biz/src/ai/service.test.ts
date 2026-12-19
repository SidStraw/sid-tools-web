import { describe, expect, test } from 'vite-plus/test';
import { InputError, defaultValues } from '../format';
import { BASE_RULES } from './shared';
import { reminderSchedule, tools } from './service';

/** Field that must be filled for each tool, and a phrase from its default that reaches the prompt. */
const mainField: Record<string, string> = {
  'complaint-triage': 'complaints',
  'compliance-check': 'content',
  'crisis-sop': 'facts',
  'cs-knowledge-base': 'questions',
  'cs-sop': 'scenario',
  'customer-roleplay': 'product',
  'faq-extractor': 'records',
  'legal-letter': 'story',
  'line-auto-reply-tree': 'brand',
  'objection-handler': 'product',
  'payment-reminder': 'product',
  'post-purchase': 'product',
  'post-purchase-friction': 'feedback',
  'return-analyzer': 'records',
  'return-policy': 'rules',
  'review-alert': 'reviews',
  'review-request-designer': 'category',
  'subscription-save-flow': 'product',
  'survey-builder': 'product',
};

const piiTools = [
  'complaint-triage',
  'cs-sop',
  'faq-extractor',
  'post-purchase-friction',
  'return-analyzer',
  'review-alert',
];
const legalTools = ['compliance-check', 'legal-letter', 'return-policy'];

describe('service AI tools', () => {
  test('every tool is covered by the tables above', () => {
    expect(tools.map((t) => t.id).sort()).toEqual(Object.keys(mainField).sort());
  });

  test.each(tools.map((t) => [t.id, t] as const))('%s', (id, spec) => {
    const values = defaultValues(spec.fields);
    const key = mainField[id] as string;
    const field = spec.fields.find((f) => f.key === key);
    expect(field).toBeDefined();

    // the user's own data reaches the prompt
    const prompt = spec.prompt(values);
    expect(prompt.system.startsWith(BASE_RULES)).toBe(true);
    const firstLine = (values[key] ?? '').split('\n')[0] as string;
    expect(firstLine.length).toBeGreaterThan(0);
    expect(prompt.user).toContain(firstLine);

    // a blank required field is a fixable error that names the field
    expect(() => spec.prompt({ ...values, [key]: '  ' })).toThrow(InputError);
    expect(() => spec.prompt({ ...values, [key]: '' })).toThrow(`「${field?.label}」`);
  });

  test.each(piiTools)('%s reminds users to remove personal data', (id) => {
    const spec = tools.find((t) => t.id === id);
    const prompt = spec?.prompt(defaultValues(spec.fields));
    expect(prompt?.system).toContain('去識別化');
    expect(spec?.limits?.join('')).toContain('去識別化');
  });

  test.each(legalTools)('%s is framed as a draft, not legal advice', (id) => {
    const spec = tools.find((t) => t.id === id);
    const prompt = spec?.prompt(defaultValues(spec.fields));
    expect(prompt?.system).toContain('不是法律意見');
    expect(prompt?.system).toContain('〔待補：請查證條號〕');
  });

  test('legal letter never asks for names or addresses', () => {
    const spec = tools.find((t) => t.id === 'legal-letter');
    const keys = spec?.fields.map((f) => f.key) ?? [];
    expect(keys.filter((k) => /name|address|recipient/.test(k))).toEqual([]);
  });

  test('complaint mode switches the task', () => {
    const spec = tools.find((t) => t.id === 'complaint-triage');
    const base = defaultValues(spec?.fields ?? []);
    expect(spec?.prompt({ ...base, mode: 'single' }).system).toContain('P0');
    expect(spec?.prompt({ ...base, mode: 'cluster' }).system).toContain('3 到 7 個主題群組');
  });

  test('roleplay prompt carries the chosen persona and rounds', () => {
    const spec = tools.find((t) => t.id === 'customer-roleplay');
    const base = defaultValues(spec?.fields ?? []);
    const prompt = spec?.prompt({ ...base, persona: 'threat', rounds: '6', agent: 'pitfall' });
    expect(prompt?.system).toContain('威脅給負評');
    expect(prompt?.system).toContain('6回合');
    expect(prompt?.system).toContain('常見錯誤');
  });

  test('payment reminders are scheduled inside the hold window', () => {
    expect(reminderSchedule(24)).toEqual([6, 18, 22]);
    expect(reminderSchedule(12)).toEqual([3, 9, 10]);
    for (const hold of [12, 24, 48, 72]) {
      const [a, b, c] = reminderSchedule(hold);
      expect(a).toBeLessThan(b);
      expect(b).toBeLessThan(c);
      expect(c).toBeLessThan(hold);
    }
    const spec = tools.find((t) => t.id === 'payment-reminder');
    const base = defaultValues(spec?.fields ?? []);
    expect(spec?.prompt({ ...base, hold: '48' }).system).toContain('第 12 小時');
  });
});
