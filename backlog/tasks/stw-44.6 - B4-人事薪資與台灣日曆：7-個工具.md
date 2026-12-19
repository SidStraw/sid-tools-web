---
id: STW-44.6
title: B4 人事薪資與台灣日曆：7 個工具
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:46:00Z'
updated_date: '2026-12-19T19:28:00Z'
labels:
  - business-tools
dependencies:
  - STW-44.3
parent_task_id: STW-44
priority: medium
type: feature
ordinal: 21137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究列為 B4 的工具需要台灣在地資料：勞健保與勞退級距、加班費倍率、特休天數、排班的勞基法檢查、國定假日（出貨工作天、出貨時效）、統一發票中獎號碼。這些資料會變動，所以要集中管理、寫明資料版本與查核日期，過期時在頁面提示。統一發票對獎內建當期號碼並允許手動輸入，不做排程抓取。清單見 tools.md 的 B4 段落。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 B4 的 7 個工具都能在本站使用，或在卡片筆記寫明延後的理由
- [x] #2 在地資料集中在單一模組，每筆資料都有來源網址、適用期間和查核日期，超過適用期間時頁面會提示
- [x] #3 每個工具的名稱、說明和介面文字都是自己撰寫，遵循 AGENTS.md 的「介面文字」規則與 ux-writing skill，不照抄原站
- [x] #4 計算或檢查邏輯有單元測試，涵蓋一般情況、邊界值和錯誤輸入
- [x] #5 每個工具頁都有 e2e 測試：可以從商業工具專區進入、輸入範例後得到正確結果
- [x] #6 有時效性的費率、法規或日期資料，都附上官方來源和查核日期
- [x] #7 pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 子代理完成並合併（merge f371814）。7 個工具：payroll-insurance、overtime-pay、annual-leave、shift-check（改成檢查貼上的班表，不做自動排班；檢查勞基法第 30、32、34、35、36、39 條與每月延長工時 46 小時，未檢查項目寫在限制）、ship-date、ship-sla、invoice-lottery。在地資料集中在 packages/biz/src/taiwan/data.ts，每筆附官方來源、適用期間、查核日 2026-12-20：最低工資、勞保與就保費率及分級、職災費率、墊償基金、健保 2026、勞退分級、勞基法條文、人事總處 115/116 年辦公日曆、財政部 115 年 7–8 與 9–10 月發票中獎號碼。日期超出 2026-01-01～2027-12-31 時結果會提示。2027 健保分級表尚未公告：暫沿用 2026 並把最低級改為 30,900，標為暫估且可手動覆寫，公告後需更新 data.ts。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
B4 7 個台灣在地工具上線：勞健保與勞退、加班費、特休、排班勞基法檢查、出貨工作天、出貨時效、統一發票對獎。在地資料集中在 packages/biz/src/taiwan/data.ts，每筆有官方來源、適用期間與查核日期，超出期間會提示。驗證：合併後在 main 跑 pnpm verify 通過（格式、lint、型別、698 個單元測試、340 個 e2e、pnpm audit）。 風險：2027 健保分級表未公告，暫估值待公告後更新；發票號碼每期需人工更新。
<!-- SECTION:FINAL_SUMMARY:END -->
