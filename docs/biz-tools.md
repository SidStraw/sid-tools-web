# 新增商業工具

商業工具專區（`/biz/`）的工具由 `packages/biz` 的規格產生頁面。背景與工具清單見 `research/ecom-toolbox-review-2026-12-20/`。

## 檔案位置

每個實作批次擁有一個模組，只改自己的檔案，避免平行作業時衝突：

| 模組        | 批次                    | 規格                            | 目錄片段                                |
| ----------- | ----------------------- | ------------------------------- | --------------------------------------- |
| `finance`   | B1 財務與定價試算       | `packages/biz/src/finance.ts`   | `packages/biz/src/catalog/finance.ts`   |
| `utility`   | B2 通用小工具           | `packages/biz/src/utility.ts`   | `packages/biz/src/catalog/utility.ts`   |
| `analytics` | B3 數據分析與會員       | `packages/biz/src/analytics.ts` | `packages/biz/src/catalog/analytics.ts` |
| `taiwan`    | B4 人事薪資與台灣日曆   | `packages/biz/src/taiwan.ts`    | `packages/biz/src/catalog/taiwan.ts`    |
| `rules`     | B5 行銷、商品、客服規則 | `packages/biz/src/rules.ts`     | `packages/biz/src/catalog/rules.ts`     |

模組檔變大時，可以拆到 `packages/biz/src/<模組>/` 子目錄，再由模組檔匯出 `tools`。測試放在同目錄的 `*.test.ts`，e2e 放在 `tests/e2e/biz-<模組>.spec.ts`。

## 一個工具需要什麼

1. **目錄項目**（`catalog/<模組>.ts`）：`id`（網址，小寫英文加連字號）、`group`（顯示在哪個分類）、`module`、`title`（H1）、`label`（10 字以內）、`summary`（一句陳述句）。
2. **規格**（`<模組>.ts`）：`fields`、`compute(values)`、`limits`、`sources`。`compute` 回傳 `metrics`（第一個是主要答案）、`tables`、`notes`。使用者要修正的輸入問題丟 `InputError`。
3. **單元測試**：用手算驗證過的數字，涵蓋一般情況、邊界值和錯誤輸入。`catalog.test.ts` 會自動檢查每個工具用預設值能算出結果。
4. **e2e**：至少改一個欄位，確認結果更新。

範例：`packages/biz/src/finance.ts` 的 `roas` 和 `discountProfit`。

結果還可以帶：

- `tables[].csv`：檔名，表格旁會出現「下載 CSV」（UTF-8 含 BOM，Excel 可直接開）。
- `tables[].links`：表格下方的來源或參考連結，只接受 http／https。
- `code`：要原樣複製或下載的文字（JSON-LD、SQL、CSV 範本），每塊有「複製」，有 `filename` 時另有「下載」。範例：`rules/product.ts` 的 `product-schema`。
- `Metric` 的 `tone`、`note` 在 `exactOptionalPropertyTypes` 下不能寫成 `undefined`，沒有值時用條件展開省略。

### 需要自訂介面的工具

要處理檔案、畫布、圖片或下載的工具（例如 HEIC 轉檔、去背、電子簽名、QR Code），在目錄項目加上 `custom: true`，再新增 `apps/web/src/biz/custom/<id>.html`（SSG 用的完整 `<main>`）和 `<id>.ts`（匯出 `html` 與 `mount(root)`，參考 `apps/web/src/pages/cron.ts`）。router 會用 `import.meta.glob` 自動找到它，不用改共用檔案。`custom/` 根目錄的每個 `.ts` 都會被當成頁面，所以自訂頁共用的程式、樣式和 worker 放在 `custom/lib/`；worker 已列在 `knip.json` 的 entry。自訂頁的 SSG HTML 直接讀檔，連結請用 `../../biz/` 這種相對路徑（工具頁深度固定）。需要 wasm 的工具在同源 module worker 裡載入（主文件的 meta CSP 不允許 wasm 編譯），範例：`custom/lib/heic.worker.ts`。版面照 `DESIGN.md`「工具頁樣板」：`<main class="tool-page">`、`ui-page-header`（eyebrow 放 `商業工具 / 分類` 路徑）、輸入面板 `#workspace.ui-panel`、結果面板 `ui-panel biz-output`，輸入、按鈕、檔案選擇、提示、收合區直接用 `components.css` 的 `ui-*` 元件，範例：`custom/qr-code.html`。

## 版面與樣式

`render.ts` 產生的頁面和自訂頁都用同一套結構：

