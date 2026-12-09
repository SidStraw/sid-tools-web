export const toolCategories = {
  design: '圖片與樣式',
  data: 'API 與資料',
  code: '程式碼與套件',
  web: '網站效能與 SEO',
  operations: '部署與排程',
  ecom: '電商營運',
} as const;
export type ToolCategory = keyof typeof toolCategories;
export const SITE_ORIGIN = 'https://tools.sid.tw';
export const routes = [
  {
    id: 'images',
    category: 'design',
    path: '',
    label: '圖片壓縮',
    title: '批次圖片壓縮',
    description: '批次壓到指定大小、尺寸與格式，逐張確認結果並下載 ZIP。圖片不上傳。',
  },
  {
    id: 'lighthouse',
    category: 'web',
    path: 'tools/lighthouse/',
    label: 'Lighthouse 比較',
    title: 'Lighthouse 報告比較',
    description: '比較兩份 Lighthouse 報告的分數、指標與測試條件。報告不上傳。',
  },
  {
    id: 'json-diff',
    category: 'data',
    path: 'tools/json-diff/',
    label: 'JSON 差異',
    title: 'JSON 差異比較',
    description: '比較兩份 API JSON，可忽略路徑、依 ID 對齊陣列，大整數不失真。資料不上傳。',
  },
  {
    id: 'cron',
    category: 'operations',
    path: 'tools/cron/',
    label: 'Cron 預覽',
    title: 'Cron 排程預覽',
    description: '列出五欄 Cron 接下來 10 次執行時間，對照兩個時區與夏令時間。',
  },
  {
    id: 'semver',
    category: 'code',
    path: 'tools/semver/',
    label: 'SemVer 範圍',
    title: 'SemVer 範圍比較',
    description: '對照兩個 npm 版本範圍，逐筆列出哪些版本被納入或排除及原因。資料不上傳。',
  },
  {
    id: 'env-check',
    category: 'operations',
    path: 'tools/env-check/',
    label: '.env 預檢',
    title: '.env 預檢',
    description: '比對 .env 與範本，找出缺漏、多餘、重複與空值。預設遮蔽，資料不上傳。',
  },
  {
    id: 'git-diff',
    category: 'code',
    path: 'tools/git-diff/',
    label: 'Git diff 檢視',
    title: 'Git diff 檢視',
    description: '瀏覽 Git unified diff，挑選要分享的檔案與 hunk，下載審查摘錄。資料不上傳。',
  },
  {
    id: 'sitemap',
    category: 'web',
    path: 'tools/sitemap/',
    label: 'Sitemap 預檢',
    title: 'Sitemap 預檢',
    description: '檢查 Sitemap XML 結構、重複網址與 lastmod，依路徑樹瀏覽。不爬站。',
  },
  {
    id: 'explain',
    category: 'data',
    path: 'tools/explain/',
    label: 'EXPLAIN 檢視',
    title: 'PostgreSQL EXPLAIN 計畫檢視',
    description: '瀏覽 PostgreSQL EXPLAIN JSON 計畫樹，找出估計與實際 rows 落差。不連資料庫。',
  },
  {
    id: 'palette',
    category: 'design',
    path: 'tools/palette/',
    label: '圖片配色',
    title: '圖片配色與 WCAG 對比',
    description: '從圖片取色，檢查文字與底色的 WCAG 對比，匯出 CSS 變數。圖片不上傳。',
  },
  {
    id: 'selectors',
    category: 'design',
    path: 'tools/selectors/',
    label: 'Selector 比較',
    title: 'CSS Selector 特異性比較',
    description: '比較 CSS selector 特異性，查看在 HTML 結構上的命中。不渲染 HTML。',
  },
  {
    id: 'sdl',
    category: 'data',
    path: 'tools/sdl/',
    label: 'GraphQL 差異',
    title: 'GraphQL Schema 差異',
    description:
      '比較兩份 GraphQL SDL，分出 breaking、dangerous 與一般變更，追查型別引用。不連線 API。',
  },
  {
    id: 'openapi',
    category: 'data',
    path: 'tools/openapi/',
    label: 'OpenAPI 差異',
    title: 'OpenAPI 合約差異',
    description:
      '比較兩份 OpenAPI 3.0（JSON／YAML），分開看 request 與 response 的相容性。不連線 API。',
  },
  {
    id: 'openapi-fixture',
    category: 'data',
    path: 'tools/openapi-fixture/',
    label: '回應 Fixture',
    title: 'OpenAPI 回應 Fixture',
    description:
      '從 OpenAPI 3.0 回應產生可重現的 JSON 測試資料，並驗證是否符合 schema。不連線 API。',
  },
  {
    id: 'sql-ddl',
    category: 'data',
    path: 'tools/sql-ddl/',
    label: 'SQL 關聯圖',
    title: 'SQL 關聯圖與資料表文件',
    description: '把 PostgreSQL CREATE TABLE 畫成關聯圖與資料表文件。不連資料庫。',
  },
  {
    id: 'compose',
    category: 'operations',
    path: 'tools/compose/',
    label: 'Compose 預檢',
    title: 'Docker Compose 預檢',
    description: '檢查 Docker Compose YAML 的服務相依、network 與 volume 引用。不執行 Docker。',
  },
  {
    id: 'dependency-graph',
    category: 'code',
    path: 'tools/dependency-graph/',
    label: '套件相依圖',
    title: 'Monorepo 套件相依圖',
    description: '查看 pnpm workspace 的相依路徑、多版本與 peer context。專案不上傳。',
  },
  {
    id: 'bundle-diff',
    category: 'code',
    path: 'tools/bundle-diff/',
    label: 'Bundle 比較',
    title: 'Bundle 體積比較',
    description: '比較兩次 Vite 建置的 raw、gzip、Brotli 大小，追到入口、chunk 與套件。',
  },
  {
    id: 'unused-review',
    category: 'code',
    path: 'tools/unused-review/',
    label: 'Unused 審查',
    title: '未使用程式碼審查',
    description:
      '審查 Knip 找到的未使用檔案、export 與套件，記錄保留理由並比對 baseline。不自動刪檔。',
  },
  {
    id: 'component-docs',
    category: 'code',
    path: 'tools/component-docs/',
    label: 'Props 文件',
    title: 'Props 文件同步檢查',
    description: '比對 React Props 宣告、預設值與文件，找出不一致與範例問題。',
  },
  {
    id: 'mock-api',
    category: 'data',
    path: 'tools/mock-api/',
    label: 'Mock API',
    title: 'Mock API 情境服務',
    description: '在本機依 OpenAPI 切換成功、錯誤與延遲回應，設定重啟後保留。',
  },
  {
    id: 'dockerfile-review',
    category: 'operations',
    path: 'tools/dockerfile-review/',
    label: 'Dockerfile 審查',
    title: 'Dockerfile 審查',
    description: '查看 Hadolint 結果與對應來源，比較前後差異並記錄誤判理由。',
  },
  {
    id: 'ecom',
    category: 'ecom',
    path: 'tools/ecom/',
    label: '電商工具目錄',
    title: '電商營運工具目錄',
    description: '233 個電商營運工具：文案、定價、廣告、會員、客服等，依用途分類，連到原站使用。',
  },
] as const satisfies readonly {
  id: string;
  category: ToolCategory;
  path: string;
  label: string;
  title: string;
  description: string;
}[];
export type Route = (typeof routes)[number];
