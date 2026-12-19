import type { CatalogEntry } from './types';

export const entries: readonly CatalogEntry[] = [
  {
    id: 'product-copy',
    group: 'copywriting',
    module: 'ai',
    title: '商品文案產生',
    label: '商品文案',
    summary: '依商品特色和用途，用你自己的 AI 金鑰產生商品頁、官網或社群貼文的文案。',
  },
  {
    id: 'customer-reply',
    group: 'service',
    module: 'ai',
    title: '客服回覆產生',
    label: '客服回覆',
    summary: '貼上顧客訊息和你能提供的處理方式，用你自己的 AI 金鑰產生客服回覆草稿。',
  },
  {
    id: 'review-reply',
    group: 'service',
    module: 'ai',
    title: '評價回覆產生',
    label: '評價回覆',
    summary: '依買家評價和星等，用你自己的 AI 金鑰產生三個公開回覆版本。',
  },
];