- 結果以讀數列（`ui-readout biz-readout`）開頭，每個指標是 `ui-readout-stat biz-metric`，第一個加 `biz-metric-main`；有 `sources` 時，條件列顯示最新的查核日期。`tone` 會加上語意色和圖示。
- `notes` 顯示成提示（`ui-notice`），表格用 ResultTable（`ui-table-scroll` 加 `ui-table`），程式碼區塊用 `biz-pre`。
- 試算工具在 1280px 以上輸入和結果並排；AI 工具的結果面板在開始產生後才出現。
- `biz.css` 只放共用元件沒有的部分（路徑、單位、勾選框、帶標籤的讀數、目錄卡片），自訂頁專屬的預覽和列印樣式放 `custom/lib/custom.css`。兩個檔案都只能用 `tokens.css` 的變數，`tests/e2e/biz.spec.ts` 會擋 hex 和 `rgb()`。

## 欄位

- 數字欄位用 `money`、`percent`、`integer`、`number`。百分比輸入整數（15 代表 15%），`readNumber` 會回傳比例（0.15）。
- 一定要設 `min`／`max`，讓錯誤訊息自動產生。
- 貼上資料用 `textarea`，預設值放可以直接算的範例資料。

## 文字

遵循 `AGENTS.md` 的「介面文字」規則和 `ux-writing` skill：

- `title` 用名詞，例如「廣告 ROAS 計算」；`summary` 一句話講清楚算什麼，不用問句。
- 欄位標籤用名詞，不加冒號；`hint` 只在需要時寫一句。
- 不寫標語、口號和行銷形容詞（「輕鬆」「一鍵」「強大」「專業級」「全方位」）。
- `notes` 寫依數字得出的觀察，例如「ROAS 比損益兩平點低 0.5 倍，這筆廣告在虧錢。」
- 限制、假設和適用範圍寫進 `limits`，會收在「支援範圍與限制」收合區。
- 全站人稱用「你」。名稱和文案都自己寫，不照抄任何其他網站。

## 有時效性的資料

費率、法規門檻、國定假日、中獎號碼這類資料，要在 `sources` 寫官方來源網址和查核日期（`checked`，ISO 日期）。查不到官方來源時，讓使用者自己輸入，預設值寫明是範例。

## AI 工具

核心是生成文字的工具，由使用者自帶 API key、瀏覽器直接呼叫模型（OpenAI、OpenAI 相容 API、Anthropic、Gemini），不經過本站。共用模組在 `packages/biz/src/ai/`（`providers.ts` 負責呼叫與串流，`shared.ts` 有 `AiToolSpec`、`BASE_RULES`、`required`、`optionLabel`、`toneOptions`），頁面由 `apps/web/src/biz/ai-page.ts` 產生，設定、預覽、串流、取消、錯誤提示都已內建。

| 批次                          | 規格                                 | 目錄片段                                     |
| ----------------------------- | ------------------------------------ | -------------------------------------------- |
| 試點                          | `packages/biz/src/ai/pilot.ts`       | `packages/biz/src/catalog/ai.ts`             |
| AI-1 文案內容                 | `packages/biz/src/ai/copywriting.ts` | `packages/biz/src/catalog/ai-copywriting.ts` |
| AI-2 行銷推廣                 | `packages/biz/src/ai/marketing.ts`   | `packages/biz/src/catalog/ai-marketing.ts`   |
| AI-3 客服售後                 | `packages/biz/src/ai/service.ts`     | `packages/biz/src/catalog/ai-service.ts`     |
| AI-4 會員經營                 | `packages/biz/src/ai/crm.ts`         | `packages/biz/src/catalog/ai-crm.ts`         |
| AI-5 商品、數據、餐飲、旅宿等 | `packages/biz/src/ai/other.ts`       | `packages/biz/src/catalog/ai-other.ts`       |

目錄項目的 `module` 一律是 `'ai'`。一個 AI 工具需要：

1. `fields`：只收完成這份文字需要的資料，預設值放可以直接送出的範例。
2. `prompt(values)`：回傳 `{ system, user }`。`system` 以 `BASE_RULES` 開頭，再寫這個工具的任務、格式與長度；`user` 只放使用者填的資料。缺必填欄位用 `required()` 丟 `InputError`。提示詞自己寫，不照抄其他網站。
3. `limits`：提醒使用者要自行檢查的事（法規、事實、個資）。
4. 測試：`catalog.test.ts` 會檢查每個 AI 工具用預設值能產生提示詞；另外為格式規則寫單元測試。e2e 用 `page.route` 攔截供應商 API，參考 `tests/e2e/biz-ai.spec.ts`。
