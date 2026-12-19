---
id: STW-47.6
title: D6 首頁（圖片壓縮）改用工具頁樣板
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:48:00Z'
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
- [ ] #1 移除 intro-decoration、art-*、Georgia 字體和英文標語；使用 D4 樣板與 FilePicker
- [ ] #2 設定欄改用 Field 元件；狀態標籤字級 ≥12px；第一個輸入在 1440×900 的 y ≤ 260px
- [ ] #3 e2e 更新；pnpm verify 通過；附截圖
<!-- AC:END -->
