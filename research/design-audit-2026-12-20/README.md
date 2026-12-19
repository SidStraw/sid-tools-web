# 全站視覺設計盤點與重設計規劃（STW-46）

- 日期：2026-12-20
- 對象：commit `4525fc8` 的 production build（`vp build` 輸出到暫存目錄，`vp preview` 在 `localhost:4791` 提供）
- 寬度：桌機 1440×900、手機 390×844；補充 1200、1024、720（模擬 200% 縮放）
- 工具：Playwright（repo 內的 `@playwright/test` 1.63 與 chromium）截圖和頁面量測、impeccable 4.13.16（engine 0.1.51）的 `detect`、`critique` 與 `audit` 評分方法、web-design-guidelines（Vercel Web Interface Guidelines，2026-12-20 抓取的版本）
- 相關檔案：根目錄 `DESIGN.md`（現行系統）、`.impeccable/design.json`、`PRODUCT.md`

## 結論

**建議整站重設計視覺系統，保留資訊架構、外殼結構和所有功能，分批執行。**

現行設計沒有可以「精修」的底層：全站只有 5 個 CSS custom properties，卻寫死了 270 個 hex 色值、至少 26 種字級和 20 種圓角，每個大型工具各有一套 40–67 條規則的專屬元件。要修好對比、字級和一致性，本來就得改到每一頁的每個灰色和每個小字，工作量跟重設計差不多，修完之後原本「柔和低對比」的風格也留不住。

三個主要理由：

1. **沒有系統可以精修。** 5 個 token 對上 270 個 hex；`--accent` 定義了卻沒用到；圖片壓縮、一般工具、本機報告工具是三代不同的寫法（px 與 rem 混用、原生控制項沒有樣式）。任何局部修正都會變成逐頁手改。
2. **無障礙缺口長在配色本身。** 次要文字用的綠灰色（#707d69、#718078、#8b9682、#98a08f、#a4af9d）在白底或米白底只有 2.3–4.2:1；焦點框 #8cae64 只有 2.5:1；超過 180 條規則把文字設在 9–12px。這些顏色就是現在的視覺個性，修正就等於換掉個性。
3. **視覺語言是行銷頁，不是工具。** 52–58px 負字距的大標題、分類 eyebrow、標籤列、傾斜插畫、英文大寫等寬小標、「01 ／」編號標語，都是 Persuade 模式的手法。它們把操作區往下推（compose 和 openapi-fixture 在手機上的第一個輸入框在 660–710px），和 PRODUCT.md 的第一原則「第一個畫面就能開始操作」以及使用者要的「現代感、不要冗詞贅字」直接衝突。

重設計的範圍是 token、字體、版面樣板和共用元件；側欄分類、手機抽屜的互動、SSG 外殼、路由、各工具的功能和測試都保留。執行順序和 STW-45 的分批對齊，同一批頁面的文案和版面一起改，避免 e2e 斷言改兩次。

## 範圍與方法

| 類型 | 頁面 | 狀態 |
| --- | --- | --- |
| 首頁 | `/`（批次圖片壓縮） | 初始狀態 |
| 外殼 | 桌機側欄、手機抽屜選單 | 抽屜開啟、Esc 關閉 |
| 目錄 | `tools/ecom/` | 初始狀態 |
| 簡易 | `tools/cron/`、`tools/json-diff/` | cron 載入示範並執行 |
| 本機報告 | `tools/bundle-diff/` | 初始狀態（需要兩份本機報告，沒有示範資料） |
| 步驟式 | `tools/git-diff/`、`tools/palette/` | git-diff 載入示範並執行 |
| 大量說明 | `tools/compose/`、`tools/openapi-fixture/` | compose 載入示範並執行 |

每頁量測：可見文字的字級分布、每段文字對實際底色的對比、可互動元素尺寸、水平溢出、標題順序、第一個輸入元件的位置、`#app-view` 內可見字數、沒有 label 的表單元件、console 錯誤。量測腳本和原始數據留在工作階段的暫存目錄，沒有放進 repo。

impeccable critique 依規定應該用兩個獨立 sub-agent 執行。這次是委派執行（不能問使用者），依 `critique.md` 的「Read-only or delegated run」規則改成單一脈絡：先完成設計評審（Assessment A），再跑 `detect`（Assessment B），沒有注入瀏覽器 overlay，也沒有寫入 `.impeccable/critique/` 快照。詳見「impeccable critique」一節的標頭。

安全條件：沒有登入 Impeccable 帳號；engine 已在 `~/.impeccable/bin`，執行時 stdin 接 `/dev/null`，沒有回答任何遙測問題；沒有執行 `hooks on`，沒有修改 `.claude/settings*.json`；沒有修改 `apps/`、`packages/`、`tests/`。build 輸出放在暫存目錄，不碰 `apps/web/dist`。

### 盤點期間的程式碼變更

盤點進行中，另一個工作者 commit 了 `a9ca73f`（商業工具框架，以 `/biz/` 自有專區取代外部電商目錄）和 `4392652`（拆分 biz 模組），`tools/ecom/` 改成 301 轉到 `/biz/`。本報告的截圖和量測都是 `4525fc8`；`style.css`、`navigation.css` 在這兩個 commit 沒有變動，報告引用的行號仍然有效，`ssg.ts` 有變動（行號以 `4525fc8` 為準）。

新的 `apps/web/src/biz/biz.css`（322 行）只做了靜態檢查，沒有渲染：它用 `--biz-*` 變數對應外殼的 `--ink`、`--muted`、`--line`、`--paper`、`--green`，字級最小 12px、H1 是 `clamp(28px, 3.2vw, 40px)`，方向和本報告的建議一致。兩個要注意的地方：`--biz-muted` 沿用 `--muted`（#718078，白底 4.15:1，F1）；`--ink` 在 `:root` 沒有定義，實際用的是 fallback `#1f2d28`。D1 定義 token 時要讓這組對應直接生效（見 D12）。

## 量測總表

| 頁面（寬度） | 頁面高度 | 第一個輸入的 y | 可見字數 | <12px 文字節點 | 未達 AA 的文字節點 | <24px 的可互動元素 |
| --- | --- | --- | --- | --- | --- | --- |
| 首頁（1440） | 1,363 | 391 | 650 | 44／94 | 39 | 6 |
| 首頁（390） | 2,096 | 371 | 611 | 29／60 | 30 | 5 |
| cron（1440） | 1,227 | 386 | 323 | 13／56 | 12 | 2 |
| cron 結果（390） | 2,704 | 401 | 1,447 | 7／66 | 6 | 1 |
| json-diff（1440） | 1,399 | 386 | 353 | 13／58 | 12 | 4 |
| bundle-diff（390） | 1,514 | 485 | 588 | 5／29 | 6 | 4 |
| git-diff 結果（1440） | 3,292 | 386 | 1,251 | 31／120 | 18 | 10 |
| palette（1440） | 1,267 | 473 | 479 | 14／61 | 12 | 3 |
| compose（390） | 1,946 | **660** | 869 | 16／37 | 8 | 1 |
| compose 結果（1440） | **7,768** | 488 | 5,500 | **115／230** | 48 | 4 |
| compose 結果（390） | **10,830** | 726 | 5,500 | 108／201 | 42 | 3 |
| openapi-fixture（390） | 2,091 | **710** | 843 | 14／35 | 7 | 1 |
| 電商目錄（390） | 20,385 | 345 | 6,821 | 16／522 | **259** | 1 |

- 桌機每頁的「未達 AA」都包含側欄的 6 個分組標題（3.9:1）。
- 所有頁面在 390、720 寬都沒有水平溢出；兩種寬度都沒有 console 錯誤；所有輸入元件都有 label 或 `aria-label`。
- 「<24px」包含 1×1 的 skip link（未聚焦時隱藏，屬正常）。

## 問題清單（依嚴重度排序）

嚴重度沿用 impeccable：P0 無法完成工作、P1 造成明顯困難或違反 WCAG AA、P2 有替代做法的困擾、P3 細節。這次沒有 P0。

