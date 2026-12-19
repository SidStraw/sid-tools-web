---
id: STW-44.10
title: AI-2 行銷推廣類 AI 工具（29 個）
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
ordinal: 25137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究（STW-44.1）中核心是 AI 生成的工具，依分類分批實作。全部沿用 AI-0（STW-44.8）的共用模組。原站的做法是站方付費的後端；本站改由使用者自帶 API key、瀏覽器直接呼叫。工具清單見 research/ecom-toolbox-review-2026-12-20/tools.md 的 AI 段落，tools.json 的 non_ai_fallback 欄位記錄了可以不用 AI 提供部分價值的做法（例如範本、檢查清單），可以一起提供。 本卡範圍：分類為行銷推廣（marketing）的 AI 工具。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 行銷推廣類的 29 個 AI 工具 都能在本站使用（透過使用者自帶 API key），或在卡片筆記寫明延後、不做的理由
- [x] #2 每個工具的提示詞（prompt）、欄位和介面文字都是自己撰寫，不照抄原站；送出前可以預覽要送給模型的內容
- [x] #3 每個工具都有 e2e 測試，以 mock 回應驗證表單、送出內容和結果呈現
- [x] #4 pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 子代理完成並合併（merge 78053b8）。27 個行銷 AI 工具（ad-automation-check、ad-metrics-diagnosis、ad-audience-plan、ad-creative-review、meta-placement-plan、negative-keyword-list、keyword-shortlist、landing-page-audit、cart-recovery-scripts、email-flow-design、lead-magnet-plan、line-group-posts、quiz-flow-design、trend-reaction-check、holiday-campaign-plan、gamification-plan、unboxing-plan、kol-brief、lottery-checklist、cobrand-review、referral-program-design、okr-plan、competitor-map、persona-builder、persona-compare、platform-choice、interview-guide）。audience-builder 與 persona-to-audience 合併、edm-studio-workflow 與 marketing-message-exporter 合併。需要即時資料的工具要求模型標「〔需自行查證〕」並提供欄位讓使用者貼自己的資料；lottery-checklist 只做檢查清單、不下法律結論；推薦機制的數字由程式算好。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
行銷推廣類 27 個 AI 工具上線（兩組合併），需要即時資料的工具要求模型標示需自行查證並讓使用者貼自己的資料。驗證：合併後在 main 跑 pnpm verify 通過（格式、lint、型別、698 個單元測試、340 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
