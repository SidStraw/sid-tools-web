---
id: STW-42
title: 工具導覽改為分類側欄與手機漢堡選單
status: Done
assignee:
  - '@codex'
created_date: '2026-11-04 14:05'
updated_date: '2026-11-04 14:33'
labels: []
dependencies: []
documentation:
  - docs/validation/stw-42/README.md
priority: medium
type: enhancement
ordinal: 5137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
22 個工具全部堆疊在頁首，佔用內容空間且不易找工具。使用者要求桌面固定左側、依工具類型分類，手機以漢堡選單展開。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 桌面有固定左側分類導覽，全部工具各出現一次並標示目前工具；內容不受選單擠壓或遮擋。
- [x] #2 手機預設收合選單，漢堡按鈕開啟抽屜；支援關閉按鈕、點遮罩、Escape、焦點管理及選取工具後收合。
- [x] #3 維持 SSG 連結、SPA 切換及延遲載入，停用 JavaScript 仍能操作分類選單。
- [x] #4 桌面、窄手機及方向切換驗證通過，完整 pnpm verify 通過。
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. 在共用 route metadata 定義分類並用單一 SSG 導覽產生分類群組。2. 把頁首改成固定側欄，手機使用原生 details 的無 JS fallback，加上 drawer 遮罩、焦點與鍵盤控制。3. 調整共用版面及既有手機導覽測試，驗證各視窗與 SPA／載入失敗／返回。4. 完整驗收後透過 CLI 結案並依既有授權推送部署。

5. 增加延遲 matchMedia change 的確定性回歸測試；重新完整驗收、推送及核對原生部署與 CI。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-11-04：完成共用 route 分類與單份 SSG 導覽，桌面固定 248px 側欄可獨立捲動；1100px 以下改為漢堡抽屜。實測焦點循環、背景 inert、Escape／遮罩／按鈕關閉、選取後收合、返回與 resize、失敗載入重試及無 JS fallback。22 工具在 1101／1280px 共 44 組版面通過；目視修正窄桌面裝飾圖遮住標題。最終 pnpm verify exit 0：963 單元整合、152 E2E、格式／lint／型別／build／audit PASS。使用者再次明確授權完成後直接部署，接著 push main 觸發 Cloudflare 原生 Git 整合並確認正式站。

遠端 macOS CI 41846142520：151/152 E2E 通過，相依圖手機切換測試失敗。根因為 setViewportSize 後 CSS 已顯示漢堡按鈕，但 matchMedia change 尚未同步 desktop 的 details.open；測試 helper 因舊 open 值略過開啟後，change 事件才將選單收合。修正按鈕先同步 breakpoint，延遲的相同 breakpoint 事件不再覆寫使用者操作；helper 以 modal 狀態判斷抽屜是否已開啟。

修正後完整 pnpm verify 再次 exit 0：963 單元整合、153 E2E、格式／lint／型別／build／audit PASS，0/15 task cache。新增確定性延遲 media change 測試，在修正前重現遮罩攔截點擊，修正後通過；同步前手機面板／遮罩不顯示、按鈕先同步模式、同模式延遲事件不覆寫操作，保留 CSS 隱藏前焦點。Linux 前一輪完整 CI 已 PASS。直接推送修正版並重新確認原生部署及最新 CI。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
完成五類固定側欄與手機漢堡抽屜，包含鍵盤／焦點、無 JS 導覽及快速尺寸切換競態修正。最終本機 963 單元整合、153 E2E 與全部檢查通過，依授權直接推送部署。
<!-- SECTION:FINAL_SUMMARY:END -->
