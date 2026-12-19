---
name: sid tools
description: 在瀏覽器處理資料的免登入開發與營運工具站（現行視覺系統紀錄）
colors:
  brand-green: '#214f43'
  brand-green-deep: '#163d32'
  brand-green-ink: '#204c3e'
  ink: '#263c35'
  ink-secondary: '#607269'
  ink-muted: '#718078'
  ink-faint: '#8b9682'
  canvas: '#f8f8f3'
  surface: '#ffffff'
  sidebar: '#f1f3ea'
  settings-surface: '#f5f7f0'
  input-surface: '#fbfcf8'
  hairline: '#dfe5db'
  input-border: '#cdd8cd'
  control-border: '#d4dfcb'
  nav-active-bg: '#dfe9d4'
  nav-hover-bg: '#e7ecdf'
  sage-tint: '#eef3e8'
  focus-moss: '#8cae64'
  mark-lime: '#bdd389'
  disabled-sage: '#8c9d87'
  notice-amber-bg: '#fff3e3'
  notice-amber-ink: '#805322'
  result-notice-bg: '#f6f1de'
  result-notice-rule: '#ab923e'
  status-ok-bg: '#eaf3e2'
  status-ok-ink: '#527239'
  status-warn-bg: '#fff0d9'
  status-warn-ink: '#9e6921'
  status-run-bg: '#e8eff9'
  status-run-ink: '#4c6e9f'
  diff-added-bg: '#edf6e9'
  diff-deleted-bg: '#fbefea'
typography:
  display:
    fontFamily: "Inter, 'Noto Sans TC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '58px'
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: '-2.5px'
  headline:
    fontFamily: "Inter, 'Noto Sans TC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: 'clamp(32px, 4vw, 52px)'
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: '-2px'
  section:
    fontFamily: "Inter, 'Noto Sans TC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '18px'
    fontWeight: 600
  title:
    fontFamily: "Inter, 'Noto Sans TC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '16px'
    fontWeight: 600
  lead:
    fontFamily: "Inter, 'Noto Sans TC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '15px'
    fontWeight: 400
    lineHeight: 1.9
  body:
    fontFamily: "Inter, 'Noto Sans TC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '13px'
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "Inter, 'Noto Sans TC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '14px'
    fontWeight: 650
  caption:
    fontFamily: "Inter, 'Noto Sans TC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '11px'
    fontWeight: 600
    letterSpacing: '1.2px'
  code:
    fontFamily: 'ui-monospace, monospace'
    fontSize: '14px'
    fontWeight: 400
    lineHeight: 1.6
  code-meta:
    fontFamily: 'ui-monospace, monospace'
    fontSize: '10px'
    fontWeight: 400
    lineHeight: 1.9
rounded:
  xs: '5px'
  sm: '7px'
  md: '8px'
  lg: '10px'
  xl: '12px'
  panel: '18px'
  pill: '999px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '12px'
  lg: '16px'
  xl: '24px'
  panel: '28px'
  page: '32px'
components:
  button-primary:
    backgroundColor: '{colors.brand-green}'
    textColor: '{colors.surface}'
    rounded: '{rounded.md}'
    padding: '13px 17px'
    typography: '{typography.body}'
    width: '100%'
  button-primary-hover:
    backgroundColor: '{colors.brand-green-deep}'
  button-primary-disabled:
    backgroundColor: '{colors.disabled-sage}'
    textColor: '{colors.surface}'
  button-secondary:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.brand-green}'
    rounded: '{rounded.md}'
    padding: '13px 17px'
  button-secondary-hover:
    backgroundColor: '{colors.sage-tint}'
  text-button:
    textColor: '{colors.ink-secondary}'
    padding: '6px 0'
  input-field:
    backgroundColor: '{colors.input-surface}'
    textColor: '{colors.brand-green}'
    typography: '{typography.code}'
    rounded: '{rounded.md}'
    padding: '12px'
  utility-panel:
    backgroundColor: '{colors.surface}'
    rounded: '{rounded.panel}'
    padding: '{spacing.panel}'
  nav-link:
    textColor: '#526455'
    rounded: '{rounded.md}'
    padding: '9px 12px'
    height: '40px'
  nav-link-active:
    backgroundColor: '{colors.nav-active-bg}'
    textColor: '{colors.brand-green-ink}'
  filter-chip:
    backgroundColor: '{colors.surface}'
    textColor: '#3d5249'
    rounded: '{rounded.pill}'
    padding: '6px 14px'
    height: '34px'
  filter-chip-selected:
    backgroundColor: '{colors.brand-green}'
    textColor: '{colors.surface}'
  result-notice:
    backgroundColor: '{colors.result-notice-bg}'
    padding: '14px 18px'
