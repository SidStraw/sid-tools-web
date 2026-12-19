---
id: STW-47.5
title: D5 簡易工具套用新樣板：json-diff、lighthouse、mock-api
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T20:30:00Z'
labels:
  - design
dependencies:
  - STW-47.4
  - STW-45.2
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: medium
type: enhancement
ordinal: 34137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
風險最低的一批，用來確認樣板可以複製。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 三頁符合 D4 的量化目標，沒有工具專屬顏色或字級
- [x] #2 e2e 更新；pnpm verify 通過；附截圖
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
json-diff、lighthouse、mock-api 套用樣板：第一個輸入 1440 寬 251／251／240、390 寬 290／313／303；使用 Panel、Field、Select、Disclosure、StatusBar、Notice、Readout、ResultTable；新 CSS 只用 token；新增三頁樣板測試與截圖。json-diff、lighthouse 手機主要按鈕在第一屏外，屬 DESIGN.md 的長 textarea 例外。驗證：合併後在 main 跑 pnpm verify 通過（445 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
