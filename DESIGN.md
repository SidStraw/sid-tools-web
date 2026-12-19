---
name: sid tools
description: 在瀏覽器處理資料的免登入開發與營運工具站（校準台設計系統）
colors:
  canvas: '#f7f8f7'
  surface: '#ffffff'
  sunken: '#f1f3f2'
  hover: '#eaedeb'
  border: '#e2e6e4'
  border-strong: '#808a85'
  ink: '#16211d'
  ink-2: '#4b5752'
  ink-3: '#5f6a65'
  accent: '#214f43'
  accent-hover: '#183d33'
  accent-active: '#102b24'
  accent-subtle: '#e6f0ec'
  on-accent: '#ffffff'
  focus: '#2b7a60'
  success: '#1c6b43'
  success-bg: '#e7f4ec'
  warning: '#7a4f00'
  warning-bg: '#fdf4e3'
  danger: '#a3261b'
  danger-hover: '#86201a'
  danger-bg: '#fdeceb'
  info: '#24529c'
  info-bg: '#e9f0fb'
  diff-add: '#e6f4ea'
  diff-del: '#fbeae8'
typography:
  title:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei UI', 'Microsoft JhengHei', sans-serif"
    fontSize: '28px'
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: '0'
  section:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei UI', 'Microsoft JhengHei', sans-serif"
    fontSize: '18px'
    fontWeight: 600
    lineHeight: 1.4
  subsection:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei UI', 'Microsoft JhengHei', sans-serif"
    fontSize: '16px'
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei UI', 'Microsoft JhengHei', sans-serif"
    fontSize: '14px'
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei UI', 'Microsoft JhengHei', sans-serif"
    fontSize: '14px'
    fontWeight: 500
    lineHeight: 1.4
  meta:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei UI', 'Microsoft JhengHei', sans-serif"
    fontSize: '12px'
    fontWeight: 400
    lineHeight: 1.5
  stat:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei UI', 'Microsoft JhengHei', sans-serif"
    fontSize: '28px'
    fontWeight: 600
    lineHeight: 1.1
    fontFeature: 'tnum'
  code:
    fontFamily: "ui-monospace, 'SF Mono', 'Cascadia Mono', Menlo, Consolas, monospace"
    fontSize: '14px'
    fontWeight: 400
    lineHeight: 1.6
rounded:
  sm: '6px'
  md: '8px'
  lg: '12px'
  pill: '999px'
spacing:
  '1': '4px'
  '2': '8px'
  '3': '12px'
  '4': '16px'
  '6': '24px'
  '8': '32px'
  '12': '48px'
components:
  button-primary:
    backgroundColor: '{colors.accent}'
    textColor: '{colors.on-accent}'
    rounded: '{rounded.sm}'
    padding: '0 16px'
    height: '40px'
    typography: '{typography.label}'
  button-primary-hover:
    backgroundColor: '{colors.accent-hover}'
  button-primary-active:
    backgroundColor: '{colors.accent-active}'
  button-primary-disabled:
    backgroundColor: '{colors.sunken}'
    textColor: '{colors.ink-3}'
  button-secondary:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    rounded: '{rounded.sm}'
    padding: '0 16px'
    height: '40px'
  button-secondary-hover:
    backgroundColor: '{colors.hover}'
  button-ghost:
    backgroundColor: 'transparent'
    textColor: '{colors.accent}'
    rounded: '{rounded.sm}'
    padding: '0 12px'
    height: '36px'
  button-danger:
    backgroundColor: '{colors.danger}'
    textColor: '{colors.on-accent}'
    rounded: '{rounded.sm}'
  input-field:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    rounded: '{rounded.sm}'
    padding: '10px 12px'
    height: '40px'
    typography: '{typography.body}'
  panel:
    backgroundColor: '{colors.surface}'
    rounded: '{rounded.lg}'
    padding: '24px'
  nav-item:
    textColor: '{colors.ink-2}'
    rounded: '{rounded.sm}'
    padding: '0 12px'
    height: '36px'
  nav-item-active:
    backgroundColor: '{colors.accent-subtle}'
    textColor: '{colors.accent}'
  chip:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink-2}'
    rounded: '{rounded.pill}'
    padding: '0 12px'
    height: '32px'
  chip-selected:
    backgroundColor: '{colors.accent}'
    textColor: '{colors.on-accent}'
  notice-warning:
    backgroundColor: '{colors.warning-bg}'
    textColor: '{colors.ink}'
    rounded: '{rounded.md}'
    padding: '12px 16px'
