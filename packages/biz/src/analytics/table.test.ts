import { describe, expect, test } from 'vite-plus/test';
import { InputError } from '../format';
import { detectDayFirst, parseDate } from './dates';
import { median, normalCdf, normalInv, quantile, rankScore } from './stats';
import {
  mapColumns,
  normalizeHeader,
  parseNumberCell,
  parseTable,
  readCellNumber,
  readCellRate,
  splitBlocks,
} from './table';

describe('parseTable', () => {
  test('reads comma separated text with quotes, escaped quotes and quoted newlines', () => {
    const table = parseTable(
      '名稱,金額,備註\n"A, Inc.",1200,"他說""好"""\nB,"1,500","第一行\n第二行"',
    );
    expect(table.headers).toEqual(['名稱', '金額', '備註']);
    expect(table.rows.map((r) => r.cells)).toEqual([
      ['A, Inc.', '1200', '他說"好"'],
      ['B', '1,500', '第一行\n第二行'],
    ]);
    expect(table.rows.map((r) => r.line)).toEqual([2, 3]);
  });
  test('reads tab separated text pasted from a spreadsheet, keeping thousands separators', () => {
    const table = parseTable('﻿會員\t金額\r\nC01\t1,234\r\n\r\n  \t \r\nC02\t500\r\n');
    expect(table.headers).toEqual(['會員', '金額']);
    expect(table.rows.map((r) => r.cells)).toEqual([
      ['C01', '1,234'],
      ['C02', '500'],
    ]);
    expect(table.rows.map((r) => r.line)).toEqual([2, 5]);
  });
  test('falls back to semicolons when there is no comma or tab', () => {
    expect(parseTable('a;b\n1;2').rows[0]?.cells).toEqual(['1', '2']);
  });
  test('requires a header and at least one data row', () => {
    expect(() => parseTable('', '訂單資料')).toThrow('請在「訂單資料」貼上含標題列的表格');
    expect(() => parseTable('只有標題,第二欄\n\n')).toThrow(InputError);
  });
});

describe('columns', () => {
  test('matches header names ignoring case, spaces, underscores and bracketed units', () => {
    expect(normalizeHeader('花費金額 (TWD)')).toBe('花費金額');
    expect(normalizeHeader('Customer_ID')).toBe('customerid');
    const table = parseTable('Clicks,花費金額 (TWD),Customer ID\n1,2,3');
    expect(
      mapColumns(table, [
        { key: 'clicks', label: '點擊', names: ['點擊', 'clicks'] },
        { key: 'spend', label: '花費', names: ['花費金額'] },
        { key: 'id', label: '顧客', names: ['customer_id'] },
        { key: 'note', label: '備註', names: ['備註'], optional: true },
      ]),
    ).toEqual({ clicks: 0, spend: 1, id: 2, note: -1 });
  });
  test('names the missing column and the accepted header names', () => {
    const table = parseTable('a,b\n1,2');
    expect(() =>
      mapColumns(table, [{ key: 'amount', label: '金額', names: ['金額', 'amount'] }], '訂單資料'),
    ).toThrow('「訂單資料」找不到「金額」欄。可接受的欄名：金額、amount。');
  });
});

describe('number cells', () => {
  test('parses currency, thousands separators, percents, full-width digits and accounting negatives', () => {
    expect(parseNumberCell('1,234')).toBe(1234);
    expect(parseNumberCell('NT$1,234')).toBe(1234);
    expect(parseNumberCell('1,234 元')).toBe(1234);
    expect(parseNumberCell('12.5%')).toBe(12.5);
    expect(parseNumberCell('（120）')).toBe(-120);
    expect(parseNumberCell('１２３')).toBe(123);
    expect(parseNumberCell('')).toBeNull();
    expect(parseNumberCell('abc')).toBeNaN();
  });
  test('reports the line number for bad cells and reads rates both ways', () => {
    expect(() => readCellNumber(['x'], 0, '金額', 7)).toThrow('第 7 列的「金額」不是數字：x');
    expect(() => readCellNumber([''], 0, '金額', 3)).toThrow('第 3 列的「金額」是空的。');
    expect(readCellNumber([''], 0, '金額', 3, 0)).toBe(0);
    expect(readCellRate(['45%'], 0, '跳出率', 2)).toBeCloseTo(0.45);
    expect(readCellRate(['45'], 0, '跳出率', 2)).toBeCloseTo(0.45);
    expect(readCellRate(['0.45'], 0, '跳出率', 2)).toBeCloseTo(0.45);
  });
  test('splits blocks on --- lines', () => {
    expect(splitBlocks('a\n---\nb\n  ----  \n\n---\nc')).toEqual(['a', 'b', 'c']);
  });
});

