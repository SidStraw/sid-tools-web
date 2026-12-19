---
id: STW-47.12
title: D11 清理舊樣式並加入防退化檢查
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T20:47:00Z'
labels:
  - design
dependencies:
  - STW-47.5
  - STW-47.6
  - STW-47.7
  - STW-47.8
  - STW-47.9
  - STW-47.10
  - STW-47.11
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: medium
type: enhancement
ordinal: 41137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
各批遷移後會留下大量不再使用的規則；沒有自動檢查，新頁面會再長出小字和低對比。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 style.css 拆成 token、base、元件、各工具少量覆寫；hex 色值只出現在 token 檔
- [x] #2 刪除被共用元件取代的工具專屬規則，knip／build 沒有新警告
- [x] #3 新增 Playwright 測試，在代表頁面（首頁、cron、bundle-diff、git-diff、compose、一個 biz 頁，1440 與 390）檢查：沒有小於 12px 的可見文字、沒有對比低於 4.5:1 的文字、沒有水平溢出；不新增相依套件
- [x] #4 pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
style.css（2,768 行）拆成 base.css、navigation.css 與 pages/*.css 後刪除，由 router.ts 依原層疊順序靜態匯入；規則約 557→449 條，刪除全域 #cancel、fieldset > label、舊媒體查詢、.tool-intro、.intro-tags、52px 標題、.utility-*、.ecom-* 等。tokens.css 以外的 CSS 沒有 hex／rgb（單元測試把關；404.css 複製的 token 子集由測試保證與 tokens.css 一致，DESIGN.md 記為唯一例外）。新增 tests/e2e/design-floor.spec.ts：首頁、cron、bundle-diff、git-diff、compose、roas、qr-code 在 1440 與 390 執行結果後檢查最小字級 12px、最低對比 ≥4.5:1（實測最低 4.83）、無水平溢出。404 頁改用 token 與樣板。合併後另將自訂頁樣式改隨外殼載入，避免首次繪製無樣式（5a9bb1e）。驗證：全部合併後在 main 跑 pnpm verify 通過（2,070 個單元測試、459 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
