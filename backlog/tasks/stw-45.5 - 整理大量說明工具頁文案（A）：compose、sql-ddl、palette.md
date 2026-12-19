---
id: STW-45.5
title: 整理大量說明工具頁文案（A）：compose、sql-ddl、palette
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:26:00Z'
updated_date: '2026-12-19T20:25:00Z'
labels:
  - copy
  - ux-writing
dependencies:
  - STW-45.1
references:
  - docs/validation/stw-8/cli/README.md
parent_task_id: STW-45
priority: medium
type: enhancement
ordinal: 15137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
這三頁的說明文字是全站最多的（2026-12-20 盤點，help＋tool-guide 字數）：compose 2,043 字、sql-ddl 1,685 字、palette 751 字。使用者要捲過一大段說明才看得到結果。

- **compose**：7 個步驟標題都是標語，例如「01 ／ 放入一份 YAML，不執行它」「04 ／ 宣告清單，不混同實際資源」「07 ／ 只帶走精簡 metadata」，結尾還有「設定的關係圖，不是服務的實況。」說明裡有 CST、SCC、JSON Pointer、UTF-16 end-exclusive、outgoing records 等術語；還有一整段官方 Compose CLI 驗證過程（23 組案例、46 次 config），那是開發驗證紀錄，應該留在 `docs/validation/stw-8/`，不放在產品頁。狀態列「尚未預檢；來源只在目前頁面記憶體。」又重複了隱私聲明。
- **sql-ddl**：6 個步驟標題是標語，例如「02 ／ 每條連線，只代表已宣告的 FK」「04 ／ 檢查綁定，不把候選當證明」，結尾「宣告的地圖，不是資料庫的實況。」說明裡有 Lexer、dollar-tag、renderer 2M display units、foreignObject 等實作細節。
- **palette**：標題「03 ／ 給顏色一個工作」「04 ／ 帶走你選的，不多帶一點」「取色是起點，不是可讀性的保證。」；WCAG 說明列出 #767676 約 4.54222496 這種精確小數。

這三頁在支援範圍、結果不完整、匯出內容可能敏感這些事實上寫得很仔細。這些要保留，只是改寫成白話、收進收合區。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 三頁的步驟標題與結尾標題都改成名詞或「動詞＋受詞」
- [x] #2 收合區外的說明文字總量至少減少一半，每個區塊最多兩句
- [x] #3 compose 的 CLI 驗證過程移出產品頁，必要時在收合區留一行連結或來源說明
- [x] #4 worker、UTF-16 位移、parser、renderer 等實作細節不出現在收合區外；使用者需要知道的影響（上限、逾時、結果不完整）用白話保留
- [x] #5 支援範圍、不支援語法、匯出內容可能敏感等事實都還在頁面上
- [x] #6 三頁 TS 的動態字串都檢查過，符合規格
- [x] #7 子卡記下每頁改前、改後的說明字數；e2e 同步更新，pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
compose、sql-ddl、palette 文案整理：實作細節移到 docs/internals/；收合區外說明 compose 2043→70、sql-ddl 1681→61、palette 1924→86（總量都減半以上）；限制、逾時與敏感資訊警告保留在收合區。驗證：合併後在 main 跑 pnpm verify 通過（441 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