### P1

**F1．次要文字對比全站不足**（WCAG 1.4.3）

- 位置：側欄分組標題 `navigation.css:67`（#707d69，3.9:1）；分類 eyebrow `style.css:118`（#71816d，3.9:1）；`intro-tags` `style.css:150`（#728166，3.9:1）；導言 `.intro-copy` `style.css:144`（#6d786e，4.3:1）；`--muted` #718078（白底 4.15:1，電商目錄 251 張卡片的描述都是這個色）；頁尾 `style.css:743`、`:758`（#8b9682／#98a08f，2.5–2.9:1）；首頁空狀態 `style.css:356`（#a4af9d，2.28:1）；步驟編號 `.step` `style.css:257`（3.0:1）。
- 影響：每一頁的分類、導言、頁尾，以及電商目錄的所有說明都讀不清楚，強光或低階螢幕更嚴重。
- 截圖：[首頁桌機](screenshots/home-desktop-fold.png)、[電商目錄手機](screenshots/ecom-mobile-fold.png)、[頁尾](screenshots/detail-footer.png)

**F2．焦點框對比只有 2.5:1**（WCAG 1.4.11、2.4.7）

- 位置：`style.css:61` 與另外 9 處工具專屬規則，全部是 `outline: 3px solid #8cae64`（白底 2.51:1、米白底 2.36:1）。
- 影響：鍵盤使用者看得到「有東西」，但在白色卡片上很容易漏看；手機抽屜的目前頁面連結用 `outline-offset: -3px`，框線落在淡綠底上更淡。
- 截圖：[cron 主要按鈕聚焦](screenshots/detail-cron-focus-ring.png)

**F3．功能文字太小**

- 位置：`font-size` 設 9–12px 的規則超過 180 條（12px 70 條、11px 53 條、10px 25 條、9px 11 條，加上約 100 條等寬 10–12px 的 `font` 簡寫）。compose 結果頁 230 個文字節點有 115 個小於 12px、87 個是 10px；首頁的狀態標籤（`.status`，`style.css:624`）9px、設定說明 9–10px；手機頁尾 9px。
- 影響：結果區的來源位置、狀態和限制說明是「核對結果」需要的資訊（PRODUCT 原則 2），卻是全頁最小的字。impeccable detector 在每一頁都回報 `undersized-ui-text`。
- 截圖：[compose 結果區](screenshots/detail-compose-result-nesting.png)、[首頁手機全頁](screenshots/home-mobile-full.png)

**F4．操作區被頁首和限制說明推到第一屏外**

- 位置：`.tool-intro`（`style.css:4734`，上 58px、下 36px）加 52px H1 和標籤列，第一個面板從 y≈280 開始；compose、openapi-fixture、palette 在輸入框和主要按鈕之間還有一段 2–3 行的上限清單（例如「每份 500K UTF-16、CST／nodes 100K、depth 64……」）。
- 影響：手機上 compose 第一個輸入框在 660px、openapi-fixture 在 710px，主要按鈕都在第二屏以後；桌機 compose 的主要按鈕在 818–862px，剛好壓在 900px 的邊緣。違反 PRODUCT 原則 1。
- 截圖：[compose 手機第一屏](screenshots/compose-mobile-fold.png)、[openapi-fixture 第一個面板](screenshots/detail-fixture-demo-chips-limits.png)、[compose 桌機第一屏](screenshots/compose-desktop-fold.png)

**F5．本機報告工具的原生控制項沒有樣式**

- 位置：`.utility-panel input[type='file']`（`style.css:4798`）只設寬度；bundle-diff、unused-review、component-docs 的 `select` 只有 `max-width: 100%`（`style.css:4977` 起）。九個頁面有 `<input type="file">`，其中只有首頁有 drop zone。
- 影響：bundle-diff 出現灰色「Choose File」按鈕和沒有間距的標籤堆疊，看起來像壞掉的頁面；手機上檔案輸入只有 20px 高、`select` 60×22px，低於 24px。palette 把原生檔案按鈕放進虛線框，兩種語彙混在一起。
- 截圖：[bundle-diff 控制項](screenshots/detail-bundle-diff-native-controls.png)、[bundle-diff 手機](screenshots/bundle-diff-mobile-fold.png)、[palette 桌機](screenshots/palette-desktop-full.png)

### P2

**F6．工具頁頁首用行銷頁的 hero 尺度**

- 位置：`.tool-intro h1`（`style.css:4737`，`clamp(32px, 4vw, 52px)`、字距 -2px）；首頁 `h1`（`style.css:134`，58px、-2.5px）。中文字用負字距會讓字擠在一起。
- 影響：工具名稱是全頁最大的元素，比輸入和結果都搶眼；頁首加標籤列約佔 280px 高。impeccable 的 Operate 模式建議固定 rem、1.125–1.2 的級距。
- 截圖：[cron 桌機第一屏](screenshots/cron-desktop-fold.png)

**F7．三代版型並存，各工具各有一套元件**

- 位置：首頁用 `main` + `.workspace` 兩欄卡片（沒有左右 padding），工具頁用 `.utility-main`（padding 32px），兩者卡片左緣在 1440 寬差 32px（x=276 對 x=308）。大型工具各有專屬前綴：`.sdl-` 67 條、`.oas-` 62、`.cmp-` 57、`.palette-` 55、`.ddl-` 53、`.diff-` 50、`.explain-` 49、`.sitemap-` 46、`.fx-` 44、`.selectors-` 39。較晚加入的本機報告工具改用 rem 和極少樣式。
- 影響：同樣是「統計數字」「提示框」「下拉選單」，在不同工具長得不一樣；新工具（STW-44 的 100 多個商業工具）沒有可以照抄的標準。
- 截圖：[首頁桌機](screenshots/home-desktop-fold.png) 對照 [cron 桌機](screenshots/cron-desktop-fold.png)

**F8．範例按鈕牆**

- 位置：compose 的面板標題下有 9 個並排的文字按鈕（`compose.html`），openapi-fixture 8 個，git-diff 2 個。
- 影響：超過工作記憶上限（4 個），而且看起來像標籤或導覽，不像「載入範例」。手機上 compose 的範例按鈕佔了三行。
- 截圖：[openapi-fixture](screenshots/detail-fixture-demo-chips-limits.png)、[compose 手機](screenshots/compose-mobile-fold.png)

**F9．結果區巢狀卡片和英文大寫小標**

- 位置：compose 結果區是「面板 → 焦點圖卡片 → 引用卡片（左側色條） → 資源卡片」四層；面板右上角有「ONE DOCUMENT / NO ENVIRONMENT」「FOCUS MAP / OUTGOING REFERENCES」「SOURCE → INSPECT → SELECT」這類等寬英文小標（`.cmp-caption` `style.css:4219`、`.fx-caption` `style.css:3576`）。
- 影響：層級靠框線區分，視線要一層層剝開；英文小標沒有操作意義，屬於裝飾文字，也違反 AGENTS.md 的介面文字規則。
- 截圖：[compose 結果區](screenshots/detail-compose-result-nesting.png)、[compose 結果全頁](screenshots/compose-desktop-result-full.png)

**F10．同一頁的字級跳動**

- 位置：cron 結果區的 `.result-notice`、摘要和欄位說明沿用瀏覽器預設 16px，旁邊的表單說明是 13px、按鈕 12px；git-diff 的統計數字 28px、檔名 17px 等寬、勾選說明 12px。
- 影響：結果區的前提說明比輸入區所有文字都大，看起來像錯誤；整頁沒有可以預期的層級。
- 截圖：[cron 結果桌機](screenshots/cron-desktop-result-full.png)、[git-diff 結果桌機](screenshots/git-diff-desktop-result-full.png)

**F11．輸入框邊界和停用按鈕難以辨識**（WCAG 1.4.11）

