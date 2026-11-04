---
id: STW-42
title: 工具導覽改為分類側欄與手機漢堡選單
status: Done
assignee:
  - '@codex'
created_date: '2026-11-04 14:05'
updated_date: '2026-11-04 14:17'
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
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-11-04：完成共用 route 分類與單份 SSG 導覽，桌面固定 248px 側欄可獨立捲動；1100px 以下改為漢堡抽屜。實測焦點循環、背景 inert、Escape／遮罩／按鈕關閉、選取後收合、返回與 resize、失敗載入重試及無 JS fallback。22 工具在 1101／1280px 共 44 組版面通過；目視修正窄桌面裝飾圖遮住標題。最終 pnpm verify exit 0：963 單元整合、152 E2E、格式／lint／型別／build／audit PASS。使用者再次明確授權完成後直接部署，接著 push main 觸發 Cloudflare 原生 Git 整合並確認正式站。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
將頂部平鋪工具列改為五類固定側欄與手機漢堡抽屜；保留 SSG、SPA、延遲載入及無 JS 導覽。完整本機驗收與桌面／手機實際互動通過，依使用者授權直接推送部署。
<!-- SECTION:FINAL_SUMMARY:END -->
