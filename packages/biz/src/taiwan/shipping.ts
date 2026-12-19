import {
  formatNumber,
  formatPercent,
  InputError,
  readNumber,
  readText,
  readToggle,
  type FieldSpec,
  type ResultTable,
  type ToolSpec,
} from '../format';
import {
  addWorkdays,
  dayParts,
  formatDay,
  holidaysBetween,
  isCovered,
  outsideNote,
  parseDay,
  requireDay,
  workdaysInMonth,
} from './calendar';
import { sources } from './data';

const shipFields = [
  { key: 'ordered', label: '下單日', kind: 'date', default: '2026-12-22' },
  {
    key: 'days',
    label: '備貨工作天',
    kind: 'integer',
    default: '3',
    unit: '天',
    min: 0,
    max: 90,
    hint: '填 0 代表當天出貨，遇到假日順延。',
  },
  { key: 'countOrderDay', label: '下單當天算第 1 天', kind: 'toggle', default: 'false' },
  {
    key: 'target',
    label: '希望出貨日',
    kind: 'date',
    default: '2027-02-10',
    hint: '用來反推最晚下單日，不需要可以清空。',
  },
] as const satisfies readonly FieldSpec[];

/** Latest order day whose ship day is on or before `target`; null if none within 200 days. */
export function latestOrderDay(target: number, days: number, countStart: boolean): number | null {
  for (let d = target; d > target - 200; d--) {
    if (addWorkdays(d, days, countStart).day <= target) return d;
  }
  return null;
}

const monthNames = (y: number, m: number) => `${y} 年 ${m} 月`;

export const shipDate: ToolSpec = {
  id: 'ship-date',
  fields: shipFields,
  compute(values) {
    const ordered = requireDay(readText(values, 'ordered'), '下單日');
    const days = readNumber(values, shipFields, 'days');
    const countStart = readToggle(values, 'countOrderDay');
    const targetText = readText(values, 'target');
    const target = targetText === '' ? null : requireDay(targetText, '希望出貨日');

    const result = addWorkdays(ordered, days, countStart);
    const notes: string[] = [];
    let outside = result.outside;
    if (result.holidaysSkipped.length)
      notes.push(
        `中間遇到 ${result.holidaysSkipped.length} 天國定假日：${result.holidaysSkipped.map((d) => formatDay(d)).join('、')}。`,
      );
    const calendarDays = result.day - ordered;
    const metrics = [
      { label: '出貨日', value: formatDay(result.day) },
      { label: '距離下單', value: formatNumber(calendarDays, ' 天'), note: '日曆天' },
    ];
    if (target !== null) {
      const latest = latestOrderDay(target, days, countStart);
      if (latest !== null && !isCovered(latest)) outside = true;
      metrics.push({
        label: `要在 ${formatDay(target)} 前出貨，最晚下單日`,
        value: latest === null ? '來不及' : formatDay(latest),
      });
    }
    if (outside) notes.push(outsideNote());

    const { year, month } = dayParts(result.day);
    const monthRows: string[][] = [];
    for (let i = 0; i < 3; i++) {
      const y = year + Math.floor((month - 1 + i) / 12);
      const m = ((month - 1 + i) % 12) + 1;
      const first = Date.UTC(y, m - 1, 1) / 86_400_000;
      const last = Date.UTC(y, m, 0) / 86_400_000;
      if (!isCovered(first)) continue;
      const names = holidaysBetween(first, last).map(([d, n]) => `${formatDay(d)} ${n}`);
      monthRows.push([
        monthNames(y, m),
        formatNumber(workdaysInMonth(y, m), ' 天'),
        names.join('、') || '—',
      ]);
    }

    const tables: ResultTable[] = monthRows.length
      ? [
          {
            caption: '出貨月份起的上班天數與國定假日',
            headers: ['月份', '上班天數', '國定假日（平日）'],
            rows: monthRows,
          },
        ]
      : [];

    return {
      metrics,
      tables,
      notes: [
        ...notes,
        `可以這樣告訴客人：訂單預計 ${formatDay(result.day)} 出貨，遇到國定假日會順延。`,
      ],
    };
  },
  limits: [
    '工作天扣掉週六、週日和人事行政總處辦公日曆表上的放假日，2026、2027 年都沒有補班日。',
    '民營企業的國定假日補假日可能和政府機關不同，請依公司公告調整。',
    '不含颱風停班、物流商自己的休假和截單時間。',
  ],
  sources: [sources.calendar],
};

