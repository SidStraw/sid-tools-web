---
id: STW-47.1
title: D1 建立新版設計 token 並改寫 DESIGN.md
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
parent_task_id: STW-47
priority: high
type: enhancement
ordinal: 30137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
現行 5 個 token 對上 270 個 hex，沒有可以套用的基礎；之後所有卡片和商業工具都要從這裡取值。方向見報告「設計方向」。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 新增 token 檔（例如 apps/web/src/tokens.css），包含顏色、字級、間距、圓角、陰影、動態 token，命名可以直接加深色模式覆寫
- [ ] #2 決定字型方案（自架 Inter Variable 拉丁子集或純系統字型），符合同源 CSP，記錄在 DESIGN.md
- [ ] #3 附對比驗算表：所有文字與底色組合 ≥4.5:1（大字 ≥3:1），焦點框與輸入框框線 ≥3:1
- [ ] #4 DESIGN.md 和 .impeccable/design.json 改寫成新系統
- [ ] #5 只新增 token，不改現有頁面外觀；pnpm verify 通過
<!-- AC:END -->
