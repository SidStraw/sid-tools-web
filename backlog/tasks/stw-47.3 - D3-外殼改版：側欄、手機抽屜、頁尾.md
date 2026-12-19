---
id: STW-47.3
title: D3 外殼改版：側欄、手機抽屜、頁尾
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:48:00Z'
labels:
  - design
dependencies:
  - STW-47.1
  - STW-45.1
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: high
type: enhancement
ordinal: 32137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
側欄分組標題對比 3.9:1、目前頁面用單邊色條、頁尾 9–10px 且 2.5:1；外殼出現在每一頁。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 側欄與抽屜改用新 token；目前頁面用淡色底加粗，沒有左側色條
- [x] #2 頁尾一行、字級 ≥12px、對比 ≥4.5:1，文案依 STW-45.1
- [x] #3 theme-color 改成頁面底色，加上 color-scheme: light
- [x] #4 保留抽屜鍵盤行為與相關 e2e；附 1440、1100、390 截圖；pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 完成並合併。側欄與抽屜改用新 token，目前頁面用 accent-subtle 底加 600 字重、無左側色條；抽屜 @starting-style 滑入、reduced motion 直接出現；全站焦點框統一 2px focus 色。頁尾一行 12px、對比 5.28:1。theme-color #f7f8f7、color-scheme: light。原有抽屜 e2e 保留，新增外殼樣式測試；截圖在 research/design-audit-2026-12-20/after/。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
外殼改用新 token：側欄與抽屜、頁尾一行 12px、theme-color 與 color-scheme；保留抽屜鍵盤行為並新增外殼樣式測試，附 1440、1100、390 截圖。驗證：全部分支合併後在 main 跑 pnpm verify 通過（格式、lint、型別、單元測試、435 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