---

# Design System: sid tools

> 2026-12-20 依 `apps/web/src/style.css`（5,169 行）、`apps/web/src/navigation.css`、`apps/web/scripts/ssg.ts` 和 production build 的實際渲染整理（commit 4525fc8）。這份文件記錄**現行**系統，不是目標系統。frontmatter 只收實際有在用的值；標「推斷」的質性描述沒有經過使用者確認（document 流程的訪談步驟沒有執行）。重設計方向見 `research/design-audit-2026-12-20/README.md`；重設計核准並完成後，這份文件要整份換掉。
>
> 之後的 commit `a9ca73f` 移除了電商目錄（Filter Chips 一節描述的頁面），新增 `/biz/` 專區和 `apps/web/src/biz/biz.css`；`biz.css` 用 `--biz-*` 變數對應本文件的 token，沒有收進這份紀錄。

## Overview

**Creative North Star: "苔綠工作台（The Moss Workbench）"**（推斷）

現行介面是一張鋪在米白紙面上的苔綠工作台：左側固定的淺綠側欄放分類選單，右側是白色圓角卡片組成的操作區，品牌綠只用在主要按鈕、選取狀態和 wordmark 標誌。整體刻意壓低對比，次要文字幾乎都是帶綠的灰，營造安靜、手作、紙本筆記的感覺。

工具頁的頁首借用了行銷頁的語彙：52–58px 的超大 H1 配負字距、分類 eyebrow、「免登入 · 資料不上傳」標籤列。首頁（圖片壓縮）另外有一組傾斜的插畫卡片和 Georgia 斜體小字，是較早一代的版型。各工具的結果區則各自發展出一套元件（`.cmp-*`、`.oas-*`、`.sdl-*` 等前綴），共用的只有外殼、`utility-panel` 和按鈕。

**Key Characteristics:**

- 米白畫布（`canvas`）加白色卡片，靠 1px 淡綠框線分層，幾乎沒有陰影。
- 單一品牌綠（`brand-green`），其餘顏色是大量手寫的綠灰色階：全站 5 個 CSS custom properties，卻有 270 個不同的 hex 色值。
- 字級偏小：9–12px 的規則超過 180 條，主要內文 13px。
- 等寬字體大量用在輸入框、計數和英文大寫小標。
- 側欄在 1100px 以下改成左側抽屜。

## Colors

一個深苔綠主色，搭配低彩度的綠灰中性色；狀態色是琥珀、淡綠和淡藍的柔和底色。

### Primary

- **苔綠（brand-green，#214f43）**：主要按鈕底色、wordmark 標誌、勾選框 `accent-color`、已選取的篩選 chip、`<meta name="theme-color">`。
- **深苔綠（brand-green-deep，#163d32）**：主要按鈕 hover。
- **選單選取字色（brand-green-ink，#204c3e）**：側欄目前頁面連結的文字。
- **萊姆點（mark-lime，#bdd389）**：只用在 wordmark「s·」的圓點。

### Neutral

- **墨綠（ink，#263c35）**：`:root` 的預設文字色和標題。
- **次要文字（ink-secondary，#607269）**：`.help`、`#status`、`.tool-guide` 說明文字（白底 5.1:1）。
- **淡化文字（ink-muted，#718078）**：`--muted` token，面板角落標註、電商卡片描述（白底 4.15:1，未達 AA）。
- **更淡的文字（ink-faint，#8b9682）**：頁尾、drop zone 說明，以及另外數十個相近值（#98a08f、#a4af9d 等，米白底 2.3–2.9:1）。
- **畫布（canvas，#f8f8f3）**：`<body>` 背景。
- **卡片（surface，#ffffff）**：`--paper` token、`utility-panel`、`workspace`。
- **側欄（sidebar，#f1f3ea）**：`.site-header` 與手機抽屜背景。
- **設定欄（settings-surface，#f5f7f0）**：首頁右側設定面板。
- **輸入框底（input-surface，#fbfcf8）**與**輸入框框線（input-border，#cdd8cd）**：`utility-panel` 內的 input／textarea；框線對白底只有 1.4:1。
- **分隔線（hairline，#dfe5db）**：`--line` token，全站最常用的變數（69 次）。
- **聚焦苔（focus-moss，#8cae64）**：所有 `:focus-visible` 的 3px outline（白底 2.5:1）。

### Named Rules

**The One Green Rule.** 品牌綠只出現在主要動作、目前位置和品牌標誌；其他地方用綠灰中性色。