- 位置：輸入框框線 #cdd8cd 對 #fbfcf8 只有 1.43:1（`style.css:4774`）；主要按鈕停用時 #8c9d87 加 0.7 透明度（`style.css:544`），白字對底 2.9:1；palette、compose、openapi-fixture 的「取消工作」是一條全寬的停用按鈕，看起來像空白輸入框。
- 截圖：[palette 桌機](screenshots/palette-desktop-full.png)、[openapi-fixture 桌機](screenshots/openapi-fixture-desktop-fold.png)

**F12．手機上 iOS 會在聚焦時放大頁面**

- 位置：`.utility-panel input, textarea` 是 14px（`style.css:4774`），800px 以下沒有改成 16px。iOS Safari 對小於 16px 的輸入框會在聚焦時自動縮放。首頁的 `.input-unit input` 是 16px，不受影響。
- 影響：每個工具頁在 iPhone 上一點輸入框就跳縮放，要手動縮回。（依規則推論，沒有在實機驗證。）

**F13．手機表格沒有捲動提示**

- 位置：cron 結果的 `.table-scroll`（`style.css:4855`）在 390 寬時第三欄 UTC 被裁切一半，沒有陰影或提示。
- 截圖：[cron 結果手機](screenshots/cron-mobile-result-full.png)

**F14．首頁的裝飾插圖和英文標語**

- 位置：`.intro-decoration`、`.art-sheet`、`.art-note`（`style.css:161–223`）：兩張傾斜卡片、「READY TO GO」「符合你的預算」、Georgia 斜體「less size, same purpose.」；說明區的「GOOD TO KNOW」eyebrow 和「01 / 大小」編號。
- 影響：首頁是唯一有插畫的頁面，和其他 21 頁不一致；英文標語違反介面文字規則（STW-45 也列出 GOOD TO KNOW）。impeccable detector 標為 `kicker-above-heading`、`numbered-section-labels`。
- 截圖：[首頁桌機](screenshots/home-desktop-fold.png)

**F15．字型清單寫了沒附的字型**

- 位置：`:root` 的 `font-family: Inter, 'Noto Sans TC', ...`（`style.css:2`）。專案沒有字型檔，CSP `style-src 'self'` 也不允許外部字型，所以只有本機裝過 Inter 的人看得到 Inter。
- 影響：Mac 顯示 SF Pro／蘋方，Windows 顯示 Segoe UI／微軟正黑體，同一頁在不同電腦的字寬、行高不同；設計稿無法預期實際樣子。

### P3

**F16．`theme-color` 和頁面底色不一致**：`ssg.ts` 設 `#214f43`（深綠），頁面是 `#f8f8f3`；手機瀏覽器的網址列會變成深綠色帶。沒有 `color-scheme` 宣告，也沒有深色模式。

**F17．側邊色條**：側欄目前頁面用 `inset 3px 0` 色條（`navigation.css:99`），另有 6 處圓角盒子加 `border-left: 3px`（`style.css:2668`、`:3037`、`:3410`、`:3677`、`:4394`、`:4405`），`.result-notice`（`style.css:4845`）也是同一種寫法。impeccable 把這種「圓角盒子加單邊色條」列為常見的 AI 範本痕跡（`side-tab`）。

**F18．標題順序**：桌機 DOM 先有側欄的 6 個 `h2`，才出現頁面的 `h1`。螢幕報讀器用標題跳讀時，第一個標題是「圖片與樣式」。可以把側欄分組標題改成非標題元素加 `aria-labelledby`，或維持現狀但確保 skip link 優先。

**F19．首頁小型點擊區**：最大寬度、最大高度的 `<input>` 只有 18px 高（外框 div 40px，但點外框的 padding 不會聚焦輸入框）；說明區的 `<summary>` 16px 高。

**F20．中文排版細節**：長段落沒有 `text-wrap: pretty`，compose 的上限說明最後一行只剩「援。」（detector `straggler`）；限制說明一行約 127 個字元（detector `line-length`）。程式碼片段沒有 `translate="no"`，瀏覽器翻譯會把 `depends_on` 之類的詞翻掉。

**F21．電商目錄 233 張卡片**：手機頁面 20,385px 高，沒有 `content-visibility`；卡片描述是原站的行銷句（「讓客戶記住你的品牌」）。盤點期間 `a9ca73f` 已經把這頁換成 `/biz/` 專區，這項只留作紀錄，不需要處理。

### 正面發現（要保留）

- 手機抽屜的互動完整：開啟時焦點移到目前頁面的連結，Esc 關閉並把焦點還給選單按鈕，抽屜內 `overscroll-behavior: contain`，關閉按鈕 44×44px。
- 側欄連結桌機 40px、手機 44px；選單按鈕 44px 高。
- skip link 是第一個 Tab 停點；狀態列有 `role="status"`／`aria-live`；所有輸入元件都有 label。
- `prefers-reduced-motion` 有處理，轉場只在 `no-preference` 時加上。
- 390 和 720（模擬 200% 縮放）都沒有水平溢出；表格放在可捲動容器裡。
- 沒有 console 錯誤、沒有第三方字型和腳本，頁面很輕。
- 主要按鈕的位置和樣式在 21 個工具頁一致，使用者學一次就會。

## 無障礙檢查結果（目標 WCAG 2.2 AA，推斷）

| 項目 | 結果 | 依據 |
| --- | --- | --- |
| 1.4.3 文字對比 | 不通過 | F1；每頁 6–259 個文字節點未達 4.5:1 |
| 1.4.11 非文字對比 | 不通過 | F2 焦點框 2.5:1、F11 輸入框框線 1.43:1 |
| 2.4.7 焦點可見 | 通過（但對比不足） | 所有互動元件都有 `:focus-visible` outline |
| 2.4.1 跳過區塊 | 通過 | skip link「跳至工具」是第一個 Tab 停點 |
| 2.1.1 鍵盤 | 通過（抽查） | 側欄連結、抽屜、cron 全流程可以只用鍵盤完成 |
| 2.5.8 目標尺寸（最小） | 大致通過 | 主要控制項都 ≥24px；bundle-diff 手機的檔案輸入 20px、`select` 22px 和首頁尺寸輸入 18px 需要改 |
| 1.3.1 標題結構 | 部分 | 每頁一個 `h1`，但 DOM 順序在側欄 `h2` 之後（F18） |
| 3.3.2 標籤 | 通過 | 量測到的頁面沒有缺 label 的輸入元件 |
| 4.1.3 狀態訊息 | 通過 | 狀態列使用 `role="status"`／`aria-live` |
| 2.3.3／動態 | 通過 | 只有短轉場，`reduce` 時關閉 |
| 1.4.4／1.4.10 縮放與重排 | 通過 | 720 寬（200%）和 390 寬沒有水平捲動 |

沒有用螢幕報讀器實際操作；對比是用渲染後的計算色和最近的不透明底色算出來的，漸層和半透明疊色以外都準確。

## 響應式檢查結果

| 寬度 | 外殼 | 工具頁 | 問題 |
| --- | --- | --- | --- |
| 1440 | 固定側欄 248px | 內容最大 1184px，置中 | 首頁和工具頁卡片左緣差 32px（F7） |
| 1200 | 側欄 | 首頁插畫在 1101–1280px 隱藏 | 無 |
| 1024 | 頂端列加抽屜 | H1 縮到 41px | compose 第一個輸入在 543px（[截圖](screenshots/compose-1024-fold.png)） |
| 720 | 頂端列加抽屜 | 單欄 | 無溢出（[截圖](screenshots/cron-zoom200-fold.png)） |
| 390 | 頂端列 68px，抽屜 320px | 單欄，面板 padding 20px 16px | F4 操作區太低、F12 iOS 縮放、F13 表格裁切、F5 原生控制項 |

抽屜截圖：[手機抽屜開啟](screenshots/nav-drawer-mobile.png)。

## impeccable critique

⚠️ DEGRADED: single-context (delegated read-only run)

目標：sid tools 全站代表頁（Operate 模式）。Assessment A 用 `critique-rubric.md` 在同一脈絡完成，之後才讀 detector 結果。沒有寫入 `.impeccable/critique/` 快照，也沒有趨勢資料。

