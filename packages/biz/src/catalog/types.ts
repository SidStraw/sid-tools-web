export const bizGroups = {
  finance: '財務計算',
  copywriting: '文案內容',
  analytics: '數據分析',
  crm: '會員經營',
  product: '商品管理',
  logistics: '物流出貨',
  marketing: '行銷推廣',
  service: '客服售後',
  hr: '人事薪資',
  restaurant: '餐飲',
  hospitality: '旅宿',
  utility: '通用工具',
} as const;

export type BizGroup = keyof typeof bizGroups;

/** Compute module that holds a tool's spec; one module per delivery batch. */
/** `ai` tools generate text with the user's own API key (no shared ToolSpec). */
export const bizModules = ['finance', 'utility', 'analytics', 'taiwan', 'rules', 'ai'] as const;
export type BizModule = (typeof bizModules)[number];

export interface CatalogEntry {
  /** URL slug under biz/, lowercase words joined by hyphens. */
  id: string;
  /** Where the tool is listed. */
  group: BizGroup;
  /** Which `@sid-tools/biz/<module>` exports its spec. */
  module: BizModule;
  /** Page H1 and document title. */
  title: string;
  /** Short name for lists, at most 10 characters. */
  label: string;
  /** One declarative sentence: what it calculates or checks. Used as meta description. */
  summary: string;
  /**
   * The page has its own UI in apps/web/src/biz/custom/<id>.{html,ts} (files,
   * canvas, downloads) instead of the shared form; no ToolSpec is required.
   */
  custom?: boolean;
}
