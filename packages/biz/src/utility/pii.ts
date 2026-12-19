/**
 * Finds personal data in pasted text and swaps it for stable placeholders, so
 * the text can go to an AI service and the reply can be mapped back.
 */

export const piiKinds = {
  name: '姓名',
  phone: '電話',
  email: 'Email',
  id: '身分證號',
  card: '信用卡號',
  address: '地址',
  plate: '車牌',
  taxId: '統編或八碼數字',
  order: '訂單編號',
  account: '社群帳號',
  birthday: '生日',
} as const;
export type PiiKind = keyof typeof piiKinds;

export interface PiiMatch {
  kind: PiiKind;
  start: number;
  end: number;
  text: string;
  guess: boolean;
}

interface Pattern {
  kind: PiiKind;
  regex: RegExp;
  /** Capture group holding the value; 0 for the whole match. */
  group?: number;
  guess?: boolean;
}

const surnames =
  '王李張劉陳楊黃趙吳周徐孫馬朱胡郭何林高羅鄭梁謝宋唐許韓馮鄧曹彭曾蕭田董袁潘蔡蔣余于杜葉程魏蘇呂丁任沈姚盧姜崔鍾譚陸汪范金石廖賈夏韋方白鄒孟熊秦邱江尹薛閻段雷侯龍史陶黎賀顧毛郝龔邵萬錢嚴賴覃洪武莫孔湯向常溫康施文牛樊葛邢安齊易喬伍龐顏倪莊聶章魯岳翟殷詹申歐耿關蘭焦俞左柳甘祝包寧尚符舒阮柯紀梅童凌畢單季裴霍涂成苗谷盛曲翁冉駱藍路游辛靳管柴蒙鮑華喻祁蒲房滕屈饒解牟艾尤陽時穆農司卓古吉繆簡車項連芮';
const compoundSurnames = '歐陽|司馬|諸葛|上官|東方|皇甫|張簡|范姜|司徒|夏侯';
/** Common words that start with a surname character but are not names. */
const stopWords = new Set([
  '高興',
  '高雄',
  '黃金',
  '陳列',
  '方便',
  '方式',
  '方法',
  '方面',
  '方案',
  '石頭',
  '金額',
  '金色',
  '白色',
  '文字',
  '文件',
  '安全',
  '安裝',
  '安排',
  '常常',
  '常見',
  '溫度',
  '成本',
  '成功',
  '成為',
  '時間',
  '時候',
  '司機',
  '車子',
  '關於',
  '關係',
  '包裝',
  '包裹',
  '包括',
  '管理',
  '馬上',
  '萬元',
  '尤其',
  '簡單',
  '項目',
  '何時',
  '任何',
  '任務',
  '高價',
  '程式',
  '程度',
  '余額',
  '申請',
  '左右',
  '符合',
  '舒適',
  '單號',
  '單價',
  '路線',
  '解決',
  '解釋',
  '時段',
  '簡訊',
  '連線',
  '許多',
  '許可',
  '顧客',
  '顧問',
  '毛利',
  '嚴重',
  '顏色',
  '關心',
  '關閉',
  '包含',
  '尚未',
  '畢竟',
  '成品',
  '成員',
  '房間',
  '陽台',
  '連假',
  '夏天',
  '白天',
  '謝謝',
]);

const label = (words: string) => `(?:${words})\\s*[:：]\\s*`;

