import { describe, expect, test } from 'vite-plus/test';
import { bizCatalog } from '../catalog';
import { InputError, defaultValues, type FieldSpec } from '../format';
import { tools } from './other';
import { BASE_RULES } from './shared';

const defaultsOf = (id: string) => {
  const spec = tools.find((t) => t.id === id);
  if (!spec) throw new Error(`Unknown tool ${id}`);
  return { spec, values: defaultValues(spec.fields) };
};

const numeric = new Set(['number', 'money', 'percent', 'integer']);

describe('AI-5 tools', () => {
  test('every tool has a catalog entry in the ai module and unique field keys', () => {
    for (const spec of tools) {
      const entry = bizCatalog.find((e) => e.id === spec.id);
      expect(entry?.module).toBe('ai');
      const keys = spec.fields.map((f) => f.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  test.each(tools.map((t) => [t.id, t] as const))(
    '%s starts from the shared rules and sends every default value',
    (_, spec) => {
      const values = defaultValues(spec.fields);
      const { system, user } = spec.prompt(values);
      expect(system.startsWith(BASE_RULES)).toBe(true);
      expect(system).toContain('〔待補：');
      for (const f of spec.fields) {
        const value = (values[f.key] ?? '').trim();
        if (value === '' || f.kind === 'select' || numeric.has(f.kind)) continue;
        expect(user).toContain(value);
      }
    },
  );

  test.each(tools.map((t) => [t.id, t] as const))(
    '%s names the missing field when a required one is empty',
    (_, spec) => {
      const requiredKeys = spec.fields.filter((f) => {
        const blank = { ...defaultValues(spec.fields), [f.key]: '' };
        try {
          spec.prompt(blank);
          return false;
        } catch (error) {
          return error instanceof InputError && error.message.includes(`「${f.label}」`);
        }
      });
      expect(requiredKeys.length).toBeGreaterThan(0);
    },
  );

  test('numeric fields reject values outside their range', () => {
    for (const spec of tools) {
      const field = spec.fields.find((f: FieldSpec) => numeric.has(f.kind) && f.max !== undefined);
      if (!field) continue;
      const bad = { ...defaultValues(spec.fields), [field.key]: String((field.max ?? 0) + 1) };
      expect(() => spec.prompt(bad)).toThrow(InputError);
    }
  });
});

describe('calculated lines', () => {
  test('lowseason-occupancy computes the price floor from variable cost and commission', () => {
    const { spec, values } = defaultsOf('lowseason-occupancy');
    // (350 + 120 + 180) / (1 - 0.15) = 764.7 → NT$765
    const { user } = spec.prompt(values);
    expect(user).toContain('每間每晚變動成本合計：NT$650');
    expect(user).toContain('價格底線（變動成本 ÷ (1 − 佣金率)）：NT$765');
    // 3200 * 0.85 - 650 = 2070
    expect(user).toContain('剩下：NT$2,070');
  });

  test('competitor-price-watch computes the lowest price only when cost is given', () => {
    const { spec, values } = defaultsOf('competitor-price-watch');
    // 210 / (1 - 0.25) = 280
    expect(spec.prompt(values).user).toContain('最低可售價（成本 ÷ (1 − 最低毛利率)）：NT$280');
    expect(spec.prompt({ ...values, cost: '' }).user).not.toContain('最低可售價');
  });

  test('competitor-price-watch tells the model not to invent prices', () => {
    const { spec, values } = defaultsOf('competitor-price-watch');
    expect(spec.prompt(values).system).toContain('沒有即時價格資料');
  });

  test('restaurant-welcome and segment-broadcast cap the incentive by ticket size', () => {
    const welcome = defaultsOf('restaurant-welcome');
    expect(welcome.spec.prompt(welcome.values).user).toContain('客單價 × 5%）：NT$9');
    const broadcast = defaultsOf('restaurant-segment-broadcast');
    expect(broadcast.spec.prompt(broadcast.values).user).toContain('客單價 × 5%）：NT$25');
  });

  test('restaurant-content-calendar schedules dates and rotates content types', () => {
    const { spec, values } = defaultsOf('restaurant-content-calendar');
    const { user } = spec.prompt({ ...values, perWeek: '3', weeks: '2' });
    expect(user).toContain('2027-01-04（週一）招牌與新品');
    expect(user).toContain('2027-01-06（週三）幕後故事');
    expect(user).toContain('2027-01-08（週五）顧客與活動');
    expect(user).toContain('2027-01-11（週一）實用資訊');
    expect(user.match(/\d{4}-\d{2}-\d{2}（/g)).toHaveLength(6);
    expect(() => spec.prompt({ ...values, perWeek: '1' })).toThrow('不能小於 2');
  });

  test('restaurant-quiz-funnel maps each option to exactly one product', () => {
    const { spec, values } = defaultsOf('restaurant-quiz-funnel');
    const { user } = spec.prompt(values);
    expect(user).toContain('選項 A → 冷萃咖啡禮盒');
    expect(user).toContain('選項 C → 手沖濾掛 10 入');
    expect(() => spec.prompt({ ...values, products: '只有一個商品' })).toThrow('2 到 5 個');
  });

  test('project-kickoff flags out-of-order and late milestones', () => {
    const { spec, values } = defaultsOf('project-kickoff');
    const ok = spec.prompt(values).user;
    expect(ok).toContain('2027-03-19 上線：超出結案日 7 天');
    expect(ok).toContain('2027-01-22 設計稿確認：日期正常');
    const swapped = spec.prompt({
      ...values,
      milestones: '2027-02-19 開發完成\n2027-01-22 設計稿確認',
    }).user;
    expect(swapped).toContain('比前一個里程碑早');
    expect(() => spec.prompt({ ...values, end: '2027-01-01' })).toThrow('不能早於');
  });

  test('run-of-show reports overlapping fixed segments', () => {
    const { spec, values } = defaultsOf('run-of-show');
    expect(spec.prompt(values).user).toContain('固定時間的環節沒有衝突');
    const user = spec.prompt({
      ...values,
      segments: '10:00-11:00 開幕\n10:30-11:30 講座\n17:30-19:00 閉幕',
    }).user;
    expect(user).toContain('時間重疊');
    expect(user).toContain('超出活動時段');
    expect(() => spec.prompt({ ...values, start: '早上' })).toThrow('時:分');
  });

  test('weekly-planner checks the task count and capacity', () => {
    const { spec, values } = defaultsOf('weekly-planner');
    // 1 + 3 + 2 + 2 + 4 + 1 = 13 hours, capacity 30
    expect(spec.prompt(values).user).toContain('加總為 13 小時');
    expect(spec.prompt(values).user).toContain('剩餘 17 小時');
    expect(spec.prompt({ ...values, slotHours: '1' }).user).toContain('超過容量 3 小時');
    expect(() => spec.prompt({ ...values, tasks: '一件事、1' })).toThrow('5 到 15 件');
  });

  test('ai-delegation-audit sums the trailing hours and lists lines without hours', () => {
    const { spec, values } = defaultsOf('ai-delegation-audit');
    expect(spec.prompt(values).user).toContain('加總為 22 小時');
    expect(spec.prompt({ ...values, tasks: '整理檔案' }).user).toContain(
      '沒有寫時數的行：整理檔案',
    );
  });

  test('soho-pricing quotes hours times rate with rush and compares the client budget', () => {
    const { spec, values } = defaultsOf('soho-pricing');
    expect(spec.prompt(values).user).toContain('NT$48,000');
    const rushed = spec.prompt({ ...values, rush: '25', budget: '30000' }).user;
    expect(rushed).toContain('NT$60,000');
    expect(rushed).toContain('實際時薪（預算 ÷ 工時）：NT$750，與目標時薪差 -NT$450');
    expect(spec.prompt(values).system).toContain('沒有市場行情資料');
  });

  test('beauty-booking-sop computes daily capacity from hours, duration and staff', () => {
    const { spec, values } = defaultsOf('beauty-booking-sop');
    // floor(540 / 90) * 2 = 12 bookings, 12 * 1800 = 21600
    const { user } = spec.prompt(values);
    expect(user).toContain('：12 個');
    expect(user).toContain('NT$21,600');
  });

  test('subscription-designer calculates margin and lifetime gross profit', () => {
    const { spec, values } = defaultsOf('subscription-designer');
    // (480 - 260) = 220, 220 / 480 = 45.8%, churn 8% → 12.5 months, 220 / 0.08 = 2750
    const { user } = spec.prompt(values);
    expect(user).toContain('每月毛利：NT$220');
    expect(user).toContain('毛利率：45.8%');
    expect(user).toContain('12.5 個月');
    expect(user).toContain('NT$2,750');
    expect(spec.prompt({ ...values, churn: '' }).user).not.toContain('平均訂閱月數');
  });

  test('subscription-box-recommender only adds margin when the box cost is known', () => {
    const { spec, values } = defaultsOf('subscription-box-recommender');
    expect(spec.prompt(values).user).toContain('每箱毛利：NT$249');
    expect(spec.prompt({ ...values, boxCost: '' }).user).not.toContain('每箱毛利');
  });

  test('prompts put the user data in the user message, not the system message', () => {
    const { spec, values } = defaultsOf('geo-checker');
    const { system, user } = spec.prompt({ ...values, article: '獨特內容 XYZ' });
    expect(user).toContain('獨特內容 XYZ');
    expect(system).not.toContain('獨特內容 XYZ');
  });
});
