---
id: STW-47.10
title: D10 大量說明工具套用新樣板（B）：openapi、openapi-fixture、sdl
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T20:25:00Z'
labels:
  - design
dependencies:
  - STW-47.4
  - STW-45.6
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: medium
type: enhancement
ordinal: 39137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
同 D9。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 符合 D9 的標準；openapi-fixture 在 390×844 第一個輸入 y ≤ 320px
- [x] #2 e2e 更新；pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
openapi、openapi-fixture、sdl 套用樣板：範例改 SampleMenu、結果單一 ui-panel；第一個輸入 1440 寬 480–488→251、390 寬→313（openapi-fixture 702→313）；最小字級 10–11→12px；刪 173 條、增 55 條 token 規則；24 張截圖。驗證：合併後在 main 跑 pnpm verify 通過（441 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
