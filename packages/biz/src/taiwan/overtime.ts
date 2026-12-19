import {
  formatMoney,
  formatNumber,
  InputError,
  readNumber,
  readText,
  readToggle,
  type FieldSpec,
  type ToolSpec,
} from '../format';
import { overtimeRules as rules, sources } from './data';

const fields = [
  {
    key: 'payType',
    label: '計薪方式',
    kind: 'select',
    default: 'monthly',
    options: [
      { value: 'monthly', label: '月薪' },
      { value: 'hourly', label: '時薪' },
    ],
  },
  {
    key: 'pay',
    label: '月薪或時薪',
    kind: 'money',
    default: '36000',
    unit: '元',
    min: 1,
    max: 10_000_000,
    hint: '月薪要包含每月固定津貼，例如伙食費、職務加給。',
  },
  {
    key: 'rows',
    label: '出勤紀錄',
    kind: 'textarea',
    default: '平日, 10, 8\n休息日, 9, 2\n國定假日, 8, 1',
    rows: 5,
    hint: '每行一種：日別, 當天工作時數, 天數。日別填平日、休息日、國定假日或特休。',
  },
  {
    key: 'extended',
    label: '已經工會或勞資會議同意延長上限',
    kind: 'toggle',
    default: 'false',
  },
] as const satisfies readonly FieldSpec[];

type DayType = 'weekday' | 'rest' | 'holiday';
const dayTypes: Record<string, DayType> = {
  平日: 'weekday',
  工作日: 'weekday',
  休息日: 'rest',
  國定假日: 'holiday',
  國假: 'holiday',
  特休: 'holiday',
  特休日: 'holiday',
};
const dayLabels: Record<DayType, string> = {
  weekday: '平日',
  rest: '休息日',
  holiday: '國定假日／特休',
};

/** Pay for hours split into [hours, multiplier] bands, plus the formula text. */
function banded(hours: number, bands: readonly (readonly [number, number])[], rate: number) {
  let left = hours;
  let pay = 0;
  const parts: string[] = [];
  for (const [size, mult] of bands) {
    if (left <= 0) break;
    const h = Math.min(size, left);
    pay += h * rate * mult;
    parts.push(`${formatNumber(h)} 小時 × ${Math.round(mult * 3)}/3`);
    left -= h;
  }
  return { pay, parts };
}

export interface OvertimeDay {
  pay: number;
  /** Hours that count toward the monthly overtime cap. */
  capHours: number;
  formula: string;
}

/** Overtime pay for one day of the given type and total worked hours. */
export function overtimeForDay(
  type: DayType,
  hours: number,
  hourly: number,
  monthly: boolean,
): OvertimeDay {
  if (type === 'weekday') {
    const extra = Math.max(0, hours - rules.normalDailyHours);
    const { pay, parts } = banded(extra, rules.weekday, hourly);
    return { pay, capHours: extra, formula: parts.join(' + ') || '沒有延長工時' };
  }
  if (type === 'rest') {
    const { pay, parts } = banded(hours, rules.restDay, hourly);
    return { pay, capHours: hours, formula: parts.join(' + ') };
  }
  const within = Math.min(hours, rules.normalDailyHours);
  const base = monthly ? rules.normalDailyHours * hourly : within * hourly;
  const extra = Math.max(0, hours - rules.normalDailyHours);
  const { pay, parts } = banded(extra, rules.holidayExtra, hourly);
  const baseText = monthly ? '加發一日工資' : `加發 ${formatNumber(within)} 小時工資`;
  return {
    pay: base + pay,
    capHours: extra,
    formula: [baseText, ...parts].join(' + '),
  };
}