---

# Design System: sid tools

> 2026-12-20 依 `research/design-audit-2026-12-20/README.md`「設計方向」改寫（STW-47.1），取代同日記錄的「苔綠工作台」現況系統。token 定義在 `apps/web/src/tokens.css`，對比由 `tests/design-tokens.test.ts` 驗算。所有工具頁已依 STW-47.5 起的卡片改成這份系統，舊的 `style.css` 已在 STW-47.12 拆分並刪除（檔案結構見「樣式檔案結構」）。North Star 是依 `PRODUCT.md` 推斷，還沒有經過使用者確認。

## Overview

**Creative North Star: "校準台（The Calibration Bench）"**

精密儀器的操作面板：刻度清楚、讀數可信、沒有裝飾。介面退到工作後面，使用者看到的是輸入、讀數和讀數的依據。打開一個工具，第一個畫面就是控制項；按下主要按鈕，結果以一列讀數開頭，旁邊標出依據和條件，讓人可以核對，而不是只能相信。

資料留在裝置上這件事，外殼只說一次（頁尾一行）。各頁不再用標籤、導言和狀態列重複。

拒絕的方向：行銷式 hero、插畫與傾斜卡片、等寬英文大寫裝飾小標、「01 ／」編號標語、單邊色條、玻璃擬態、漸層、卡片裡再放卡片、米黃紙面加綠灰文字的低對比「自然風」。

**Key Characteristics:**

- 冷中性底（`canvas`）、白色面板（`surface`），靠 1px `border` 分層，面板沒有陰影。
- 高對比墨色文字，最淡的可讀文字（`ink-3`）在所有底色上都超過 4.5:1。
- 單一品牌綠（`accent`）只用在主要動作、目前位置和選取狀態。
- 系統字型，固定 px 級距，最小 12px，中文不加負字距。
- 頁首精簡、結果區有層級：每個結果以讀數列（Readout）開頭。

## Colors

冷灰綠中性色加一個深綠強調色；語意色只出現在狀態文字和提示底色，永遠搭配文字或圖示。

### Primary

- **校準綠（accent，#214f43）**：主要按鈕底色、側欄目前頁面文字、勾選框、連結、選取中的 chip。沿用舊系統的品牌綠，保留延續性。
- **校準綠 hover（accent-hover，#183d33）**、**校準綠 active（accent-active，#102b24）**：主要按鈕的 hover 與按下狀態。
- **選取底（accent-subtle，#e6f0ec）**：側欄目前頁面、選單選取項、選取列的底色。
- **焦點綠（focus，#2b7a60）**：所有 `:focus-visible` 的 2px 外框，offset 2px。
- **反白字（on-accent，#ffffff）**：深綠與危險色按鈕上的文字。

### Neutral

- **畫布（canvas，#f7f8f7）**：`<body>` 底色，也是 `theme-color`。
- **面板（surface，#ffffff）**：面板、輸入框、次要按鈕。
- **凹槽（sunken，#f1f3f2）**：側欄、表頭、程式碼區、停用按鈕。
- **懸停（hover，#eaedeb）**：側欄連結、次要按鈕、表格列的 hover 底色。
- **分隔線（border，#e2e6e4）**：面板外框與分隔線（裝飾性，不需要 3:1）。
- **控制框線（border-strong，#808a85）**：輸入框、勾選框、次要按鈕、FilePicker 虛線框（白底 3.56:1）。
- **墨（ink，#16211d）**：主要文字和標題。
- **次墨（ink-2，#4b5752）**：說明、狀態列、一句用途。
- **淡墨（ink-3，#5f6a65）**：分類、單位、來源位置等中繼資料；停用按鈕文字。不准用比它更淡的顏色寫字。

