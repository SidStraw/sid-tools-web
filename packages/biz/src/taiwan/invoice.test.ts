import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError } from '../format';
import { invoiceDraws } from './data';
import { invoiceLottery, matchInvoice } from './invoice';

const run = (overrides: Record<string, string> = {}) =>
  invoiceLottery.compute({ ...defaultValues(invoiceLottery.fields), ...overrides });

const draw = invoiceDraws[0]!;
const winning = { special: draw.special, grand: draw.grand, first: draw.first, extra: ['123'] };

describe('matchInvoice', () => {
  test.each([
    ['97606522', '特別獎', 10_000_000],
    ['76160702', '特獎', 2_000_000],
    ['28745017', '頭獎', 200_000],
    ['18745017', '二獎', 40_000],
    ['00745017', '三獎', 10_000],
    ['00045017', '四獎', 4_000],
    ['00005017', '五獎', 1_000],
    ['00000017', '六獎', 200],
    ['99999123', '增開六獎', 200],
  ])('%s wins %s', (number, label, amount) => {
    expect(matchInvoice(number, winning)).toMatchObject({ label, amount });
  });
  test('non-winning and near-miss numbers', () => {
    expect(matchInvoice('00000016', winning)).toBeNull();
    // matches the special prize on seven digits only: no prize
    expect(matchInvoice('17606522', winning)).toBeNull();
  });
});

describe('invoice lottery', () => {
  test('defaults: special prize, fourth and fifth prize, one duplicate', () => {
    const result = run();
    expect(result.metrics.map((m) => m.value)).toEqual(['NT$10,005,000', '3 張', '4 張']);
    expect(result.tables?.[0]?.rows).toEqual([
      ['AB-97606522', '特別獎', 'NT$10,000,000'],
      ['CD-12340352', '四獎', 'NT$4,000'],
      ['EF-55556005', '五獎', 'NT$1,000'],
    ]);
    const notes = result.notes!.join('');
    expect(notes).toContain('2026/12/06（日） 到 2027/03/05（五）');
    expect(notes).toContain('1 張重複');
    expect(notes).toContain('20% 所得稅');
  });

  test('previous period and plain 8-digit numbers', () => {
    const result = run({ period: '115-07', invoices: '89996565\n12306595111\nAB 44991397' });
    expect(result.metrics[0]?.value).toBe('NT$10,200,000');
    expect(result.notes?.join('')).toContain('1 行看不出 8 碼號碼');
  });

  test('extra sixth prize adds to a built-in period', () => {
    const result = run({ invoices: 'ZZ-11111888', extra: '888' });
    expect(result.tables?.[0]?.rows).toEqual([['ZZ-11111888', '增開六獎', 'NT$200']]);
  });

  test('manual winning numbers for a later period', () => {
    const result = run({
      period: 'custom',
      special: '12345678',
      grand: '',
      first: '11112222, 33334444',
      invoices: 'AA-12345678\nBB-99994444\nCC-00000000',
    });
    expect(result.metrics[0]?.value).toBe('NT$10,001,000');
    expect(result.tables?.[1]?.caption).toBe('自行輸入的中獎號碼');
  });

  test('rejects missing or malformed numbers', () => {
    expect(() => run({ invoices: '' })).toThrow(InputError);
    expect(() => run({ period: 'custom' })).toThrow('至少填一組');
    expect(() => run({ period: 'custom', special: '1234' })).toThrow('8 碼');
    expect(() => run({ period: 'custom', first: '1234567' })).toThrow('頭獎號碼');
    expect(() => run({ extra: '12' })).toThrow('3 碼');
  });
});
