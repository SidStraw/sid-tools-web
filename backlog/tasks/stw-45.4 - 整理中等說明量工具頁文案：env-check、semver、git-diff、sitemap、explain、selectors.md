---
id: STW-45.4
title: 整理中等說明量工具頁文案：env-check、semver、git-diff、sitemap、explain、selectors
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
parent_task_id: STW-45
priority: medium
type: enhancement
ordinal: 14137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
這六頁有完整的步驟式版面，問題集中在標語式標題和偏技術的說明（2026-12-20 盤點）：

- **問句或口號導言**：env-check「少一個鍵，上線才發現就晚了。」、semver「範圍一改，哪些版本會被排除？」、git-diff「只分享需要討論的變更。」、explain「查詢為什麼慢？」、selectors「樣式沒套上，是沒命中還是權重不夠？」
- **標語式標題**：env-check「只留下需要處理的事」「空值，不等於少了一個鍵。」；semver「用你的版本集合驗證」「版本宣告，不是相容性保證。」；git-diff「03 ／ 確認後，再下載」「看見的差異，不等於改動意圖。」；sitemap「有列在 Sitemap，不代表已收錄。」；explain「計畫是觀察依據，不是最佳化成果。」；selectors「01 ／ 放進同一個問題裡」「03 ／ 用結構驗證你的直覺」「從局部證據，回到實際樣式問題。」
- **說明偏技術**：selectors（525 字，提到 parse5 repair、合成 body 當 :scope、UTF-16 offset）、explain（343 字）、sitemap（230 字，花大段解釋 UTF-8 bytes 跟 UTF-16 的差別）。上限多用「UTF-16 字碼單元」表示。
- **TS**：env-check 顯示／隱藏明文時，兩段提示各有 50 到 60 字。

這些「X，不是 Y」標題背後通常有真實的限制，例如列在 Sitemap 不代表已被收錄、命中不代表規則勝出。改寫時要把它們變成限制說明，不能整句刪掉。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 六頁的導言都改成一句陳述句，說明工具的用途
- [x] #2 列出的標語式標題都改成名詞或「動詞＋受詞」；原本標語背後的限制改寫成白話，放進「支援範圍與限制」收合區
- [x] #3 收合區外的說明，每個區塊最多兩句；上限在主畫面用使用者看得懂的單位，精確定義放在收合區
- [x] #4 秘密、螢幕分享、下載前檢查等安全提醒保留，而且每頁只講一次
- [x] #5 六頁 TS 的動態字串都檢查過，符合規格
- [x] #6 子卡記下每頁改前、改後的說明字數；e2e 同步更新，pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
中等說明量 6 頁文案整理：導言陳述句、標題改名詞，標語背後的限制改寫成白話收進收合區，秘密與分享提醒每頁一處，動態字串逐頁重寫。可見說明字數：env-check 1012→14、semver 413→67、git-diff 475→30、sitemap 524→29、explain 661→76、selectors 756→73。route 說明依建議改寫並移除隱私句。驗證：合併後在 main 跑 pnpm verify 通過（441 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
