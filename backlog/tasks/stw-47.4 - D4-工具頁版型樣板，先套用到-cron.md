---
id: STW-47.4
title: D4 工具頁版型樣板，先套用到 cron
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:08:00Z'
labels:
  - design
dependencies:
  - STW-47.2
  - STW-47.3
  - STW-45.1
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: high
type: enhancement
ordinal: 33137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
頁首像行銷 hero、操作區太低、字級跳動。先做一個樣板頁，後面分批照抄。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 頁首為 eyebrow、28px H1、一句用途；移除 intro-tags 與 52px 標題規則
- [ ] #2 cron 第一個輸入在 1440×900 的 y ≤ 260px、390×844 的 y ≤ 320px，主要按鈕在第一屏內
- [ ] #3 動作列、狀態列、結果、Readout、Disclosure 都用 D2 元件
- [ ] #4 樣板寫進 DESIGN.md；e2e 更新；pnpm verify 通過；附改前改後截圖
<!-- AC:END -->