describe('parseDate', () => {
  test('reads common Taiwanese and ISO formats literally', () => {
    expect(parseDate('2026/12/05 14:30')).toMatchObject({
      year: 2026,
      month: 12,
      day: 5,
      hour: 14,
      minute: 30,
    });
    expect(parseDate('2026-12-05T14:30:00+08:00')).toMatchObject({ day: 5, hour: 14 });
    expect(parseDate('2026-12-05T23:10:00Z')).toMatchObject({ day: 5, hour: 23 });
    expect(parseDate('2026年11月3日')).toMatchObject({ month: 11, day: 3 });
    expect(parseDate('115/12/05')).toMatchObject({ year: 2026, month: 12, day: 5 });
    expect(parseDate('民國115年1月2日')).toMatchObject({ year: 2026, month: 1, day: 2 });
    expect(parseDate('2026/12/05 下午 2:30')).toMatchObject({ hour: 14, minute: 30 });
    expect(parseDate('2026/12/05 上午 12:05')).toMatchObject({ hour: 0, minute: 5 });
    expect(parseDate('2026/12/05 下午 12:30')).toMatchObject({ hour: 12 });
    expect(parseDate('12/05/2026 2:30 PM')).toMatchObject({ month: 12, day: 5, hour: 14 });
    expect(parseDate('05/12/2026', true)).toMatchObject({ month: 12, day: 5 });
    expect(parseDate('2026-10')).toMatchObject({ year: 2026, month: 10, day: 1 });
    expect(parseDate('2026-12-05')?.hour).toBeUndefined();
  });
  test('computes weekday and day numbers', () => {
    // 2026-12-05 is a Saturday.
    expect(parseDate('2026-12-05')?.weekday).toBe(6);
    expect(parseDate('2026-03-01')!.dayNumber - parseDate('2026-02-28')!.dayNumber).toBe(1);
  });
  test('rejects impossible dates and non-dates', () => {
    expect(parseDate('2026-02-30')).toBeNull();
    expect(parseDate('2026/12/05 25:00')).toBeNull();
    expect(parseDate('下週一')).toBeNull();
    expect(parseDate('')).toBeNull();
  });
  test('switches a whole column to day-first when a first part exceeds 12', () => {
    expect(detectDayFirst(['01/02/2026', '13/02/2026'])).toBe(true);
    expect(detectDayFirst(['01/02/2026', '12/31/2026'])).toBe(false);
  });
});

describe('stats', () => {
  test('normal distribution matches published table values', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 12);
    expect(normalCdf(1.96)).toBeCloseTo(0.9750021, 7);
    expect(normalCdf(-1)).toBeCloseTo(0.1586553, 7);
    expect(normalCdf(3.5)).toBeCloseTo(0.9997674, 7);
    expect(normalCdf(4.2)).toBeCloseTo(0.9999867, 7);
    expect(normalInv(0.975)).toBeCloseTo(1.959964, 6);
    expect(normalInv(0.8)).toBeCloseTo(0.841621, 6);
    expect(normalInv(0.01)).toBeCloseTo(-2.326348, 6);
  });
  test('median, quantile and rank scores', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNaN();
    expect(quantile([30, 30, 32, 67], 0.75)).toBeCloseTo(40.75);
    const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(values.map((v) => rankScore(v, values))).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect(rankScore(1, values, 5, true)).toBe(5);
    expect(rankScore(5, [5, 5, 5])).toBe(1);
  });
});
