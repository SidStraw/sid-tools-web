---
id: STW-45
title: 依介面文字規則整理全站工具頁文案
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:26:00Z'
updated_date: '2026-12-19T20:30:00Z'
labels:
  - copy
  - ux-writing
dependencies: []
references:
  - AGENTS.md
  - .agents/skills/ux-writing/SKILL.md
priority: medium
type: enhancement
ordinal: 10137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## 背景

2026-12-20 在 `AGENTS.md` 新增「介面文字」規則，並安裝 `ux-writing` skill（commit fd8c121）。STW-43 已經把各頁導言改成「工具名＋一句用途」，但用新規則逐頁檢查 22 個工具頁，仍有不少標語、修辭和重複說明。有幾頁的說明文字超過 1,500 字，混著內部實作術語，使用者得先讀完一大段才能開始操作。

## 盤點結果（2026-12-20）

1. **導言用問句或口號開頭**：18 頁。例如「下一次幾點跑？」「少一個鍵，上線才發現就晚了。」「服務起不來前，先檢查宣告。」「刪除前先確認。」
2. **區塊標題寫成標語**：13 頁的步驟標題或結尾標題是標語，常見「X，不是 Y」句型。例如「04 ／ 帶走你選的，不多帶一點」「取色是起點，不是可讀性的保證。」「空值，不等於少了一個鍵。」「設定的關係圖，不是服務的實況。」
3. **隱私聲明重複**：頁首已經有「在你的裝置處理」，各頁的導言標籤、狀態列、說明段落又重複「資料不上傳」「只在目前頁面記憶體」，單頁最多出現 5 次。
4. **說明文字過多、內部術語太多**：說明（help＋tool-guide）字數依序為 compose 2,043、openapi-fixture 1,966、sql-ddl 1,685、openapi 978、palette 751、sdl 731、selectors 525。內容包括 UTF-16 end-exclusive、CST、SCC、module worker、公開投影 helper、主執行緒 fallback、官方 CLI 驗證過程等，使用者不需要知道這些。
5. **沒有資訊量的填充文字**：狀態列「準備好後即可開始。」；cron、json-diff、lighthouse 的 H2 跟 H1 重複；images 有英文 eyebrow「GOOD TO KNOW」和標語「小一點，也要清楚一點。」
6. **人稱不一致**：全站用「你」，只有 openapi-fixture 用「您」。
7. **外殼**：頁尾的「開發與營運的小工具」是標語；「電商工具連到原站」在 STW-44.2 完成後會變成錯的。

## 改進原則

- **保留事實，刪掉修辭。** 上限、不支援的項目、結果不完整的提示、可能含敏感資料的警告都是必要資訊，要改寫成白話、移到「支援範圍與限制」收合區，不可以直接刪掉。
- **每頁固定結構**：分類 eyebrow → H1 工具名 → 一句用途（陳述句，不用問句）→ 操作區 → 結果 → 「支援範圍與限制」收合區。
- **區塊標題**用名詞或「動詞＋受詞」，例如「貼上 YAML」「檢查結果」「下載報告」。不用「X，不是 Y」句型，也不用結尾標語。
- **隱私聲明只寫一次**：外殼保留一次；各頁只寫這個工具特有的事實，例如「不連資料庫」「不爬站」。
- **一句說明只講一件事。** 內部實作細節（worker、UTF-16 位移、驗證過程）移到 `docs/` 或刪除。
- **狀態列的初始文字**只寫下一步要做什麼，例如「貼上兩份設定，或載入範例。」
- **數字上限保留**，主畫面用使用者看得懂的單位，精確定義放在收合區。
- **人稱統一用「你」。**

## 改進流程（每張子卡照這個流程做）

1. 載入 `ux-writing` skill，重讀 `AGENTS.md` 的「介面文字」段落和 STW-45.1 產出的文案規格。
2. **盤點**：列出這一批每頁所有看得到的文字，HTML 和 TS 動態字串都要算，包括 route title／description、狀態、錯誤、結果摘要、按鈕、aria-label。
3. **分類**：每段標成保留、改寫、移到收合區、移到 docs 或刪除。限制和安全警告不能標成刪除。
4. **改寫**：照規格改。先改 HTML 和 `routes.ts`，再改 TS 字串。
5. **更新測試**：e2e 有 364 處 `toContainText`，改文案會連帶讓測試失敗。只改斷言裡的字串，不刪掉驗證行為的斷言；跟行為有關的警告（上限、結果不完整）改寫後仍要有斷言。
6. **驗證**：跑 `pnpm verify`，再截桌機 1440 和手機 390 的畫面，跟改之前比對，確認第一個畫面就能看到操作區。
7. **記錄**：在子卡記下改前、改後的說明字數和主要改動。

## 分批

STW-45.1 要先完成，之後其他子卡可以並行，也可以依序做：

- 45.1 文案規格與共用外殼
- 45.2 簡易工具：cron、json-diff、lighthouse、images、mock-api
- 45.3 本機報告工具：bundle-diff、component-docs、dependency-graph、dockerfile-review、unused-review
- 45.4 中等說明量：env-check、semver、git-diff、sitemap、explain、selectors
- 45.5 大量說明 A：compose、sql-ddl、palette
- 45.6 大量說明 B：openapi、openapi-fixture、sdl

## 不在範圍內

- tools/ecom/ 外部連結目錄由 STW-44.2 處理。
- 不改功能和視覺設計，只改文字，以及文字所在的結構（標題、收合區）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 所有子卡完成
- [x] #2 22 個工具頁沒有問句導言、標語式標題或「X，不是 Y」結尾句
- [x] #3 隱私聲明只出現在外殼和各工具特有的限制中，同一頁不重複
- [x] #4 原本的上限、不支援項目和安全警告都還在頁面上（可以在收合區），沒有被刪掉
- [x] #5 pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 結案檢查：掃描 apps/web/src/pages/*.html，導言沒有問句；「，不是」只出現在「支援範圍與限制」清單中的事實說明（例如 Cost 是 planner 的單位，不是毫秒），沒有出現在標題或結尾標語。外殼隱私聲明只出現一次由 navigation.spec.ts 驗證；各頁限制與警告由各子卡的 e2e 斷言保留。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
全站 22 個工具頁文案依 docs/tool-page-copy.md 整理完成（子卡 45.1–45.6）：導言改陳述句、標題改名詞或動詞＋受詞、刪除標語與重複隱私聲明、內部實作術語移除或移到 docs/internals；上限、不支援項目與安全警告都保留在「支援範圍與限制」收合區。各頁可見說明字數大幅下降（例如 compose 2043→70、env-check 1012→14）。驗證：最後一次全部合併後 pnpm verify 通過（445 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
