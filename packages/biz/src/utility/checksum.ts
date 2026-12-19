/**
 * Check-digit rules for Taiwanese identifiers: business tax ID (統一編號),
 * national ID and resident certificate numbers, e-invoice mobile barcodes,
 * citizen digital certificate barcodes and donation codes.
 */

export interface CheckResult {
  valid: boolean;
  /** Why the value fails, or a short remark when it passes. */
  reason: string;
}

const taxWeights = [1, 2, 1, 2, 1, 2, 4, 1] as const;

const digitSum = (n: number) => Math.floor(n / 10) + (n % 10);

/**
 * Business tax ID check (財政部 2023 rule: weighted digit sum divisible by 5).
 * Returns which rule passed so callers can flag numbers that only pass the new one.
 */
export function checkTaxId(raw: string): CheckResult & { legacy?: boolean } {
  const value = raw.trim();
  if (!/^\d{8}$/.test(value)) {
    return {
      valid: false,
      reason: value.length !== 8 ? '統一編號要 8 碼。' : '統一編號只能是數字。',
    };
  }
  const digits = Array.from(value, Number);
  let sum = 0;
  for (let i = 0; i < 8; i++) sum += digitSum(digits[i]! * taxWeights[i]!);
  // A 7 in the seventh position gives 28 → 10; it may count as 1 or 0.
  const sums = digits[6] === 7 ? [sum - 9, sum - 10] : [sum];
  if (sums.some((s) => s % 10 === 0)) return { valid: true, reason: '', legacy: true };
  if (sums.some((s) => s % 5 === 0))
    return { valid: true, reason: '只符合 2023 年起的新檢查規則。', legacy: false };
  return { valid: false, reason: '檢查碼不符，可能有數字打錯。' };
}

/** Letter values used by national ID and resident certificate numbers. */
const letterValues: Record<string, number> = {
  A: 10,
  B: 11,
  C: 12,
  D: 13,
  E: 14,
  F: 15,
  G: 16,
  H: 17,
  I: 34,
  J: 18,
  K: 19,
  L: 20,
  M: 21,
  N: 22,
  O: 35,
  P: 23,
  Q: 24,
  R: 25,
  S: 26,
  T: 27,
  U: 28,
  V: 29,
  W: 32,
  X: 30,
  Y: 31,
  Z: 33,
};

export type PersonIdKind = 'national' | 'resident-new' | 'resident-old';

/** Expected last digit for the first nine characters, or undefined if malformed. */
function personCheckDigit(body: string): number | undefined {
  const first = letterValues[body[0] ?? ''];
  if (first === undefined) return undefined;
  const second = body[1] ?? '';
  // Old resident certificates use a letter whose value's last digit stands in.
  const secondDigit = /[A-D]/.test(second) ? letterValues[second]! % 10 : Number(second);
  if (!Number.isInteger(secondDigit)) return undefined;
  const digits = [secondDigit, ...Array.from(body.slice(2), Number)];
  let sum = Math.floor(first / 10) + (first % 10) * 9;
  for (let i = 0; i < 8; i++) sum += digits[i]! * (8 - i);
  return (10 - (sum % 10)) % 10;
}

/** National ID (身分證) and resident certificate (居留證, new and old) numbers. */
export function checkPersonId(raw: string): CheckResult & { kind?: PersonIdKind } {
  const value = raw.trim().toUpperCase();
  if (value.length !== 10) return { valid: false, reason: '身分證與居留證號碼要 10 碼。' };
  if (!/^[A-Z]/.test(value)) return { valid: false, reason: '第 1 碼要是英文字母。' };
  const second = value[1]!;
  let kind: PersonIdKind;
  if (second === '1' || second === '2') kind = 'national';
  else if (second === '8' || second === '9') kind = 'resident-new';
  else if (/[A-D]/.test(second)) kind = 'resident-old';
  else return { valid: false, reason: '第 2 碼要是 1、2、8、9 或 A–D。' };
  if (!/^\d{8}$/.test(value.slice(2))) return { valid: false, reason: '第 3 到 10 碼要是數字。' };
  const expected = personCheckDigit(value.slice(0, 9))!;
  if (Number(value[9]) !== expected)
    return { valid: false, kind, reason: `第 10 碼檢查碼應為 ${expected}。` };
  return { valid: true, kind, reason: '' };
}

