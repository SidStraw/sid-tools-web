import { InputError } from '../format';
import { detectDayFirst, readCellDate, readDateField, type LocalDate } from './dates';
import { median } from './stats';
import { cell, mapColumns, parseTable, readCellNumber, type ColumnSpec } from './table';

export const customerNames = [
  '會員',
  '會員編號',
  '會員ID',
  '顧客',
  '顧客編號',
  '客戶',
  '客戶編號',
  'customer',
  'customer_id',
  'user_id',
  'email',
  '電子郵件',
  '買家帳號',
] as const;
export const dateNames = [
  '日期',
  '訂單日期',
  '下單日期',
  '下單時間',
  '購買日期',
  '訂單時間',
  '時間',
  'date',
  'order_date',
  'created_at',
] as const;
export const amountNames = [
  '金額',
  '訂單金額',
  '消費金額',
  '實付金額',
  '總金額',
  '營收',
  'amount',
  'total',
  'revenue',
  'sales',
] as const;

export interface Order {
  customer: string;
  date: LocalDate;
  amount: number;
  line: number;
  cells: string[];
}

export interface OrderTable {
  orders: Order[];
  /** Column indexes of the extra columns that were asked for (-1 when missing). */
  extra: Record<string, number>;
}

/**
 * Reads an order list with customer, date and (optionally) amount columns.
 * Extra columns are located and returned for the caller to read.
 */
export function readOrders(
  text: string,
  options: { amount?: 'required' | 'optional' | 'none'; extra?: readonly ColumnSpec[] } = {},
  name = '訂單資料',
): OrderTable {
  const table = parseTable(text, name);
  const amountMode = options.amount ?? 'required';
  const specs: ColumnSpec[] = [
    { key: 'customer', label: '顧客', names: customerNames },
    { key: 'date', label: '日期', names: dateNames },
  ];
  if (amountMode !== 'none')
    specs.push({
      key: 'amount',
      label: '金額',
      names: amountNames,
      optional: amountMode === 'optional',
    });
  specs.push(...(options.extra ?? []));
  const columns = mapColumns(table, specs, name);
  const dateIndex = columns.date!;
  const dayFirst = detectDayFirst(table.rows.map((r) => cell(r.cells, dateIndex)));
  const orders = table.rows.map(({ line, cells }) => {
    const customer = cell(cells, columns.customer!);
    if (customer === '') throw new InputError(`第 ${line} 列的「顧客」是空的。`);
    return {
      customer,
      date: readCellDate(cell(cells, dateIndex), '日期', line, dayFirst),
      amount:
        amountMode === 'none' || (columns.amount ?? -1) < 0
          ? 0
          : readCellNumber(cells, columns.amount!, '金額', line),
      line,
      cells,
    };
  });
  const extra: Record<string, number> = {};
  for (const spec of options.extra ?? []) extra[spec.key] = columns[spec.key] ?? -1;
  return { orders, extra };
}

export interface Customer {
  id: string;
  orders: Order[];
  first: number;
  last: number;
  /** Order rows. */
  count: number;
  /** Distinct purchase days, ascending. */
  days: number[];
  total: number;
}

export function groupCustomers(orders: readonly Order[]): Customer[] {
  const map = new Map<string, Order[]>();
  for (const order of orders) {
    const list = map.get(order.customer);
    if (list) list.push(order);
    else map.set(order.customer, [order]);
  }
  return [...map].map(([id, list]) => {
    list.sort((a, b) => a.date.time - b.date.time);
    const days = [...new Set(list.map((o) => o.date.dayNumber))].sort((a, b) => a - b);
    return {
      id,
      orders: list,
      first: days[0]!,
      last: days.at(-1)!,
      count: list.length,
      days,
      total: list.reduce((s, o) => s + o.amount, 0),
    };
  });
}

/** Gaps in days between consecutive distinct purchase days. */
export function intervals(days: readonly number[]): number[] {
  return days.slice(1).map((d, i) => d - days[i]!);
}

/** Median gap across every repeat purchase, or NaN when nobody bought twice. */
export function overallCycle(customers: readonly Customer[]): number {
  return median(customers.flatMap((c) => intervals(c.days)));
}

/** Reference day: the date field, or the latest order date when it is empty. */
export function referenceDay(raw: string, label: string, orders: readonly Order[]): number {
  const field = readDateField(raw, label);
  const latest = Math.max(...orders.map((o) => o.date.dayNumber));
  if (field && field.dayNumber < latest)
    throw new InputError(`「${label}」不能早於資料中最晚的訂單日期。`);
  return field ? field.dayNumber : latest;
}

export const tableLimit = 20;

/** Keeps the first 20 rows and returns a note when rows were cut. */
export function limitRows<T>(rows: readonly T[], what: string): { rows: T[]; note?: string } {
  if (rows.length <= tableLimit) return { rows: [...rows] };
  return {
    rows: rows.slice(0, tableLimit),
    note: `${what}共 ${rows.length} 列，表格只列出前 ${tableLimit} 列。`,
  };
}
