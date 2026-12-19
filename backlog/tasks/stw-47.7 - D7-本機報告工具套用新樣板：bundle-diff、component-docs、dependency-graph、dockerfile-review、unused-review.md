---
id: STW-47.7
title: >-
  D7
  本機報告工具套用新樣板：bundle-diff、component-docs、dependency-graph、dockerfile-review、unused-review
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T20:25:00Z'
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
- [x] #1 檔案輸入改用 FilePicker、下拉改用 Select；手機上控制項 ≥44px 高
- [x] #2 符合 D4 量化目標；移除只設 max-width 的工具專屬規則
- [x] #3 e2e 更新；pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
本機報告工具 5 頁套用樣板：7 個檔案輸入改用 FilePicker、7 個下拉改用 Select；第一個輸入 1440 寬 432→240（dependency-graph 251）、390 寬 477–521→303；手機控制項高度 20→44px；刪除 20 條只設 max-width 的規則；新增五頁樣板測試；40 張改前改後截圖。限制：bundle-diff 手機主要按鈕在第一屏外（兩個檔案框，卡片只要求第一個輸入）。驗證：合併後在 main 跑 pnpm verify 通過（441 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
