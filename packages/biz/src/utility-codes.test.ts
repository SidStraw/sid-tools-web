import { describe, expect, test } from 'vite-plus/test';
import {
  checkCertificateBarcode,
  checkDonationCode,
  checkMobileBarcode,
  checkPersonId,
  checkTaxId,
  code128Symbols,
  completePersonId,
  detectIdKind,
  ean13CheckDigit,
  ean13Modules,
  ean13Svg,
  generateTaxIds,
  gs1Prefix,
  parseEan13,
  code128Widths128,
} from './utility';

describe('tax ID', () => {
  test('accepts public numbers under the old divisible-by-10 rule', () => {
    // 22099131: 2+4+0+9+9+2+3+1 = 30
    expect(checkTaxId('22099131')).toEqual({ valid: true, reason: '', legacy: true });
    expect(checkTaxId('04595257').valid).toBe(true);
  });
  test('handles a 7 in the seventh position as 1 or 0', () => {
    // 10458574: digit sums 1+0+4+1+8+1+10+4 = 29; counting 10 as 1 → 20, as 0 → 19
    expect(checkTaxId('10458574')).toMatchObject({ valid: true, legacy: true });
    // 10458575: as 1 → 21, as 0 → 20 → passes
    expect(checkTaxId('10458575').valid).toBe(true);
  });
  test('accepts numbers that only pass the 2023 divisible-by-5 rule', () => {
    // 00000005: 5 → divisible by 5 only
    expect(checkTaxId('00000005')).toMatchObject({ valid: true, legacy: false });
  });
  test('rejects wrong check digits and malformed input', () => {
    expect(checkTaxId('12345678').valid).toBe(false);
    expect(checkTaxId('1234567').reason).toContain('8 碼');
    expect(checkTaxId('1234567A').reason).toContain('數字');
  });
  test('generates distinct valid numbers deterministically per batch', () => {
    const a = generateTaxIds(20, 7, true);
    expect(a).toHaveLength(20);
    expect(new Set(a).size).toBe(20);
    for (const id of a) expect(checkTaxId(id)).toMatchObject({ valid: true, legacy: true });
    expect(generateTaxIds(20, 7, true)).toEqual(a);
    expect(generateTaxIds(20, 8, true)).not.toEqual(a);
    expect(generateTaxIds(30, 1).every((id) => checkTaxId(id).valid)).toBe(true);
  });
});

describe('national ID and resident certificate', () => {
  test('validates the classic public example and finds the expected check digit', () => {
    expect(checkPersonId('A123456789')).toMatchObject({ valid: true, kind: 'national' });
    expect(checkPersonId('a123456789').valid).toBe(true);
    expect(checkPersonId('A123456788').reason).toBe('第 10 碼檢查碼應為 9。');
  });
  test('validates new (8/9) and old (A–D) resident certificate numbers', () => {
    // A800000014: 1 + 0×9 + 8×8 + 1×1 = 66 → check 4
    expect(checkPersonId('A800000014')).toMatchObject({ valid: true, kind: 'resident-new' });
    // Old format: C counts as 12 → 2. 1 + 2×8+0×7+1×6+2×5+3×4+4×3+5×2+6×1 = 73 → 7
    const old = completePersonId('AC0123456');
    expect(old).toBe('AC01234567');
    expect(checkPersonId(old)).toMatchObject({ valid: true, kind: 'resident-old' });
    expect(checkPersonId(completePersonId('FB1234567')).valid).toBe(true);
  });
  test('explains format errors', () => {
    expect(checkPersonId('A12345678').reason).toContain('10 碼');
    expect(checkPersonId('1123456789').reason).toContain('第 1 碼');
    expect(checkPersonId('A323456789').reason).toContain('第 2 碼');
    expect(checkPersonId('A12345678X').reason).toContain('數字');
  });
});