### Design Health Score

| # | Heuristic | 分數 | 主要問題與下一分 |
| --- | --- | --- | --- |
| 1 | Visibility of System Status | 3 | 狀態列有 `aria-live`、worker 有處理中狀態；但初始文字是填充句（「準備好後即可開始。」），狀態字小而淡。F3、F1 → 4 |
| 2 | Match System / Real World | 2 | 主畫面出現 UTF-16、CST、worker、end-exclusive 等內部術語，英文大寫小標。F4、F9 → 3 |
| 3 | User Control and Freedom | 3 | 有清除、取消、取消全部選取；「清除／取消」合在一顆按鈕，停用的取消按鈕像輸入框。F11 → 4 |
| 4 | Consistency and Standards | 2 | 三代版型、各工具專屬元件、原生控制項與自訂控制項混用。F7、F5、F10 → 3 |
| 5 | Error Prevention | 3 | git-diff 預設不選取、匯出前要勾選確認、上限事先寫明 |
| 6 | Recognition Rather Than Recall | 3 | 側欄常駐、欄位都有標籤、有範例；範例清單太長。F8 → 4 |
| 7 | Flexibility and Efficiency | 2 | 有範例和多種下載格式；沒有快捷鍵、狀態不進網址。 |
| 8 | Aesthetic and Minimalist Design | 1 | 主要按鈕前有大段限制文字、行銷式頁首、裝飾插圖、四層巢狀卡片。F4、F6、F9、F14 → 2 |
| 9 | Error Recovery | 3 | 診斷附原始位置（例如「原始 diff 第 5 行」）；依程式碼和示範推定，沒有逐一測錯誤路徑 |
| 10 | Help and Documentation | 2 | 說明就在頁面上，但放在最後、混著標語，大量說明頁超過 1,500 字。F4 → 3 |
| **Total** | | **24/40** | **Acceptable**（需要明顯改善） |

### Design Specificity Verdict

- **設計評審**：品類通用。米色紙面、苔綠主色、等寬英文大寫小標、「01 ／」編號、傾斜插畫卡片，是一組常見的「柔和編輯風」範本語彙，換成任何 SaaS 的落地頁也成立。產品真正的個性：資料留在裝置上、結果可以核對，只在側欄底部一行 11px 的「在你的裝置處理」出現。
- **Deterministic scan**：`detect --json src/pages`（23 個 HTML）2 項，都是 `images.html` 的預覽 `<img>` 沒有 `src`（執行時才填，判定為誤報）。對 `style.css`、`navigation.css` 掃到 6 處 `side-tab`。URL 掃描 6 頁 × 2 種寬度：每頁都有 `low-contrast`（4–21 項）、`undersized-ui-text`（1–17 項）；首頁另有 `kicker-above-heading`、`numbered-section-labels`、`wide-tracking`、`tiny-text`；compose 有 `line-length`（127 字元）和 `straggler`。
- **Detector 誤報**：`text-occlusion`（首頁 H1 與插畫重疊 183px，截圖沒有可見重疊，是 H1 區塊寬度造成）、`hover-layout-shift`（skip link 聚焦時才出現，屬預期行為）、`broken-image`（動態填入）。
- **Visual overlays**：沒有注入（委派執行）。

### Cognitive Load

- cron、json-diff：1 項未過（Visual hierarchy：H1 比操作區搶眼），低負擔。
- compose、openapi-fixture：4 項未過（Single focus、Minimal choices（9 個範例）、Visual hierarchy、Progressive disclosure），高負擔。
- git-diff 結果：2 項未過（Chunking：每個 hunk 有勾選、連結、展開三個動作；Visual hierarchy），中等。

### Emotional Journey

起點是一個漂亮但過大的標題，接著是一段要讀完才敢按的限制說明（低谷）；按下後結果區的前提說明用最大的字寫「可能不同，請以部署平台確認」，收尾是頁面最底端的標語式說明區。峰值和結尾都落在免責文字，而不是「拿到可以核對的結果」。

### Persona Red Flags

- **Alex（熟練使用者）**：compose 要先略過 9 個範例和三行上限才找到輸入框；沒有快捷鍵送出；結果頁 7,768px，沒有段落跳轉。
- **Sam（鍵盤與報讀器）**：焦點框 2.5:1 在白卡片上不好找（F2）；第一個標題是側欄的「圖片與樣式」（F18）；10px 來源位置文字放大 200% 也只有 20px。
- **Casey（單手手機）**：compose、openapi-fixture 的主要按鈕在第二屏以後；iPhone 一點輸入框就縮放（F12）；cron 結果表格第三欄被裁切（F13）。
- **電商賣家「美玲」（PRODUCT.md 的第二群使用者）**：進到開發工具頁看到 UTF-16、hunk、CST；電商目錄的卡片描述 4.15:1，在手機上讀起來很吃力。之後的商業工具如果沿用現行元件，也會繼承同樣的小字和低對比。
- **開發者「阿哲」**：想比較兩份 bundle 報告，看到原生「Choose File」和擠在一起的標籤，會懷疑工具是否完成（F5）。

### Audit Health Score（impeccable audit 方法）

| # | Dimension | 分數 | 主要發現 |
| --- | --- | --- | --- |
| 1 | Accessibility | 2 | 結構和鍵盤良好，對比和字級系統性不足（F1–F3） |
| 2 | Performance | 3 | 沒有外部資源、重工作放 worker；電商目錄 233 張卡片沒有 `content-visibility` |
| 3 | Theming | 1 | 5 個 token、270 個 hex、`--accent` 未使用、沒有深色模式 |
| 4 | Responsive Design | 3 | 沒有溢出、抽屜完整；手機操作區太低、iOS 縮放、表格裁切 |
| 5 | Implementation Integrity | 1 | 三代版型、10 套工具專屬元件、原生控制項沒有樣式 |
| **Total** | | **10/20** | **Acceptable** |

Questions skipped: delegated run

## web-design-guidelines 結果

依 Vercel Web Interface Guidelines 檢查 `style.css`、`navigation.css`、`ssg.ts` 與 cron、bundle-diff、git-diff、compose、images 五個頁面。英文的 Title Case 規則不適用正體中文，略過。

```text
## apps/web/scripts/ssg.ts
apps/web/scripts/ssg.ts:25 - theme-color #214f43 ≠ page background #f8f8f3
apps/web/scripts/ssg.ts:25 - no color-scheme declaration
apps/web/scripts/ssg.ts:25 - nav group headings use <h2> before page <h1>

## apps/web/src/style.css
apps/web/src/style.css:61 - focus outline #8cae64 is low contrast (2.5:1); interactive focus state not more prominent than rest
apps/web/src/style.css:134 - h1 no text-wrap: balance
apps/web/src/style.css:4737 - h1 no text-wrap: balance
apps/web/src/style.css:4774 - input font-size 14px on mobile (iOS zoom); no font-size ≥16px under 800px
apps/web/src/style.css:4798 - input[type=file] left as UA default
apps/web/src/style.css:4977 - native <select> without explicit background-color/color (bundle-diff, unused-review, component-docs)
apps/web/src/style.css - no -webkit-tap-highlight-color set
apps/web/src/style.css - number comparisons: tabular-nums only in 3 rules; result tables rely on monospace
apps/web/src/style.css - 233-item ecom list without content-visibility: auto

## apps/web/src/navigation.css
✓ pass（overscroll-behavior: contain、44px targets、reduced-motion transition）

## apps/web/src/pages/bundle-diff.html
bundle-diff.html - placeholder "例如 250000" should end with … and show pattern
bundle-diff.html - number input lacks inputmode / spellcheck=false

## apps/web/src/pages/compose.html
compose.html - code tokens (depends_on, YAML keys) lack translate="no"

## apps/web/src/pages/git-diff.html
git-diff.html - code tokens lack translate="no"

## apps/web/src/pages/images.html
images.html:193 - preview <img> without width/height (dynamic, low CLS risk inside fixed-height .checker)
images.html:197 - same

## apps/web/src/pages/cron.html
✓ pass
```

