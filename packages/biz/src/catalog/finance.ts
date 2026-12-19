import type { CatalogEntry } from './types';

export const entries: readonly CatalogEntry[] = [
  {
    id: 'roas',
    group: 'finance',
    module: 'finance',
    title: '廣告 ROAS 計算',
    label: 'ROAS 計算',
    summary: '用廣告花費、營收和毛利率算出 ROAS、損益兩平 ROAS 和每筆訂單的取得成本。',
  },
  {
    id: 'discount-profit',
    group: 'finance',
    module: 'finance',
    title: '折扣利潤試算',
    label: '折扣利潤',
    summary: '扣掉商品成本、平台抽成、運費和包材，算出打折後每單賺多少，以及最多能打幾折。',
  },
];