### Semantic

| Token                    | 文字／底色        | 用途                                                |
| ------------------------ | ----------------- | --------------------------------------------------- |
| `success` / `success-bg` | #1c6b43 / #e7f4ec | 完成、相容                                          |
| `warning` / `warning-bg` | #7a4f00 / #fdf4e3 | 前提、結果可能不完整                                |
| `danger` / `danger-bg`   | #a3261b / #fdeceb | 錯誤、破壞性變更；`danger-hover` #86201a 給危險按鈕 |
| `info` / `info-bg`       | #24529c / #e9f0fb | 處理中、提示                                        |
| `diff-add` / `diff-del`  | #e6f4ea / #fbeae8 | diff 新增／刪除行底色，必須搭配 `+`／`-` 符號欄     |

遮罩與捲動陰影用 `--color-backdrop`（`rgb(22 33 29 / 0.4)`）和 `--color-scroll-shadow`（`rgb(22 33 29 / 0.14)`），不另寫色值。

### 對比驗算

WCAG 2.x 公式，全部是不透明色。`tests/design-tokens.test.ts` 讀取 `tokens.css` 重算以下每一組，任何一組低於門檻就失敗。文字門檻 4.5:1（全部文字都用一般字門檻，不依賴大字 3:1 的放寬），焦點框與控制框線門檻 3:1。

**文字**

| 文字＼底色 | surface | canvas | sunken | hover | accent-subtle |
| ---------- | ------- | ------ | ------ | ----- | ------------- |
| ink        | 16.54   | 15.54  | 14.84  | 14.03 | 14.21         |
| ink-2      | 7.54    | 7.08   | 6.77   | 6.40  | 6.48          |
| ink-3      | 5.62    | 5.28   | 5.04   | 4.77  | 4.83          |
| accent     | 9.28    | 8.71   | 8.32   | 7.87  | 7.97          |

| 組合                      | 對比      | 組合                     | 對比        |
| ------------------------- | --------- | ------------------------ | ----------- |
| on-accent / accent        | 9.28      | on-accent / danger       | 7.37        |
| on-accent / accent-hover  | 11.97     | on-accent / danger-hover | 9.40        |
| on-accent / accent-active | 15.07     | ink / diff-add           | 14.57       |
| success / success-bg      | 5.74      | ink / diff-del           | 14.21       |
| warning / warning-bg      | 6.53      | ink-2 / diff-add         | 6.64        |
| danger / danger-bg        | 6.45      | ink-2 / diff-del         | 6.48        |
| info / info-bg            | 6.63      | ink-2 / 各語意底色       | 6.58–6.91   |
| 語意色 / surface          | 6.49–7.60 | ink / 各語意底色         | 14.43–15.15 |

**非文字（3:1）**

| 前景＼底色    | surface | canvas | sunken | hover | accent-subtle |
| ------------- | ------- | ------ | ------ | ----- | ------------- |
| focus         | 5.18    | 4.86   | 4.65   | 4.39  | 4.45          |
| border-strong | 3.56    | 3.35   | 3.20   | —     | —             |

### Named Rules

**The One Green Rule.** 品牌綠只出現在主要動作、目前位置和選取狀態；其他地方用中性色。

**The Ink Floor Rule.** 文字只能用 `ink`、`ink-2`、`ink-3`、`accent` 和四個語意色。比 `ink-3` 淡的顏色不准寫字；次要資訊靠位置、字級和字重區分，不靠變淡。

**The Token-Only Rule.** hex 色值只出現在 `tokens.css`。元件和頁面一律用 `var(--color-*)`。唯一例外是不經過 Vite 的 `public/404.css`：它在 `:root` 重複宣告用到的 token，`tests/design-tokens.test.ts` 逐一比對必須與 `tokens.css` 相同。

## Typography

**Sans：** `system-ui, -apple-system, 'Segoe UI', 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei UI', 'Microsoft JhengHei', sans-serif`（`--font-sans`）。