符合的項目：有 skip link；所有輸入有 label；狀態有 `aria-live`；沒有 `outline: none`；沒有 `transition: all`；沒有停用縮放；`touch-action: manipulation`；抽屜 `overscroll-behavior: contain`；`prefers-reduced-motion`；連結都是 `<a>`。

## 兩種審查對照

| 主題 | impeccable | web-design-guidelines | 判讀 |
| --- | --- | --- | --- |
| 文字對比 | 每頁 `low-contrast`；A11y 2 分 | 沒有直接檢查文字對比 | 只有 impeccable 抓到，量測也證實（F1） |
| 焦點框 | 量測 2.5:1 | 「focus 狀態要比靜止狀態明顯」 | 一致（F2） |
| 小字 | `undersized-ui-text`、`tiny-text` | 沒有對應規則 | 只有 impeccable（F3） |
| 頁首尺度、行銷語彙 | Aesthetic 1 分、kicker、numbered labels、specificity verdict | 沒有對應規則 | 只有 impeccable（F6、F14） |
| 一致性與元件方言 | Consistency 2 分、Implementation Integrity 1 分 | 沒有對應規則 | 只有 impeccable（F7） |
| 原生控制項 | 列為一致性問題 | 原生 `select` 要明確設定底色和字色 | 兩邊都抓到，角度不同（F5） |
| iOS 縮放 | 沒有偵測 | 行動版輸入框字級 | 只有 WIG 規則推得出來（F12） |
| theme-color、color-scheme | 沒有偵測 | 有規則 | 只有 WIG（F16） |
| `translate="no"`、`text-wrap` | `straggler`、`line-length` | `translate="no"`、`text-wrap: balance` | 互補（F20） |
| 長清單效能 | 沒有偵測 | `content-visibility` | 只有 WIG（F21） |
| 結構與狀態 | 有 heuristic 1、9 的評分 | `aria-live`、label、skip link 都通過 | 一致：結構面做得好 |

結論：web-design-guidelines 適合當實作階段的程式碼檢查清單（抓得到 meta、屬性和行動版細節），但看不出視覺層級和系統一致性的問題；impeccable 抓得到設計層級和對比，但會漏掉 iOS 縮放和 meta 類細節。重設計的驗收建議兩種都跑。

## 現代感與冗詞評估

使用者要求「設計要有現代感，文字不要冗詞贅字」。現行視覺**沒有達到**：

- **偏舊的質感**：米黃畫布加綠灰文字，整體偏暖、偏霧，像 2020 年代初的「自然風」範本；現代工具介面（例如 Linear、Vercel、GitHub 新版）偏向冷中性色底、清楚的黑白對比、單一強調色。
- **字體不受控**：沒有附字型，各平台顯示不同；中文大標題用負字距，字擠在一起。
- **裝飾多於資訊**：傾斜插畫、英文斜體標語、英文大寫等寬小標、「01 ／」編號、單邊色條，都是不帶資訊的視覺裝飾，也就是視覺上的冗詞。
- **密度失衡**：頁首很鬆（大標題、大留白），結果區很擠（10px 字、四層卡片）。現代工具通常反過來：頁首精簡，結果區有清楚的層級和足夠的字級。
- **文字量**：compose 初始畫面可見 869 字、openapi-fixture 843 字，結果頁 5,500 字；cron 只有 323 字。冗詞的主體是文案（STW-45 處理），但版面讓這些文字更顯眼：限制說明放在主要按鈕前、結果前提用最大字級。

## 與 STW-45、STW-44 的重疊與衝突

| # | 項目 | STW-45／44 的處理 | 設計面的處理 | 關係與建議 |
| --- | --- | --- | --- | --- |
| 1 | 「支援範圍與限制」收合區 | STW-45.1 AC#4：做共用收合區的 HTML 與樣式 | 新元件「Disclosure」 | **衝突風險**：45.1 若先用舊配色做樣式，D2 會再改一次。建議 45.1 只定 HTML 結構和行為，樣式由 D2 提供；或 45.1 直接用 D1 的 token 實作 |
| 2 | 固定頁面結構 | eyebrow → H1 → 一句用途 → 操作區 → 結果 → 收合區 | 版型樣板 D4 用同一個順序 | **一致**。D4 加上尺寸規定（頁首高度、第一個輸入的位置） |
| 3 | 隱私聲明重複 | 外殼保留一次，各頁刪除 | 移除 `intro-tags` 元件（「免登入 · 資料不上傳」） | **重疊**：同一批 HTML。由 45.x 刪文字，D4 刪元件樣式；同批一起做 |
| 4 | 標語式標題、「01 ／」編號 | 改寫成名詞標題 | 移除編號樣式（`.step`）和英文大寫小標 | **重疊**：英文小標（ONE DOCUMENT、SOURCE → INSPECT、GOOD TO KNOW、less size, same purpose.、READY TO GO）是寫在 HTML 的文字也是視覺裝飾。建議歸 45.x 刪除，D 系列不再提供這類樣式 |
| 5 | 頁尾 | 45.1 AC#3：刪標語、改電商敘述 | D3 改頁尾版面（單行、12px 以上） | **重疊**：同一段 `ssg.ts`。45.1 先改文案，D3 再改樣式，或同一個 PR |
| 6 | 範例按鈕 | 45.5／45.6 改寫範例名稱 | D4 把 4 個以上的範例收成一個選單 | **衝突風險**：先改名稱再改成選單會改兩次 e2e。建議同批一起做 |
| 7 | 長段限制說明 | 移到收合區、刪內部術語 | F4 的解法正是這個 | **互補**：文案搬走後，D 系列只需確保收合區緊接在輸入元件下方 |
| 8 | e2e 斷言（364 處 `toContainText`） | 改文案會改斷言 | 改結構（選單、收合區）也會改斷言 | **重工風險**：每一批頁面的 45.x 和 D 系列在同一段時間做，一次更新斷言 |
| 9 | 狀態列初始文字 | 只寫下一步 | 狀態列元件（字級、位置、`aria-live`） | **一致**，分工清楚 |
| 10 | 電商目錄 | STW-44.2 換成自有商業工具專區（`a9ca73f` 已 commit） | 現行目錄只記錄問題，不另開設計卡 | 已淘汰，F21 不需處理 |
| 11 | 商業工具共用版面 | STW-44.2／44.3 的 `biz.css`，從外殼 token 取色 | D1 token、D2 元件、D12 | **衝突風險最高**：`biz.css` 已經是共用版面而且讀外殼 token，方向正確；但 44.3 以後還有 100 多個工具，如果在 D1、D2 之前各自加樣式，會再長出一套方言。建議 44.3 以後的 B 系列卡片相依 D1，元件需求回饋到 D2，`biz.css` 由 D12 接上新 token |

## 設計方向（給實作者照做）

### North Star：「校準台（The Calibration Bench）」

精密儀器的操作面板：刻度清楚、讀數可信、沒有裝飾。介面退到工作後面，使用者看到的是輸入、讀數和讀數的依據。對應 PRODUCT.md 的原則：第一個畫面就能操作（面板直接是控制項）、結果可以核對（每個讀數附來源和條件）、資料留在裝置上（這件事在外殼說一次，用一個固定元件表達，而不是在每頁重複）。

拒絕的方向：行銷式 hero、插畫、等寬英文大寫裝飾小標、編號標語、單邊色條、玻璃擬態、漸層、卡片裡再放卡片。

### 配色

冷中性底、高對比墨色、單一品牌綠（沿用現行 #214f43，保留品牌延續性）。所有文字組合已用 WCAG 公式驗算。

