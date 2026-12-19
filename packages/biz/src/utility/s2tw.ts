/**
 * Phrase replacement for simplified → Taiwanese traditional conversion. The
 * OpenCC dictionaries are passed in by the app so this module stays small.
 */

/** Ecommerce terms OpenCC's Taiwan phrase list does not cover, as traditional → Taiwanese usage. */
export const shopTerms: readonly (readonly [string, string])[] = [
  ['充電寶', '行動電源'],
  ['移動電源', '行動電源'],
  ['保質期', '保存期限'],
  ['包郵', '免運'],
  ['快遞', '宅配'],
  ['發貨', '出貨'],
  ['優惠券', '折價券'],
  ['秒殺', '限時搶購'],
  ['爆款', '熱銷款'],
  ['差評', '負評'],
  ['塑料', '塑膠'],
  ['數據線', '傳輸線'],
  ['洗面奶', '洗面乳'],
  ['防曬霜', '防曬乳'],
  ['保溫杯', '保溫瓶'],
  ['電飯煲', '電子鍋'],
  ['空氣炸鍋', '氣炸鍋'],
  ['衛生巾', '衛生棉'],
  ['紙巾', '面紙'],
  ['質量', '品質'],
  ['性價比', 'CP 值'],
  ['兩件套', '兩件組'],
  ['尺碼', '尺寸'],
  ['碼數', '尺寸'],
  ['均碼', '單一尺寸'],
  ['預售', '預購'],
  ['視頻', '影片'],
  ['短視頻', '短影音'],
  ['直播帶貨', '直播銷售'],
  ['二維碼', 'QR Code'],
  ['掃碼', '掃描'],
];

/** Words where the Taiwan phrase list often over-replaces; flag for review. */
export const reviewWords = new Set([
  '支援',
  '程式',
  '專案',
  '選單',
  '執行',
  '檔案',
  '視窗',
  '檢視',
  '最佳化',
  '品質',
  '資訊',
]);

export interface Replacement {
  from: string;
  to: string;
  count: number;
  review: boolean;
}

interface TrieNode {
  next: Map<string, TrieNode>;
  value?: string;
}

/** Longest-match phrase table built from "a b|c d" strings or pairs. */
export class PhraseTable {
  private root: TrieNode = { next: new Map() };

  add(from: string, to: string) {
    let node = this.root;
    for (const c of from) {
      let child = node.next.get(c);
      if (!child) {
        child = { next: new Map() };
        node.next.set(c, child);
      }
      node = child;
    }
    node.value = to;
  }

  load(dict: string | readonly (readonly [string, string])[]) {
    const pairs =
      typeof dict === 'string'
        ? dict.split('|').map((l) => l.split(' ') as [string, string])
        : dict;
    for (const [from, to] of pairs) if (from && to !== undefined) this.add(from, to);
    return this;
  }

  /** Longest phrase starting at index, by code points. */
  match(chars: readonly string[], index: number): { length: number; value: string } | undefined {
    let node = this.root;
    let best: { length: number; value: string } | undefined;
    for (let i = index; i < chars.length; i++) {
      const child = node.next.get(chars[i]!);
      if (!child) break;
      node = child;
      if (node.value !== undefined) best = { length: i - index + 1, value: node.value };
    }
    return best;
  }
}

/**
 * Replaces phrases with longest match, skipping any source phrase in `skip`,
 * and reports what was replaced.
 */
export function replacePhrases(
  text: string,
  table: PhraseTable,
  skip: ReadonlySet<string> = new Set(),
): { text: string; replacements: Replacement[] } {
  const chars = Array.from(text);
  const counts = new Map<string, Replacement>();
  let out = '';
  let i = 0;
  while (i < chars.length) {
    const found = table.match(chars, i);
    if (found) {
      const from = chars.slice(i, i + found.length).join('');
      if (from !== found.value) {
        const key = `${from}\u0000${found.value}`;
        const entry = counts.get(key) ?? {
          from,
          to: found.value,
          count: 0,
          review: reviewWords.has(found.value),
        };
        entry.count++;
        counts.set(key, entry);
      }
      out += skip.has(from) ? from : found.value;
      i += found.length;
      continue;
    }
    out += chars[i];
    i++;
  }
  return { text: out, replacements: [...counts.values()] };
}

/** Typographic quote handling: OpenCC output keeps “” and ‘’; Taiwan usage prefers 「」『』. */
export function toCornerQuotes(text: string): string {
  return text.replace(/“/g, '「').replace(/”/g, '」').replace(/‘/g, '『').replace(/’/g, '』');
}
