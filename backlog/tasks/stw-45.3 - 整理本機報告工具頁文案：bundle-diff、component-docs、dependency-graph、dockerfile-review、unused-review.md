---
id: STW-45.3
title: >-
  整理本機報告工具頁文案：bundle-diff、component-docs、dependency-graph、dockerfile-review、unused-review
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
ordinal: 13137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
這五頁讀取 CLI 產生的本機報告，HTML 說明量不大，但導言幾乎都是問句或口號（2026-12-20 盤點）：bundle-diff「體積變大了？」、component-docs「文件跟元件對不上？」、dependency-graph「這個套件是誰引入的？」、unused-review「刪除前先確認。」

導言標籤只寫「本機報告」「資料不上傳」，外殼已經講過；比較有用的是各工具特有的事實，例如 dockerfile-review「不建置映像」、unused-review「不自動刪檔」。結果區和解讀說明大多在各頁 TS 裡動態產生（component-docs 31 行、unused-review 27 行、dockerfile-review 19 行、bundle-diff 19 行、dependency-graph 17 行中文），也要一起檢查。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 五頁的導言都改成一句陳述句，說明工具的用途
- [x] #2 導言標籤只保留這個工具特有的事實，不重複外殼的隱私聲明
- [x] #3 「如何解讀」「支援範圍」等說明區塊符合規格；量測條件不同的提醒、歸因限制、誤判記錄等事實保留
- [x] #4 五頁 TS 的動態字串（狀態、錯誤、結果摘要、按鈕）都檢查過，符合規格
- [x] #5 子卡記下每頁改前、改後的說明字數；e2e 同步更新，pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
本機報告工具 5 頁文案依規格整理：導言改陳述句，隱私標籤與狀態列隱私句刪除，上限、歸因限制、CLI 只用於信任 repo 等警告移到「支援範圍與限制」，狀態與錯誤字串、按鈕依規格改寫。頁面直接可見的說明字數：bundle-diff 458→92、component-docs 491→90、dependency-graph 415→79、dockerfile-review 344→94、unused-review 404→94。route 說明同步移除重複隱私句並統一「基準」用詞（82f440f）。驗證：合併後在 main 跑 pnpm verify 通過（441 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
