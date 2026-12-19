---
id: STW-44.9
title: AI-1 文案內容類 AI 工具（33 個）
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
ordinal: 24137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究（STW-44.1）中核心是 AI 生成的工具，依分類分批實作。全部沿用 AI-0（STW-44.8）的共用模組。原站的做法是站方付費的後端；本站改由使用者自帶 API key、瀏覽器直接呼叫。工具清單見 research/ecom-toolbox-review-2026-12-20/tools.md 的 AI 段落，tools.json 的 non_ai_fallback 欄位記錄了可以不用 AI 提供部分價值的做法（例如範本、檢查清單），可以一起提供。 本卡範圍：分類為文案內容（copywriting）的 AI 工具。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 文案內容類的 33 個 AI 工具 都能在本站使用（透過使用者自帶 API key），或在卡片筆記寫明延後、不做的理由
- [x] #2 每個工具的提示詞（prompt）、欄位和介面文字都是自己撰寫，不照抄原站；送出前可以預覽要送給模型的內容
- [x] #3 每個工具都有 e2e 測試，以 mock 回應驗證表單、送出內容和結果呈現
- [x] #4 pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 子代理完成並合併（merge 23c966d）。30 個文案 AI 工具（brand-name、brand-story、brand-voice-extract、brand-tone-guide、message-house、landing-copy、product-faq、hero-image-copy、title-variants、image-alt-text、testimonial-copy、seo-article、press-release、supplier-negotiation、edm-copy、edm-sequence、flash-sale-copy、groupbuy-posts、launch-countdown-posts、price-change-notice、push-check、sales-content-matrix、social-post、post-remix、reels-hook、short-video-script、video-repurpose、video-breakdown、live-script、live-clip-script）。copywriter 由試點 product-copy 涵蓋；brand-profile 與 tov-designer 合併為 brand-tone-guide；social-post 與 social-rewriter 合併；image-alt-text 改成輸入圖片描述（不讀圖）；倒數日期由程式計算。提示詞禁止編造見證、數字與成效預估。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
文案內容類 30 個 AI 工具上線（另有 copywriter 由試點涵蓋、兩組合併），提示詞自行撰寫、禁止編造見證與數據。驗證：合併後在 main 跑 pnpm verify 通過（格式、lint、型別、698 個單元測試、340 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