**Mono：** `ui-monospace, 'SF Mono', 'Cascadia Mono', Menlo, Consolas, monospace`（`--font-mono`），只用在程式碼、程式碼輸入框和需要對齊的數值，不用在標題或裝飾小標。

### 字型決策：純系統字型

選擇純系統字型，不自架 Inter Variable：

- **CSP**：`style-src 'self'`、`default-src 'self'`，自架同源字型可行，但系統字型完全不需要額外請求。
- **位元組**：Inter Variable 的拉丁子集（只留 `wght` 軸）woff2 約 50–100 KB，加上授權檔；中文仍要交給系統字型，所以自架只改善英文和數字。工具站的頁面很輕（沒有第三方資源），多一個字型檔是首屏最大的單一資源之一。
- **一致性**：Mac 是 SF Pro＋蘋方，Windows 是 Segoe UI＋微軟正黑體，Linux 是系統 UI 字型＋Noto Sans TC。英文和數字在三個平台都是各自的 UI 字型，和使用者的作業系統一致；Operate 介面接受這個差異。
- **數字對齊**：統計數字和表格數值用 `font-variant-numeric: tabular-nums`，SF Pro、Segoe UI 都支援。

如果之後要在 Windows 上讓英文數字更緊，再評估自架 Inter，`@font-face` 必須加 `font-display: swap` 和拉丁 `unicode-range`。

### Hierarchy

固定 px，級距約 1.2 倍，最小 12px。字重只用 400、500、600。中文不加負字距；eyebrow 不用大寫加寬字距。

- **Title**（600，28px／1.3，手機 24px，字距 0）：工具頁 H1（`--text-title`、`--text-title-compact`）。
- **Section**（600，18px／1.4）：面板標題、結果標題。
- **Subsection**（600，16px／1.4）：結果區小標、檔名。
- **Body**（400，14px／1.7）：說明、狀態、表格內容。說明段落最大寬 `--measure-prose`（72ch）。
- **Label**（500，14px／1.4）：欄位標籤、按鈕。
- **Meta**（400，12px／1.5）：分類、來源位置、單位、表頭。全站最小字級。
- **Stat**（600，28px／1.1，tabular-nums）：讀數列的數字。
- **Input**（400，14px；800px 以下 16px）：輸入框，避免 iOS 聚焦時縮放（`--text-input`、`--text-input-touch`）。

## Layout

- **外殼**：桌機固定側欄寬 240px（`--layout-sidebar`），`sunken` 底、右側 1px `border`。1100px 以下改成頂端列（60px，`--layout-topbar`）加左側抽屜。
- **內容寬度**：最大 1120px（`--layout-content`），左右 gutter 桌機 32px、手機 16px（`--layout-gutter`、`--layout-gutter-compact`）。
- **間距**：只用 4、8、12、16、24、32、48px（`--space-1` 到 `--space-12`）。面板內距 24px（手機 16px），面板間距 16px。
- **巢狀**：面板裡最多再一層容器；第二層用分隔線、`sunken` 底列或縮排，不再用帶框卡片。
- **斷點**：1100px（側欄↔抽屜）、800px（欄位改單欄、輸入框改 16px）。

工具頁的版型樣板見 Components 之後的「工具頁樣板」一節。

## Elevation & Depth

面板平鋪，靠 `border` 和底色分層；陰影只給浮在內容上方的層。

**Shadow Vocabulary**

- `--shadow-overlay`（`0 16px 48px rgb(22 33 29 / 0.16)`）：手機抽屜與 dialog。背後的遮罩用 `--color-backdrop`，不加 blur。

**The Flat Panel Rule.** 面板不加陰影；一個元素只宣告一種高度表達（框線或陰影，不同時用）。

## Shapes

- 按鈕、輸入框、側欄連結：6px（`--radius-sm`）。
- 提示（Notice）、表格外框、選單：8px（`--radius-md`）。
- 面板：12px（`--radius-lg`）。
- Chip：膠囊形（`--radius-pill`）。
- 框線一律 1px（`--border-width`）；焦點框 2px（`--focus-ring-width`），offset 2px。

