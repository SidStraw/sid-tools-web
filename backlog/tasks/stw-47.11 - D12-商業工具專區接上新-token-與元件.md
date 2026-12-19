---
id: STW-47.11
title: D12 商業工具專區接上新 token 與元件
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T20:20:00Z'
labels:
  - design
dependencies:
  - STW-47.1
  - STW-47.2
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: high
type: enhancement
ordinal: 40137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
biz.css 用 --biz-* 對應外殼 token，但 --muted 對比不足、--ink 沒有定義；後續 100 多個商業工具都用這份版面。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 --biz-* 直接引用 D1 token，沒有 fallback 色值生效
- [x] #2 biz 的輸入、按鈕、結果、提示改用 D2 元件
- [x] #3 /biz/ 目錄頁和至少一個試算工具頁附 1440、390 截圖，可見文字 ≥12px、對比 ≥4.5:1
- [x] #4 pnpm verify 通過
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. 改寫 biz.css：刪掉 --biz-* 別名與舊版面規則，只保留共用元件沒有的部分，全部用 D1 token。
2. render.ts 三個渲染器（renderTool、renderAiTool、renderIndex）改成工具頁樣板：ui-page-header、ui-panel、ui-field、ui-button、Readout、ResultTable、Notice、Disclosure。
3. page.ts／ai-page.ts 配合新結構（狀態 tone、AI 結果面板產生後才出現並移動焦點）。
4. 17 個自訂頁 HTML、TS 與 custom.css 改用同一套元件，檔案選擇改 FilePicker。
5. 共用文案依 docs/tool-page-copy.md 檢查（收合區標題、目錄導言、狀態列）。
6. e2e 只改選擇器字串，新增樣板、字級對比與 token 回歸測試；附 1440／390 改前改後截圖。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- biz.css 重寫：刪除 --biz-* 別名（原本 var(--ink, #1f2d28) 等 fallback 全部生效），79 個選擇器刪 63 個；新規則只補共用元件缺的部分（路徑 eyebrow、1280px 以上並排、單位後綴、勾選框、帶標籤的讀數與 tone 圖示、結果區塊標題、AI 設定收合面板、目錄卡片）。custom.css 82 個選擇器刪 25 個，其餘改用 token，連 Google 預覽與列印標籤的 hex 也換成 token。
- render.ts：表單工具、AI 工具、目錄／分類頁改用工具頁樣板；指標改 Readout（ui-readout-stat biz-metric），有 sources 時條件列顯示最新查核日；notes 改 Notice；表格改 ResultTable（數值欄自動靠右）；程式碼區塊 biz-pre；收合區改 ui-disclosure，標題依文案規格統一為「支援範圍與限制」（原「計算方式與限制」「使用前注意」「說明與限制」）。
- AI 工具：結果面板產生後才出現，完成時焦點移到結果標題、失敗回到「產生內容」；狀態列加 tone，複製結果另有 ai-copy-status。
- 17 個自訂頁改用同一套元件，檔案選擇改 FilePicker（拖放交給 components.ts，刪掉頁面自己的 drop 監聽避免重複處理）。
- 文案：目錄導言刪掉重複的隱私聲明；分類頁 H1 修正「通用工具工具」；空結果補下一步；AI 狀態列初始寫下一步。
- e2e：只改選擇器字串（.biz-limits→#biz-limits、.ai-preview→#ai-preview、收合區標題字串、taiwan field helper 限定 #biz-form，因為表格名稱和欄位同名）；新增樣板＋字級對比測試與 token-only 測試。
- 量測（1440／390，含 17 個自訂頁）：最小字級 12px，最低對比 5.04（停用按鈕 ink-3/sunken），改版前 11px／3.90（自訂頁最低 1.0）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
商業工具專區（render.ts 三個渲染器、ai-page、17 個自訂頁）改用工具頁樣板與 D2 共用元件；biz.css／custom.css 刪掉 --biz-* 別名與所有 hex，只補共用元件缺的部分（並排版面、單位後綴、勾選框、帶標籤讀數、目錄卡片、預覽與列印）。共用文案依 docs/tool-page-copy.md 調整（收合區標題統一、目錄導言去掉隱私聲明）。驗證：pnpm verify 通過（vitest 2057、e2e 437）；新增 e2e 檢查樣板、1440／390 字級 ≥12px 與對比 ≥4.5:1、biz CSS 只用 token。截圖在 research/design-audit-2026-12-20/after/biz-*-{1440,390}-{before,after}.png，實測最小字級 12px、最低對比 5.04（改版前 11px／3.90）。後續：DESIGN.md 可補 biz 專屬說明（1280px 並排、帶標籤的 Readout、AI 設定收合面板）。
<!-- SECTION:FINAL_SUMMARY:END -->
