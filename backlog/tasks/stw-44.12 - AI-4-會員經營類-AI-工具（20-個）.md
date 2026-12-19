---
id: STW-44.12
title: AI-4 會員經營類 AI 工具（20 個）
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
ordinal: 27137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究（STW-44.1）中核心是 AI 生成的工具，依分類分批實作。全部沿用 AI-0（STW-44.8）的共用模組。原站的做法是站方付費的後端；本站改由使用者自帶 API key、瀏覽器直接呼叫。工具清單見 research/ecom-toolbox-review-2026-12-20/tools.md 的 AI 段落，tools.json 的 non_ai_fallback 欄位記錄了可以不用 AI 提供部分價值的做法（例如範本、檢查清單），可以一起提供。 本卡範圍：分類為 CRM 會員（crm）的 AI 工具。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 會員經營類的 20 個 AI 工具 都能在本站使用（透過使用者自帶 API key），或在卡片筆記寫明延後、不做的理由
- [x] #2 每個工具的提示詞（prompt）、欄位和介面文字都是自己撰寫，不照抄原站；送出前可以預覽要送給模型的內容
- [x] #3 每個工具都有 e2e 測試，以 mock 回應驗證表單、送出內容和結果呈現
- [x] #4 pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 子代理完成並合併（merge b780167）。17 個會員 AI 工具（birthday-campaign、vip-offer、remarketing-schedule、winback-sop、aov-boost、member-moment、membership-tiers、pos-loyalty-plan、peak-experience、member-tag-system、line-rich-menu、member-journey、growth-proposal、monthly-member-review、sales-pitch、dormant-member-query、voc-persona）。member-wrapped 與 milestone-celebrator 合併、crm/journey、golden-journey、line-welcome-journey 合併；growth-proposal 與 monthly-review 改成貼上數據（本站不存帳號資料）；dormant-member-query 只產生 SELECT 範例並要求依資料表結構調整。合併後修正 crm.test.ts 的目錄比對（c7066ee）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
會員經營類 17 個 AI 工具上線（兩組合併），需要跨工具資料的改成貼上數據。驗證：合併後在 main 跑 pnpm verify 通過（格式、lint、型別、698 個單元測試、340 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
