# Product

<!-- impeccable:product-schema 1 -->

> 2026-12-20 依 repo 內的文件（`docs/product-direction.md`、`README.md`、`AGENTS.md`）和使用者在對話中的指示寫成，沒有經過 impeccable init 訪談。標「推斷」的項目還沒有經過使用者確認。

## Platform

web

## Users

- 多合一工具站，不限制使用者族群（使用者 2026-10-14 確認）。
- 目前有兩群主要使用者：
  - 開發者與網站維運人員：比對 JSON、OpenAPI、Lighthouse 報告，檢查 Compose、Sitemap、Cron。
  - 台灣電商賣家、品牌行銷與接案行銷人員：算 ROAS、定價、手續費，分析會員與訂單 CSV，撰寫文案（STW-44 商業工具專區）。
- 使用情境（推斷）：工作中遇到一個具體問題，從搜尋或書籤進來，貼上資料或填幾個欄位，拿到結果後複製或下載就離開。很少從頭讀說明。

## Product Purpose

- 用免登入、在瀏覽器處理的工具解決單一工作，靠搜尋流量成長（使用者 2026-10-14 確認：多合一工具站獲取流量，以可驗證的流量機會優先）。
- 成功指標（推斷）：使用者在第一個畫面就能開始操作，不需要讀說明；結果可以核對、複製和下載。

## Positioning

- 資料留在使用者的裝置：工具在瀏覽器執行，不上傳輸入內容（README、外殼文字）。
- 不做登入、訂閱和後端。AI 功能由使用者自帶 API key，瀏覽器直接呼叫 OpenAI、OpenAI 相容 API、Anthropic Claude 或 Google Gemini（使用者 2026-12-20 決定）。
- 盡量避免 AI 就能直接完成、又沒有額外操作價值的工具（`docs/product-direction.md`）。

## Operating Context

- 部署在 Cloudflare，網域 tools.sid.tw；SSG 產生每頁 HTML，再由 SPA 切換工具，不重新載入整頁。
- 桌機用固定左側分類選單；1100px 以下改成漢堡選單抽屜。
- 停用 JavaScript 時，仍能透過選單瀏覽各工具的說明。

## Capabilities and Constraints

- 技術：TypeScript strict、Vite+、pnpm workspace（monorepo：`apps/*`、`packages/*`），不使用 UI 框架，直接操作 DOM。
- CSP 只允許同源腳本、樣式和 Cloudflare Web Analytics；不載入第三方字型或腳本。
- 每個工具都要有可以執行的測試；`pnpm verify` 是最終驗收。
- 未決定：商業工具專區上線後的品牌名稱是否沿用「sid tools」，以及首頁要放什麼（目前首頁是圖片壓縮工具）。

## Brand Commitments

- 名稱：sid tools（wordmark：「sid」加淡色「tools」，前面有「s·」標誌）。
- 語氣（`AGENTS.md`「介面文字」）：正體中文、台灣用語，人稱用「你」。工具頁只放完成操作需要的文字；不寫標語、口號、價值主張或行銷形容詞（例如「輕鬆」「一鍵」「強大」「專業級」「全方位」）。標題用名詞，按鈕用「動詞＋受詞」。
- 使用者 2026-12-20 要求：設計要有現代感，文字不要冗詞贅字。

## Evidence on Hand

- 22 個已上線的開發工具，以及電商工具研究：`research/ecom-toolbox-review-2026-12-20/`。
- 沒有使用者見證、流量數字或案例研究，不得捏造。

## Product Principles

1. 第一個畫面就能開始操作：先放輸入區，說明收在後面。
2. 結果可以核對：標出依據、限制和不確定的地方，不假裝精確。
3. 資料留在裝置上：處理在瀏覽器完成；需要送出資料時（例如 AI），送出前讓使用者看到內容。
4. 一句話講一件事：刪掉修辭和重複說明，必要的限制收進「支援範圍與限制」。

## Accessibility & Inclusion

- 現有測試涵蓋鍵盤操作、焦點管理（手機抽屜選單）和停用 JavaScript 的情況。目標標準（推斷）：WCAG 2.2 AA。
