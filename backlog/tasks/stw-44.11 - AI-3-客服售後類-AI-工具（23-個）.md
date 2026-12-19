---
id: STW-44.11
title: AI-3 客服售後類 AI 工具（23 個）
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
ordinal: 26137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究（STW-44.1）中核心是 AI 生成的工具，依分類分批實作。全部沿用 AI-0（STW-44.8）的共用模組。原站的做法是站方付費的後端；本站改由使用者自帶 API key、瀏覽器直接呼叫。工具清單見 research/ecom-toolbox-review-2026-12-20/tools.md 的 AI 段落，tools.json 的 non_ai_fallback 欄位記錄了可以不用 AI 提供部分價值的做法（例如範本、檢查清單），可以一起提供。 本卡範圍：分類為客服售後（service）的 AI 工具。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 客服售後類的 23 個 AI 工具 都能在本站使用（透過使用者自帶 API key），或在卡片筆記寫明延後、不做的理由
- [x] #2 每個工具的提示詞（prompt）、欄位和介面文字都是自己撰寫，不照抄原站；送出前可以預覽要送給模型的內容
- [x] #3 每個工具都有 e2e 測試，以 mock 回應驗證表單、送出內容和結果呈現
- [x] #4 pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 子代理完成並合併（merge 88e5f39）。19 個客服 AI 工具（complaint-triage、compliance-check、crisis-sop、cs-knowledge-base、cs-sop、customer-roleplay、faq-extractor、legal-letter、line-auto-reply-tree、objection-handler、payment-reminder、post-purchase、post-purchase-friction、return-analyzer、return-policy、review-alert、review-request-designer、subscription-save-flow、survey-builder）。cs-reply、review-reply 由試點涵蓋；complaint-cluster 與 complaint-triage-ai 合併、compliance-cockpit 與 compliance-tw 合併；customer-roleplay 改成一次產生完整模擬對話與講評。法規類第一行固定聲明不是法律意見；貼客訴的工具提醒先去識別化；催繳時間由程式計算。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
客服售後類 19 個 AI 工具上線（兩組合併、兩個由試點涵蓋），法規類標明不是法律意見，貼客訴的工具提醒先去識別化。驗證：合併後在 main 跑 pnpm verify 通過（格式、lint、型別、698 個單元測試、340 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
