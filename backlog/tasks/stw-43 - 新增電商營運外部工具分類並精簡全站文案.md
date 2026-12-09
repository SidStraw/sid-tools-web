---
id: STW-43
title: 新增電商營運外部工具分類並精簡全站文案
status: Done
assignee: []
created_date: '2026-12-09T12:05:00Z'
updated_date: '2026-12-09T12:12:00Z'
labels: []
dependencies: []
references:
  - https://ecom.atmarketing.tw/
priority: medium
type: enhancement
ordinal: 6137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
將 ecom.atmarketing.tw 的 233 個工具收錄為獨立大分類（外部連結目錄，保留原站 9 個子分類），並參考該站「工具名＋一句問題導向說明」的文案方向，移除全站工具介紹中的口號式 eyebrow、修辭式標題與重複免責語。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 側欄新增「電商營運」分類，連到 tools/ecom/ 目錄頁
- [x] #2 目錄頁靜態列出 233 個外部工具，依原站 9 個子分類分組，可依分類與關鍵字篩選，連結於新分頁開啟並標示來源
- [x] #3 各工具介紹改為工具名標題＋一句用途說明，移除重複口號與贅詞，meta description 同步精簡
- [x] #4 相關 e2e 與 README 更新，pnpm verify 通過
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. 擷取原站工具資料（id/名稱/slug/tagline/分類）存為 apps/web/src/ecom-catalog.ts。2. routes 新增 ecom 分類與 ecom-catalog 路由，SSG 靜態渲染目錄。3. 改寫各頁 tool-intro 與 routes description、footer。4. 更新測試、README，跑 pnpm verify。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
資料來源：原站首頁 SSR HTML 的 233 張工具卡（登入使用連結），名稱／tagline 取自工具 registry chunk，分類取自首頁篩選對照表（未對照者依原站預設歸數據分析）。目錄由 SSG 靜態輸出，無 JS 仍可瀏覽；篩選列只在 JS 掛載後顯示。驗證：pnpm verify exit 0（155 e2e passed，含新 tests/e2e/ecom.spec.ts），桌機 1440 與手機 390 截圖檢查版面。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
新增「電商營運」側欄分類與 tools/ecom/ 目錄頁，收錄 ecom.atmarketing.tw 的 233 個工具（9 類、搜尋、外部新分頁開啟）。參考原站「工具名＋一句問題導向說明」文案方向，22 個工具介紹改為分類 eyebrow＋工具名 H1＋一句用途，移除口號、修辭標題與重複免責語；route title／description 與 footer 同步精簡。風險：原站增減工具時需重新擷取 apps/web/src/ecom-data.ts。
<!-- SECTION:FINAL_SUMMARY:END -->
