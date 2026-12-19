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
  // finance/pricing.ts
  {
    id: 'shopee-fee',
    group: 'finance',
    module: 'finance',
    title: '蝦皮手續費試算',
    label: '蝦皮手續費',
    summary:
      '依蝦皮成交手續費、金流與系統處理費和活動方案費率，算出每筆訂單的實拿金額、毛利率和達到目標利潤率的售價。',
  },
  {
    id: 'platform-compare',
    group: 'finance',
    module: 'finance',
    title: '多平台實拿比較',
    label: '平台實拿比較',
    summary: '同一件商品在蝦皮、酷澎和自有官網扣掉各項費用後，比較實拿金額、毛利率和不賠售價。',
  },
  {
    id: 'target-price',
    group: 'finance',
    module: 'finance',
    title: '成本反推售價',
    label: '成本反推售價',
    summary: '用商品成本、平台費率和目標利潤率反推售價，並列出尾數價格和折扣後的利潤。',
  },
  {
    id: 'installment-fee',
    group: 'finance',
    module: 'finance',
    title: '分期付款手續費比較',
    label: '分期手續費',
    summary: '比較 3、6、12、24 期分期的每期金額、手續費和商家實收，可切換手續費由誰負擔。',
  },
  {
    id: 'dynamic-pricing',
    group: 'finance',
    module: 'finance',
    title: '動態定價區間',
    label: '動態定價',
    summary: '依庫存天數、競品價格和毛利下限，算出接下來 72 小時的建議售價區間與調價時機。',
  },
  {
    id: 'subscription-pricing',
    group: 'finance',
    module: 'finance',
    title: '訂閱方案定價',
    label: '訂閱定價',
    summary:
      '依每月成本與流失率，比較月付、季付、年付方案的回本月數、12 個月顧客價值和年付折扣上限。',
  },
];
