import {
  formatNumber,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type ToolSpec,
} from '../format';
import { formatDay, isCovered, offDayName, outsideNote, parseDay, weekday } from './calendar';
import { overtimeRules, scheduleRules, sources } from './data';

const fields = [
  {
    key: 'shifts',
    label: '班表',
    kind: 'textarea',
    default: [
      '小美, 2026-12-21, 09:00, 18:00, 60',
      '小美, 2026-12-22, 09:00, 18:00, 60',
      '小美, 2026-12-23, 09:00, 18:00, 60',
      '小美, 2026-12-24, 09:00, 18:00, 60',
      '小美, 2026-12-25, 09:00, 18:00, 60',
      '小美, 2026-12-26, 09:00, 18:00, 60',
      '阿哲, 2026-12-21, 14:00, 23:00, 60',
      '阿哲, 2026-12-22, 08:00, 17:00, 60',
      '阿哲, 2026-12-23, 10:00, 22:30, 30',
      '小芳, 2026-12-26, 10:00, 16:00, 0',
    ].join('\n'),
    rows: 10,
    hint: '每行一班：姓名, 日期, 上班, 下班, 休息分鐘。下班早於上班視為跨夜。',
  },
  {
    key: 'weeklyHours',
    label: '每週正常工時上限',
    kind: 'number',
    default: '40',
    unit: '小時',
    min: 1,
    max: 40,
    hint: '兼職可以填約定的每週工時。',
  },
] as const satisfies readonly FieldSpec[];

interface Shift {
  name: string;
  day: number;
  start: number;
  end: number;
  breakMinutes: number;
  work: number;
}

type Level = 'bad' | 'warn';
interface Finding {
  level: Level;
  name: string;
  day: number;
  rule: string;
  text: string;
}

const hm = (minutes: number) => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const hours = (minutes: number) => formatNumber(Math.round((minutes / 60) * 100) / 100, ' 小時');

function parseTime(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return minutes <= 24 * 60 ? minutes : null;
}

function parseShifts(text: string): Shift[] {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) throw new InputError('請在「班表」填至少一班。');
  if (lines.length > 2000) throw new InputError('班表最多 2,000 行。');
  return lines.flatMap((line, i) => {
    const cells = line.split(/[,，\t]/).map((c) => c.trim());
    const [name, dateText, startText, endText, breakText] = cells;
    const day = parseDay(dateText ?? '');
    if (day === null) {
      if (i === 0 && !/\d/.test(dateText ?? '')) return []; // header
      throw new InputError(`第 ${i + 1} 行的日期看不懂，請用 2026-12-21 的格式。`);
    }
    if (!name) throw new InputError(`第 ${i + 1} 行少了姓名。`);
    const startMin = parseTime(startText ?? '');
    const endMin = parseTime(endText ?? '');
    if (startMin === null || endMin === null)
      throw new InputError(`第 ${i + 1} 行的上下班時間要用 24 小時制，例如 09:00。`);
    const breakMinutes = breakText ? Number(breakText) : 0;
    if (!Number.isInteger(breakMinutes) || breakMinutes < 0)
      throw new InputError(`第 ${i + 1} 行的休息分鐘要填 0 以上的整數。`);
    const start = day * 1440 + startMin;
    const end = day * 1440 + endMin + (endMin <= startMin ? 1440 : 0);
    const work = end - start - breakMinutes;
    if (work <= 0) throw new InputError(`第 ${i + 1} 行扣掉休息後沒有工作時間。`);
    return [{ name, day, start, end, breakMinutes, work }];
  });
}

/** Monday of the week containing the day. */
const weekStart = (day: number) => day - ((weekday(day) + 6) % 7);