// --------------------------------------------------------------- SLA check

const slaFields = [
  {
    key: 'orders',
    label: '訂單清單',
    kind: 'textarea',
    default: [
      '單號, 下單時間, 出貨時間, 物流商',
      'A1001, 2026-12-15 10:20, 2026-12-16 15:00, 黑貓',
      'A1002, 2026-12-15 16:40, 2026-12-21 11:00, 新竹物流',
      'A1003, 2026-12-16 09:05, , 黑貓',
      'A1004, 2026-12-17 13:30, 2026-12-18 17:20, 郵局',
      'A1005, 2026-12-18 08:15, , 新竹物流',
      'A1006, 2026-12-18 20:10, , 郵局',
    ].join('\n'),
    rows: 8,
    hint: '每行一筆：單號, 下單時間, 出貨時間（還沒出貨就留空）, 物流商或負責人。第一行標題可留可刪。',
  },
  {
    key: 'days',
    label: '承諾出貨天數',
    kind: 'integer',
    default: '2',
    unit: '天',
    min: 0,
    max: 60,
  },
  {
    key: 'dayType',
    label: '天數算法',
    kind: 'select',
    default: 'workday',
    options: [
      { value: 'workday', label: '工作天（扣週末與國定假日）' },
      { value: 'calendar', label: '日曆天' },
    ],
  },
  {
    key: 'cutoff',
    label: '截單時間',
    kind: 'text',
    default: '15:00',
    placeholder: '15:00',
    hint: '這個時間以後的訂單從隔天起算，不需要可以清空。',
  },
  { key: 'asOf', label: '檢查日', kind: 'date', default: '2026-12-21' },
] as const satisfies readonly FieldSpec[];

function parseDateTime(text: string): { day: number; minutes: number } | null {
  const match = /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::\d{2})?)?$/.exec(
    text.trim(),
  );
  if (!match) return null;
  const day = parseDay(match[1]!);
  if (day === null) return null;
  const minutes = match[2] ? Number(match[2]) * 60 + Number(match[3]) : 0;
  if (minutes >= 24 * 60) return null;
  return { day, minutes };
}

function parseTime(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return minutes < 24 * 60 ? minutes : null;
}

const MAX_ROWS = 50_000;

