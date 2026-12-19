import { InputError } from '../format';

/** Maximum data rows a pasted table may hold, to keep the page responsive. */
export const MAX_ROWS = 5000;

/** Rows beyond this are summarized instead of listed in a result table. */
export const MAX_TABLE_ROWS = 200;

/** Counts user-perceived characters; each CJK character, letter or emoji counts 1. */
export function charCount(text: string): number {
  return Array.from(text).length;
}

/** Splits one CSV line, honouring double quotes; tab-separated lines split on tabs. */
function splitLine(line: string, delimiter: string): string[] {
  if (delimiter === '\t') return line.split('\t').map((c) => c.trim());
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (ch === delimiter) {
      cells.push(cell.trim());
      cell = '';
    } else cell += ch;
  }
  cells.push(cell.trim());
  return cells;
}

export interface Row {
  /** 1-based line number in the pasted text, for error messages. */
  line: number;
  cells: string[];
}

/**
 * Splits pasted text into rows. Tabs win over commas so spreadsheet pastes
 * work; blank lines are skipped.
 */
export function parseRows(text: string): Row[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  const delimiter = lines.some((l) => l.includes('\t')) ? '\t' : ',';
  const rows: Row[] = [];
  lines.forEach((raw, index) => {
    if (raw.trim() === '') return;
    rows.push({ line: index + 1, cells: splitLine(raw, delimiter) });
  });
  if (rows.length > MAX_ROWS + 1) throw new InputError(`資料最多 ${MAX_ROWS} 列，請分批貼上。`);
  return rows;
}

export interface Column {
  key: string;
  label: string;
  /** Lowercased header names that map to this column. */
  aliases: readonly string[];
  required?: boolean;
}

const normalizeHeader = (h: string) => h.toLowerCase().replace(/[\s_（）()]/g, '');

/**
 * Reads a pasted table whose first row is a header, matching headers by
 * alias. Returns each data row as a record keyed by column key.
 */
export function parseTable(
  text: string,
  columns: readonly Column[],
  what = '資料',
): { line: number; get: (key: string) => string }[] {
  const rows = parseRows(text);
  if (rows.length === 0) throw new InputError(`請貼上${what}。`);
  const header = rows[0]!.cells.map(normalizeHeader);
  const index = new Map<string, number>();
  for (const column of columns) {
    const aliases = column.aliases.map(normalizeHeader);
    const at = header.findIndex((h) => aliases.includes(h));
    if (at >= 0) index.set(column.key, at);
    else if (column.required)
      throw new InputError(`第一列要有「${column.label}」欄位名稱，請確認標題列。`);
  }
  if (rows.length < 2) throw new InputError(`${what}只有標題列，請貼上資料列。`);
  return rows.slice(1).map((row) => ({
    line: row.line,
    get: (key: string) => {
      const at = index.get(key);
      return at === undefined ? '' : (row.cells[at] ?? '');
    },
  }));
}

/** Parses a number cell, tolerating thousands separators, currency marks and %. */
export function parseCell(cell: string, label: string, line: number, allowEmpty = false): number {
  const raw = cell.replace(/NT\$|\$|元|,|%|\s/g, '');
  if (raw === '' || raw === '-' || raw === '--') {
    if (allowEmpty) return 0;
    throw new InputError(`第 ${line} 行的「${label}」沒有填。`);
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new InputError(`第 ${line} 行的「${label}」要填數字。`);
  if (value < 0) throw new InputError(`第 ${line} 行的「${label}」不能是負數。`);
  return value;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** Keeps a result table readable; the caller adds a note when rows were cut. */
export function capRows<T>(rows: readonly T[]): { rows: T[]; cut: number } {
  return {
    rows: rows.slice(0, MAX_TABLE_ROWS),
    cut: Math.max(0, rows.length - MAX_TABLE_ROWS),
  };
}

/** Splits a comma, 、 or newline separated list into trimmed, non-empty items. */
export function splitList(text: string): string[] {
  return text
    .split(/[,，、\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---------- dates (UTC calendar days, no time zone drift) ----------

const DAY = 86_400_000;

export function parseDate(text: string, label: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  if (!match) throw new InputError(`「${label}」請用 YYYY-MM-DD 格式。`);
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (
    date.getUTCFullYear() !== Number(match[1]) ||
    date.getUTCMonth() !== Number(match[2]) - 1 ||
    date.getUTCDate() !== Number(match[3])
  )
    throw new InputError(`「${label}」不是有效的日期。`);
  return date;
}

export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY);

export const diffDays = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY);

const weekdays = ['日', '一', '二', '三', '四', '五', '六'];

/** "2027-02-06（六）" */
export function formatDate(date: Date): string {
  const iso = date.toISOString().slice(0, 10);
  return `${iso}（${weekdays[date.getUTCDay()]}）`;
}

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** Today's calendar date in Taiwan (UTC+8), as a UTC-midnight Date. */
export function taipeiToday(now = new Date()): Date {
  const shifted = new Date(now.getTime() + 8 * 3_600_000);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
}

/** Pass/fail marker used in rule tables. */
export const mark = (ok: boolean) => (ok ? '符合' : '不符合');
