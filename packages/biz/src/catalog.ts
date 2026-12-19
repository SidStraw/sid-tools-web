/**
 * Lightweight tool metadata for routing, navigation and SSG. Compute code
 * lives in one module per group (`@sid-tools/biz/<group>`) and is loaded on
 * demand, so this file must stay free of calculation logic.
 */
export const bizGroups = {
  finance: '財務計算',
  analytics: '數據分析',
  crm: '會員經營',
  product: '商品管理',
  marketing: '行銷推廣',
  service: '客服售後',
  hr: '人事薪資',
  utility: '通用工具',
} as const;

export type BizGroup = keyof typeof bizGroups;

export interface CatalogEntry {
  /** URL slug under biz/, lowercase words joined by hyphens. */
  id: string;
  group: BizGroup;
  /** Page H1 and document title. */
  title: string;
  /** Short name for lists and navigation, at most about 8 characters. */
  label: string;
  /** One declarative sentence: what it calculates or checks. Used as meta description. */
  summary: string;
}

export const bizCatalog: readonly CatalogEntry[] = [
  {
    id: 'roas',
    group: 'finance',
    title: '廣告 ROAS 計算',
    label: 'ROAS 計算',
    summary: '用廣告花費、營收和毛利率算出 ROAS、損益兩平 ROAS 和每筆訂單的取得成本。',
  },
  {
    id: 'discount-profit',
    group: 'finance',
    title: '折扣利潤試算',
    label: '折扣利潤',
    summary: '扣掉商品成本、平台抽成、運費和包材，算出打折後每單賺多少，以及最多能打幾折。',
  },
];
