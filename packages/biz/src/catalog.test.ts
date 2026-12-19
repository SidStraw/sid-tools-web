import { describe, expect, test } from 'vite-plus/test';
import { bizCatalog, bizGroups } from './catalog';
import { defaultValues, type ToolSpec } from './format';
import { tools as finance } from './finance';
import { tools as analytics } from './analytics';
import { tools as crm } from './crm';
import { tools as product } from './product';
import { tools as marketing } from './marketing';
import { tools as service } from './service';
import { tools as hr } from './hr';
import { tools as utility } from './utility';

const modules: Record<string, readonly ToolSpec[]> = {
  finance,
  analytics,
  crm,
  product,
  marketing,
  service,
  hr,
  utility,
};
const specs = Object.values(modules).flat();

describe('biz catalog', () => {
  test('ids are unique URL slugs', () => {
    const ids = bizCatalog.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
  test('every catalog entry has a spec in its group module and vice versa', () => {
    for (const entry of bizCatalog) {
      expect(Object.keys(bizGroups)).toContain(entry.group);
      expect(modules[entry.group]?.map((s) => s.id) ?? []).toContain(entry.id);
    }
    for (const spec of specs) expect(bizCatalog.map((e) => e.id)).toContain(spec.id);
  });
  test('copy stays short and declarative', () => {
    for (const entry of bizCatalog) {
      expect(entry.label.length).toBeLessThanOrEqual(10);
      expect(entry.summary).not.toMatch(/[?？]/);
      expect(entry.summary).not.toMatch(/輕鬆|一鍵|強大|專業級|全方位/);
    }
  });
  test.each(specs.map((s) => [s.id, s] as const))('%s computes with its defaults', (_, spec) => {
    const keys = spec.fields.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    const result = spec.compute(defaultValues(spec.fields));
    expect(result.metrics.length).toBeGreaterThan(0);
  });
});
