import { InputError } from '../format';

/** A wall-clock date and optional time, taken literally without time zone conversion. */
export interface LocalDate {
  year: number;
  month: number;
  day: number;
  /** Days since 1970-01-01, for differences and sorting. */
  dayNumber: number;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  hour?: number;
  minute?: number;
  /** dayNumber plus the time of day as a fraction. */
  time: number;
}

const DAY = 86_400_000;

function build(year: number, month: number, day: number, hour?: number, minute?: number) {
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  )
    return null;
  if (hour !== undefined && (hour > 23 || (minute ?? 0) > 59)) return null;
  const dayNumber = Math.round(ms / DAY);
  const date: LocalDate = {
    year,
    month,
    day,
    dayNumber,
    weekday: check.getUTCDay(),
    time: dayNumber + ((hour ?? 0) * 60 + (minute ?? 0)) / 1440,
  };
  if (hour !== undefined) {
    date.hour = hour;
    date.minute = minute ?? 0;
  }
  return date;
}

function fullYear(raw: string): number {
  const value = Number(raw);
  // 民國年：三位數以下且小於 1911。
  if (raw.length <= 3 && value < 1911) return value + 1911;
  return value;
}

function parseTime(rest: string) {
  const match =
    /(上午|下午|早上|中午|晚上|am|pm)?\s*(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(am|pm)?/i.exec(
      rest,
    );
  if (!match) return {};
  let hour = Number(match[2]);
  const minute = Number(match[3]);
  const marker = (match[1] ?? match[4] ?? '').toLowerCase();
  if (['下午', '晚上', 'pm'].includes(marker) && hour < 12) hour += 12;
  if (['上午', '早上', 'am'].includes(marker) && hour === 12) hour = 0;
  if (marker === '中午' && hour < 11) hour += 12;
  return { hour, minute };
}

/**
 * Parses dates such as 2026/12/05 14:30, 2026-12-05T14:30:00+08:00,
 * 2026年12月5日, 民國 115/12/05, 12/05/2026 and 下午 2:30. Returns null when
 * the text is not a date. `dayFirst` decides the order of DD/MM/YYYY input.
 */
export function parseDate(raw: string, dayFirst = false): LocalDate | null {
  const text = raw
    .normalize('NFKC')
    .trim()
    .replace(/^民國\s*/, '');
  if (text === '') return null;
  let match = /^(\d{2,4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?(.*)$/.exec(text);
  if (!match) match = /^(\d{2,4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)(.*)$/.exec(text);
  if (match) {
    const rest = match[4] ?? '';
    const { hour, minute } = parseTime(rest);
    return build(fullYear(match[1]!), Number(match[2]), Number(match[3]), hour, minute);
  }
  match = /^(\d{4})\s*(?:[-/.]|年)\s*(\d{1,2})\s*月?$/.exec(text);
  if (match) return build(Number(match[1]), Number(match[2]), 1);
  match = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?!\d)(.*)$/.exec(text);
  if (match) {
    const { hour, minute } = parseTime(match[4] ?? '');
    const a = Number(match[1]);
    const b = Number(match[2]);
    return dayFirst
      ? build(Number(match[3]), b, a, hour, minute)
      : build(Number(match[3]), a, b, hour, minute);
  }
  return null;
}

/** True when a column of D/M/YYYY values must be day-first because some first part exceeds 12. */
export function detectDayFirst(values: readonly string[]): boolean {
  return values.some((v) => {
    const match = /^\s*(\d{1,2})[-/.](\d{1,2})[-/.]\d{4}/.exec(v.normalize('NFKC'));
    return match !== null && Number(match[1]) > 12;
  });
}

/** Parses a required date cell, throwing a message with the line number. */
export function readCellDate(raw: string, label: string, line: number, dayFirst = false) {
  const date = parseDate(raw, dayFirst);
  if (!date) throw new InputError(`第 ${line} 列的「${label}」不是日期：${raw || '（空白）'}`);
  return date;
}

/** Parses a date form field (YYYY-MM-DD); empty returns null. */
export function readDateField(raw: string, label: string): LocalDate | null {
  if (raw.trim() === '') return null;
  const date = parseDate(raw);
  if (!date) throw new InputError(`「${label}」不是日期。`);
  return date;
}

/** ISO date text for a day number, e.g. 2026-12-05. */
export function formatDay(dayNumber: number): string {
  return new Date(dayNumber * DAY).toISOString().slice(0, 10);
}

/** Month key such as 2026-12, and an index for month arithmetic. */
export function monthIndex(date: Pick<LocalDate, 'year' | 'month'>): number {
  return date.year * 12 + date.month - 1;
}

export function formatMonth(index: number): string {
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export const weekdayNames = ['日', '一', '二', '三', '四', '五', '六'] as const;
