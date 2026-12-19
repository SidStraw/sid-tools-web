/** EAN-13 and Code 128 encoders that return module patterns for SVG output. */

/** Check digit for the first 12 digits: odd positions ×1, even positions ×3. */
export function ean13CheckDigit(first12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(first12[i]) * (i % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10;
}

export type Ean13Input =
  | { ok: true; code: string; completed: boolean }
  | { ok: false; error: string; expected?: number };

/** Accepts 12 digits (adds the check digit) or 13 digits (verifies it). */
export function parseEan13(raw: string): Ean13Input {
  const value = raw.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(value)) return { ok: false, error: '只能輸入數字。' };
  if (value.length !== 12 && value.length !== 13)
    return { ok: false, error: `要輸入 12 或 13 碼，目前是 ${value.length} 碼。` };
  const check = ean13CheckDigit(value.slice(0, 12));
  if (value.length === 12) return { ok: true, code: value + check, completed: true };
  if (Number(value[12]) !== check)
    return { ok: false, error: `檢查碼應為 ${check}，你輸入的是 ${value[12]}。`, expected: check };
  return { ok: true, code: value, completed: false };
}

const L = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];
const G = [
  '0100111',
  '0110011',
  '0011011',
  '0100001',
  '0011101',
  '0111001',
  '0000101',
  '0010001',
  '0001001',
  '0010111',
];
const R = [
  '1110010',
  '1100110',
  '1101100',
  '1000010',
  '1011100',
  '1001110',
  '1010000',
  '1000100',
  '1001000',
  '1110100',
];
/** Left-half parity per first digit (L or G for digits 2–7). */
const parity = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];

/** 95 modules ('1' bar, '0' space) for a valid 13-digit code. */
export function ean13Modules(code: string): string {
  const digits = Array.from(code, Number);
  const pattern = parity[digits[0]!]!;
  let out = '101';
  for (let i = 1; i <= 6; i++) out += (pattern[i - 1] === 'L' ? L : G)[digits[i]!]!;
  out += '01010';
  for (let i = 7; i <= 12; i++) out += R[digits[i]!]!;
  return out + '101';
}

/**
 * GS1 prefix ranges (first three digits), abbreviated to the ones Taiwanese
 * sellers usually meet. The prefix shows where the number was issued, not
 * where the product was made.
 */
const gs1Prefixes: readonly [number, number, string][] = [
  [0, 19, '美國與加拿大'],
  [20, 29, '店內自用編碼'],
  [30, 39, '美國與加拿大'],
  [40, 49, '店內自用編碼'],
  [50, 59, '折價券'],
  [60, 139, '美國與加拿大'],
  [200, 299, '店內自用編碼'],
  [300, 379, '法國'],
  [400, 440, '德國'],
  [450, 459, '日本'],
  [460, 469, '俄羅斯'],
  [471, 471, '台灣'],
  [480, 480, '菲律賓'],
  [489, 489, '香港'],
  [490, 499, '日本'],
  [500, 509, '英國'],
  [570, 579, '丹麥'],
  [690, 699, '中國'],
  [700, 709, '挪威'],
  [730, 739, '瑞典'],
  [760, 769, '瑞士'],
  [800, 839, '義大利'],
  [840, 849, '西班牙'],
  [870, 879, '荷蘭'],
  [880, 881, '南韓'],
  [885, 885, '泰國'],
  [888, 888, '新加坡'],
  [893, 893, '越南'],
  [899, 899, '印尼'],
  [930, 939, '澳洲'],
  [940, 949, '紐西蘭'],
  [955, 955, '馬來西亞'],
  [977, 977, '期刊 ISSN'],
  [978, 979, '書籍 ISBN'],
];

/** Where the GS1 prefix was issued, from the first three digits. */
export function gs1Prefix(code: string): string {
  const three = Number(code.slice(0, 3));
  return gs1Prefixes.find(([from, to]) => three >= from && three <= to)?.[2] ?? '其他國家或地區';
}

/** Code 128 bar/space widths, indexed by symbol value; 106 is STOP (7 elements). */
const code128Widths = [
  '212222',
  '222122',
  '222221',
  '121223',
  '121322',
  '131222',
  '122213',
  '122312',
  '132212',
  '221213',
  '221312',
  '231212',
  '112232',
  '122132',
  '122231',
  '113222',
  '123122',
  '123221',
  '223211',
  '221132',
  '221231',
  '213212',
  '223112',
  '312131',
  '311222',
  '321122',
  '321221',
  '312212',
  '322112',
  '322211',
  '212123',
  '212321',
  '232121',
  '111323',
  '131123',
  '131321',
  '112313',
  '132113',
  '132311',
  '211313',
  '231113',
  '231311',
  '112133',
  '112331',
  '132131',
  '113123',
  '113321',
  '133121',
  '313121',
  '211331',
  '231131',
  '213113',
  '213311',
  '213131',
  '311123',
  '311321',
  '331121',
  '312113',
  '312311',
  '332111',
  '314111',
  '221411',
  '431111',
  '111224',
  '111422',
  '121124',
  '121421',
  '141122',
  '141221',
  '112214',
  '112412',
  '122114',
  '122411',
  '142112',
  '142211',
  '241211',
  '221114',
  '413111',
  '241112',
  '134111',
  '111242',
  '121142',
  '121241',
  '114212',
  '124112',
  '124211',
  '411212',
  '421112',
  '421211',
  '212141',
  '214121',
  '412121',
  '111143',
  '111341',
  '131141',
  '114113',
  '114311',
  '411113',
  '411311',
  '113141',
  '114131',
  '311141',
  '411131',
  '211412',
  '211214',
  '211232',
  '2331112',
];

