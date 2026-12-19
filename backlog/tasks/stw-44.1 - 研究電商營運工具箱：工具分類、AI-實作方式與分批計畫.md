---
id: STW-44.1
title: 研究電商營運工具箱：工具分類、AI 實作方式與分批計畫
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:17:00Z'
updated_date: '2026-12-19T18:37:00Z'
labels:
  - business-tools
  - research
dependencies: []
references:
  - https://ecom.atmarketing.tw/
documentation:
  - apps/web/src/ecom-data.ts
parent_task_id: STW-44
priority: high
type: spike
ordinal: 8137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
要自行實作原站的工具，得先知道每個工具實際的輸入、輸出和規則，也要知道原站的 AI 工具是怎麼運作的：是站方自己付費的後端、使用者自帶 key、點數或付費方案，還是產生 prompt 讓使用者自己貼。使用者推測對方不會免費提供 AI 服務，想先看清楚對方的做法再決定本站的方向。

只能用公開資訊：首頁、公開的工具頁和說明、公開的前端資源、價格或方案頁。不登入、不註冊、不呼叫需要驗證的 API，請求量控制在一般瀏覽的程度。從前端資源可以理解功能和規則，但後續實作時不得照搬原站的程式碼或文案。

STW-43 已經擷取的 233 個工具清單在 apps/web/src/ecom-data.ts，可以當起點。本站已經有的工具（例如 STW-34 圖片最佳化）要標示能否併入。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 研究文件放在 research/ 底下，列出原站全部工具，每個工具都標出類型（純前端計算或轉換、需要 AI、需要後端或外部資料、跟本站既有工具重疊）和資訊來源
- [x] #2 說明原站 AI 工具的運作方式和收費模式，附上公開證據；查不到的部分要寫明，不能用推測代替
- [x] #3 提出本站 AI 工具的建議做法和替代方案，列出成本、所需憑證和風險，等使用者決定
- [x] #4 依分類列出分批實作計畫和每批的工具清單，作為之後開實作子卡的依據
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. 只用公開資訊：sitemap、首頁、/pro、服務條款、隱私權政策，以及各工具的公開頁面（robots.txt 允許抓取，每秒 1 個請求）。
2. 把工具頁整理成精簡文字，分批交給子代理分類：類型、核心功能（自己改寫）、輸入輸出、公開的公式、AI 扮演的角色、不用 AI 的替代做法、實作難度。
3. 人工抽查分類結果，合併 JSON，比對本站既有工具，標出重疊。
4. 撰寫 research/ecom-toolbox-review-2026-12-20/ 研究文件：原站 AI 與收費模式、工具分類總表、本站 AI 方案選項、分批實作計畫。
5. 回報使用者，等決定 AI 方案和第一批範圍。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 公開資訊初步發現：
- 原站是 Next.js 站，sitemap 有 1049 個網址，其中工具頁約 263 個（扣掉 about、pro、terms 等非工具頁）；另外有 learn、blog、trend、case 等內容頁。
- AI 收費模式（/pro 頁）：免費版要登入，每天 5 次 AI 生成、可存 3 筆產出；Pro 版 NT$799/月或 NT$7,999/年，每天 50 次並提供深度模式；Team 版 NT$2,099/月，每天 400 次、5 個席位，標示即將推出。付款走 Recur。首次用完免費額度會送 3 天 Pro 試用。
- 隱私權政策列出 Google OAuth 和 Supabase Auth；服務條款提到會把內容傳給 AI 模型供應商，但沒有寫出是哪一家，所以查不到是哪個模型。
- 服務條款禁止未經同意重製或改作站上內容，因此本站只參考功能，文案和程式碼都自己寫。
- 新版工具頁寫明「計算在瀏覽器本機完成、不耗額度」，只有按下 AI 建議按鈕才消耗額度。很多計算器是『確定性核心＋AI 附加建議』的組合，例如 ROAS 計算器、蝦皮手續費試算器。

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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
只用公開資訊完成原站研究，成果放在 research/ecom-toolbox-review-2026-12-20/（README.md、tools.md、tools.json）。

- 原站的 AI 是站方付費的伺服器端服務，用每日額度和訂閱方案回收成本：免費版每天 5 次，Pro 版 NT$799/月每天 50 次，Team 版即將推出。服務條款沒有寫出模型供應商。
- 267 個工具頁逐一分類：純前端 68 個、計算加 AI 附加建議 51 個、AI 核心 139 個、需要外部資料 9 個。分類由 3 個子代理依頁面證據判斷，再人工抽查，profit 一筆改判為純前端。
- AI 做法已由使用者決定：不做後端、不做訂閱，參考 antfu/pulls.review 讓使用者自帶 API key（OpenAI、OpenAI 相容 API、Claude、Gemini）。README 也整理了金鑰存放、CORS 和資料外流的風險。
- 分批計畫：B1 財務 28、B2 通用 25、B3 數據分析 32、B4 人事與台灣日曆 7、B5 行銷商品客服 25、AI-0 共用模組、AI 工具 140、延後 5、不做 5。image-compress 併入既有的 STW-34。

限制：舊版型工具的欄位是推斷出來的，rules 欄位裡的費率和法規有時效性，各批開工前都要重新查核原始頁面和官方來源。各批實作子卡等使用者確認計畫後再開。
<!-- SECTION:FINAL_SUMMARY:END -->
