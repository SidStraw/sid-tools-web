---
id: STW-47.1
title: D1 建立新版設計 token 並改寫 DESIGN.md
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:48:00Z'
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
- [x] #1 新增 token 檔（例如 apps/web/src/tokens.css），包含顏色、字級、間距、圓角、陰影、動態 token，命名可以直接加深色模式覆寫
- [x] #2 決定字型方案（自架 Inter Variable 拉丁子集或純系統字型），符合同源 CSP，記錄在 DESIGN.md
- [x] #3 附對比驗算表：所有文字與底色組合 ≥4.5:1（大字 ≥3:1），焦點框與輸入框框線 ≥3:1
- [x] #4 DESIGN.md 和 .impeccable/design.json 改寫成新系統
- [x] #5 只新增 token，不改現有頁面外觀；pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 完成並合併（0e53901）。apps/web/src/tokens.css（顏色、字級、間距、圓角、陰影、動態、版面，語意命名）；字型採純系統字型堆疊（自架 Inter 子集會成為首屏最大資源且只改善拉丁字）。tests/design-tokens.test.ts 重算 53 組對比，全部以 4.5:1 為門檻通過；為過門檻調整 border-strong 為 #808a85、ink-3 為 #5f6a65，新增 hover 色。DESIGN.md 與 .impeccable/design.json 改寫為新系統。D1 單獨跑完整 e2e 通過，首頁與抽屜截圖與改版前逐 byte 相同。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
新增設計 token（tokens.css）、改用系統字型堆疊，53 組對比由單元測試驗算全部 ≥4.5:1，DESIGN.md 與 design.json 改寫為新系統，D1 本身不改頁面外觀。驗證：全部分支合併後在 main 跑 pnpm verify 通過（格式、lint、型別、單元測試、435 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
