---
id: STW-44.5
title: B3 數據分析與會員：32 個 CSV 分析工具
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:46:00Z'
updated_date: '2026-12-19T19:48:00Z'
labels:
  - business-tools
dependencies:
  - STW-44.3
parent_task_id: STW-44
priority: medium
type: feature
ordinal: 20137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究列為 B3 的工具，大多是貼上或上傳 CSV 後計算：RFM、同期群、轉換漏斗、A/B 檢定、歸因、回購週期、流失、GSC／GA4／Meta／Google Ads 報表整理等。資料只在瀏覽器處理。原站部分公式沒有公開（例如 RFM 分群門檻、CLV），要依業界公開方法自行設計，並在頁面寫明計算方式。清單見 tools.md 的 B3 段落。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 B3 的 32 個工具都能在本站使用，或在卡片筆記寫明併入、延後的理由
- [x] #2 CSV 匯入有欄位對應、錯誤列提示和範例檔，資料不上傳
- [x] #3 每個工具的名稱、說明和介面文字都是自己撰寫，遵循 AGENTS.md 的「介面文字」規則與 ux-writing skill，不照抄原站
- [x] #4 計算或檢查邏輯有單元測試，涵蓋一般情況、邊界值和錯誤輸入
- [x] #5 每個工具頁都有 e2e 測試：可以從商業工具專區進入、輸入範例後得到正確結果
- [x] #6 有時效性的費率、法規或日期資料，都附上官方來源和查核日期
- [x] #7 pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 子代理完成並合併。32 個工具全部上線（ab-test-result、ab-test-sample-size、conversion-funnel、attribution-models、meta-adset-diagnosis、ad-post-engagement、line-ads-objective、ga4-page-diagnosis、ga4-event-plan、gsc-quick-wins、gsc-drop-diagnosis、ai-visibility-score、channel-revenue、weekly-ops-report、revenue-target-backcast、order-time-heatmap、order-merge、return-rate、competitor-compare、store-efficiency、store-checkup、rfm-segments、single-customer-view、cohort-retention、churn-risk、repurchase-cycle、repurchase-uplift、promo-new-customer、member-kpi、member-health-report、customer-score-formulas、loyalty-card-plan）。共用 CSV／TSV 解析（引號、tab、BOM、千分位、全形數字、民國年）與欄位對應錯誤提示。統計方法：雙比例 z 檢定（教科書範例 z=2.1027、p=0.0355）、Fleiss 樣本數、RFM 五分位或自訂門檻、首購月同期群、五種歸因模型、回購間隔中位數。沒有可靠出處的業界基準一律由使用者輸入。原站 AI 解讀改為規則式 notes；圖表以表格呈現。合併後補上 order-merge 完整 CSV 下載（474a2d2）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
B3 數據分析與會員 32 個工具全部上線，貼上 CSV／TSV 即可計算，統計方法寫在各工具限制說明，沒有可靠出處的基準值由使用者輸入；order-merge 可下載完整 CSV。驗證：全部分支合併後在 main 跑 pnpm verify 通過（格式、lint、型別、單元測試、435 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
