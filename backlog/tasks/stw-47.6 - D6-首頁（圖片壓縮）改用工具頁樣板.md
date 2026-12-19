---
id: STW-47.6
title: D6 首頁（圖片壓縮）改用工具頁樣板
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T20:30:00Z'
labels:
  - design
dependencies:
  - STW-47.4
  - STW-45.2
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: medium
type: enhancement
ordinal: 35137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
首頁是最舊的一代版型，有插畫、英文標語、兩欄 workspace 和錯位。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 移除 intro-decoration、art-*、Georgia 字體和英文標語；使用 D4 樣板與 FilePicker
- [x] #2 設定欄改用 Field 元件；狀態標籤字級 ≥12px；第一個輸入在 1440×900 的 y ≤ 260px
- [x] #3 e2e 更新；pnpm verify 通過；附截圖
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
首頁圖片壓縮改用樣板：移除插畫、英文標語與 Georgia，改用 FilePicker（含拖放）與 Field；狀態標籤 12px 語意色；第一個輸入 1440 寬 240、390 寬 303；刪除 149 條舊規則；新增首頁樣板測試與截圖。限制：手機「開始處理」按鈕在第一屏外（六個設定欄位）。驗證：合併後在 main 跑 pnpm verify 通過（445 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
