import { InputError } from '../format';

/** A pasted table: header names plus data rows, with original line numbers. */
export interface Table {
  headers: string[];
  rows: { line: number; cells: string[] }[];
}

/** A column the tool looks for, matched by any of its accepted header names. */
export interface ColumnSpec {
  key: string;
  /** Name shown in error messages. */
  label: string;
  /** Accepted header names; compared after normalization. */
  names: readonly string[];
  optional?: boolean;
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim() !== '') ?? '';
  let tabs = 0;
  let commas = 0;
  let semicolons = 0;
  let quoted = false;
  for (const char of firstLine) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && char === '\t') tabs++;
    else if (!quoted && char === ',') commas++;
    else if (!quoted && char === ';') semicolons++;
  }
  if (tabs > 0) return '\t';
  if (commas === 0 && semicolons > 0) return ';';
  return ',';
}

/** Splits delimited text into records, honouring RFC 4180 quotes and quoted newlines. */
function splitRecords(text: string, delimiter: string) {
  const records: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let start = 1;
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else {
        if (char === '\n') line++;
        cell += char;
      }
      continue;
    }
    if (char === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (char === delimiter) {
      cells.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      cells.push(cell);
      records.push({ line: start, cells });
      cells = [];
      cell = '';
      line++;
      start = line;
    } else cell += char;
  }
  cells.push(cell);
  records.push({ line: start, cells });
  return records
    .map((r) => ({ line: r.line, cells: r.cells.map((c) => c.trim()) }))
    .filter((r) => r.cells.some((c) => c !== ''));
}

/**
 * Parses CSV or TSV pasted from a spreadsheet. The first non-empty row is the
 * header. Handles a UTF-8 BOM, quoted cells, tabs, commas and blank rows.
 */
export function parseTable(text: string, name = '表格'): Table {
  const clean = text.replace(/^﻿/, '');
  const records = splitRecords(clean, detectDelimiter(clean));
  const [header, ...rows] = records;
  if (!header || rows.length === 0)
    throw new InputError(`請在「${name}」貼上含標題列的表格，至少要有一列資料。`);
  return { headers: header.cells, rows };
}

/** Lowercase, full-width to half-width, drop spaces, punctuation and units in brackets. */
export function normalizeHeader(name: string): string {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[(（[【].*?[)）\]】]/g, '')
    .replace(/[\s_\-.:：/]/g, '');
}

/** Finds each column by header name; throws InputError naming the missing column. */
export function mapColumns<K extends string>(
  table: Table,
  specs: readonly (ColumnSpec & { key: K })[],
  name = '表格',
): Record<K, number> {
  const normalized = table.headers.map(normalizeHeader);
  const result = {} as Record<K, number>;
  for (const spec of specs) {
    const index = normalized.findIndex((h) => spec.names.some((n) => normalizeHeader(n) === h));
    if (index < 0 && !spec.optional) {
      throw new InputError(
        `「${name}」找不到「${spec.label}」欄。可接受的欄名：${spec.names.join('、')}。`,
      );
    }
    result[spec.key] = index;
  }
  return result;
}

/** Cell text, or '' when the column is missing. */
export function cell(cells: readonly string[], index: number): string {
  return index < 0 ? '' : (cells[index] ?? '').trim();
}

/**
 * Parses a number cell such as "1,234", "NT$1,234", "1,234 元", "12.5%" or
 * "（120）". Returns NaN when the cell is not a number and null when empty.
 * Percent signs are dropped; use readRate for ratios.
 */
export function parseNumberCell(raw: string): number | null {
  let text = raw.normalize('NFKC').trim();
  if (text === '' || text === '-' || text === '--') return null;
  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  text = text.replace(/nt\$|us\$|\$|元|円|%|,|\s/gi, '');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(text)) return Number.NaN;
  const value = Number(text);
  return negative ? -value : value;
}

/** Reads a required number cell, throwing a message with the line number. */
export function readCellNumber(
  cells: readonly string[],
  index: number,
  label: string,
  line: number,
  fallback?: number,
): number {
  const raw = cell(cells, index);
  const value = parseNumberCell(raw);
  if (value === null) {
    if (fallback !== undefined) return fallback;
    throw new InputError(`第 ${line} 列的「${label}」是空的。`);
  }
  if (Number.isNaN(value)) throw new InputError(`第 ${line} 列的「${label}」不是數字：${raw}`);
  return value;
}

/**
 * Reads a rate cell as a ratio. "45%" and "45" mean 45%; "0.45" also means 45%
 * because rates above 1 are treated as whole percents.
 */
export function readCellRate(
  cells: readonly string[],
  index: number,
  label: string,
  line: number,
): number {
  const raw = cell(cells, index);
  const value = readCellNumber(cells, index, label, line);
  return raw.includes('%') || value > 1 ? value / 100 : value;
}

/** Reads a cell that is always a percent: "2", "2%" and "2.0 %" all mean 2%. */
export function readCellPercent(
  cells: readonly string[],
  index: number,
  label: string,
  line: number,
): number {
  return readCellNumber(cells, index, label, line) / 100;
}

/** Splits text into blocks separated by lines that contain only "---". */
export function splitBlocks(text: string): string[] {
  return text
    .split(/^\s*-{3,}\s*$/m)
    .map((b) => b.trim())
    .filter((b) => b !== '');
}