| Token | 值 | 用途 | 對比 |
| --- | --- | --- | --- |
| `--color-canvas` | `#f7f8f7` | 頁面底色 | — |
| `--color-surface` | `#ffffff` | 面板、輸入框 | — |
| `--color-sunken` | `#f1f3f2` | 側欄、表頭、程式碼區、停用按鈕 | — |
| `--color-border` | `#e2e6e4` | 面板與分隔線（裝飾性） | — |
| `--color-border-strong` | `#8b9590` | 輸入框、勾選框、次要按鈕框線 | 白底 3.09:1 |
| `--color-ink` | `#16211d` | 主要文字、標題 | 白底 16.5:1 |
| `--color-ink-2` | `#4b5752` | 次要文字、說明 | 白底 7.5:1 |
| `--color-ink-3` | `#636e69` | 最淡的可讀文字（中繼資料、計數單位） | 白底 5.3:1、sunken 4.75:1 |
| `--color-accent` | `#214f43` | 主要按鈕、目前位置、勾選、連結 | 白底 9.3:1 |
| `--color-accent-hover` | `#183d33` | 主要按鈕 hover | 白字 12:1 |
| `--color-accent-subtle` | `#e6f0ec` | 選取中的選單項、chip、選取列 | 綠字 8:1 |
| `--color-focus` | `#2b7a60` | 焦點框（2px，offset 2px） | 白底 5.2:1 |
| `--color-success` / `-bg` | `#1c6b43` / `#e7f4ec` | 完成、相容 | 5.7:1 |
| `--color-warning` / `-bg` | `#7a4f00` / `#fdf4e3` | 前提、結果可能不完整 | 6.5:1 |
| `--color-danger` / `-bg` | `#a3261b` / `#fdeceb` | 錯誤、破壞性變更 | 6.5:1 |
| `--color-info` / `-bg` | `#24529c` / `#e9f0fb` | 處理中、提示 | 6.6:1 |
| `--color-diff-add` / `--color-diff-del` | `#e6f4ea` / `#fbeae8` | diff 新增／刪除行底色（必須搭配 `+`／`-` 符號欄） | ink 14:1 |

規則：

- 文字只能用 `ink`、`ink-2`、`ink-3`、`accent` 和四個語意色；不准再用比 `ink-3` 淡的顏色寫字。
- 品牌綠只用在主要動作、目前位置和選取狀態（沿用 The One Green Rule）。
- 語意色永遠搭配文字或圖示，不單靠顏色表達。
- 深色模式不在第一輪範圍，但 token 命名要能直接加 `@media (prefers-color-scheme: dark)` 覆寫。

### 字體

CSP 只允許同源資源，所以：

- **Sans**：`"Inter Variable", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei UI", "Microsoft JhengHei", system-ui, sans-serif`。
  - 自架 Inter Variable（SIL OFL）的拉丁子集 woff2（約 50KB，只含 `wght` 軸），放在 `apps/web/public/fonts/`，`@font-face` 加 `font-display: swap` 和 `unicode-range`（基本拉丁、拉丁補充、常用標點），讓英文術語和數字在各平台一致。中文交給系統字型，不自架（CJK 字型檔動輒數 MB）。
  - 如果不想增加任何位元組，替代方案是純系統字型 `system-ui, "PingFang TC", "Microsoft JhengHei UI", sans-serif`；Operate 介面可以接受，但 Windows 上的英文數字會比較鬆。D1 要選一個並記錄在 DESIGN.md。
- **Mono**：`ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace`，不自架。只用在程式碼、輸入框內的程式碼和需要對齊的數值，不用在標題或裝飾小標。
- **數字**：統計數字和表格欄位加 `font-variant-numeric: tabular-nums`。
- **級距**（固定 px，約 1.2 倍，最小 12px）：

| 角色 | 大小／行高 | 字重 | 用途 |
| --- | --- | --- | --- |
| Page title | 28px／1.3（手機 24px） | 600 | 工具頁與首頁 H1，字距 0 |
| Section | 18px／1.4 | 600 | 面板標題、結果區標題 |
| Subsection | 16px／1.4 | 600 | 結果區小標、檔名 |
| Body | 14px／1.7 | 400 | 說明、狀態、表格內容 |
| Label | 14px／1.4 | 500 | 欄位標籤、按鈕 |
| Meta | 12px／1.5 | 400 | 來源位置、單位、eyebrow（最小字級） |
| Stat | 28px／1.1 | 600 | 統計數字（tabular-nums） |
| Input | 14px（800px 以下 16px） | 400 | 輸入框，避免 iOS 縮放 |

- 字重只用 400、500、600。中文不加負字距；eyebrow 不用大寫加寬字距。

### 版面

- **外殼**：保留桌機固定側欄（寬 240px、`sunken` 底、右側 1px `border`）和 1100px 以下的抽屜。側欄目前頁面改成 `accent-subtle` 底加 600 字重，拿掉左側色條。分組標題 12px／500／`ink-3`。
- **內容寬度**：最大 1120px，左右 gutter 桌機 32px、手機 16px；首頁也套用同一個容器（修正 32px 錯位）。
- **工具頁樣板**（D4）：
  1. 頁首：eyebrow（12px，分類名）→ H1（28px）→ 一句用途（14px，`ink-2`）。桌機高度不超過 140px，下方間距 24px。
  2. 操作面板：欄位 → 「支援範圍與限制」收合區（緊接在輸入下方，預設收合）→ 動作列。
  3. 動作列：主要按鈕在左（桌機寬度依文字、最小 120px、高 40px；手機全寬、高 44px），次要按鈕在旁，狀態文字在右（`aria-live`）。
  4. 結果面板：結果標題列（標題＋複製／下載）→ 讀數列（見元件）→ 結果內容。
  5. 頁尾：一行，12px。
- **量化目標**：1440×900 第一個輸入元件的頂端 y ≤ 260px；390×844 y ≤ 320px，而且主要按鈕在第一屏內（輸入是長 textarea 時例外，但 textarea 頂端要在第一屏內）。
- **間距**：只用 4、8、12、16、24、32、48px。面板內距 24px（手機 16px），面板間距 16px。
- **巢狀**：面板裡最多再一層容器；第二層用分隔線、`sunken` 底列或縮排，不再用帶框卡片。

### 元件

| 元件 | 規格 |
| --- | --- |
| Button | primary（accent 底白字）、secondary（白底、`border-strong` 框、ink 字）、ghost（無框，用於「載入範例」以外的低權重動作）、danger。圓角 6px，高 36／40／44px 三種，字 14px／500。狀態：hover、`:focus-visible`（2px `focus` 框、offset 2px）、active、disabled（`sunken` 底、`ink-3` 字、無透明度）、loading（文字改「處理中…」並保持寬度）。 |
| Field | 標籤在上（14px／500）、說明在下（12px `ink-2`）、錯誤在下（12px `danger`，加圖示）。輸入框白底、`border-strong` 框、圓角 6px、高 40px（手機 44px）、內距 10px 12px。程式碼輸入用 mono。 |
| Select | 包一層自訂外觀：同 Field 的框線與高度，右側內嵌 SVG 箭頭，明確設 `background-color` 和 `color`。 |
| FilePicker | 取代所有原生「Choose File」：虛線框（`border-strong`，dashed）＋「選擇檔案」secondary 按鈕＋已選檔名列（可移除）。支援拖放，鍵盤聚焦在按鈕上。單檔與多檔兩種。 |
| SampleMenu | 範例 3 個以內用 ghost 按鈕並排；4 個以上收成一個「載入範例」下拉（原生 `<select>` 或 `<details>` 清單），放在面板標題列右側。 |
| Disclosure | 「支援範圍與限制」：`<details>`／`<summary>`，summary 14px／500 加展開箭頭，內容 14px `ink-2`，最大寬 72ch。與 STW-45.1 共用同一份。 |
| StatusBar | 動作列右側的一行文字，14px `ink-2`，`role="status"`；錯誤時改 `danger` 並加圖示。初始文字由 STW-45 規格決定。 |
| Notice | info／warning／danger／success 四種：語意底色、8px 圓角、左側 16px 圖示，**不用單邊色條**。用於結果前提與錯誤摘要，字級 14px（不再用 16–22px）。 |
| Readout（讀數列，招牌元件） | 結果標題下方的一列：統計數字（Stat，tabular-nums）＋單位（Meta）＋條件標籤（例如「依 cron-parser 5.10.2」「僅解析單一檔案」）。所有工具的結果都用它開頭，取代各工具自己的計數卡（`.semver-count`、git-diff 統計等）。這是「結果可以核對」的視覺化身。 |
| ResultTable | sticky 表頭（`sunken` 底、12px／500）、14px 內容、數字欄 tabular-nums、列 hover。外層可捲動時左右加漸層陰影提示（解決 F13）。 |
| NavItem | 高 36px（手機 44px）、14px、圓角 6px；hover `sunken`、目前頁面 `accent-subtle`＋600。 |
| Chip | 篩選用，膠囊形，高 32px（手機 40px），`border` 框；選取時 accent 底白字（沿用電商目錄的行為，給商業工具專區用）。 |
| Panel | 白底、1px `border`、圓角 12px、無陰影。 |
| Overlay | 抽屜與 dialog 共用一組陰影 `0 16px 48px rgb(22 33 29 / 0.16)`，backdrop `rgb(22 33 29 / 0.4)`，不加 blur。 |

