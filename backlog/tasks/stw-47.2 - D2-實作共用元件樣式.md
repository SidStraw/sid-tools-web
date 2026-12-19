---
id: STW-47.2
title: D2 實作共用元件樣式
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:48:00Z'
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
- [x] #1 實作 Button、Field、Select、FilePicker、SampleMenu、Disclosure、StatusBar、Notice、Readout、ResultTable、Panel、Chip
- [x] #2 每個互動元件有 default、hover、:focus-visible、active、disabled；適用時有 loading 和 error
- [x] #3 Disclosure 與 STW-45.1 的「支援範圍與限制」收合區是同一個元件
- [x] #4 元件只用 D1 token；DESIGN.md 的 Components 一節更新
- [x] #5 有測試驗證元件的鍵盤操作和焦點樣式；pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 完成並合併。apps/web/src/components.css（12 個 ui- 元件加 ui-actions）與 components.ts（範例選單 Esc、檔案拖放、檔名與移除）。各互動元件有 hover、:focus-visible、active、disabled，按鈕 loading 不變寬，欄位有 aria-invalid 錯誤樣式；單元測試禁止 components.css 出現 hex／rgb。tests/e2e/components.spec.ts（5 個測試）驗證 Tab 順序、焦點框、狀態色等於 token、鍵盤操作、拖放、Disclosure、文字 ≥12px 與對比 ≥4.5:1。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
新增 12 個共用元件（components.css／components.ts），完整互動狀態，只用 token；components.spec.ts 驗證鍵盤操作、焦點框、狀態色、文字大小與對比。驗證：全部分支合併後在 main 跑 pnpm verify 通過（格式、lint、型別、單元測試、435 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
