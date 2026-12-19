import {
  formatMoney,
  formatNumber,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type ToolSpec,
} from '../format';
import { addMonths, dayOf, dayParts, formatDay, requireDay } from './calendar';
import { annualLeaveDays, sources } from './data';

const fields = [
  { key: 'hired', label: '到職日', kind: 'date', default: '2023-07-01' },
  {
    key: 'asOf',
    label: '計算基準日',
    kind: 'date',
    default: '2026-12-20',
    hint: '要查哪一天的特休，離職結算時填離職日。',
  },
  {
    key: 'system',
    label: '特休制度',
    kind: 'select',
    default: 'anniversary',
    options: [
      { value: 'anniversary', label: '週年制（依到職日）' },
      { value: 'calendar', label: '曆年制（每年 1 月 1 日）' },
    ],
  },
  {
    key: 'weeklyHours',
    label: '每週約定工時',
    kind: 'number',
    default: '40',
    unit: '小時',
    min: 1,
    max: 40,
    hint: '兼職填實際工時，特休會按比例換成小時。',
  },
  {
    key: 'used',
    label: '這一期已休',
    kind: 'number',
    default: '2',
    unit: '天',
    min: 0,
    max: 60,
  },
  {
    key: 'payType',
    label: '計薪方式',
    kind: 'select',
    default: 'monthly',
    options: [
      { value: 'monthly', label: '月薪' },
      { value: 'daily', label: '日薪' },
      { value: 'hourly', label: '時薪' },
    ],
  },
  {
    key: 'pay',
    label: '薪資',
    kind: 'money',
    default: '36000',
    unit: '元',
    min: 0,
    max: 10_000_000,
    hint: '月薪含每月固定津貼，用來算未休特休折發的工資。',
  },
] as const satisfies readonly FieldSpec[];

/** Grant milestones: [months of service, start day, end day exclusive, days]. */
function grants(hired: number, until: number) {
  const list: { months: number; start: number; end: number; days: number }[] = [];
  const steps = [6, 12];
  for (let year = 2; ; year++) {
    steps.push(year * 12);
    if (addMonths(hired, year * 12) > until + 400) break;
  }
  for (let i = 0; i < steps.length - 1; i++) {
    const months = steps[i]!;
    const start = addMonths(hired, months);
    if (start > until + 400) break;
    list.push({
      months,
      start,
      end: addMonths(hired, steps[i + 1]!),
      days: annualLeaveDays(months),
    });
  }
  return list;
}