export const overtimePay: ToolSpec = {
  id: 'overtime-pay',
  fields,
  compute(values) {
    const monthly = readText(values, 'payType') === 'monthly';
    const pay = readNumber(values, fields, 'pay');
    const extended = readToggle(values, 'extended');
    const hourly = monthly ? pay / rules.daysPerMonth / rules.normalDailyHours : pay;
    const lines = readText(values, 'rows')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) throw new InputError('請在「出勤紀錄」填至少一行。');

    let total = 0;
    let capHours = 0;
    const rows: string[][] = [];
    const notes: string[] = [];
    lines.forEach((line, i) => {
      const cells = line.split(/[,，\t]/).map((c) => c.trim());
      const type = dayTypes[cells[0] ?? ''];
      const hours = Number(cells[1]);
      const days = cells[2] === undefined || cells[2] === '' ? 1 : Number(cells[2]);
      if (!type) throw new InputError(`第 ${i + 1} 行的日別要填平日、休息日、國定假日或特休。`);
      if (!Number.isFinite(hours) || hours <= 0 || hours > 24)
        throw new InputError(`第 ${i + 1} 行的工作時數要填 0 到 24 之間的數字。`);
      if (!Number.isInteger(days) || days < 1 || days > 31)
        throw new InputError(`第 ${i + 1} 行的天數要填 1 到 31 的整數。`);
      if (hours > rules.maxDailyHours)
        notes.push(
          `第 ${i + 1} 行一天工作 ${formatNumber(hours)} 小時，超過勞基法第 32 條每日 12 小時的上限；超過的部分仍照最後一段倍率計算。`,
        );
      const day = overtimeForDay(type, Math.min(hours, rules.maxDailyHours), hourly, monthly);
      const beyond = Math.max(0, hours - rules.maxDailyHours);
      const lastMult = type === 'rest' ? 8 / 3 : 5 / 3;
      const dayPay = day.pay + beyond * hourly * lastMult;
      const dayCap = day.capHours + beyond;
      total += dayPay * days;
      capHours += dayCap * days;
      rows.push([
        dayLabels[type],
        formatNumber(hours, ' 小時'),
        formatNumber(days, ' 天'),
        day.formula,
        formatMoney(dayPay * days),
      ]);
    });

    const cap = extended ? rules.extendedMonthlyCap : rules.monthlyCap;
    const over = capHours > cap;
    if (over)
      notes.push(
        `延長工時 ${formatNumber(capHours)} 小時，超過每月 ${cap} 小時的上限 ${formatNumber(capHours - cap)} 小時。`,
      );
    else
      notes.push(
        `延長工時 ${formatNumber(capHours)} 小時，距離每月 ${cap} 小時上限還有 ${formatNumber(cap - capHours)} 小時。`,
      );
    if (extended)
      notes.push(
        `放寬到每月 ${rules.extendedMonthlyCap} 小時時，每 3 個月合計不能超過 ${rules.quarterlyCap} 小時。`,
      );

    return {
      metrics: [
        { label: '加班費合計', value: formatMoney(total) },
        {
          label: '計入上限的延長工時',
          value: `${formatNumber(capHours)} / ${cap} 小時`,
          tone: over ? 'bad' : 'good',
        },
        {
          label: '平日每小時工資',
          value: formatNumber(Math.round(hourly * 100) / 100, ' 元'),
          ...(monthly ? { note: '月薪 ÷ 30 ÷ 8' } : {}),
        },
      ],
      tables: [
        {
          caption: '加班費明細',
          headers: ['日別', '當天工時', '天數', '算式（每天）', '小計'],
          rows,
        },
      ],
      notes,
    };
  },
  limits: [
    '平日延長工時：第 1–2 小時 × 4/3，第 3–4 小時 × 5/3（勞基法第 24 條第 1 項）。',
    '休息日出勤：第 1–2 小時 × 4/3，第 3–8 小時 × 5/3，第 9–12 小時 × 8/3（第 24 條第 2 項），全部時數計入每月上限。',
    '國定假日與特休日出勤：8 小時內月薪制加發一日工資、時薪制照出勤時數加發；第 9–10 小時 × 4/3，第 11–12 小時 × 5/3（第 39 條），超過 8 小時的部分計入上限。',
    '每月延長工時上限 46 小時；經工會或勞資會議同意可到 54 小時，每 3 個月不超過 138 小時（第 32 條第 2 項）。這裡只檢查單月。',
    '沒有處理例假日出勤（第 40 條）、補休（第 32 條之 1）和變形工時。金額四捨五入到元。',
  ],
  sources: [sources.laborStandardsAct],
};
