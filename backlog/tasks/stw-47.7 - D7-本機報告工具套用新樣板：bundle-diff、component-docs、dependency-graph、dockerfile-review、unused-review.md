---
id: STW-47.7
title: >-
  D7
  本機報告工具套用新樣板：bundle-diff、component-docs、dependency-graph、dockerfile-review、unused-review
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:48:00Z'
labels:
  - design
dependencies:
  - STW-47.4
  - STW-45.3
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: medium
type: enhancement
ordinal: 36137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
原生檔案輸入與下拉沒有樣式，看起來像未完成。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 檔案輸入改用 FilePicker、下拉改用 Select；手機上控制項 ≥44px 高
- [ ] #2 符合 D4 量化目標；移除只設 max-width 的工具專屬規則
- [ ] #3 e2e 更新；pnpm verify 通過
<!-- AC:END -->