function serviceText(hired: number, asOf: number) {
  let months = 0;
  while (addMonths(hired, months + 1) <= asOf) months++;
  const years = Math.floor(months / 12);
  return { months, text: `${years} 年 ${months % 12} 個月` };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export const annualLeave: ToolSpec = {
  id: 'annual-leave',
  fields,
  compute(values) {
    const hired = requireDay(readText(values, 'hired'), '到職日');
    const asOf = requireDay(readText(values, 'asOf'), '計算基準日');
    const calendarYear = readText(values, 'system') === 'calendar';
    const weeklyHours = readNumber(values, fields, 'weeklyHours');
    const used = readNumber(values, fields, 'used');
    const payType = readText(values, 'payType');
    const pay = readNumber(values, fields, 'pay');
    if (asOf < hired) throw new InputError('「計算基準日」不能早於「到職日」。');

    const service = serviceText(hired, asOf);
    const list = grants(hired, asOf);
    let entitled = 0;
    let periodStart: number;
    let periodEnd: number;
    let breakdown: string[][] = [];

    if (calendarYear) {
      const { year } = dayParts(asOf);
      periodStart = dayOf(year, 1, 1);
      periodEnd = dayOf(year + 1, 1, 1);
      for (const g of list) {
        const overlap = Math.min(g.end, periodEnd) - Math.max(g.start, periodStart);
        if (overlap <= 0) continue;
        const part = (g.days * overlap) / (g.end - g.start);
        entitled += part;
        breakdown.push([
          `年資滿 ${g.months >= 12 ? `${g.months / 12} 年` : '6 個月'}（${g.days} 天）`,
          `${formatDay(Math.max(g.start, periodStart))} – ${formatDay(Math.min(g.end, periodEnd) - 1)}`,
          `${g.days} × ${overlap} ÷ ${g.end - g.start}`,
          formatNumber(round1(part), ' 天'),
        ]);
      }
      entitled = round1(entitled);
    } else {
      const current = list.filter((g) => g.start <= asOf).pop();
      periodStart = current?.start ?? addMonths(hired, 6);
      periodEnd = current?.end ?? addMonths(hired, 12);
      entitled = current?.days ?? 0;
      breakdown = list
        .filter((g) => g.start <= asOf + 366)
        .slice(-4)
        .map((g) => [
          `年資滿 ${g.months >= 12 ? `${g.months / 12} 年` : '6 個月'}`,
          `${formatDay(g.start)} – ${formatDay(g.end - 1)}`,
          '依第 38 條級距',
          formatNumber(g.days, ' 天'),
        ]);
    }

    const ratio = weeklyHours / 40;
    const remaining = Math.max(0, entitled - used);
    const dailyWage =
      payType === 'monthly' ? pay / 30 : payType === 'daily' ? pay : pay * 8 * ratio;
    const payout = remaining * dailyWage;
    const partTime = weeklyHours < 40;

    const notes: string[] = [];
    if (service.months < 6)
      notes.push(`年資還沒滿 6 個月，${formatDay(addMonths(hired, 6))} 起才有 3 天特休。`);
    if (used > entitled)
      notes.push(`已休 ${formatNumber(used)} 天，超過這一期的 ${formatNumber(entitled)} 天。`);
    if (partTime)
      notes.push(
        `每週 ${formatNumber(weeklyHours)} 小時是全職的 ${formatNumber(ratio * 100)}%，特休換算為 ${formatNumber(round1(entitled * 8 * ratio))} 小時。`,
      );
    if (remaining > 0)
      notes.push(
        `${formatDay(periodEnd - 1)} 前沒休完的 ${formatNumber(remaining)} 天，雇主要折算工資發給，或經雙方同意遞延到下一年度。`,
      );

    return {
      metrics: [
        {
          label: '這一期特休',
          value: partTime
            ? `${formatNumber(entitled)} 天（${formatNumber(round1(entitled * 8 * ratio))} 小時）`
            : `${formatNumber(entitled)} 天`,
        },
        { label: '剩餘天數', value: formatNumber(remaining, ' 天') },
        { label: '可休期間', value: `${formatDay(periodStart)} – ${formatDay(periodEnd - 1)}` },
        { label: '年資', value: service.text },
        { label: '未休折發工資', value: formatMoney(payout), note: '剩餘天數 × 一日工資' },
      ],
      tables: breakdown.length
        ? [
            {
              caption: calendarYear ? `${dayParts(asOf).year} 年特休分段計算` : '特休發放時間',
              headers: ['年資', '期間', '算式', '天數'],
              rows: breakdown,
            },
          ]
        : [],
      notes,
    };
  },
  limits: [
    '依勞基法第 38 條：滿 6 個月 3 天、滿 1 年 7 天、滿 2 年 10 天、滿 3 年 14 天、滿 5 年 15 天，滿 10 年起每年加 1 天，最多 30 天。',
    '曆年制把每一段年資的天數，依落在當年的日數按比例分配，四捨五入到小數 1 位。公司規定或勞動部試算系統的小數處理可能不同。',
    '一日工資：月薪 ÷ 30、日薪照填、時薪 × 每日工時。月薪要包含每月固定發給的津貼。',
    '兼職依每週工時占 40 小時的比例給假，以每日 8 小時換算成小時。',
    '沒有處理留職停薪、年資併計和公司給的優於法令天數。',
  ],
  sources: [sources.laborStandardsAct],
};
