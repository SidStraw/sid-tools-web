---
id: STW-46
title: 盤點全站視覺設計並規劃重設計
status: To Do
assignee: []
created_date: '2026-12-19T18:41:00Z'
labels:
  - design
  - impeccable
dependencies: []
references:
  - .agents/skills/impeccable/SKILL.md
  - apps/web/src/style.css
  - apps/web/src/navigation.css
  - apps/web/scripts/ssg.ts
priority: medium
type: spike
ordinal: 17137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## 為什麼要做

站上已經有 22 個工具頁，版面是一頁一頁加上去的，沒有寫下來的設計系統：配色、字級、間距、元件規則都只存在 CSS 裡。STW-45 正在處理文案，但標題層級、收合區、步驟式版面這些結構也會影響閱讀負擔，需要從設計面重新確認，才能決定要局部精修還是整站重設計。

## 可用工具（2026-12-20 已安裝在專案）

- `impeccable`（commit a378271）：用 `document` 從現有程式碼產生 DESIGN.md，用 `critique` 做 UX 評分，用 `audit` 檢查無障礙、效能和響應式。工具頁屬於它的 Operate 模式。
- `web-design-guidelines`（使用者層級）：用 Web Interface Guidelines 檢查 UI 程式碼。
- `huashu-design`（使用者層級）：專家評審，從 5 個面向評分並附修正清單；需要時可以做設計變體。

## 使用 impeccable 的安全條件（2026-12-20 原始碼審查結論）

- 不登入 Impeccable 帳號。沒登入時，audit／critique 報告不會上傳。
- 遙測問題回答「不同意」，或不回答（不回答等於不送）。
- 不執行 `hooks on`。要裝 hooks 先問使用者。
- 執行檔會下載到 `~/.impeccable/`，並在專案建立 `.impeccable/`。哪些要 commit、哪些要忽略，做的時候再決定。

## 跟 STW-45 的關係

兩邊會動到同一批頁面。STW-45.1 的文案規格和共用的「支援範圍與限制」收合區，要跟這張卡的設計結論對齊，避免先改文案、後改版面造成重工。開始前先確認 STW-45 的進度。

## 不在範圍內

這張卡只做盤點和規劃，不修改網站的 CSS、HTML 或元件。實際修改另外開卡。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 專案根目錄有 DESIGN.md，記錄現有的配色、字級、間距、版面結構和共用元件，內容依據實際程式碼
- [ ] #2 有一份設計盤點報告，涵蓋首頁、側欄／手機選單，以及每個類型至少一個代表工具頁（簡易、本機報告、步驟式、大量說明）；問題依嚴重度排序，每項附頁面位置和截圖
- [ ] #3 報告包含無障礙與響應式檢查結果（桌機 1440、手機 390），以及 impeccable critique 和 web-design-guidelines 兩種審查的對照
- [ ] #4 報告明確建議「局部精修」或「整站重設計」並說明理由；跟 STW-45 衝突或重疊的地方要列出來
- [ ] #5 依報告建立後續實作卡片，寫好驗收條件和依賴關係
- [ ] #6 過程中沒有登入 Impeccable 帳號、沒有安裝 hooks，也沒有修改網站程式碼
<!-- AC:END -->