## Motion

- hover、底色、框線：150ms（`--duration-fast`），`--ease-out`（`cubic-bezier(0.16, 1, 0.3, 1)`）。
- 抽屜：`transform` 滑入 200ms（`--duration-drawer`）。
- `prefers-reduced-motion: reduce` 時，`tokens.css` 把兩個時間都改成 0ms。
- 不做頁面載入動畫；結果出現時把焦點移到結果標題，不靠動畫提示。

## 樣式檔案結構

全部樣式表由 `apps/web/src/router.ts` 靜態匯入，打包成同一份 CSS，SSG 輸出的首屏和路由切換都不會先出現無樣式畫面。匯入順序就是層疊順序：

| 順序 | 檔案             | 內容                                                                                                                                                                     |
| ---- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | `tokens.css`     | 顏色、字級、間距、圓角、時間等 token；全站唯一可以寫 hex 的檔案                                                                                                          |
| 2    | `base.css`       | 元素重設與文件預設值（字型、選取色、焦點框、`fieldset` 重設、`.sr-only`）                                                                                                |
| 3    | `pages/*.css`    | 各工具少量覆寫：只放共用元件沒有涵蓋的結果區版面，依工具群組分檔（`review-tools`、`palette`、`api-contracts`、`schema-tools`、`report-tools`、`simple-tools`、`images`） |
| 4    | `navigation.css` | 共用外殼：wordmark、側欄、手機抽屜、路由載入列、頁尾                                                                                                                     |
| 5    | `components.css` | `ui-` 共用元件與工具頁樣板                                                                                                                                               |
| 6    | `biz/biz.css`    | 商業工具專區；自訂頁的 `biz/custom/lib/custom.css` 由自訂頁模組匯入                                                                                                      |

工具頁樣式在 `components.css` 之前載入，要覆寫 `ui-*` 規則時多加一個 class 提高權重。新頁面先用共用元件，真的不夠才在對應的 `pages/*.css` 加版面規則。

防退化檢查：

- `tests/design-tokens.test.ts`：token 對比組合；`tokens.css` 以外的每個 CSS 檔都不能出現 hex、`rgb()` 或 `hsl()`。
- `tests/e2e/design-floor.spec.ts`：首頁、cron、bundle-diff、git-diff、compose、ROAS、QR Code 在 1440px 與 390px 顯示結果後，逐一量測可見文字，字級不得小於 12px、對比不得低於 4.5:1，頁面不得水平溢出。

## Components

樣式在 `apps/web/src/components.css`，只用 `tokens.css` 的值（`tests/design-tokens.test.ts` 會擋 hex 和 `rgb()`）。共用行為（SampleMenu 的 Esc 關閉、FilePicker 的拖放與檔名列）在 `apps/web/src/components.ts`，用 document 層級的事件委派，路由切換後不用重新綁定。所有類別都用 `ui-` 前綴；`tests/e2e/components.spec.ts` 把全部元件放進真實頁面，驗證鍵盤操作、焦點框、狀態色和文字對比。

所有互動元件共用同一個焦點框：2px `focus`、offset 2px（選單項目改成 -2px，畫在項目內側）。

### Buttons

每個按鈕都說出按下去會發生什麼；外觀只分輕重，不分裝飾。

- **結構**：`<button class="ui-button ui-button--primary">`。圓角 6px，高 40px（`--sm` 36px、`--lg` 44px），左右內距 16px，字 14px／500，不換行。
- **primary**：`accent` 底、`on-accent` 字；hover `accent-hover`；active `accent-active`。每個面板只有一個。
- **secondary**：`surface` 底、`border-strong` 框、`ink` 字；hover `hover`；active `border`。
- **ghost**：無底無框、`accent` 字；hover `hover`；active `accent-subtle`。用在載入範例、複製、移除。
- **danger**：`danger` 底、`on-accent` 字；hover、active `danger-hover`。
- **disabled**（`:disabled` 或 `aria-disabled="true"`）：`sunken` 底、`border` 框、`ink-3` 字，不用透明度。
- **loading**（`aria-busy="true"`）：原文字變透明保留寬度，疊上「處理中…」（可用 `data-busy-label` 改字），游標改成 progress，不能再點。