export const shipSla: ToolSpec = {
  id: 'ship-sla',
  fields: slaFields,
  compute(values) {
    const days = readNumber(values, slaFields, 'days');
    const workdays = readText(values, 'dayType') === 'workday';
    const cutoffText = readText(values, 'cutoff');
    const cutoff = cutoffText === '' ? null : parseTime(cutoffText);
    if (cutoffText !== '' && cutoff === null)
      throw new InputError('「截單時間」要填 24 小時制時間，例如 15:00。');
    const asOf = requireDay(readText(values, 'asOf'), '檢查日');
    const lines = readText(values, 'orders')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > MAX_ROWS) throw new InputError(`訂單最多 ${MAX_ROWS.toLocaleString()} 筆。`);

    interface Row {
      id: string;
      group: string;
      start: number;
      deadline: number;
      shipped: number | null;
    }
    const rows: Row[] = [];
    let outside = false;
    lines.forEach((line, i) => {
      const cells = line.split(/[,，\t]/).map((c) => c.trim());
      const ordered = parseDateTime(cells[1] ?? '');
      if (!ordered) {
        if (i === 0) return; // header
        throw new InputError(`第 ${i + 1} 行的下單時間看不懂，請用 2026-12-15 10:20 的格式。`);
      }
      const shippedText = cells[2] ?? '';
      const shipped = shippedText === '' ? null : parseDateTime(shippedText);
      if (shippedText !== '' && !shipped)
        throw new InputError(
          `第 ${i + 1} 行的出貨時間看不懂，請用 2026-12-16 15:00 的格式或留空。`,
        );
      const start = ordered.day + (cutoff !== null && ordered.minutes >= cutoff ? 1 : 0);
      let deadline: number;
      if (workdays) {
        const count = addWorkdays(start, days, false);
        if (count.outside) outside = true;
        deadline = count.day;
      } else deadline = start + days;
      rows.push({
        id: cells[0] || `第 ${i + 1} 行`,
        group: cells[3] || '未填',
        start: ordered.day,
        deadline,
        shipped: shipped?.day ?? null,
      });
    });
    if (rows.length === 0) throw new InputError('請在「訂單清單」貼上至少一筆訂單。');

    const shippedRows = rows.filter((r) => r.shipped !== null);
    const onTime = shippedRows.filter((r) => r.shipped! <= r.deadline);
    const overdue = rows.filter((r) => r.shipped === null && r.deadline < asOf);
    const dueSoon = rows.filter(
      (r) => r.shipped === null && r.deadline >= asOf && r.deadline <= asOf + 1,
    );
    const averageDays = shippedRows.length
      ? shippedRows.reduce((s, r) => s + (r.shipped! - r.start), 0) / shippedRows.length
      : NaN;

    const groups = new Map<string, Row[]>();
    for (const r of rows) groups.set(r.group, [...(groups.get(r.group) ?? []), r]);
    const groupRows = [...groups.entries()].map(([name, list]) => {
      const done = list.filter((r) => r.shipped !== null);
      const ok = done.filter((r) => r.shipped! <= r.deadline);
      const avg = done.length
        ? done.reduce((s, r) => s + (r.shipped! - r.start), 0) / done.length
        : NaN;
      return [
        name,
        formatNumber(list.length),
        done.length ? formatPercent(ok.length / done.length) : '—',
        Number.isFinite(avg) ? formatNumber(avg, ' 天') : '—',
        formatNumber(list.filter((r) => r.shipped === null && r.deadline < asOf).length),
      ];
    });

    const action = [
      ...overdue.map((r) => [r.id, r.group, formatDay(r.deadline), `逾期 ${asOf - r.deadline} 天`]),
      ...dueSoon.map((r) => [
        r.id,
        r.group,
        formatDay(r.deadline),
        r.deadline === asOf ? '今天到期' : '明天到期',
      ]),
    ];
    const late = shippedRows
      .filter((r) => r.shipped! > r.deadline)
      .map((r) => [r.id, r.group, formatDay(r.deadline), `晚 ${r.shipped! - r.deadline} 天出貨`]);

    const notes: string[] = [];
    if (overdue.length)
      notes.push(`${overdue.length} 筆訂單已經過了出貨期限還沒出貨，先處理這些。`);
    if (dueSoon.length) notes.push(`${dueSoon.length} 筆訂單今天或明天到期。`);
    if (!overdue.length && !dueSoon.length) notes.push('沒有逾期或快到期的未出貨訂單。');
    if (outside) notes.push(outsideNote());

    return {
      metrics: [
        {
          label: '準時出貨率',
          value: shippedRows.length ? formatPercent(onTime.length / shippedRows.length) : '—',
          note: `${onTime.length} / ${shippedRows.length} 筆已出貨`,
          tone: shippedRows.length && onTime.length === shippedRows.length ? 'good' : 'warn',
        },
        {
          label: '逾期未出貨',
          value: formatNumber(overdue.length, ' 筆'),
          tone: overdue.length ? 'bad' : 'good',
        },
        { label: '今明兩天到期', value: formatNumber(dueSoon.length, ' 筆') },
        {
          label: '平均出貨天數',
          value: Number.isFinite(averageDays) ? formatNumber(averageDays, ' 天') : '—',
          note: '下單日到出貨日的日曆天',
        },
      ],
      tables: [
        ...(action.length
          ? [
              {
                caption: '需要處理的未出貨訂單',
                headers: ['單號', '物流商', '出貨期限', '狀態'],
                rows: action,
                csv: 'pending-orders.csv',
              },
            ]
          : []),
        ...(late.length
          ? [
              {
                caption: '晚出貨的訂單',
                headers: ['單號', '物流商', '出貨期限', '狀態'],
                rows: late,
                csv: 'late-orders.csv',
              },
            ]
          : []),
        {
          caption: '依物流商或負責人',
          headers: ['名稱', '訂單數', '準時率', '平均出貨天數', '逾期未出貨'],
          rows: groupRows,
        },
      ],
      notes,
    };
  },
  limits: [
    '出貨期限：下單日（截單時間以後算隔天）往後數承諾天數；工作天的算法和「出貨工作天計算」相同。',
    '出貨日在期限當天或以前算準時。未出貨的訂單，期限早於檢查日算逾期，期限是檢查日或隔天算快到期。',
    '時間沒有時區，一律當作台灣時間。逾期天數用日曆天計算。',
  ],
  sources: [sources.calendar],
};
