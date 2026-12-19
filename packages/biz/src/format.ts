import { InputError, type FieldSpec, type ResultTable, type Values } from './types';

export * from './types';

const money0 = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 });
const number2 = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 2 });

/** NT$ amount rounded to the dollar, e.g. "NT$1,234" or "-NT$56". */
export function formatMoney(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = Math.round(value);
  return `${rounded < 0 ? '-' : ''}NT$${money0.format(Math.abs(rounded))}`;
}

/** Ratio as percent, e.g. 0.1234 → "12.3%". */
export function formatPercent(ratio: number, digits = 1): string {
  if (!Number.isFinite(ratio)) return '—';
  return `${(ratio * 100).toFixed(digits)}%`;
}

/** Plain number with up to two decimals and thousands separators. */
export function formatNumber(value: number, unit = ''): string {
  if (!Number.isFinite(value)) return '—';
  return `${number2.format(value)}${unit}`;
}

/** Multiplier such as ROAS, e.g. 3.456 → "3.46 倍". */
export function formatTimes(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return `${value.toFixed(2)} 倍`;
}

function field(fields: readonly FieldSpec[], key: string): FieldSpec {
  const spec = fields.find((f) => f.key === key);
  if (!spec) throw new Error(`Unknown field ${key}`);
  return spec;
}

/**
 * Reads a numeric field, enforcing its min/max. Percent fields are entered as
 * whole percents (15 means 15%) and returned as ratios (0.15).
 */
export function readNumber(values: Values, fields: readonly FieldSpec[], key: string): number {
  const spec = field(fields, key);
  const raw = (values[key] ?? '').replaceAll(',', '').trim();
  if (raw === '') throw new InputError(`請填寫「${spec.label}」。`);
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new InputError(`「${spec.label}」要填數字。`);
  if (spec.kind === 'integer' && !Number.isInteger(value))
    throw new InputError(`「${spec.label}」要填整數。`);
  if (spec.min !== undefined && value < spec.min)
    throw new InputError(`「${spec.label}」不能小於 ${spec.min}。`);
  if (spec.max !== undefined && value > spec.max)
    throw new InputError(`「${spec.label}」不能大於 ${spec.max}。`);
  return spec.kind === 'percent' ? value / 100 : value;
}

/** Reads a toggle field. */
export function readToggle(values: Values, key: string): boolean {
  return values[key] === 'true';
}

/** Reads a text, textarea, select or date field as trimmed text. */
export function readText(values: Values, key: string): string {
  return (values[key] ?? '').trim();
}

/** RFC 4180 CSV for a result table, with a BOM so Excel reads UTF-8. */
export function tableCsv(table: ResultTable): string {
  const quote = (value: string) =>
    /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
  const lines = [table.headers, ...table.rows].map((row) => row.map(quote).join(','));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/** Default values of a field list, for tests and first render. */
export function defaultValues(fields: readonly FieldSpec[]): Record<string, string> {
  return Object.fromEntries(fields.map((f) => [f.key, f.default]));
}
