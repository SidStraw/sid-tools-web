---
id: STW-44.7
title: B5 行銷、商品、客服的規則式工具：25 個工具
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
ordinal: 22137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究列為 B5 的工具，核心是規則或公式：商品標題評分、上架規格檢查、庫存預警、KOL 報價、促銷檔期、階梯折扣、菜單工程、法規字詞檢查、Cookie 檢查、LINE 廣告欄位檢查等。原站有些工具用 AI 評分，本站改成公開、可核對的規則，並在頁面寫明評分依據。清單見 tools.md 的 B5 段落。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 B5 的 25 個工具都能在本站使用，或在卡片筆記寫明併入、延後的理由
- [ ] #2 評分或檢查類工具在頁面上列出規則與依據，使用者可以核對每一項結果
- [ ] #3 每個工具的名稱、說明和介面文字都是自己撰寫，遵循 AGENTS.md 的「介面文字」規則與 ux-writing skill，不照抄原站
- [ ] #4 計算或檢查邏輯有單元測試，涵蓋一般情況、邊界值和錯誤輸入
- [ ] #5 每個工具頁都有 e2e 測試：可以從商業工具專區進入、輸入範例後得到正確結果
- [ ] #6 有時效性的費率、法規或日期資料，都附上官方來源和查核日期
- [ ] #7 pnpm verify 通過
<!-- AC:END -->
