---
id: STW-44.13
title: AI-5 商品、數據、餐飲、旅宿等其他 AI 工具（35 個）
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:46:00Z'
updated_date: '2026-12-19T19:28:00Z'
labels:
  - business-tools
  - ai
dependencies:
  - STW-44.8
parent_task_id: STW-44
priority: low
type: feature
ordinal: 28137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究（STW-44.1）中核心是 AI 生成的工具，依分類分批實作。全部沿用 AI-0（STW-44.8）的共用模組。原站的做法是站方付費的後端；本站改由使用者自帶 API key、瀏覽器直接呼叫。工具清單見 research/ecom-toolbox-review-2026-12-20/tools.md 的 AI 段落，tools.json 的 non_ai_fallback 欄位記錄了可以不用 AI 提供部分價值的做法（例如範本、檢查清單），可以一起提供。 本卡範圍：分類為商品管理、數據分析、餐飲、旅宿、財務、通用和其他的 AI 工具。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 其他分類的 35 個 AI 工具 都能在本站使用（透過使用者自帶 API key），或在卡片筆記寫明延後、不做的理由
- [x] #2 每個工具的提示詞（prompt）、欄位和介面文字都是自己撰寫，不照抄原站；送出前可以預覽要送給模型的內容
- [x] #3 每個工具都有 e2e 測試，以 mock 回應驗證表單、送出內容和結果呈現
- [x] #4 pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 子代理完成並合併（merge 9ccdb0e）。28 個 AI 工具，分在 product、analytics、restaurant（6）、hospitality（3）、service、utility、finance。合併：ai-lifestyle-photoshoot→product-scene-prompt、product-image-ai→photo-guide、subscription-tier-designer→subscription-designer、trend-monitor→sentiment-analyzer。跳過 3 個：image-extract（需要讀圖，AI 模組只收送文字）、diagram-maker（需要繪圖與 SVG/PNG 匯出的自訂介面，不是文字生成）、client-report（沒有 AI 角色，需要跨工具存檔與 PDF 輸出）。需要即時資料的工具改成分析使用者貼上的資料；價格底線、日期、容量等數字由程式計算。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
商品、數據、餐飲、旅宿等 28 個 AI 工具上線（四組合併）；跳過 image-extract（需讀圖）、diagram-maker（需繪圖自訂介面）、client-report（無 AI 角色、需跨工具存檔），理由記在筆記。驗證：合併後在 main 跑 pnpm verify 通過（格式、lint、型別、698 個單元測試、340 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
