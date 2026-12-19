---
id: STW-47.8
title: D8 中等說明量工具套用新樣板：env-check、semver、git-diff、sitemap、explain、selectors
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:48:00Z'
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
- [ ] #1 統計改用 Readout、提示改用 Notice、選取清單沒有第二層帶框卡片
- [ ] #2 git-diff 每個 hunk 的動作收斂成勾選加展開；符合 D4 量化目標
- [ ] #3 e2e 更新；pnpm verify 通過
<!-- AC:END -->
