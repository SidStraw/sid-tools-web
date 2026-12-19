---
id: STW-47.9
title: D9 大量說明工具套用新樣板（A）：compose、sql-ddl、palette
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:48:00Z'
labels:
  - design
dependencies:
  - STW-47.4
  - STW-45.5
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: medium
type: enhancement
ordinal: 38137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
四層巢狀卡片、10px 文字、9 個範例按鈕、英文大寫小標。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 範例 4 個以上改用 SampleMenu；結果區最多一層容器；可見文字 ≥12px
- [ ] #2 palette 檔案輸入改用 FilePicker；compose 在 390×844 第一個輸入 y ≤ 320px
- [ ] #3 e2e 更新；pnpm verify 通過
<!-- AC:END -->
