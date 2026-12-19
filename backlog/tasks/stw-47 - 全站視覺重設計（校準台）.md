---
id: STW-47
title: 全站視覺重設計（校準台）
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:08:00Z'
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
- [ ] #1 所有子卡完成
- [ ] #2 全站可見文字 ≥12px、文字對比 ≥4.5:1、焦點框 ≥3:1，由防退化測試驗證
- [ ] #3 pnpm verify 通過
<!-- AC:END -->