export function checkSchedule(shifts: readonly Shift[], weeklyLimit: number) {
  const findings: Finding[] = [];
  const people = new Map<string, Shift[]>();
  for (const s of shifts) people.set(s.name, [...(people.get(s.name) ?? []), s]);
  const summary: string[][] = [];

  for (const [name, list] of people) {
    list.sort((a, b) => a.start - b.start);

    for (const s of list) {
      if (
        s.end - s.start > scheduleRules.breakAfterHours * 60 &&
        s.breakMinutes < scheduleRules.minBreakMinutes
      )
        findings.push({
          level: 'bad',
          name,
          day: s.day,
          rule: '第 35 條',
          text: `${hm(s.start)}–${hm(s.end)} 連續 ${hours(s.end - s.start)}，休息只有 ${s.breakMinutes} 分鐘，工作 4 小時要有至少 30 分鐘休息。`,
        });
      const holiday = offDayName(s.day);
      if (holiday && holiday !== '週末')
        findings.push({
          level: 'warn',
          name,
          day: s.day,
          rule: '第 39 條',
          text: `${holiday}出勤，工資要加倍發給，並要員工同意。`,
        });
    }

    const byDay = new Map<number, number>();
    for (const s of list) byDay.set(s.day, (byDay.get(s.day) ?? 0) + s.work);
    let overtime = 0;
    for (const [day, minutes] of byDay) {
      if (minutes > overtimeRules.maxDailyHours * 60)
        findings.push({
          level: 'bad',
          name,
          day,
          rule: '第 32 條',
          text: `一天工作 ${hours(minutes)}，正常工時加延長工時不能超過 12 小時。`,
        });
      else if (minutes > overtimeRules.normalDailyHours * 60)
        findings.push({
          level: 'warn',
          name,
          day,
          rule: '第 30、24 條',
          text: `一天工作 ${hours(minutes)}，超過 8 小時的部分（${hours(minutes - 480)}）是延長工時，要給加班費。`,
        });
      overtime += Math.max(0, minutes - overtimeRules.normalDailyHours * 60);
    }

    let minGap = Infinity;
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1]!;
      const next = list[i]!;
      if (next.day === prev.day) continue;
      const gap = next.start - prev.end;
      minGap = Math.min(minGap, gap);
      if (gap < scheduleRules.minRestBetweenShifts * 60)
        findings.push({
          level: 'bad',
          name,
          day: next.day,
          rule: '第 34 條',
          text: `前一班 ${hm(prev.end)} 下班，間隔只有 ${hours(Math.max(0, gap))}，換班至少要間隔 11 小時。`,
        });
    }

    const weeks = new Map<number, number>();
    for (const [day, minutes] of byDay) {
      const normal = Math.min(minutes, overtimeRules.normalDailyHours * 60);
      weeks.set(weekStart(day), (weeks.get(weekStart(day)) ?? 0) + normal);
    }
    for (const [week, minutes] of weeks) {
      if (minutes > weeklyLimit * 60) {
        overtime += minutes - weeklyLimit * 60;
        findings.push({
          level: 'warn',
          name,
          day: week,
          rule: '第 30 條',
          text: `${formatDay(week)} 這週正常工時 ${hours(minutes)}，超過每週 ${formatNumber(weeklyLimit)} 小時，超過的部分是延長工時。`,
        });
      }
    }

    const workDays = [...byDay.keys()].sort((a, b) => a - b);
    let worstWindow: { start: number; count: number } | null = null;
    for (const d of workDays) {
      const count = workDays.filter((w) => w >= d && w < d + 7).length;
      if (count >= 6 && (!worstWindow || count > worstWindow.count))
        worstWindow = { start: d, count };
    }
    if (worstWindow)
      findings.push(
        worstWindow.count === 7
          ? {
              level: 'bad',
              name,
              day: worstWindow.start,
              rule: '第 36 條',
              text: `${formatDay(worstWindow.start)} 起連續 7 天都排班，每 7 天至少要有 1 天例假和 1 天休息日。`,
            }
          : {
              level: 'warn',
              name,
              day: worstWindow.start,
              rule: '第 36 條',
              text: `${formatDay(worstWindow.start)} 起 7 天內排了 6 天，只剩 1 天休息；第 6 天要當休息日出勤，給休息日加班費並經本人同意。`,
            },
      );

    const months = new Set(workDays.map((d) => formatDay(d).slice(0, 7)));
    if (months.size === 1 && overtime > overtimeRules.monthlyCap * 60)
      findings.push({
        level: 'warn',
        name,
        day: workDays[0]!,
        rule: '第 32 條',
        text: `這份班表的延長工時 ${hours(overtime)}，超過每月 46 小時。`,
      });

    let longest = 0;
    for (const m of byDay.values()) longest = Math.max(longest, m);
    summary.push([
      name,
      formatNumber(byDay.size, ' 天'),
      hours(list.reduce((s, x) => s + x.work, 0)),
      hours(longest),
      Number.isFinite(minGap) ? hours(minGap) : '—',
      hours(overtime),
    ]);
  }

  findings.sort((a, b) =>
    a.level === b.level
      ? a.day - b.day || a.name.localeCompare(b.name)
      : a.level === 'bad'
        ? -1
        : 1,
  );
  return { findings, summary };
}