### Inputs

- **Field**：`<label class="ui-field">` 包 `ui-field-label`（14px／500）、控制項、`ui-field-help`（12px `ink-2`）或 `ui-field-error`（12px `danger`，前面加錯誤圖示）。兩欄排版用 `ui-field-grid`，跨欄用 `ui-field--wide`；800px 以下改單欄。
- **Input／Textarea**：`ui-input`、`ui-textarea`，白底、`border-strong` 框、圓角 6px、高 40px（800px 以下 44px），字 14px（800px 以下 16px，避免 iOS 縮放）。程式碼內容加 `--code` 改用 mono。hover 框線 `ink-3`；聚焦時框線 `focus` 加焦點框；`aria-invalid="true"` 框線 `danger`；停用 `sunken` 底、`ink-3` 字。placeholder 用 `ink-3`。
- **Select**：`<span class="ui-select"><select>…</select></span>`，原生 `<select>` 去掉系統外觀，明確設定 `surface` 底和 `ink` 字，右側畫 16px 箭頭（停用時 `ink-3`）。狀態同 Input。
- **FilePicker**：`ui-filepicker` 虛線框（`border-strong`）裡放原生 `<input type="file" class="ui-filepicker-input">`、`<label for>` 做成的 secondary 按鈕、提示文字和 `<ul data-file-list>`。原生輸入只是視覺上隱藏，仍是 Tab 停點，聚焦時焦點框畫在按鈕上，Enter／空白鍵打開系統選擇器。拖曳時框線 `accent`、底色 `accent-subtle`（`data-dragging`）；`aria-invalid` 時框線 `danger`；停用時 `sunken` 底。有 `data-file-list` 時，`components.ts` 列出檔名並附「移除」按鈕。

### SampleMenu

- 範例 3 個以內：`<div class="ui-sample-menu">` 放 ghost `--sm` 按鈕。
- 4 個以上：`<details class="ui-menu">`，`<summary class="ui-button ui-button--ghost ui-button--sm">載入範例</summary>` 加 `<div class="ui-menu-list">` 裡的 `ui-menu-item` 按鈕。選單浮在面板上（`surface` 底、`border` 框、圓角 8px、`--shadow-overlay`）。Enter 打開、Tab 進入項目、Esc 關閉並把焦點還給「載入範例」，選了項目或點選單外面也會關閉。

### Disclosure

「支援範圍與限制」收合區，和 `docs/tool-page-copy.md` 定義的 HTML 是同一個元件：`<details class="ui-disclosure">`、`<summary>` 裡放 `ui-disclosure-title` 標題元素、內容放 `ui-disclosure-body`。上下各一條 `border` 分隔線（不是帶框卡片），summary 高 40px、14px／500，左側箭頭展開時轉 90 度，hover 時文字變 `accent`。內容 14px／1.7 `ink-2`，最大寬 72ch，`text-wrap: pretty`。

### StatusBar

`<p class="ui-status" role="status" aria-live="polite">`，14px `ink-2`，放在動作列最後、靠右（800px 以下換到下一行、靠左）。`data-tone="error"` 改 `danger` 並加錯誤圖示；`data-tone="success"` 改 `success` 並加完成圖示。

### Notice

`<p class="ui-notice ui-notice--warning">`，四種：info（預設）、warning、danger、success。語意底色、圓角 8px、內距 12px 16px、左側 16px 圖示（顏色用語意色），文字 14px `ink`。沒有單邊色條，字級不放大。

### Readout（招牌元件）

