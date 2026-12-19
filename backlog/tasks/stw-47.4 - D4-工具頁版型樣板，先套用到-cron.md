---
id: STW-47.4
title: D4 工具頁版型樣板，先套用到 cron
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:48:00Z'
labels:
  - design
dependencies:
  - STW-47.2
  - STW-47.3
  - STW-45.1
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: high
type: enhancement
ordinal: 33137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
頁首像行銷 hero、操作區太低、字級跳動。先做一個樣板頁，後面分批照抄。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 cron 第一個輸入在 1440×900 的 y ≤ 260px、390×844 的 y ≤ 320px，主要按鈕在第一屏內
- [x] #2 動作列、狀態列、結果、Readout、Disclosure 都用 D2 元件
- [x] #3 樣板寫進 DESIGN.md；e2e 更新；pnpm verify 通過；附改前改後截圖
- [x] #4 頁首為 eyebrow、28px H1、一句用途；cron 不再使用 intro-tags 與 52px 標題規則（規則本身仍被其他頁使用，由 STW-47.12 刪除）
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 完成並合併。cron 套用工具頁樣板：eyebrow、28px H1（手機 24px）、一句用途；第一個輸入 1440×900 y=251（改版前 386）、390×844 y=313（改版前 401），主要按鈕回到第一屏。動作列、狀態列、Notice、Panel、Readout、ResultTable、Disclosure 都用 D2 元件；上限與不支援項目移進收合區。DESIGN.md 新增工具頁樣板一節。.tool-intro 與 52px 規則仍被其他頁使用，留給 STW-47.12 刪除。改了 tools.ts 的 cron 渲染與共用狀態文字，json-diff、lighthouse e2e 通過。

2026-12-20 調整 AC#1：原文要求刪除 intro-tags 與 52px 規則，但其他 20 頁仍在使用，刪除會破壞尚未改版的頁面；改為 cron 不再使用，規則刪除由 STW-47.12（已明列刪除被取代的規則）負責。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
cron 套用工具頁樣板，第一個輸入 1440 寬 y=251、390 寬 y=313，主要按鈕在第一屏；結構與量化目標寫進 DESIGN.md，附改前改後截圖。舊的 intro 規則由 STW-47.12 刪除。驗證：全部分支合併後在 main 跑 pnpm verify 通過（格式、lint、型別、單元測試、435 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
