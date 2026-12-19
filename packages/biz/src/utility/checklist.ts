/** Pre-launch checklist for web pages: items per page type and launch readiness. */

export const pageTypes = {
  site: '品牌官網',
  product: '商品頁',
  campaign: '活動頁',
  lead: '名單蒐集頁',
} as const;
export type PageType = keyof typeof pageTypes;

export interface ChecklistItem {
  id: string;
  section: string;
  text: string;
  /** Required items must be done (or marked not applicable) before launch. */
  required: boolean;
  /** Page types the item applies to; all when omitted. */
  types?: readonly PageType[];
}

export const checklistItems: readonly ChecklistItem[] = [
  {
    id: 'copy-proof',
    section: '內容',
    text: '標題、價格、日期、活動辦法都和核准版本一致',
    required: true,
  },
  {
    id: 'copy-links',
    section: '內容',
    text: '頁面上每個連結和按鈕都點過，沒有 404 或連到測試站',
    required: true,
  },
  {
    id: 'copy-images',
    section: '內容',
    text: '圖片沒有浮水印、佔位圖或未授權素材',
    required: true,
  },
  {
    id: 'copy-contact',
    section: '內容',
    text: '客服管道、退換貨說明可以找到',
    required: false,
    types: ['site', 'product', 'campaign'],
  },
  {
    id: 'checkout-test',
    section: '結帳與表單',
    text: '用真實付款方式完成一筆測試訂單並退款',
    required: true,
    types: ['product', 'campaign'],
  },
  {
    id: 'checkout-stock',
    section: '結帳與表單',
    text: '庫存、限購數量、優惠碼在後台設定正確',
    required: true,
    types: ['product', 'campaign'],
  },
  {
    id: 'form-submit',
    section: '結帳與表單',
    text: '表單送出後資料有進到後台或試算表，通知信有寄到',
    required: true,
    types: ['lead', 'campaign'],
  },
  {
    id: 'form-thanks',
    section: '結帳與表單',
    text: '送出後有感謝頁或成功訊息',
    required: false,
    types: ['lead', 'campaign'],
  },
  {
    id: 'track-ga4',
    section: '追蹤',
    text: 'GA4 即時報表或 DebugView 看得到這頁的瀏覽',
    required: true,
  },
  {
    id: 'track-events',
    section: '追蹤',
    text: '購買、加入購物車或表單送出事件有觸發',
    required: true,
    types: ['product', 'campaign', 'lead'],
  },
  {
    id: 'track-pixel',
    section: '追蹤',
    text: 'Meta Pixel 或廣告平台轉換追蹤有收到事件',
    required: false,
  },
  {
    id: 'track-utm',
    section: '追蹤',
    text: '廣告和貼文連結都加上 UTM，命名統一小寫',
    required: false,
    types: ['campaign', 'product'],
  },
  {
    id: 'share-og',
    section: '分享預覽',
    text: '在 Facebook 分享偵錯工具重新抓取，標題、描述、圖片正確',
    required: true,
  },
  {
    id: 'share-line',
    section: '分享預覽',
    text: '把網址貼到 LINE 對話，預覽圖和標題正確',
    required: false,
  },
  {
    id: 'mobile-layout',
    section: '手機與速度',
    text: '用 iPhone 和 Android 手機實際瀏覽一次，按鈕點得到、文字沒有被切掉',
    required: true,
  },
  {
    id: 'mobile-speed',
    section: '手機與速度',
    text: '用 PageSpeed Insights 測過手機版，沒有明顯的大圖或阻塞',
    required: false,
  },
  {
    id: 'seo-index',
    section: '搜尋',
    text: '頁面沒有誤設 noindex，robots.txt 沒有擋住這頁',
    required: true,
    types: ['site', 'product'],
  },
  {
    id: 'seo-console',
    section: '搜尋',
    text: '在 Search Console 提交網址或 sitemap',
    required: false,
    types: ['site', 'product'],
  },
  {
    id: 'legal-terms',
    section: '法規告知',
    text: '網路購物商品有寫明 7 天猶豫期與退貨方式',
    required: true,
    types: ['product', 'campaign'],
  },
  {
    id: 'legal-privacy',
    section: '法規告知',
    text: '蒐集個資前告知蒐集目的、類別、利用期間與方式，並附隱私權政策',
    required: true,
    types: ['lead', 'campaign'],
  },
  {
    id: 'legal-prize',
    section: '法規告知',
    text: '抽獎活動寫明獎項、名額、抽獎與公布日期，以及得獎稅務規定',
    required: false,
    types: ['campaign'],
  },
  {
    id: 'after-monitor',
    section: '上線後第一小時',
    text: '有人負責看訂單、表單和客服訊息',
    required: true,
  },
  {
    id: 'after-rollback',
    section: '上線後第一小時',
    text: '知道出錯時怎麼下架或換回舊版',
    required: false,
  },
];

export type ItemState = 'todo' | 'done' | 'na';

export function itemsFor(type: PageType): ChecklistItem[] {
  return checklistItems.filter((item) => !item.types || item.types.includes(type));
}

export interface Readiness {
  ready: boolean;
  done: number;
  total: number;
  /** Required items still open. */
  blocking: ChecklistItem[];
}

export function readiness(type: PageType, states: Readonly<Record<string, ItemState>>): Readiness {
  const items = itemsFor(type).filter((item) => states[item.id] !== 'na');
  const done = items.filter((item) => states[item.id] === 'done').length;
  const blocking = items.filter((item) => item.required && states[item.id] !== 'done');
  return { ready: blocking.length === 0, done, total: items.length, blocking };
}

/** CSV with a BOM so Excel opens Chinese text correctly. */
export function checklistCsv(
  type: PageType,
  states: Readonly<Record<string, ItemState>>,
  notes: Readonly<Record<string, string>>,
): string {
  const label = { todo: '未完成', done: '完成', na: '不適用' } as const;
  const cell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = itemsFor(type).map((item) =>
    [
      item.section,
      item.text,
      item.required ? '必做' : '選做',
      label[states[item.id] ?? 'todo'],
      notes[item.id] ?? '',
    ]
      .map(cell)
      .join(','),
  );
  return `﻿分類,項目,類型,狀態,備註\n${rows.join('\n')}\n`;
}