describe('e-invoice carriers', () => {
  test('mobile barcode', () => {
    expect(checkMobileBarcode('/ABC+123').valid).toBe(true);
    expect(checkMobileBarcode('/AB.-1+9').valid).toBe(true);
    expect(checkMobileBarcode('ABC+1234').reason).toContain('「/」');
    expect(checkMobileBarcode('/abc1234').reason).toBe('第 2 碼要用大寫英文。');
    expect(checkMobileBarcode('/ABC#123').reason).toContain('第 5 碼');
    expect(checkMobileBarcode('/ABC12').valid).toBe(false);
  });
  test('citizen certificate and donation code', () => {
    expect(checkCertificateBarcode('AB12345678901234').valid).toBe(true);
    expect(checkCertificateBarcode('ab12345678901234').valid).toBe(false);
    expect(checkCertificateBarcode('AB1234567890123X').reason).toContain('數字');
    expect(checkDonationCode('168').valid).toBe(true);
    expect(checkDonationCode('0123456').valid).toBe(true);
    expect(checkDonationCode('12').valid).toBe(false);
    expect(checkDonationCode('12345678').valid).toBe(false);
  });
  test('detects the kind from the shape', () => {
    expect(detectIdKind('/ABC+123')).toBe('mobile');
    expect(detectIdKind('AB12345678901234')).toBe('certificate');
    expect(detectIdKind('A123456789')).toBe('person');
    expect(detectIdKind('AC01234568')).toBe('person');
    expect(detectIdKind('22099131')).toBe('tax');
    expect(detectIdKind('168')).toBe('donation');
    expect(detectIdKind('hello')).toBeUndefined();
  });
});

describe('EAN-13', () => {
  test('computes the check digit', () => {
    // 471000000001: 4+7×3+1+0... = 4+21+1+0+0+0+0+0+0+0+0+3 = 29 → 1
    expect(ean13CheckDigit('471000000001')).toBe(1);
    expect(ean13CheckDigit('400638133393')).toBe(1);
  });
  test('completes 12 digits and verifies 13', () => {
    expect(parseEan13('4006381333931')).toEqual({
      ok: true,
      code: '4006381333931',
      completed: false,
    });
    expect(parseEan13('400638133393')).toEqual({
      ok: true,
      code: '4006381333931',
      completed: true,
    });
    expect(parseEan13('4006381333932')).toMatchObject({ ok: false, expected: 1 });
    expect(parseEan13('12345')).toMatchObject({ ok: false });
    expect(parseEan13('4006-3813-3393-1')).toMatchObject({ ok: true });
  });
  test('encodes 95 modules with guard patterns', () => {
    const modules = ean13Modules('4006381333931');
    expect(modules).toHaveLength(95);
    expect(modules.startsWith('101')).toBe(true);
    expect(modules.slice(45, 50)).toBe('01010');
    // First digit 4 → parity LGLLGG; second digit 0 in L = 0001101.
    expect(modules.slice(3, 10)).toBe('0001101');
    // Third digit 0 in G = 0100111.
    expect(modules.slice(10, 17)).toBe('0100111');
    expect(ean13Svg('4006381333931')).toContain('<svg');
  });
  test('names GS1 prefixes', () => {
    expect(gs1Prefix('4710000000001')).toBe('台灣');
    expect(gs1Prefix('4006381333931')).toBe('德國');
    expect(gs1Prefix('9789570000000')).toBe('書籍 ISBN');
    expect(gs1Prefix('4900000000000')).toBe('日本');
  });
});

describe('Code 128', () => {
  test('encodes text in set B with checksum', () => {
    // START B(104), 'A'(33), 'B'(34): 104 + 33×1 + 34×2 = 205 → 205 % 103 = 102
    expect(code128Symbols('AB')).toEqual([104, 33, 34, 102, 106]);
  });
  test('uses set C for long digit runs', () => {
    // START C(105), 12, 34: 105 + 12 + 68 = 185 % 103 = 82
    expect(code128Symbols('1234')).toEqual([105, 12, 34, 82, 106]);
    const mixed = code128Symbols('SO123456');
    expect(mixed.slice(0, 3)).toEqual([104, 51, 47]);
    expect(mixed).toContain(99);
  });
  test('total width is 11 modules per symbol plus 13 for stop', () => {
    const widths = code128Widths128('SO-2026-0001');
    const symbols = code128Symbols('SO-2026-0001').length;
    expect(widths.reduce((a, b) => a + b, 0)).toBe((symbols - 1) * 11 + 13);
  });
  test('rejects non-ASCII text', () => {
    expect(() => code128Symbols('訂單')).toThrow('Unsupported character');
  });
});
