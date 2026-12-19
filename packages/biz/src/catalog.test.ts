import { describe, expect, test } from 'vite-plus/test';
import { bizCatalog, bizGroups, bizModules, type BizModule } from './catalog';
import { defaultValues, type ToolSpec } from './format';
import { tools as finance } from './finance';
import { tools as utility } from './utility';
import { tools as analytics } from './analytics';
import { tools as taiwan } from './taiwan';
import { tools as rules } from './rules';
import { tools as ai } from './ai';

const formModules = {
  finance,
  utility,
  analytics,
  taiwan,
  rules,
} satisfies Record<Exclude<BizModule, 'ai'>, readonly ToolSpec[]>;
const modules: Record<BizModule, readonly { id: string }[]> = { ...formModules, ai };
const specs = Object.values(formModules).flat();

describe('biz catalog', () => {
  test('ids are unique URL slugs', () => {
    const ids = bizCatalog.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
  test('every catalog entry has a spec in its group module and vice versa', () => {
    for (const entry of bizCatalog) {
      expect(Object.keys(bizGroups)).toContain(entry.group);
      expect(bizModules).toContain(entry.module);
    }
    const missing = bizCatalog.filter(
      (e) => !e.custom && !modules[e.module].some((s) => s.id === e.id),
    );
    expect(missing.map((e) => e.id)).toEqual([]);
    for (const spec of specs) expect(bizCatalog.map((e) => e.id)).toContain(spec.id);
  });
  test('copy stays short and declarative', () => {
    for (const entry of bizCatalog) {
      expect(entry.label.length).toBeLessThanOrEqual(10);
      expect(entry.summary).not.toMatch(/[?？]/);
      expect(entry.summary).not.toMatch(/輕鬆|一鍵|強大|專業級|全方位/);
    }
  });
  test.each(ai.map((s) => [s.id, s] as const))(
    '%s builds a prompt from its defaults',
    (_, spec) => {
      const prompt = spec.prompt(defaultValues(spec.fields));
      expect(prompt.system).toContain('正體中文');
      expect(prompt.user.length).toBeGreaterThan(0);
    },
  );
  test.each(specs.map((s) => [s.id, s] as const))('%s computes with its defaults', (_, spec) => {
    const keys = spec.fields.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    const result = spec.compute(defaultValues(spec.fields));
    expect(result.metrics.length).toBeGreaterThan(0);
  });
});