**The Soft Contrast Habit.**（現況描述，不是要保留的規則）次要資訊一律用更淡的綠灰表示，而不是改字重或位置。這是現行系統最主要的無障礙缺口。

## Typography

**Sans：** `Inter, 'Noto Sans TC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`。專案沒有附字型檔，CSP 也不允許外部字型，所以 Inter 和 Noto Sans TC 只有在使用者本機裝過時才會生效；多數 Mac 實際顯示 SF Pro／PingFang TC，Windows 顯示 Segoe UI／微軟正黑體。

**Mono：** `ui-monospace, monospace`，用在輸入框、程式碼、計數、步驟編號和英文大寫小標。首頁另有 `Georgia, serif` 斜體裝飾字（`.art-note`）與 `.empty-icon`。

### Hierarchy

- **Display**（650，58px，行高 1.2，字距 -2.5px）：只有首頁 H1；600px 以下 42px。
- **Headline**（650，`clamp(32px, 4vw, 52px)`，字距 -2px）：所有工具頁 H1（`.tool-intro h1`），1440 寬實際 52px，手機 32px。
- **Section**（600，18px）：`.tool-guide h2`；首頁 guide 標題 24px／500。
- **Title**（600，16px）：面板標題 `h2`，常帶 `01 ／` 步驟編號。
- **Lead**（400，15px，行高 1.9）：H1 下方的導言 `.intro-copy`，手機 12px。
- **Body**（400，13px，行高 1.7）：`.help`、狀態列；結果區有些段落沿用瀏覽器預設 16px。
- **Label**（650，14px）：`utility-panel` 的欄位標籤；首頁設定欄 12px／500。
- **Caption**（600，11px，字距 1.2px）：分類 eyebrow、側欄分組標題、`intro-tags`。
- **Code-meta**（mono 10–12px，行高 1.8–1.9）：計數、來源位置、英文大寫小標（例如「ONE DOCUMENT / NO ENVIRONMENT」）。

字級至少用到 26 種（8px 到 58px），沒有固定比例。字重有 400、500、600、650、750 五種。

## Layout

- **外殼**：桌機左側固定側欄 248px（`--sidebar-width`），內容區 `margin-left: 248px`、左右 padding 28px。1100px 以下側欄變成 68px 高的頂端列，選單改成寬 `min(320px, 100% - 40px)` 的左側抽屜，背景遮罩 `#18352c66`。
- **內容寬度**：`max-width: 1184px`。工具頁用 `.utility-main`（左右 padding 32px，800px 以下 16px）；首頁用 `main`（沒有 padding），所以首頁卡片和工具頁卡片的左緣差 32px。
- **工具頁結構**：`.tool-intro`（上 58px、下 36px）→ 一到七個 `.utility-panel` 依序往下 → `.tool-guide`（最大寬 850px）→ 頁尾。首頁是左右兩欄的 `.workspace`（`minmax(0, 1fr) 330px`）。
- **間距**：常用值依序是 12、24、16、10、8、18、14、20px；沒有 4 的倍數以外的禁用規則，6、10、14、18、22px 都很常見。
- **斷點**：1500、1280、1100、900、800、680、650、600px（`max-width` 為主）。最常用的是 900px（11 處）和 600px（9 處）。

## Elevation & Depth

以框線分層為主，陰影很少而且很淡。

**Shadow Vocabulary**

- `0 8px 35px #455c3510`：首頁 `.workspace` 大卡片。
- `0 10px 32px #1b3e2910`：個別工具的浮起區塊。
- `0 9px 20px #3e4c2e0a`：首頁插畫卡片。
- `12px 0 40px #20362b20`：手機抽屜。
- `0 20px 80px #0b271d30`：`<dialog>` 預覽視窗（backdrop `#18332cd0` 加 4px blur）。
- `inset 3px 0 #557b45`：側欄目前頁面的左側色條；另有 6 處 `border-left: 3px` 的提示框色條。

**The Hairline Rule.** 卡片靠 `hairline` 框線和白底對米白畫布的色差分層，不靠陰影。`utility-panel` 沒有陰影。

## Shapes

- 卡片圓角 18px（`utility-panel`、`workspace`），dialog 16px。
- 按鈕、側欄連結、表格外框 8px；輸入框 7–8px；drop zone 10px；狀態標籤和步驟編號 5px。
- 篩選 chip 用 999px 膠囊形。
- 實際出現 20 種不同的 `border-radius` 值（3px 到 20px）。

## Components

### Buttons

