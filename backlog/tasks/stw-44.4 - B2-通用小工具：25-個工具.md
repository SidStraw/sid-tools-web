---
id: STW-44.4
title: B2 通用小工具：25 個工具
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
ordinal: 19137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究列為 B2 的通用小工具：統編／身分證檢核、QR Code、WiFi QR、UTM、簡轉繁、SRT、HEIC 轉檔、去背、抽獎、電子簽名、OG 預覽、Schema 產生器、出貨標籤等，都可以純前端完成。image-compress 併入既有的批次圖片壓縮（STW-34），補上電商平台的圖片限制預設值。清單見 research/ecom-toolbox-review-2026-12-20/tools.md 的 B2 段落。需要額外套件（例如 HEIC 解碼、去背模型）時，先確認授權和 bundle 大小，並以 lazy load 載入。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 B2 的 25 個工具都能在本站使用，或在卡片筆記寫明併入、延後的理由
- [ ] #2 每個工具的名稱、說明和介面文字都是自己撰寫，遵循 AGENTS.md 的「介面文字」規則與 ux-writing skill，不照抄原站
- [ ] #3 計算或檢查邏輯有單元測試，涵蓋一般情況、邊界值和錯誤輸入
- [ ] #4 每個工具頁都有 e2e 測試：可以從商業工具專區進入、輸入範例後得到正確結果
- [ ] #5 有時效性的費率、法規或日期資料，都附上官方來源和查核日期
- [ ] #6 pnpm verify 通過
<!-- AC:END -->