/** Builds a valid person ID from a letter, a second character and seven digits. */
export function completePersonId(first9: string): string {
  const check = personCheckDigit(first9.toUpperCase());
  if (check === undefined) throw new Error(`Malformed ID prefix ${first9}`);
  return first9.toUpperCase() + check;
}

/** E-invoice mobile barcode (手機條碼): "/" plus 7 of 0-9, A-Z, + - . */
export function checkMobileBarcode(raw: string): CheckResult {
  const value = raw.trim();
  if (value.length !== 8) return { valid: false, reason: '手機條碼要 8 碼。' };
  if (value[0] !== '/') return { valid: false, reason: '第 1 碼要是「/」。' };
  const bad = Array.from(value.slice(1)).findIndex((c) => !/[0-9A-Z+\-.]/.test(c));
  if (bad >= 0) {
    const c = value[bad + 1]!;
    return {
      valid: false,
      reason: /[a-z]/.test(c)
        ? `第 ${bad + 2} 碼要用大寫英文。`
        : `第 ${bad + 2} 碼「${c}」不是數字、大寫英文或 + - .。`,
    };
  }
  return { valid: true, reason: '格式正確；是否已註冊要到財政部電子發票平台確認。' };
}

/** Citizen digital certificate barcode (自然人憑證): 2 uppercase letters + 14 digits. */
export function checkCertificateBarcode(raw: string): CheckResult {
  const value = raw.trim();
  if (value.length !== 16) return { valid: false, reason: '自然人憑證條碼要 16 碼。' };
  if (!/^[A-Z]{2}/.test(value)) return { valid: false, reason: '前 2 碼要是大寫英文字母。' };
  if (!/^\d{14}$/.test(value.slice(2))) return { valid: false, reason: '第 3 到 16 碼要是數字。' };
  return { valid: true, reason: '格式正確；這個條碼沒有檢查碼。' };
}

/** Invoice donation code (捐贈碼): 3 to 7 digits, may start with 0. */
export function checkDonationCode(raw: string): CheckResult {
  const value = raw.trim();
  if (!/^\d+$/.test(value)) return { valid: false, reason: '捐贈碼只能是數字。' };
  if (value.length < 3 || value.length > 7) return { valid: false, reason: '捐贈碼要 3 到 7 碼。' };
  return { valid: true, reason: '格式正確；受贈單位要到財政部電子發票平台查詢。' };
}

export const idKinds = {
  tax: '統一編號',
  person: '身分證／居留證',
  mobile: '手機條碼',
  certificate: '自然人憑證',
  donation: '捐贈碼',
} as const;
export type IdKind = keyof typeof idKinds;

/** Guesses the identifier kind from its shape. */
export function detectIdKind(raw: string): IdKind | undefined {
  const value = raw.trim();
  if (value.startsWith('/')) return 'mobile';
  if (/^[A-Za-z]{2}\d{14}$/.test(value)) return 'certificate';
  if (/^[A-Za-z][0-9A-Da-d]\d{8}$/.test(value)) return 'person';
  if (/^\d{8}$/.test(value)) return 'tax';
  if (/^\d{3,7}$/.test(value)) return 'donation';
  if (/^[A-Za-z]/.test(value) && value.length === 10) return 'person';
  return undefined;
}

export function checkId(kind: IdKind, value: string): CheckResult {
  switch (kind) {
    case 'tax':
      return checkTaxId(value);
    case 'person': {
      const result = checkPersonId(value);
      if (!result.valid || !result.kind) return result;
      const label = {
        national: '國民身分證',
        'resident-new': '新式居留證',
        'resident-old': '舊式居留證',
      }[result.kind];
      return { valid: true, reason: label };
    }
    case 'mobile':
      return checkMobileBarcode(value);
    case 'certificate':
      return checkCertificateBarcode(value);
    case 'donation':
      return checkDonationCode(value);
  }
}

/** Deterministic 32-bit PRNG so a batch number always yields the same list. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Distinct tax IDs that pass the check, for test environments only. */
export function generateTaxIds(count: number, seed: number, legacyOnly = false): string[] {
  const random = seededRandom(seed);
  const found = new Set<string>();
  while (found.size < count) {
    const candidate = String(Math.floor(random() * 1e8)).padStart(8, '0');
    const result = checkTaxId(candidate);
    if (result.valid && (!legacyOnly || result.legacy)) found.add(candidate);
  }
  return [...found];
}