- **主要按鈕**（`.button.primary`）：苔綠底白字，8px 圓角，padding 13px 17px，12px／500 字；寬度 100%，文字靠左、箭頭靠右。hover 換成深苔綠；disabled 改成 `disabled-sage` 加 0.7 透明度（白字對底只有 2.9:1）。
- **次要按鈕**（`.button.secondary`）：白底、`control-border` 框線、苔綠字，hover `sage-tint`。通常排在主要按鈕下一行，旁邊是狀態文字。
- **文字按鈕**（`.text-button`）：無底無框，11px，`#55715c`；用在「載入示範」「複製」等。600px 以下最小高度 32px。

### Inputs

- `utility-panel` 內的 input 和 textarea：`input-surface` 底、`input-border` 框線、8px 圓角、padding 12px、14px 等寬字、苔綠字；textarea 最小高度 210px（手機 160px）。
- `utility-panel` 內的 `<select>` 和 `<input type="file">` **沒有共用樣式**，顯示瀏覽器原生外觀（例如 bundle-diff、palette）。
- 首頁設定欄另有一套：`.input-unit`（數字加單位選單）、`.dimension-fields`、`#format`，7px 圓角、`#d5dfcc` 框線。
- **Drop zone**（只有首頁）：虛線框 `#bdcdb0`、`#fafcf6` 底、10px 圓角，hover／拖曳時換 `#f1f6e8`。

### Navigation

- **側欄連結**：高 40px（手機 44px），13px（手機 14px），`#526455` 字；hover `nav-hover-bg`；目前頁面 `nav-active-bg` 底、650 字重、左側 3px 内陰影色條。
- **分組標題**：11px／650，字距 0.06em，`#707d69`（3.9:1）。
- **手機抽屜**：`<details>` 加 JS 增強；開啟時焦點移到目前頁面的連結，Esc 關閉並把焦點還給選單按鈕，抽屜內 `overscroll-behavior: contain`，標題列 sticky，關閉按鈕 44×44px。
- **在你的裝置處理**標籤：側欄底部 11px 文字加 6px 綠點。

### Panels and Results

- **Utility panel**：白底、`hairline` 框線、18px 圓角、padding 28px（手機 20px 16px），面板間距 24px。標題列左邊 `01 ／ 標題`，右邊放示範按鈕或英文等寬小標。
- **Result notice**（`.result-notice`）：`result-notice-bg` 底，左側 3px `result-notice-rule` 色條，用來放結果的前提和限制。
- **Notice**（`.notice`）：琥珀底，8px 圓角。
- **狀態標籤**（`.status`）：9px，5px 圓角，四種底色（一般、完成、超出預算／錯誤、處理中）。
- **結果表格**（`.result-table`）：13px、等寬內容、`sage-tint` sticky 表頭，外層 `.table-scroll` 最高 600px 可捲動。
- **計數卡**（`.semver-count`、git-diff 的統計）：`#f2f5ed` 底、12px 圓角、36px 數字。
- 結構複雜的工具（compose、openapi-fixture、sql-ddl、sdl）在結果區有卡片包卡片、三層巢狀的情況。

### Filter Chips（電商目錄）

膠囊形按鈕，`hairline` 框線，13px，數量用 11px `ink-muted`；選取時苔綠底白字（`aria-pressed="true"`）。

## Do's and Don'ts

### Do:

- **Do** 用 `brand-green`（#214f43）標示主要動作和目前位置，其他元素用中性色。
- **Do** 用 `hairline`（#dfe5db）框線和白底卡片分層，而不是陰影。
- **Do** 讓側欄連結和手機觸控目標維持至少 44px 高（`navigation.css` 現況）。
- **Do** 保留 `prefers-reduced-motion` 的處理：轉場只在 `no-preference` 時加，`reduce` 時關掉 `scroll-behavior` 和 transition。
- **Do** 讓手機抽屜維持現在的鍵盤行為：開啟時焦點進入抽屜，Esc 關閉並還原焦點。

### Don't:

- **Don't** 再新增寫死的 hex 色值；新增顏色先加成 `:root` custom property（現況 270 個 hex 只有 5 個 token，`--accent` 定義了卻沒有用到）。
- **Don't** 把需要閱讀的文字設成 9–11px 或比 `ink-secondary`（#607269）更淡的顏色；#707d69、#718078、#8b9682、#98a08f、#a4af9d 在白底或米白底都未達 4.5:1。
- **Don't** 用 `focus-moss`（#8cae64）當唯一的焦點指示，它對白底只有 2.5:1。
- **Don't** 在 `utility-panel` 裡放沒有樣式的原生 `<select>` 或 `<input type="file">`。
- **Don't** 為單一工具再發明一套前綴元件；先檢查 `utility-panel`、`.button`、`.result-table`、`.result-notice` 能不能用。
- **Don't** 在結果區做三層以上的巢狀卡片。