const patterns: Pattern[] = [
  { kind: 'email', regex: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  // Mobile numbers, with or without +886 and separators.
  { kind: 'phone', regex: /(?:\+886[\s-]?|\b0)9\d{2}[\s-]?\d{3}[\s-]?\d{3}\b/g },
  // Landlines: (02)2345-6789, 02-23456789, 04-2345678 #123
  {
    kind: 'phone',
    regex: /(?:\(0\d{1,2}\)\s?|\b0\d{1,2}-)\d{3,4}-?\d{4}(?:\s?(?:#|轉|分機)\s?\d{1,5})?/g,
  },
  { kind: 'id', regex: /\b[A-Z][1289A-D]\d{8}\b/g },
  { kind: 'card', regex: /\b(?:\d{4}[\s-]?){3}\d{4}\b|\b3[47]\d{2}[\s-]?\d{6}[\s-]?\d{5}\b/g },
  // Taiwanese addresses: city/county + district + road + number, optional floor.
  {
    kind: 'address',
    regex:
      /(?:[臺台][北中南東]|新北|桃園|高雄|基隆|新竹|苗栗|彰化|南投|雲林|嘉義|屏東|宜蘭|花蓮|澎湖|金門|連江)[市縣][^\s,，。]{1,6}?[區鄉鎮市](?:[^\s,，。]{1,6}?[村里])?(?:\d+鄰)?[^\s,，。]{1,10}?(?:路|街|大道)(?:[一二三四五六七八九十]段)?(?:\d+巷)?(?:\d+弄)?\d+(?:之\d+)?號(?:之\d+)?(?:\d+樓(?:之\d+)?)?/g,
  },
  { kind: 'plate', regex: /\b[A-Z]{2,3}-\d{3,4}\b|\b\d{3,4}-[A-Z]{2,3}\b/g },
  // Names after an explicit field label.
  {
    kind: 'name',
    regex: new RegExp(
      `${label('收件人|寄件人|姓名|聯絡人|訂購人|客戶|會員')}([\\u4e00-\\u9fff]{2,4}|[A-Za-z][A-Za-z .]{1,30}[A-Za-z])`,
      'g',
    ),
    group: 1,
  },
  {
    kind: 'birthday',
    regex: new RegExp(`${label('生日|出生日期|出生')}(\\d{2,4}[/.-]\\d{1,2}[/.-]\\d{1,2})`, 'g'),
    group: 1,
    guess: true,
  },
  {
    kind: 'order',
    regex: new RegExp(`${label('訂單編號|訂單號碼|訂單|單號')}([A-Za-z0-9-]{6,})`, 'g'),
    group: 1,
    guess: true,
  },
  {
    kind: 'account',
    regex: new RegExp(
      `${label('LINE|Line|line|IG|Instagram|FB')}\\s*(@?[A-Za-z0-9._-]{3,30})`,
      'g',
    ),
    group: 1,
    guess: true,
  },
  { kind: 'account', regex: /(?<![\w.])@[A-Za-z0-9._]{3,30}\b/g, guess: true },
  { kind: 'taxId', regex: /(?<!\d)\d{8}(?!\d)/g, guess: true },
  // Plates without a hyphen, e.g. ABC1234.
  { kind: 'plate', regex: /\b[A-Z]{3}\d{4}\b/g, guess: true },
  // Names guessed from common surnames followed by a verb or a polite suffix.
  {
    kind: 'name',
    regex: new RegExp(
      `(?:${compoundSurnames}|[${surnames}])[\\u4e00-\\u9fff]{1,2}(?=(?:先生|小姐|女士|太太|說|表示|反應|反映|詢問|來電|確認|回覆|收到|要求|您好|你好))`,
      'g',
    ),
    guess: true,
  },
  {
    kind: 'name',
    regex: new RegExp(
      `(?<=(?:跟|和|與|請|給|通知|聯絡|聯繫|回覆))(?:${compoundSurnames}|[${surnames}])[\\u4e00-\\u9fff]{1,2}(?=確認|聯絡|說明|處理|，|。|\\s)`,
      'g',
    ),
    guess: true,
  },
];

/** All non-overlapping matches, earlier and longer matches first. */
export function findPii(text: string, options: { guesses: boolean }): PiiMatch[] {
  const found: PiiMatch[] = [];
  for (const pattern of patterns) {
    const guess = pattern.guess ?? false;
    if (guess && !options.guesses) continue;
    for (const m of text.matchAll(pattern.regex)) {
      const value = m[pattern.group ?? 0];
      if (!value) continue;
      // Captured values sit at the end of their match, after the field label.
      const start = m.index + m[0].lastIndexOf(value);
      if (guess && pattern.kind === 'name' && stopWords.has(value.slice(0, 2))) continue;
      found.push({ kind: pattern.kind, start, end: start + value.length, text: value, guess });
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end || Number(a.guess) - Number(b.guess));
  const result: PiiMatch[] = [];
  let lastEnd = -1;
  for (const match of found) {
    if (match.start < lastEnd) continue;
    result.push(match);
    lastEnd = match.end;
  }
  return result;
}

export interface MaskResult {
  text: string;
  /** Placeholder → original, in order of first appearance. */
  mapping: { placeholder: string; original: string; kind: PiiKind; guess: boolean }[];
  matches: PiiMatch[];
}

const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function sequenceLabel(n: number) {
  let label = '';
  let k = n;
  do {
    label = letters[k % 26] + label;
    k = Math.floor(k / 26) - 1;
  } while (k >= 0);
  return label;
}

/** Replaces matches with 【種類A】-style placeholders; the same value keeps its placeholder. */
export function maskPii(text: string, matches: readonly PiiMatch[]): MaskResult {
  const byValue = new Map<string, string>();
  const counters = new Map<PiiKind, number>();
  const mapping: MaskResult['mapping'] = [];
  let out = '';
  let cursor = 0;
  for (const match of matches) {
    out += text.slice(cursor, match.start);
    const key = `${match.kind}\u0000${match.text}`;
    let placeholder = byValue.get(key);
    if (!placeholder) {
      const n = counters.get(match.kind) ?? 0;
      counters.set(match.kind, n + 1);
      placeholder = `【${piiKinds[match.kind]}${sequenceLabel(n)}】`;
      byValue.set(key, placeholder);
      mapping.push({ placeholder, original: match.text, kind: match.kind, guess: match.guess });
    }
    out += placeholder;
    cursor = match.end;
  }
  out += text.slice(cursor);
  return { text: out, mapping, matches: [...matches] };
}

/** Puts originals back into a reply that still contains the placeholders. */
export function restorePii(
  text: string,
  mapping: readonly { placeholder: string; original: string }[],
): { text: string; restored: number } {
  let restored = 0;
  let out = text;
  for (const { placeholder, original } of mapping) {
    const parts = out.split(placeholder);
    restored += parts.length - 1;
    out = parts.join(original);
  }
  return { text: out, restored };
}
