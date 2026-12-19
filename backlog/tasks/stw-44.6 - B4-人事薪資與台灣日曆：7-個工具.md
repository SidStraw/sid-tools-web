---
id: STW-44.6
title: B4 人事薪資與台灣日曆：7 個工具
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T18:46:00Z'
updated_date: '2026-12-19T18:58:00Z'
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
- [ ] #1 B4 的 7 個工具都能在本站使用，或在卡片筆記寫明延後的理由
- [ ] #2 在地資料集中在單一模組，每筆資料都有來源網址、適用期間和查核日期，超過適用期間時頁面會提示
- [ ] #3 每個工具的名稱、說明和介面文字都是自己撰寫，遵循 AGENTS.md 的「介面文字」規則與 ux-writing skill，不照抄原站
- [ ] #4 計算或檢查邏輯有單元測試，涵蓋一般情況、邊界值和錯誤輸入
- [ ] #5 每個工具頁都有 e2e 測試：可以從商業工具專區進入、輸入範例後得到正確結果
- [ ] #6 有時效性的費率、法規或日期資料，都附上官方來源和查核日期
- [ ] #7 pnpm verify 通過
<!-- AC:END -->
