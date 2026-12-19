---
id: STW-44.5
title: B3 數據分析與會員：32 個 CSV 分析工具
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
ordinal: 20137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究列為 B3 的工具，大多是貼上或上傳 CSV 後計算：RFM、同期群、轉換漏斗、A/B 檢定、歸因、回購週期、流失、GSC／GA4／Meta／Google Ads 報表整理等。資料只在瀏覽器處理。原站部分公式沒有公開（例如 RFM 分群門檻、CLV），要依業界公開方法自行設計，並在頁面寫明計算方式。清單見 tools.md 的 B3 段落。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 B3 的 32 個工具都能在本站使用，或在卡片筆記寫明併入、延後的理由
- [ ] #2 CSV 匯入有欄位對應、錯誤列提示和範例檔，資料不上傳
- [ ] #3 每個工具的名稱、說明和介面文字都是自己撰寫，遵循 AGENTS.md 的「介面文字」規則與 ux-writing skill，不照抄原站
- [ ] #4 計算或檢查邏輯有單元測試，涵蓋一般情況、邊界值和錯誤輸入
- [ ] #5 每個工具頁都有 e2e 測試：可以從商業工具專區進入、輸入範例後得到正確結果
- [ ] #6 有時效性的費率、法規或日期資料，都附上官方來源和查核日期
- [ ] #7 pnpm verify 通過
<!-- AC:END -->
