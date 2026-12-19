---
id: STW-47.2
title: D2 實作共用元件樣式
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:08:00Z'
labels:
  - design
dependencies:
  - STW-47.1
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: high
type: enhancement
ordinal: 31137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
各工具各有一套元件，本機報告工具的原生控制項沒有樣式；商業工具也需要同一套表單元件。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 實作 Button、Field、Select、FilePicker、SampleMenu、Disclosure、StatusBar、Notice、Readout、ResultTable、Panel、Chip
- [ ] #2 每個互動元件有 default、hover、:focus-visible、active、disabled；適用時有 loading 和 error
- [ ] #3 Disclosure 與 STW-45.1 的「支援範圍與限制」收合區是同一個元件
- [ ] #4 元件只用 D1 token；DESIGN.md 的 Components 一節更新
- [ ] #5 有測試驗證元件的鍵盤操作和焦點樣式；pnpm verify 通過
<!-- AC:END -->
