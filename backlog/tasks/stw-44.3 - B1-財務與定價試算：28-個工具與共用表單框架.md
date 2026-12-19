---
id: STW-44.3
title: B1 財務與定價試算：28 個工具與共用表單框架
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T18:46:00Z'
updated_date: '2026-12-19T18:56:00Z'
labels:
  - business-tools
dependencies:
  - STW-44.2
parent_task_id: STW-44
priority: high
type: feature
ordinal: 18137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究（STW-44.1）把原站財務類工具中，核心是確定性計算的 28 個列為第一批，因為頁面公開的公式最完整。這批會跟 STW-44.2 的專區改版一起上線，避免專區空著。

100 多個商業工具大多是「填欄位→即時算出結果」，所以這批同時要做出共用的表單工具框架和 route 自動產生，讓後面幾批可以沿用，不必每個工具手寫頁面。工具清單和公開公式見 research/ecom-toolbox-review-2026-12-20/tools.md 的 B1 段落與 tools.json 的 rules 欄位；rules 只是參考，實作前要重讀原站頁面並查核官方來源。原站的 AI 附加建議這批不做，等 AI 共用模組完成後再補。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 B1 的 28 個工具都能在本站使用，或在卡片筆記寫明併入、延後的理由
- [ ] #2 有共用的表單工具框架：一個工具只要宣告欄位、計算函式和輸出，就能產生 SSG 頁面和即時計算，不必手寫 HTML 和 vite input
- [ ] #3 每個工具的名稱、說明和介面文字都是自己撰寫，遵循 AGENTS.md 的「介面文字」規則與 ux-writing skill，不照抄原站
- [ ] #4 計算或檢查邏輯有單元測試，涵蓋一般情況、邊界值和錯誤輸入
- [ ] #5 每個工具頁都有 e2e 測試：可以從商業工具專區進入、輸入範例後得到正確結果
- [ ] #6 有時效性的費率、法規或日期資料，都附上官方來源和查核日期
- [ ] #7 pnpm verify 通過
<!-- AC:END -->
