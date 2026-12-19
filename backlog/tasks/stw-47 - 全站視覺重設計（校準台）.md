---
id: STW-47
title: 全站視覺重設計（校準台）
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T20:47:00Z'
labels:
  - design
dependencies:
  - STW-46
documentation:
  - research/design-audit-2026-12-20/README.md
priority: high
type: enhancement
ordinal: 29137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
STW-46 盤點發現現行視覺沒有可以精修的系統：只有 5 個 CSS token 卻寫死 270 個 hex 色值、字級 26 種、三代版型並存；次要文字與焦點框對比不足；工具頁套用行銷頁語言，操作區被推到第一屏以下。使用者要求網站有現代感、不要冗詞贅字。依報告建議整站重設計視覺系統，保留資訊架構與功能，分批進行，每批跟 STW-45 對應子卡一起做。設計方向（North Star「校準台」、配色、字體、版面、元件）見 research/design-audit-2026-12-20/README.md「設計方向」。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 所有子卡完成
- [x] #2 全站可見文字 ≥12px、文字對比 ≥4.5:1、焦點框 ≥3:1，由防退化測試驗證
- [x] #3 pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
全站視覺重設計完成（子卡 47.1–47.12）：系統字型堆疊與語意 token、12 個共用元件、外殼改版、工具頁樣板套用到全部 22 個開發工具頁與商業工具專區；舊樣式拆分清理。所有工具頁第一個輸入在 1440 寬 y ≤ 260px、390 寬 y ≤ 320px；可見文字 ≥12px、文字對比 ≥4.5:1、焦點框 ≥3:1，由 design-floor.spec.ts、components.spec.ts 與 design-tokens.test.ts 持續把關。驗證：全部合併後在 main 跑 pnpm verify 通過（2,070 個單元測試、459 個 e2e、pnpm audit）。 待使用者確認：North Star「校準台」等質性描述為推斷；部分頁面手機主要按鈕在第一屏外（長輸入的例外）。
<!-- SECTION:FINAL_SUMMARY:END -->