const START_B = 104;
const START_C = 105;
const CODE_B = 100;
const CODE_C = 99;

/**
 * Symbol values for printable ASCII text, switching to code set C for runs of
 * four or more digits so order numbers stay short.
 */
export function code128Symbols(text: string): number[] {
  if (!text) throw new Error('Empty Code 128 text');
  for (const c of text) {
    const code = c.charCodeAt(0);
    if (code < 32 || code > 126) throw new Error(`Unsupported character ${c}`);
  }
  const digitRun = (from: number) => {
    let end = from;
    while (end < text.length && /\d/.test(text[end]!)) end++;
    return end - from;
  };
  const symbols: number[] = [];
  let set: 'B' | 'C';
  let i = 0;
  if (digitRun(0) >= 4) {
    set = 'C';
    symbols.push(START_C);
  } else {
    set = 'B';
    symbols.push(START_B);
  }
  while (i < text.length) {
    const run = digitRun(i);
    if (set === 'C') {
      if (run >= 2) {
        symbols.push(Number(text.slice(i, i + 2)));
        i += 2;
        continue;
      }
      set = 'B';
      symbols.push(CODE_B);
    }
    // In set B: switch to C for an even-length chunk of a long digit run.
    if (run >= 4) {
      if (run % 2 === 1) {
        symbols.push(text.charCodeAt(i) - 32);
        i++;
      }
      set = 'C';
      symbols.push(CODE_C);
      continue;
    }
    symbols.push(text.charCodeAt(i) - 32);
    i++;
  }
  let checksum = symbols[0]!;
  for (let k = 1; k < symbols.length; k++) checksum += symbols[k]! * k;
  symbols.push(checksum % 103, 106);
  return symbols;
}

/** Alternating bar/space widths (starting with a bar) for the whole symbol. */
export function code128Widths128(text: string): number[] {
  return code128Symbols(text).flatMap((s) => Array.from(code128Widths[s]!, Number));
}

/** Converts module patterns or width lists into SVG rects. */
export function barsToRects(modules: string, moduleWidth: number, height: number, x0 = 0): string {
  let out = '';
  let i = 0;
  while (i < modules.length) {
    if (modules[i] !== '1') {
      i++;
      continue;
    }
    let end = i;
    while (modules[end] === '1') end++;
    out += `<rect x="${x0 + i * moduleWidth}" y="0" width="${(end - i) * moduleWidth}" height="${height}"/>`;
    i = end;
  }
  return out;
}

/** Widths (bar first) to a module string. */
export function widthsToModules(widths: readonly number[]): string {
  return widths.map((w, i) => (i % 2 === 0 ? '1' : '0').repeat(w)).join('');
}

/** Standalone EAN-13 SVG with human-readable digits; size in modules. */
export function ean13Svg(code: string, scale = 3): string {
  const modules = ean13Modules(code);
  const quietLeft = 11;
  const quietRight = 7;
  const width = (quietLeft + 95 + quietRight) * scale;
  const barHeight = 69 * scale;
  const guardExtra = 5 * scale;
  const textSize = 9 * scale;
  // Guard bars run longer than data bars.
  const guards = new Set<number>();
  for (const i of [0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94]) guards.add(i);
  let rects = '';
  for (let i = 0; i < 95; i++) {
    if (modules[i] !== '1') continue;
    const h = guards.has(i) ? barHeight + guardExtra : barHeight;
    rects += `<rect x="${(quietLeft + i) * scale}" y="0" width="${scale}" height="${h}"/>`;
  }
  const textY = barHeight + textSize;
  const digit = (d: string, x: number) =>
    `<text x="${x}" y="${textY}" text-anchor="middle">${d}</text>`;
  let text = digit(code[0]!, (quietLeft - 4) * scale);
  for (let i = 1; i <= 6; i++) text += digit(code[i]!, (quietLeft + 3 + (i - 1) * 7 + 3.5) * scale);
  for (let i = 7; i <= 12; i++)
    text += digit(code[i]!, (quietLeft + 50 + (i - 7) * 7 + 3.5) * scale);
  const height = barHeight + guardExtra + textSize;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="EAN-13 ${code}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${rects}</g><g fill="#000" font-family="ui-monospace, Menlo, monospace" font-size="${textSize}">${text}</g></svg>`;
}

/** Inline Code 128 SVG (no text) sized by module width. */
export function code128Svg(text: string, moduleWidth = 2, height = 60): string {
  const modules = widthsToModules(code128Widths128(text));
  const quiet = 10 * moduleWidth;
  const width = modules.length * moduleWidth + quiet * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="條碼 ${text.replace(/[<>&"]/g, '')}" preserveAspectRatio="none"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${barsToRects(modules, moduleWidth, height, quiet)}</g></svg>`;
}
