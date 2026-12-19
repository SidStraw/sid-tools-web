---
id: STW-47.9
title: D9 大量說明工具套用新樣板（A）：compose、sql-ddl、palette
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T20:25:00Z'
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
- [x] #1 範例 4 個以上改用 SampleMenu；結果區最多一層容器；可見文字 ≥12px
- [x] #2 palette 檔案輸入改用 FilePicker；compose 在 390×844 第一個輸入 y ≤ 320px
- [x] #3 e2e 更新；pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
compose、sql-ddl、palette 套用樣板：範例改 SampleMenu（palette 只有 2 個維持按鈕）、結果單一 ui-panel、移除裝飾小標、palette 改 FilePicker；第一個輸入 1440 寬 473–488→251、390 寬 492–652→313；最小字級 10→12px（含 SVG），無水平溢出；刪 187 條、增 106 條 token 規則；新增樣板量測測試。驗證：合併後在 main 跑 pnpm verify 通過（441 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
