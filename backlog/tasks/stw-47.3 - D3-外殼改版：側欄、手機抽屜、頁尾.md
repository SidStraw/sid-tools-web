---
id: STW-47.3
title: D3 外殼改版：側欄、手機抽屜、頁尾
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:08:00Z'
labels:
  - design
dependencies:
  - STW-47.1
  - STW-45.1
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: high
type: enhancement
ordinal: 32137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
側欄分組標題對比 3.9:1、目前頁面用單邊色條、頁尾 9–10px 且 2.5:1；外殼出現在每一頁。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 側欄與抽屜改用新 token；目前頁面用淡色底加粗，沒有左側色條
- [ ] #2 頁尾一行、字級 ≥12px、對比 ≥4.5:1，文案依 STW-45.1
- [ ] #3 theme-color 改成頁面底色，加上 color-scheme: light
- [ ] #4 保留抽屜鍵盤行為與相關 e2e；附 1440、1100、390 截圖；pnpm verify 通過
<!-- AC:END -->