每個結果的第一列：`ui-readout` 裡放一或多個 `ui-readout-stat`（`ui-readout-value` 28px／600 tabular-nums＋`ui-readout-unit` 12px `ink-3`），後面接 `ui-readout-conditions` 條件標籤（12px `ink-2`、`sunken` 底、圓角 6px），例如「排程時區 America/New_York」「依 cron-parser 5.10.2」。下方一條 `border` 分隔線。它取代各工具自己的計數卡，是「結果可以核對」的視覺化身。

### ResultTable

`<div class="ui-table-scroll" tabindex="0" role="region" aria-label="…">` 包 `<table class="ui-table">`。外框 `border`、圓角 8px、最高 600px 可捲動，可以用方向鍵捲動；左右還有內容時邊緣出現捲動陰影（`--color-scroll-shadow`）。表頭 sticky、`sunken` 底、12px／500 `ink-2`；內容 14px；列 hover `hover`。數值欄加 `is-numeric`（靠右、tabular-nums），時間欄加 `is-time`（tabular-nums、不換行），程式碼欄加 `is-code`。

### Panel

`<section class="ui-panel">`：白底、1px `border`、圓角 12px、內距 24px（800px 以下 16px）、無陰影，面板間距 16px。標題列 `ui-panel-header`（左邊 `ui-panel-title` 18px／600，右邊 `ui-panel-actions` 或 SampleMenu）。

### Action bar

`ui-actions`：主要按鈕在前（最小寬 120px），次要按鈕在旁，StatusBar 在最後。和上方內容間距 24px。800px 以下主要按鈕撐滿次要按鈕以外的寬度，按鈕都是 44px 高，StatusBar 換到下一行。

### Chips

`<button class="ui-chip" aria-pressed="false">`：膠囊形、高 32px（800px 以下 40px）、`border-strong` 框、14px／500 `ink-2`。hover `hover` 底；active `border` 底；`aria-pressed="true"` 時 `accent` 底白字（hover `accent-hover`）；停用 `sunken` 底、`ink-3` 字。給商業工具專區的篩選用。

### Navigation

外殼出現在每一頁，所以最安靜：

- **側欄**（1101px 以上）：寬 240px、`sunken` 底、右側 1px `border`，上方 wordmark，下面是分組選單，選單區獨立捲動。
- **分組標題**：12px／500 `ink-3`，維持 `<h2>`（停用 JavaScript 時用標題跳讀）。
- **NavItem**：高 36px（1100px 以下 44px）、14px `ink-2`、圓角 6px；hover `hover` 底加 `ink` 字；目前頁面 `accent-subtle` 底、`accent` 字、600 字重，沒有左側色條。焦點框畫在連結內側（offset -2px），避免被捲動區裁掉。
- **頂端列與抽屜**（1100px 以下）：頂端列高 60px，右側「工具選單」按鈕（44px 高、`border-strong` 框）。抽屜寬 `min(320px, 100% - 40px)`、`sunken` 底、`--shadow-overlay`，遮罩 `--color-backdrop`；開啟時 200ms 從左滑入，`prefers-reduced-motion: reduce` 時直接出現。關閉按鈕 44×44px，用 SVG 圖示。開啟時焦點移到目前頁面，Esc 關閉並把焦點還給選單按鈕，Tab 在抽屜內循環。
- **頁尾**：一行，`sid tools` 加隱私聲明與流量統計說明，12px `ink-3`（品牌 `ink-2`／600），上方一條 `border`。這是全站唯一一次隱私聲明（文案見 `docs/tool-page-copy.md`）。
- **瀏覽器外觀**：`<meta name="theme-color" content="#f7f8f7">`（等於 `canvas`）、`<meta name="color-scheme" content="light">` 加 `:root { color-scheme: light }`；文字選取用 `accent-subtle` 底。

## 工具頁樣板

STW-47.4 先套用到 cron（`apps/web/src/pages/cron.html`），之後每批工具頁照抄。文案寫法見 `docs/tool-page-copy.md`，兩份文件的頁面結構相同。

### 結構

