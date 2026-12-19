---
id: STW-44
title: 商業工具專區：參照電商營運工具箱的結構，自行實作工具
status: In Progress
assignee: []
created_date: '2026-12-19T18:16:00Z'
updated_date: '2026-12-19T18:35:00Z'
labels:
  - business-tools
dependencies: []
references:
  - https://ecom.atmarketing.tw/
priority: high
type: feature
ordinal: 7137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
使用者認識 ecom.atmarketing.tw 的站長，對方分享過那個站的做法，但雙方沒有合作關係。使用者要的是在本站開一個商業相關工具的專區，參照對方的分類結構和工具功能，分析後在本站自行實作，不是連到對方網站。

STW-43 把對方的 233 個工具做成外部連結目錄（apps/web/src/ecom-data.ts、ecom-catalog.ts、pages/ecom.ts），方向錯誤，應該由本專區取代。STW-43 中精簡全站文案的部分仍然有效，不需要回復。

限制：
- 工具名稱、說明文案和程式碼都自己撰寫，只參考功能和分類結構，不照抄原站文字、品牌或程式碼，頁面也不得讓人誤以為與原站有關聯。
- 研究只能用公開資訊（首頁、公開的工具說明、公開的前端資源），不登入原站。
- 原站有一半以上工具的核心是 AI 生成。本站目前是 Cloudflare 上的純靜態站，沒有後端和模型金鑰；AI 工具要怎麼做，等研究清楚原站的做法後再決定。

本卡是總卡。各分類的實作子卡等研究子卡完成分類和分批計畫後再開。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 本站有自己的商業工具專區，不再連到原站，原站名稱只能出現在研究文件裡
- [ ] #2 原站每個工具都有處理結論（已實作、併入既有工具、延後或不做），並附上理由
- [ ] #3 已上線的工具都有自己撰寫的文案和測試，pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 使用者決定 AI 工具的做法：
- 不做後端、不做登入或訂閱制。
- 必須用 AI 的部分可以先暫緩；要做的話，參考 antfu/pulls.review 讓使用者自帶 API key，由瀏覽器直接呼叫模型。
- 供應商選項：OpenAI、OpenAI 相容 API（可自訂 base URL）、Anthropic Claude、Google Gemini。
- 不需要 AI 的工具照常做純前端。

pulls.review 可參考的做法（packages/core/src/analyze/adapters/llm）：
- 金鑰只存在使用者自己的瀏覽器，只呼叫目前選定的供應商。
- Anthropic 要加上 anthropic-dangerous-direct-browser-access 標頭才能從瀏覽器呼叫。
- OpenAI 相容 API 可自訂 base URL，並選 chat-completions 或 responses 協定。
- 模型清單用使用者的金鑰向 /models 取得，以金鑰雜湊值當快取鍵。
<!-- SECTION:NOTES:END -->
