---
id: STW-44.3
title: B1 財務與定價試算：28 個工具與共用表單框架
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:46:00Z'
updated_date: '2026-12-19T19:28:00Z'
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
- [x] #1 B1 的 28 個工具都能在本站使用，或在卡片筆記寫明併入、延後的理由
- [x] #2 有共用的表單工具框架：一個工具只要宣告欄位、計算函式和輸出，就能產生 SSG 頁面和即時計算，不必手寫 HTML 和 vite input
- [x] #3 每個工具的名稱、說明和介面文字都是自己撰寫，遵循 AGENTS.md 的「介面文字」規則與 ux-writing skill，不照抄原站
- [x] #4 計算或檢查邏輯有單元測試，涵蓋一般情況、邊界值和錯誤輸入
- [x] #5 每個工具頁都有 e2e 測試：可以從商業工具專區進入、輸入範例後得到正確結果
- [x] #6 有時效性的費率、法規或日期資料，都附上官方來源和查核日期
- [x] #7 pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 子代理在 worktree 完成並合併（merge 6f769df）。28 個工具都上線：roas、discount-profit（既有）與 shopee-fee、platform-compare、target-price、installment-fee、dynamic-pricing、subscription-pricing、coupon-roi、promo-stack、free-shipping-threshold、points-cost、line-oa-cost、ad-kpi-plan、kol-roi、ltv-cac、booth-pnl、hourly-rate、cashflow-forecast、pnl-statement、prepaid-sessions、business-tax、remit-match、landed-cost、cross-border-profit、shipping-compare、fulfillment-capacity、stock-planner。程式拆在 packages/biz/src/finance/（pricing、promo、growth、accounting、logistics）。沒有跳過或合併；簡化項目寫在各工具 limits（例如 coupon-roi 只做固定金額與百分比、line-oa-cost 只算 2026/11/1 新制、landed-cost 只算從價稅）。官方來源：蝦皮服務條款第 19 條、綠界費率、Shopify Pricing、LINE Biz-Solutions、勞動部最低工資、財政部稅務入口網、營業稅法、關務署、國貿署；查不到官方資料的費率（蝦皮分類手續費、酷澎、分期、跨境稅率與匯率、物流運費）做成可編輯欄位並標明是範例。共用表單框架已在 STW-44.2 階段完成（a9ca73f、4392652）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
B1 財務與定價試算 28 個工具全部上線（/biz/ 財務計算等分類），並建立共用表單工具框架：工具只要在 packages/biz 宣告欄位、計算函式與輸出，就會自動產生 route、SSG 預算結果與即時重算頁面。有時效性的費率附官方來源與查核日期，查不到的做成可編輯欄位。驗證：合併後在 main 跑 pnpm verify 通過（格式、lint、型別、698 個單元測試、340 個 e2e、pnpm audit）。 後續：原站的 AI 附加建議尚未接上（可用 AI 模組補）。
<!-- SECTION:FINAL_SUMMARY:END -->
