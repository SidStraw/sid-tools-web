import { describe, expect, test } from 'vite-plus/test';
import { bizCatalog } from '../catalog';
import { defaultValues, InputError } from '../format';
import { BASE_RULES } from './shared';
import { tools } from './crm';

const entries = bizCatalog.filter((e) => e.module === 'ai' && e.group === 'crm');

describe('crm AI tools', () => {
  test('catalog entries and specs match one to one', () => {
    expect(tools.map((t) => t.id).sort()).toEqual(entries.map((e) => e.id).sort());
  });

  test.each(tools.map((t) => [t.id, t] as const))(
    '%s builds its prompt from defaults',
    (_, spec) => {
      const values = defaultValues(spec.fields);
      const prompt = spec.prompt(values);
      expect(prompt.system.startsWith(BASE_RULES)).toBe(true);
      expect(prompt.system).toContain('〔待補：');
      for (const field of spec.fields) {
        if (field.kind === 'select' || !values[field.key]) continue;
        if (field.key === 'schema' || field.key === 'size' || field.key === 'limits') continue;
        if (spec.id === 'member-journey' && ['cycle', 'friends'].includes(field.key)) continue;
        expect(prompt.user).toContain(values[field.key]!.split('\n')[0]!);
      }
      expect(spec.limits?.length).toBeGreaterThan(0);
    },
  );

  test.each(tools.map((t) => [t.id, t] as const))('%s asks for its required fields', (_, spec) => {
    const values = defaultValues(spec.fields);
    const messages: string[] = [];
    for (const field of spec.fields) {
      if (field.kind === 'select') continue;
      try {
        spec.prompt({ ...values, [field.key]: '' });
      } catch (error) {
        messages.push(error instanceof InputError ? error.message : 'unexpected');
      }
    }
    expect(messages.length).toBeGreaterThan(0);
    for (const message of messages) expect(message).toMatch(/^請填寫「.+」。$/);
  });

  test('member data tools remind users not to paste personal data', () => {
    const personal = [
      'birthday-campaign',
      'member-moment',
      'sales-pitch',
      'voc-persona',
      'growth-proposal',
      'monthly-member-review',
      'member-tag-system',
    ];
    for (const id of personal) {
      const spec = tools.find((t) => t.id === id)!;
      expect(spec.limits?.join('')).toMatch(/可識別個人|個人資料/);
    }
  });

  test('numeric fields reject out of range values', () => {
    const spec = tools.find((t) => t.id === 'remarketing-schedule')!;
    const values = defaultValues(spec.fields);
    expect(() => spec.prompt({ ...values, days: '0' })).toThrow('不能小於 3');
    expect(() => spec.prompt({ ...values, days: 'abc' })).toThrow('要填數字');
  });

  test('sales pitch needs two to four candidate products', () => {
    const spec = tools.find((t) => t.id === 'sales-pitch')!;
    const values = defaultValues(spec.fields);
    expect(() => spec.prompt({ ...values, products: '只有一個商品 100 元' })).toThrow('2 到 4 個');
    expect(() => spec.prompt({ ...values, products: 'a\nb\nc\nd\ne' })).toThrow('2 到 4 個');
  });

  test('dormant query tells the model to adapt SQL to the user schema', () => {
    const spec = tools.find((t) => t.id === 'dormant-member-query')!;
    const values = defaultValues(spec.fields);
    const sql = spec.prompt({ ...values, platform: 'custom', schema: 'users(uid, last_buy)' });
    expect(sql.system).toContain('依使用者的結構調整');
    expect(sql.system).toContain('SELECT');
    expect(sql.user).toContain('users(uid, last_buy)');
    const shopify = spec.prompt({ ...values, platform: 'shopify' });
    expect(shopify.system).toContain('不需要寫 SQL');
    expect(spec.limits?.join('')).toContain('SQL');
  });

  test('member journey switches its instructions by flow', () => {
    const spec = tools.find((t) => t.id === 'member-journey')!;
    const values = defaultValues(spec.fields);
    const map = spec.prompt({ ...values, kind: 'map' });
    const welcome = spec.prompt({ ...values, kind: 'welcome' });
    const repurchase = spec.prompt({ ...values, kind: 'repurchase' });
    expect(map.system).toContain('旅程地圖');
    expect(welcome.system).toContain('第 1 到第 7 天');
    expect(welcome.user).toContain('每月新增好友數：800人');
    expect(repurchase.system).toContain('回購週期');
    expect(repurchase.user).toContain('預期回購週期：45天');
    expect(map.user).not.toContain('每月新增好友數');
  });

  test('member moment changes wording between annual review and milestones', () => {
    const spec = tools.find((t) => t.id === 'member-moment')!;
    const values = defaultValues(spec.fields);
    expect(spec.prompt({ ...values, type: 'wrapped' }).system).toContain('年度回顧');
    expect(spec.prompt({ ...values, type: 'first' }).system).toContain('里程碑慶祝');
  });
});
