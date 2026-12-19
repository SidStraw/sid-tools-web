---
id: STW-47.8
title: D8 中等說明量工具套用新樣板：env-check、semver、git-diff、sitemap、explain、selectors
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T20:25:00Z'
labels:
  - design
dependencies:
  - STW-47.4
  - STW-45.4
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: medium
type: enhancement
ordinal: 37137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
這批各有計數卡、提示框和選取清單，是元件方言最多的中段。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 統計改用 Readout、提示改用 Notice、選取清單沒有第二層帶框卡片
- [x] #2 git-diff 每個 hunk 的動作收斂成勾選加展開；符合 D4 量化目標
- [x] #3 e2e 更新；pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
中等說明量 6 頁套用樣板：統計改 Readout、提示改 Notice、清單改 ResultTable 或分隔列（無第二層卡片）、git-diff hunk 只剩勾選與展開；第一個輸入 1440 寬 383–461→251、390 寬 393–515→290–313；刪除 277 條頁面專屬規則；48 張截圖。偏離：explain、selectors 只有 3 個範例仍用 SampleMenu，避免手機換行把輸入推到 y=387。驗證：合併後在 main 跑 pnpm verify 通過（441 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
