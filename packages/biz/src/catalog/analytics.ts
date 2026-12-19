import type { CatalogEntry } from './types';

const analytics = (entry: Omit<CatalogEntry, 'group' | 'module'>): CatalogEntry => ({
  ...entry,
  group: 'analytics',
  module: 'analytics',
});
const crm = (entry: Omit<CatalogEntry, 'group' | 'module'>): CatalogEntry => ({
  ...entry,
  group: 'crm',
  module: 'analytics',
});

export const entries: readonly CatalogEntry[] = [
  analytics({
    id: 'ab-test-result',
    title: 'A/B 測試顯著性檢定',
    label: 'A/B 檢定',
    summary: '用兩組的訪客數、轉換數和營收，以雙比例 z 檢定判斷差異是否顯著，並估算每月營收差異。',
  }),
  analytics({
    id: 'ab-test-sample-size',
    title: 'A/B 測試樣本數規劃',
    label: 'A/B 樣本數',
    summary: '依每日訪客數、目前轉換率和想偵測的提升幅度，算出每組需要的訪客數和測試天數。',
  }),
  analytics({
    id: 'conversion-funnel',
    title: '轉換漏斗瓶頸分析',
    label: '漏斗分析',
    summary: '用五個關卡的人數算出每關通過率，對照你的目標找出瓶頸，並估算修好後多出的訂單和營收。',
  }),
  analytics({
    id: 'attribution-models',
    title: '多通路歸因模型比較',
    label: '歸因模型比較',
    summary: '把接觸點資料串成轉換路徑，並列五種歸因模型下各管道分到的轉換金額和占比。',
  }),
  analytics({
    id: 'meta-adset-diagnosis',
    title: 'Meta 廣告組成效診斷',
    label: '廣告組診斷',
    summary:
      '貼上廣告組報表，依 ROAS、點擊率和頻率分出該減碼、加碼和換素材的廣告組，並重新分配預算。',
  }),
  analytics({
    id: 'ad-post-engagement',
    title: '廣告貼文互動成效分析',
    label: '貼文互動分析',
    summary: '貼上廣告報表，依互動數和每次互動成本排名貼文，並用兩條中位數分成四組。',
  }),
  analytics({
    id: 'line-ads-objective',
    title: 'LINE 廣告三種目標成效比較',
    label: 'LINE 廣告比較',
    summary: '把加好友、開始聊天和網站轉換活動各自對照目標成本排名，並排出下週每日預算。',
  }),
  analytics({
    id: 'ga4-page-diagnosis',
    title: 'GA4 頁面流量診斷',
    label: '頁面流量診斷',
    summary: '貼上 GA4 頁面報表，找出流量大轉換低、轉換高流量小和跳出率高的頁面。',
  }),
  analytics({
    id: 'ga4-event-plan',
    title: 'GA4 事件追蹤規劃',
    label: 'GA4 事件規劃',
    summary: '依網站類型和追蹤項目列出 GA4 建議事件、參數與重要事件，並檢查現有事件的命名。',
  }),
  analytics({
    id: 'gsc-quick-wins',
    title: 'Search Console 第二頁關鍵字機會',
    label: '第二頁關鍵字',
    summary:
      '從 Search Console 查詢報表篩出排名 11～20 名的關鍵字和點閱率偏低的關鍵字，並估算可多拿的點擊。',
  }),
  analytics({
    id: 'gsc-drop-diagnosis',
    title: '搜尋流量下滑診斷',
    label: '搜尋下滑診斷',
    summary:
      '比對 Search Console 前後兩期資料，把點擊損失分成排名下滑、點閱率下滑、需求下降和消失。',
  }),
  analytics({
    id: 'ai-visibility-score',
    title: 'AI 回答品牌能見度記分',
    label: 'AI 能見度',
    summary:
      '貼上 AI 對品牌相關問題的回答，算出你的品牌和競品的出現率、第一個被提到的比例和聲量占比。',
  }),
  analytics({
    id: 'channel-revenue',
    title: '多通路營收彙整',
    label: '通路營收彙整',
    summary: '貼上各通路營收資料，依日、週或月彙整營收、占比、客單價和成長率。',
  }),
  analytics({
    id: 'weekly-ops-report',
    title: '營運週報',
    label: '營運週報',
    summary: '填入本期和上期的營收、訂單、退貨、廣告和客數，產生對比表並標出變化大的指標。',
  }),
  analytics({
    id: 'revenue-target-backcast',
    title: '營收目標反推',
    label: '營收目標反推',
    summary: '用目標月營收和各通路的流量、轉換率、客單價，反推每個槓桿要提升多少才能達標。',
  }),
  analytics({
    id: 'order-time-heatmap',
    title: '訂單時段熱力表',
    label: '訂單時段',
    summary: '解析訂單的下單時間，統計各月份、星期和小時的訂單數與營收，找出下單高峰。',
  }),
  analytics({
    id: 'order-merge',
    title: '多平台訂單合併',
    label: '訂單合併',
    summary:
      '合併多個平台的訂單表格，合併一單多列、移除重複訂單，並用 email、手機和帳號辨識同一位顧客。',
  }),
  analytics({
    id: 'return-rate',
    title: '退貨原因與退貨率分析',
    label: '退貨分析',
    summary: '貼上退貨紀錄和銷售數量，算出各商品退貨率、退貨原因占比和每月趨勢。',
  }),
  analytics({
    id: 'competitor-compare',
    title: '競品價格與銷量比較',
    label: '競品比較',
    summary: '比較你和競品的售價、評分、評價數與月銷量，算出市占和排名並整理成 SWOT。',
  }),
  analytics({
    id: 'store-efficiency',
    title: '門市坪效與時段效率',
    label: '門市坪效',
    summary: '用坪數、租金和各時段營收與人力，算出坪效、每人時營收，並標出虧錢的時段。',
  }),
  analytics({
    id: 'store-checkup',
    title: '店鋪經營健檢',
    label: '店鋪健檢',
    summary: '回答 10 個經營項目，算出健康分數和六個面向的分數，並列出最需要加強的地方。',
  }),
  crm({
    id: 'rfm-segments',
    title: 'RFM 會員分群',
    label: 'RFM 分群',
    summary: '用訂單資料算出每位會員的 R、F、M 分數，分成 10 個客群並列出各群的經營做法。',
  }),
  crm({
    id: 'single-customer-view',
    title: '會員單一視圖',
    label: '會員視圖',
    summary:
      '依 email 把訂單合併成一人一列，算出 CLV、流失風險和生命週期階段，列出 VIP 和沉睡名單。',
  }),
  crm({
    id: 'cohort-retention',
    title: '同期群回購分析',
    label: '同期群分析',
    summary: '依首購月份把顧客分群，算出各群往後每個月的回購率和加權平均。',
  }),
  crm({
    id: 'churn-risk',
    title: '會員流失風險分級',
    label: '流失風險',
    summary: '比較每位會員距離上次購買的天數和回購週期，分出高、中、低流失風險。',
  }),
  crm({
    id: 'repurchase-cycle',
    title: '回購週期與推播時間',
    label: '回購週期',
    summary: '從訂單算出各品類的回購週期，並排出每位顧客的推播日期。',
  }),
  crm({
    id: 'repurchase-uplift',
    title: '回購率提升效益試算',
    label: '回購提升試算',
    summary: '試算回購率每提升 1 個百分點的營收與毛利，扣掉留客方案成本後的淨效益和打平點。',
  }),
  crm({
    id: 'promo-new-customer',
    title: '檔期新客回購比較',
    label: '檔期新客回購',
    summary: '比較檔期新客和平常新客的 30、60、90 天回購率與毛利，判斷檔期值不值得再辦。',
  }),
  crm({
    id: 'member-kpi',
    title: '會員經營指標計算',
    label: '會員指標',
    summary: '用 3 個月的後台數字算出客單價、回購率、CAC、活躍率、LTV 和 LTV:CAC，並對照你的目標。',
  }),
  crm({
    id: 'member-health-report',
    title: '會員健康度報告',
    label: '會員健康報告',
    summary: '用活躍率、流失率、回購率和 LTV:CAC 對照你設定的警戒線，算出健康度分數和優先行動。',
  }),
  crm({
    id: 'customer-score-formulas',
    title: '顧客預測分數公式',
    label: '預測分數公式',
    summary: '產生 CLV、流失風險和下次下單日的試算表公式，並附上五個客群的行動劇本。',
  }),
  crm({
    id: 'loyalty-card-plan',
    title: '集點卡門檻與預算試算',
    label: '集點卡試算',
    summary: '依客單價、毛利率和回購週期設計三階集點門檻、獎勵和有效期，並估算每月獎勵成本。',
  }),
];