export const shiftCheck: ToolSpec = {
  id: 'shift-check',
  fields,
  compute(values) {
    const shifts = parseShifts(readText(values, 'shifts'));
    if (shifts.length === 0) throw new InputError('請在「班表」填至少一班。');
    const weeklyLimit = readNumber(values, fields, 'weeklyHours');
    const { findings, summary } = checkSchedule(shifts, weeklyLimit);
    const bad = findings.filter((f) => f.level === 'bad').length;
    const warn = findings.length - bad;
    const totalWork = shifts.reduce((s, x) => s + x.work, 0);

    const notes: string[] = [];
    if (bad) notes.push(`有 ${bad} 處違反勞基法，排班前要先調整。`);
    else notes.push('沒有發現違反工時、休息和換班間隔的排班。');
    if (warn) notes.push(`${warn} 處合法但要給加班費、加倍工資或取得員工同意。`);
    if (shifts.some((s) => !isCovered(s.day))) notes.push(outsideNote());

    const sorted = [...shifts].sort((a, b) => a.start - b.start || a.name.localeCompare(b.name));
    return {
      metrics: [
        { label: '需要調整', value: formatNumber(bad, ' 處'), tone: bad ? 'bad' : 'good' },
        { label: '提醒', value: formatNumber(warn, ' 處'), tone: warn ? 'warn' : 'good' },
        { label: '人數', value: formatNumber(summary.length, ' 人') },
        { label: '總工時', value: hours(totalWork), note: '已扣休息時間' },
      ],
      tables: [
        ...(findings.length
          ? [
              {
                caption: '檢查結果',
                headers: ['結果', '姓名', '日期', '條文', '說明'],
                rows: findings.map((f) => [
                  f.level === 'bad' ? '違反' : '提醒',
                  f.name,
                  formatDay(f.day),
                  f.rule,
                  f.text,
                ]),
              },
            ]
          : []),
        {
          caption: '每人工時',
          headers: ['姓名', '上班天數', '總工時', '最長單日', '最短換班間隔', '延長工時'],
          rows: summary,
        },
        {
          caption: '班表',
          headers: ['日期', '姓名', '時段', '休息', '工時'],
          rows: sorted.map((s) => [
            formatDay(s.day),
            s.name,
            `${hm(s.start)}–${hm(s.end)}${s.end - s.day * 1440 > 1440 ? '（跨夜）' : ''}`,
            `${s.breakMinutes} 分鐘`,
            hours(s.work),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '有檢查：每日正常工時 8 小時與含延長工時 12 小時（第 30、32 條）、每週正常工時（第 30 條）、工作 4 小時至少休息 30 分鐘（第 35 條）、換班間隔至少 11 小時（第 34 條）、每 7 天 1 天例假加 1 天休息日（第 36 條）、國定假日出勤（第 39 條），以及班表落在同一個月時的每月延長工時 46 小時（第 32 條）。',
    '沒有檢查：二週、四週、八週變形工時（第 30 條第 2、3 項、第 30 條之 1）、經核備把換班間隔縮短為 8 小時（第 34 條但書）、例假調移（第 36 條第 4、5 項）、女性夜間工作（第 49 條）、童工與未成年（第 44 到 48 條）、第 84 條之 1 工作者。',
    '同一天的多段班（例如午晚班）視為同一個工作日，不檢查兩段之間的 11 小時間隔。每日工時以上班日期歸屬，跨夜班算在上班那一天。',
    '國定假日依政府行政機關辦公日曆表，公司另行約定調移的日期請自行判斷。',
  ],
  sources: [sources.laborStandardsAct, sources.calendar],
};
