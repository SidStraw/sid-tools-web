import { InputError } from '../format';

/** One non-empty line of pasted tabular text, with its 1-based line number. */
export interface Row {
  line: number;
  cells: string[];
}

/**
 * Splits pasted text into rows. Cells are separated by tabs (spreadsheet paste)
 * or commas; blank lines and lines starting with # are skipped. Thousands
 * separators inside numbers are not supported in comma mode, so tab-separated
 * rows are tried first.
 */
export function parseRows(text: string): Row[] {
  const rows: Row[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) return;
    const cells = (line.includes('\t') ? line.split('\t') : line.split(/[,，]/)).map((c) =>
      c.trim(),
    );
    rows.push({ line: index + 1, cells });
  });
  return rows;
}

/** Parses one numeric cell, naming the line and column in the error. */
export function cellNumber(
  row: Row,
  index: number,
  label: string,
  options: { min?: number; max?: number; optional?: boolean } = {},
): number {
  const raw = (row.cells[index] ?? '').replaceAll(',', '').replace(/%$/, '').trim();
  if (raw === '') {
    if (options.optional) return Number.NaN;
    throw new InputError(`第 ${row.line} 行缺少「${label}」。`);
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new InputError(`第 ${row.line} 行的「${label}」要填數字。`);
  if (options.min !== undefined && value < options.min)
    throw new InputError(`第 ${row.line} 行的「${label}」不能小於 ${options.min}。`);
  if (options.max !== undefined && value > options.max)
    throw new InputError(`第 ${row.line} 行的「${label}」不能大於 ${options.max}。`);
  return value;
}

/** True when a cell holds a number, used to skip a header row. */
export function isNumeric(cell: string | undefined): boolean {
  const raw = (cell ?? '').replaceAll(',', '').replace(/%$/, '').trim();
  return raw !== '' && Number.isFinite(Number(raw));
}

/**
 * Inverse of the standard normal CDF (Acklam's rational approximation,
 * relative error below 1.15e-9). Accepts 0 < p < 1.
 */
export function normalQuantile(p: number): number {
  if (!(p > 0 && p < 1)) throw new RangeError('p must be between 0 and 1');
  const a = [
    -39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716,
    2.506628277459239,
  ];
  const b = [
    -54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972,
    -13.28068155288572,
  ];
  const c = [
    -0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734,
    4.374664141464968, 2.938163982698783,
  ];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const low = 0.02425;
  const poly = (k: readonly number[], x: number) => k.reduce((acc, v) => acc * x + v, 0);
  if (p < low) {
    const q = Math.sqrt(-2 * Math.log(p));
    return poly(c, q) / (poly(d, q) * q + 1);
  }
  if (p > 1 - low) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -poly(c, q) / (poly(d, q) * q + 1);
  }
  const q = p - 0.5;
  const r = q * q;
  return (poly(a, r) * q) / (poly(b, r) * r + 1);
}

/** Today as checked date for time-sensitive sources in this batch. */
export const CHECKED = '2026-12-20';
