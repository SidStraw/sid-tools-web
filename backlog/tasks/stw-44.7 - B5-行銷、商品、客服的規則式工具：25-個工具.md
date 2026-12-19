---
id: STW-44.7
title: B5 行銷、商品、客服的規則式工具：25 個工具
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:46:00Z'
updated_date: '2026-12-19T19:48:00Z'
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
- [x] #1 B5 的 25 個工具都能在本站使用，或在卡片筆記寫明併入、延後的理由
- [x] #2 評分或檢查類工具在頁面上列出規則與依據，使用者可以核對每一項結果
- [x] #3 每個工具的名稱、說明和介面文字都是自己撰寫，遵循 AGENTS.md 的「介面文字」規則與 ux-writing skill，不照抄原站
- [x] #4 計算或檢查邏輯有單元測試，涵蓋一般情況、邊界值和錯誤輸入
- [x] #5 每個工具頁都有 e2e 測試：可以從商業工具專區進入、輸入範例後得到正確結果
- [x] #6 有時效性的費率、法規或日期資料，都附上官方來源和查核日期
- [x] #7 pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 子代理完成並合併。25 個原站工具做成 24 個（mgm-cockpit 與 mgm-tracker 合併為 referral-funnel）：ad-budget-split、ad-fatigue、ad-landing-match、audience-list-check、brand-archetype、bundle-pricing、chat-ad-staffing、chat-ad-copy-check、ad-wording-check、tracking-inventory、product-schema、search-terms-review、reorder-point、kol-deal、campaign-countdown、listing-check、menu-matrix、product-stage、promo-calendar、promo-compare、tier-discount、title-score、workflow-checklist。評分與檢查結果都用表格列出規則、得分與理由。法規字詞依藥事法、食安法、健康食品管理法、化粧品衛生安全管理法、公平交易法、菸酒管理法逐條標示並聲明不是法律意見；Cookie 盤點依個資法與 GDPR／ePrivacy；檔期日曆涵蓋 2026–2027（2028 辦公日曆未公告）。查不到的平台規格讓使用者輸入。合併後 product-schema 的 JSON-LD 改為可複製下載的程式碼區塊（c56c567）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
B5 規則式工具 24 個上線（兩個原站工具合併），每項評分與檢查都列出規則與理由，法規字詞附條文與官方來源並聲明不是法律意見。驗證：全部分支合併後在 main 跑 pnpm verify 通過（格式、lint、型別、單元測試、435 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