### 動態

- hover、背景色、框線：150ms `ease-out`。
- 抽屜：`transform` 滑入 200ms；`prefers-reduced-motion: reduce` 時直接出現。
- 不做頁面載入動畫；結果出現時把焦點移到結果標題（不靠動畫提示）。

### Do / Don't 摘要

- **Do** 讓第一個輸入元件出現在第一屏；限制說明收進 Disclosure。
- **Do** 所有顏色、字級、間距都從 token 取值；新增 hex 只能出現在 token 檔。
- **Do** 每個結果以 Readout 開頭，標出依據和條件。
- **Don't** 寫小於 12px 的文字，或用比 `ink-3` 淡的顏色寫字。
- **Don't** 用單邊色條、英文大寫裝飾小標、「01 ／」編號、插畫或傾斜卡片。
- **Don't** 在面板裡放第二層帶框卡片。
- **Don't** 為單一工具新增專屬元件前綴；先擴充共用元件。

## 後續實作卡片建議

D1 和 STW-45.1 可以並行；D5 以後每張卡和對應的 STW-45 子卡同時做（同一批頁面、同一次 e2e 更新）。

### D1．建立新版設計 token 並改寫 DESIGN.md

- **為什麼**：現行 5 個 token 對上 270 個 hex，沒有可以套用的基礎；之後所有卡片和 STW-44 的商業工具都要從這裡取值。
- **驗收條件**：
  - 新增 token 檔（例如 `apps/web/src/tokens.css`），包含本報告「設計方向」的顏色、字級、間距、圓角、陰影、動態 token，命名可以直接加深色模式覆寫。
  - 決定字型方案（自架 Inter Variable 拉丁子集，或純系統字型），符合 CSP（同源），記錄在 DESIGN.md。
  - 附對比驗算表：所有文字與底色組合 ≥4.5:1（大字 ≥3:1），焦點框與輸入框框線 ≥3:1。
  - 根目錄 `DESIGN.md` 和 `.impeccable/design.json` 改寫成新系統（取代 2026-12-20 的現況紀錄）。
  - 只新增 token，不改現有頁面外觀；`pnpm verify` 通過。
- **相依**：STW-46

### D2．實作共用元件樣式

- **為什麼**：各工具各有一套元件（F7），本機報告工具的原生控制項沒有樣式（F5）；STW-44.3 的 28 個商業工具也需要同一套表單元件。
- **驗收條件**：
  - 依「設計方向 → 元件」實作 Button、Field、Select、FilePicker、SampleMenu、Disclosure、StatusBar、Notice、Readout、ResultTable、Panel、Chip。
  - 每個互動元件有 default、hover、`:focus-visible`、active、disabled；適用時有 loading 和 error。
  - Disclosure 與 STW-45.1 AC#4 的「支援範圍與限制」是同一個元件。
  - 元件全部只用 D1 的 token；DESIGN.md 的 Components 一節更新。
  - 有一個 e2e 或測試頁面驗證元件的鍵盤操作和焦點樣式；`pnpm verify` 通過。
- **相依**：D1

### D3．外殼改版：側欄、手機抽屜、頁尾

- **為什麼**：側欄分組標題 3.9:1、目前頁面用單邊色條、頁尾 9–10px 且 2.5:1（F1、F17）；外殼出現在每一頁。
- **驗收條件**：
  - 側欄與抽屜改用新 token；目前頁面用 `accent-subtle` 底加 600 字重，沒有左側色條。
  - 頁尾一行、字級 ≥12px、對比 ≥4.5:1，文案依 STW-45.1。
  - `theme-color` 改成頁面底色，加上 `color-scheme: light`。
  - 保留現有抽屜鍵盤行為（焦點移入、Esc 關閉並還原焦點）和相關 e2e。
  - 附 1440、1100、390 截圖；`pnpm verify` 通過。
- **相依**：D1、STW-45.1（頁尾文案）

### D4．工具頁版型樣板，先套用到 cron

- **為什麼**：頁首像行銷 hero、操作區太低、字級跳動（F4、F6、F10）。先做一個樣板頁，後面分批照抄。
- **驗收條件**：
  - 頁首為 eyebrow、28px H1、一句用途；移除 `intro-tags` 元件和 `.tool-intro` 的 52px 規則。
  - cron 的第一個輸入元件在 1440×900 的 y ≤ 260px、390×844 的 y ≤ 320px，主要按鈕在第一屏內。
  - 動作列、狀態列、結果面板、Readout、Disclosure 都用 D2 元件；結果區字級只用 D1 的級距。
  - 樣板寫進 DESIGN.md（頁面結構與量化目標）。
  - e2e 更新；`pnpm verify` 通過；附改前改後截圖（1440、390）。
- **相依**：D2、D3、STW-45.1（頁面結構規格）

### D5．簡易工具套用新樣板：json-diff、lighthouse、mock-api

- **為什麼**：同 D4，風險最低的一批，用來確認樣板可以複製。
- **驗收條件**：三頁符合 D4 的量化目標；沒有使用工具專屬顏色或字級；e2e 更新；`pnpm verify` 通過；附截圖。
- **相依**：D4、STW-45.2

### D6．首頁（圖片壓縮）改用工具頁樣板

- **為什麼**：首頁是最舊的一代版型，有插畫、英文標語、兩欄 `workspace` 和 32px 錯位（F7、F14）。
- **驗收條件**：
  - 移除 `.intro-decoration`、`.art-*`、Georgia 字體和英文標語；使用 D4 樣板與 FilePicker。
  - 設定欄的 `input-unit`、`dimension-fields` 改用 Field 元件；狀態標籤字級 ≥12px。
  - 第一個輸入在 1440×900 的 y ≤ 260px；卡片左緣與工具頁對齊。
  - e2e 更新；`pnpm verify` 通過；附截圖。
- **相依**：D4、STW-45.2（images 文案）

### D7．本機報告工具套用新樣板：bundle-diff、component-docs、dependency-graph、dockerfile-review、unused-review

- **為什麼**：原生檔案輸入與下拉沒有樣式，看起來像未完成（F5）。
- **驗收條件**：所有檔案輸入改用 FilePicker、下拉改用 Select；手機上控制項 ≥44px 高；符合 D4 量化目標；移除 `.bundle-diff-main` 等只設 `max-width` 的規則；e2e 更新；`pnpm verify` 通過。
- **相依**：D4、STW-45.3

### D8．中等說明量工具套用新樣板：env-check、semver、git-diff、sitemap、explain、selectors

- **為什麼**：這批有各自的計數卡、提示框和選取清單（`.diff-*`、`.semver-*` 等），是元件方言最多的中段。
- **驗收條件**：統計改用 Readout、提示改用 Notice、選取清單沒有第二層帶框卡片；git-diff 每個 hunk 的動作收斂成勾選加展開；符合 D4 量化目標；e2e 更新；`pnpm verify` 通過。
- **相依**：D4、STW-45.4

### D9．大量說明工具套用新樣板（A）：compose、sql-ddl、palette