```html
<main class="tool-page">
  <header class="ui-page-header">
    <p class="ui-eyebrow">分類名</p>
    <h1>工具名</h1>
    <p class="ui-page-lede">一句用途。</p>
  </header>
  <section id="workspace" class="ui-panel" aria-labelledby="input-title">
    <div class="ui-panel-header">
      <h2 id="input-title" class="ui-panel-title">輸入的名稱</h2>
      <!-- SampleMenu -->
    </div>
    <div class="ui-field-grid"><!-- Field --></div>
    <details class="ui-disclosure"><!-- 支援範圍與限制 --></details>
    <div class="ui-actions">
      <!-- primary、secondary、StatusBar -->
    </div>
    <p id="error" class="ui-notice ui-notice--danger" role="alert" hidden></p>
  </section>
  <section id="output" class="ui-panel" aria-labelledby="output-title" hidden>
    <div class="ui-panel-header">
      <h2 id="output-title" class="ui-panel-title" tabindex="-1">結果名稱</h2>
      <div class="ui-panel-actions"><!-- 複製、下載 --></div>
    </div>
    <!-- Readout → 結果內容（ResultTable 等）→ 需要時再一個 Disclosure -->
  </section>
</main>
```

1. **頁首**：eyebrow（12px／500 `ink-3`，側欄的分類名）→ H1（28px／600，手機 24px，字距 0，`text-wrap: balance`）→ 一句用途（14px `ink-2`，最大寬 72ch）。不放標籤列、插畫或隱私聲明；頁首下方間距 24px。
2. **操作面板**：標題列（面板標題＋SampleMenu）→ 欄位 → 「支援範圍與限制」Disclosure（緊接在欄位下方，預設收合）→ 動作列 → 錯誤 Notice。
3. **結果面板**：預設 `hidden`，有結果才出現，出現時把焦點移到結果標題（`tabindex="-1"`）。標題列右側放複製、下載；內容以 Readout 開頭，表格用 ResultTable（可捲動區加 `tabindex="0"`、`role="region"` 和 `aria-label`）。結果區只用 Body、Meta、Stat 三種字級。
4. **容器**：`tool-page` 最大寬 1120px、置中，上方 32px；1100px 以下左右 16px、上方 24px（外殼在這個寬度不加 gutter）。

### 量化目標

| 項目                        | 目標              | cron 實測（STW-47.4）                                         |
| --------------------------- | ----------------- | ------------------------------------------------------------- |
| 1440×900 第一個輸入元件頂端 | y ≤ 260px         | 251px（改版前 386px）                                         |
| 390×844 第一個輸入元件頂端  | y ≤ 320px         | 313px（改版前 401px）                                         |
| 主要按鈕在第一屏內          | 底端 ≤ 視窗高     | 1440：632px／900；390：798px／844（改版前 857px，在第一屏外） |
| H1                          | 28px（手機 24px） | 28px／24px（改版前 52px／32px）                               |

`tests/e2e/tools.spec.ts` 的「cron follows the tool page template」會量這幾個數字。輸入是長 textarea 的工具，主要按鈕可以在第一屏外，但 textarea 頂端要在第一屏內。

## Do's and Don'ts

### Do:

- **Do** 從 `tokens.css` 取所有顏色、字級、間距、圓角和時間；新的 hex 只能加在 `tokens.css`，加完要在 `tests/design-tokens.test.ts` 補對比組合。
- **Do** 讓第一個輸入元件出現在第一個畫面，限制說明收進 Disclosure。
- **Do** 每個結果以 Readout 開頭，標出依據和條件。
- **Do** 焦點一律用 2px `focus` 外框、offset 2px。
- **Do** 保留手機抽屜的鍵盤行為：開啟時焦點進入抽屜，Esc 關閉並還原焦點。

### Don't:

- **Don't** 寫小於 12px 的文字，或用比 `ink-3`（#5f6a65）淡的顏色寫字。
- **Don't** 用單邊色條、英文大寫裝飾小標、「01 ／」編號、插畫或傾斜卡片。
- **Don't** 在面板裡放第二層帶框卡片。
- **Don't** 給中文加負字距，或用 clamp 讓標題隨視窗縮放。
- **Don't** 為單一工具新增專屬元件前綴；先擴充共用元件。
