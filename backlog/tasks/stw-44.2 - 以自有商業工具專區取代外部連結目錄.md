---
id: STW-44.2
title: 以自有商業工具專區取代外部連結目錄
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:17:00Z'
updated_date: '2026-12-19T19:48:00Z'
labels:
  - business-tools
dependencies:
  - STW-44.1
parent_task_id: STW-44
priority: high
type: enhancement
ordinal: 9137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
STW-43 在 tools/ecom/ 做了一個外部連結目錄，233 個連結全部點回 ecom.atmarketing.tw，還保留了原站的名稱和說明文字。本站跟原站沒有合作關係，使用者不希望連到對方網站，也不應該照用對方的文案。這個專區要改成只列出本站自己實作的商業工具，分類結構參照原站。

可以跟第一批實作工具一起上線，避免專區上線時是空的。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 移除外部連結目錄，以及從原站擷取的名稱和說明資料；站內不再有指向原站的連結
- [x] #2 側欄和手機選單有商業工具分類，分類頁只列本站已實作的工具，子分類參照研究結論
- [x] #3 舊網址 tools/ecom/ 有合理的處理（轉到新專區或改成新專區本身），不會變成 404
- [x] #4 README 和 e2e 測試同步更新，pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
移除連到原站的外部目錄與擷取資料，改成本站自己的商業工具專區 /biz/：側欄與手機選單列出全部商業工具與各分類頁，分類頁只列本站已實作的工具；/tools/ecom/ 以 Cloudflare _redirects 301 轉到 /biz/（e2e 驗證）；README 與 e2e 已更新，原站名稱只出現在研究文件。驗證：全部分支合併後在 main 跑 pnpm verify 通過（格式、lint、型別、單元測試、435 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