- **為什麼**：四層巢狀卡片、10px 文字、9 個範例按鈕、英文大寫小標（F3、F8、F9）。
- **驗收條件**：範例 4 個以上改用 SampleMenu；結果區最多一層容器；可見文字 ≥12px；移除 `.cmp-caption` 一類的裝飾小標樣式；palette 的檔案輸入改用 FilePicker；compose 在 390×844 的第一個輸入 y ≤ 320px；e2e 更新；`pnpm verify` 通過。
- **相依**：D4、STW-45.5

### D10．大量說明工具套用新樣板（B）：openapi、openapi-fixture、sdl

- **為什麼**：同 D9。
- **驗收條件**：同 D9 的標準，套用在三頁；openapi-fixture 在 390×844 的第一個輸入 y ≤ 320px。
- **相依**：D4、STW-45.6

### D11．清理舊樣式並加入防退化檢查

- **為什麼**：各批遷移後會留下大量不再使用的工具專屬規則；沒有自動檢查，新頁面會再長出小字和低對比。
- **驗收條件**：
  - `style.css` 拆成 token、base、元件、各工具少量覆寫；hex 色值只出現在 token 檔。
  - 刪除被共用元件取代的工具專屬規則，knip／build 沒有新警告。
  - 新增一個 Playwright 測試，在代表頁面（首頁、cron、bundle-diff、git-diff、compose，1440 與 390）檢查：沒有小於 12px 的可見文字、沒有對比低於 4.5:1 的文字、沒有水平溢出。用頁面內計算實作，不新增相依套件。
  - `pnpm verify` 通過。
- **相依**：D5、D6、D7、D8、D9、D10

### D12．商業工具專區接上新 token 與元件

- **為什麼**：`biz.css` 已經用 `--biz-*` 對應外殼 token，但對應到的 `--muted` 對比不足、`--ink` 沒有定義；後續 100 多個商業工具都會用這份版面。
- **驗收條件**：
  - `--biz-*` 改成直接引用 D1 的 token（或 D1 提供相容別名），沒有 fallback 色值生效。
  - biz 的輸入、按鈕、結果、提示改用 D2 元件，不另寫一套。
  - `/biz/` 目錄頁和至少一個試算工具頁附 1440、390 截圖，可見文字 ≥12px、對比 ≥4.5:1。
  - D11 的防退化測試涵蓋一個 biz 頁面；`pnpm verify` 通過。
- **相依**：D1、D2；之後的 STW-44.4–44.13 建議相依這張

### 對現有卡片的相依建議

- **STW-44.3 以後的商業工具卡片** 加上相依 D1（至少），元件需求回饋到 D2，避免 100 多個工具各自加樣式。
- **STW-45.1 AC#4** 註明「收合區樣式由 D2 提供」，或改成直接使用 D1 token。
- 深色模式等 D11 完成後再評估，不在這一輪開卡。

## 推斷與未完成事項

- **質性語言是推斷**：document 流程要問使用者 North Star 和情緒描述，這次不能問。DESIGN.md 的「苔綠工作台」和本報告的「校準台」都是依 PRODUCT.md 推斷，需要使用者確認。
- **critique 是單一脈絡**：沒有用兩個獨立 sub-agent，報告開頭已標 DEGRADED；沒有注入 overlay，沒有存快照，也沒有趨勢。
- **web-design-guidelines**：以 Skill 載入並抓取最新規則後手動對照，不是自動工具輸出。
- **bundle-diff 只看初始狀態**：需要兩份 `sid-tools-bundle-v1` 報告，沒有示範資料，結果區沒有截到。
- **iOS 縮放（F12）**：依 iOS Safari 的已知行為從 CSS 推論，沒有實機驗證。
- **螢幕報讀器**：沒有用 VoiceOver／NVDA 實際操作，只檢查了 DOM 結構、label 和 `aria-live`。
- **錯誤路徑**：Heuristic 9 的分數依程式碼和示範內容推定，沒有逐一觸發錯誤。
- **截圖是 chromium、devicePixelRatio 1**：實際字型渲染依平台不同（見 F15）。
- **未截圖的頁面**：其餘 13 個工具頁沒有截圖，靠 CSS 和 HTML 判斷它們屬於哪一代版型。
- 電商目錄的完整手機截圖（約 20,000px 高、1.9MB）已刪除以減少 repo 體積，保留桌機完整截圖和手機第一屏。

## 截圖索引

所有截圖在 `screenshots/`，桌機 1440×900、手機 390×844，`fold` 是第一屏，`full` 是整頁，`result` 是載入示範並執行之後。

| 頁面 | 桌機 | 手機 |
| --- | --- | --- |
| 首頁 | [第一屏](screenshots/home-desktop-fold.png)、[整頁](screenshots/home-desktop-full.png)、[1200 寬](screenshots/home-1200-fold.png) | [第一屏](screenshots/home-mobile-fold.png)、[整頁](screenshots/home-mobile-full.png) |
| 手機抽屜 | — | [開啟](screenshots/nav-drawer-mobile.png) |
| 電商目錄 | [第一屏](screenshots/ecom-desktop-fold.png)、[整頁](screenshots/ecom-desktop-full.png) | [第一屏](screenshots/ecom-mobile-fold.png) |
| cron | [第一屏](screenshots/cron-desktop-fold.png)、[整頁](screenshots/cron-desktop-full.png)、[結果](screenshots/cron-desktop-result-full.png)、[skip link](screenshots/cron-skiplink-focus.png)、[720 寬](screenshots/cron-zoom200-fold.png) | [第一屏](screenshots/cron-mobile-fold.png)、[整頁](screenshots/cron-mobile-full.png)、[結果](screenshots/cron-mobile-result-full.png) |
| json-diff | [第一屏](screenshots/json-diff-desktop-fold.png)、[整頁](screenshots/json-diff-desktop-full.png) | [第一屏](screenshots/json-diff-mobile-fold.png)、[整頁](screenshots/json-diff-mobile-full.png) |
| bundle-diff | [第一屏](screenshots/bundle-diff-desktop-fold.png)、[整頁](screenshots/bundle-diff-desktop-full.png) | [第一屏](screenshots/bundle-diff-mobile-fold.png)、[整頁](screenshots/bundle-diff-mobile-full.png) |
| git-diff | [第一屏](screenshots/git-diff-desktop-fold.png)、[整頁](screenshots/git-diff-desktop-full.png)、[結果](screenshots/git-diff-desktop-result-full.png) | [第一屏](screenshots/git-diff-mobile-fold.png)、[整頁](screenshots/git-diff-mobile-full.png)、[結果](screenshots/git-diff-mobile-result-full.png) |
| palette | [第一屏](screenshots/palette-desktop-fold.png)、[整頁](screenshots/palette-desktop-full.png) | [第一屏](screenshots/palette-mobile-fold.png)、[整頁](screenshots/palette-mobile-full.png) |
| compose | [第一屏](screenshots/compose-desktop-fold.png)、[整頁](screenshots/compose-desktop-full.png)、[結果](screenshots/compose-desktop-result-full.png)、[1024 寬](screenshots/compose-1024-fold.png) | [第一屏](screenshots/compose-mobile-fold.png)、[整頁](screenshots/compose-mobile-full.png)、[結果](screenshots/compose-mobile-result-full.png) |
| openapi-fixture | [第一屏](screenshots/openapi-fixture-desktop-fold.png)、[整頁](screenshots/openapi-fixture-desktop-full.png) | [第一屏](screenshots/openapi-fixture-mobile-fold.png)、[整頁](screenshots/openapi-fixture-mobile-full.png) |
| 細節 | [compose 巢狀卡片](screenshots/detail-compose-result-nesting.png)、[焦點框](screenshots/detail-cron-focus-ring.png)、[頁尾](screenshots/detail-footer.png)、[bundle-diff 原生控制項](screenshots/detail-bundle-diff-native-controls.png)、[openapi-fixture 範例與上限](screenshots/detail-fixture-demo-chips-limits.png) | — |
