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

> 2026-12-20 依 `research/design-audit-2026-12-20/README.md`「設計方向」改寫（STW-47.1），取代同日記錄的「苔綠工作台」現況系統。token 定義在 `apps/web/src/tokens.css`，對比由 `tests/design-tokens.test.ts` 驗算。尚未遷移的工具頁仍使用 `style.css` 的舊規則，依 STW-47.5 起的卡片分批改成這份系統，最後由 STW-47.12 刪除舊規則。North Star 是依 `PRODUCT.md` 推斷，還沒有經過使用者確認。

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

**The Token-Only Rule.** hex 色值只出現在 `tokens.css`。元件和頁面一律用 `var(--color-*)`。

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

工具頁的版型樣板見 Components 之後的「工具頁樣板」一節（STW-47.4）。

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

## Components

元件規格如下；實作與狀態細節由 STW-47.2 補上。

| 元件        | 規格                                                                                                                                                  |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button      | primary（accent 底白字）、secondary（白底、`border-strong` 框、ink 字）、ghost（無框，低權重動作）、danger。圓角 6px，高 36／40／44px，字 14px／500。 |
| Field       | 標籤在上（14px／500）、說明在下（12px `ink-2`）、錯誤在下（12px `danger`，加圖示）。輸入框白底、`border-strong` 框、高 40px（手機 44px）。            |
| Select      | 同 Field 的框線與高度，右側內嵌箭頭，明確設定底色和字色。                                                                                             |
| FilePicker  | 虛線框＋「選擇檔案」secondary 按鈕＋已選檔名列，支援拖放。                                                                                            |
| SampleMenu  | 範例 3 個以內用 ghost 按鈕並排；4 個以上收成「載入範例」選單。                                                                                        |
| Disclosure  | 「支援範圍與限制」收合區，`<details>`／`<summary>`。                                                                                                  |
| StatusBar   | 動作列右側一行文字，`role="status"`。                                                                                                                 |
| Notice      | info／warning／danger／success，語意底色，不用單邊色條。                                                                                              |
| Readout     | 結果開頭的讀數列：數字＋單位＋條件標籤。                                                                                                              |
| ResultTable | sticky 表頭、數字欄 tabular-nums、捲動陰影提示。                                                                                                      |
| Panel       | 白底、1px `border`、圓角 12px、無陰影。                                                                                                               |
| Chip        | 篩選用膠囊，選取時 accent 底白字。                                                                                                                    |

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
