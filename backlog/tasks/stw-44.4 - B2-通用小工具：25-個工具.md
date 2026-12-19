---
id: STW-44.4
title: B2 通用小工具：25 個工具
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
ordinal: 19137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
研究列為 B2 的通用小工具：統編／身分證檢核、QR Code、WiFi QR、UTM、簡轉繁、SRT、HEIC 轉檔、去背、抽獎、電子簽名、OG 預覽、Schema 產生器、出貨標籤等，都可以純前端完成。image-compress 併入既有的批次圖片壓縮（STW-34），補上電商平台的圖片限制預設值。清單見 research/ecom-toolbox-review-2026-12-20/tools.md 的 B2 段落。需要額外套件（例如 HEIC 解碼、去背模型）時，先確認授權和 bundle 大小，並以 lazy load 載入。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 B2 的 25 個工具都能在本站使用，或在卡片筆記寫明併入、延後的理由
- [x] #2 每個工具的名稱、說明和介面文字都是自己撰寫，遵循 AGENTS.md 的「介面文字」規則與 ux-writing skill，不照抄原站
- [x] #3 計算或檢查邏輯有單元測試，涵蓋一般情況、邊界值和錯誤輸入
- [x] #4 每個工具頁都有 e2e 測試：可以從商業工具專區進入、輸入範例後得到正確結果
- [x] #5 有時效性的費率、法規或日期資料，都附上官方來源和查核日期
- [x] #6 pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 子代理完成並合併（merge bbf5949）。22 個原站工具做成 21 頁：robots-ai-check、ean13-barcode、signature-pad、heic-convert、image-metadata、launch-checklist、line-avatar、lucky-draw、social-cover（併入 og-image-maker）、og-preview、pii-mask、prompt-builder、qr-code、s2tw、schema-jsonld、shipping-label、srt-subtitle、tax-id-check、tax-id-test、id-number-check、utm-builder、wifi-qr。image-compress 由首頁既有批次圖片壓縮涵蓋；bg-remover 跳過（去背模型 40–170 MB 加 onnxruntime wasm，遠超 bundle 上限，CSP 也不允許從 CDN 載入）。新增套件：uqr 0.1.3（MIT）、opencc-js 1.4.2（MIT，詞庫 Apache-2.0，只在 s2tw 頁動態載入）、libheif-js 1.23.7（LGPL-3.0，未修改，獨立 wasm 在 worker 內載入）。風險：HEIC 解碼依賴 worker 不受 meta CSP 限制；之後若用 _headers 對所有回應加 CSP，要替 worker 開 wasm-unsafe-eval 例外。檢核碼以公開號碼驗證（統編含 2023 新規則）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
B2 通用小工具：22 個原站工具做成 21 頁（多數為自訂介面：QR Code、HEIC 轉檔、簽名、封面圖、抽獎、個資代號化等），image-compress 由首頁既有工具涵蓋，bg-remover 因模型體積與 CSP 跳過。新增套件 uqr、opencc-js、libheif-js（授權與大小記在筆記）。驗證：全部分支合併後在 main 跑 pnpm verify 通過（格式、lint、型別、單元測試、435 個 e2e、pnpm audit）。 風險：HEIC worker 依賴目前沒有 _headers CSP。
<!-- SECTION:FINAL_SUMMARY:END -->
