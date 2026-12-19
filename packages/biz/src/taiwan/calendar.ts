/**
 * Date arithmetic on whole days (UTC day numbers) plus Taiwan workday lookups.
 * Day numbers avoid time-zone drift: 0 is 1970-01-01.
 */
import { InputError } from '../format';
import { officeCalendar } from './data';

const DAY_MS = 86_400_000;
const weekdayNames = ['日', '一', '二', '三', '四', '五', '六'];

/** Parses YYYY-MM-DD or YYYY/MM/DD (single-digit month or day allowed); null if invalid. */
export function parseDay(text: string): number | null {
  const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text.trim());
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(y, m - 1, d);
  const check = new Date(time);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d)
    return null;
  return time / DAY_MS;
}

/** Reads a required date field value as a day number. */
export function requireDay(text: string, label: string): number {
  if (text.trim() === '') throw new InputError(`請填寫「${label}」。`);
  const day = parseDay(text);
  if (day === null) throw new InputError(`「${label}」要填日期，例如 2026-12-21。`);
  return day;
}

export function isoDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** 0 is Sunday. */
export function weekday(day: number): number {
  return new Date(day * DAY_MS).getUTCDay();
}

/** 2026/12/28（一） */
export function formatDay(day: number): string {
  return `${isoDay(day).replaceAll('-', '/')}（${weekdayNames[weekday(day)]}）`;
}

/** Calendar year, month (1–12) and day of month. */
export function dayParts(day: number): { year: number; month: number; date: number } {
  const d = new Date(day * DAY_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, date: d.getUTCDate() };
}

export function dayOf(year: number, month: number, date: number): number {
  return Date.UTC(year, month - 1, date) / DAY_MS;
}

/** Same day of month `months` later; clamps to the month end (Aug 31 + 6 → Feb 28/29). */
export function addMonths(day: number, months: number): number {
  const { year, month, date } = dayParts(day);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(date, last)) / DAY_MS;
}

const holidays = new Map(officeCalendar.value.holidays.map(([d, name]) => [parseDay(d)!, name]));
const makeup = new Map(
  officeCalendar.value.makeupWorkdays.map(([d, name]) => [parseDay(d)!, name]),
);
export const calendarStart = parseDay(officeCalendar.from)!;
export const calendarEnd = parseDay(officeCalendar.to)!;

export function isCovered(day: number): boolean {
  return day >= calendarStart && day <= calendarEnd;
}

/** Holiday name, '週末' or null for a workday. */
export function offDayName(day: number): string | null {
  if (makeup.has(day)) return null;
  const name = holidays.get(day);
  if (name) return name;
  const wd = weekday(day);
  return wd === 0 || wd === 6 ? '週末' : null;
}

export function isWorkday(day: number): boolean {
  return offDayName(day) === null;
}

export interface WorkdayCount {
  day: number;
  /** Holidays (not plain weekends) passed over, in order. */
  holidaysSkipped: readonly number[];
  /** The count touched dates without holiday data, where only weekends were skipped. */
  outside: boolean;
}

/**
 * The n-th workday from `start`. With `countStart`, a workday start is day 1;
 * otherwise counting begins the next day. n = 0 means the first workday on or
 * after `start`.
 */
export function addWorkdays(start: number, n: number, countStart: boolean): WorkdayCount {
  const skipped: number[] = [];
  let outside = false;
  const visit = (day: number) => {
    if (!isCovered(day)) outside = true;
    if (!isWorkday(day) && holidays.has(day)) skipped.push(day);
  };
  let day = start;
  if (n === 0) {
    visit(day);
    while (!isWorkday(day)) visit(++day);
    return { day, holidaysSkipped: skipped, outside };
  }
  let counted = 0;
  if (countStart) {
    visit(day);
    if (isWorkday(day)) counted = 1;
  }
  while (counted < n) {
    day++;
    visit(day);
    if (isWorkday(day)) counted++;
  }
  return { day, holidaysSkipped: skipped, outside };
}

/** Workdays in a calendar month. */
export function workdaysInMonth(year: number, month: number): number {
  const start = dayOf(year, month, 1);
  const end = dayOf(year, month + 1, 1);
  let count = 0;
  for (let d = start; d < end; d++) if (isWorkday(d)) count++;
  return count;
}

export function holidaysBetween(from: number, to: number): [number, string][] {
  return [...holidays.entries()].filter(([d]) => d >= from && d <= to).sort((a, b) => a[0] - b[0]);
}

export function outsideNote(): string {
  return `國定假日資料只涵蓋 ${officeCalendar.from} 到 ${officeCalendar.to}，範圍外的日期只扣掉週末，請自行確認。`;
}
