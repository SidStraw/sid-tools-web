---
id: STW-44.8
title: AI-0 自帶 API key 的 AI 共用模組與試點工具
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:46:00Z'
updated_date: '2026-12-19T19:28:00Z'
labels:
  - business-tools
dependencies: []
parent_task_id: STW-44
priority: high
type: feature
ordinal: 23137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
使用者 2026-12-20 決定：不做後端、不做登入或訂閱，參考 antfu/pulls.review，讓使用者自帶 API key，由瀏覽器直接呼叫 OpenAI、OpenAI 相容 API（可自訂 base URL）、Anthropic Claude 或 Google Gemini。原站有 140 個工具的核心是 AI 生成，另有 51 個工具有 AI 附加建議，都要靠這個模組。研究的風險整理見 research/ecom-toolbox-review-2026-12-20/README.md「本站的 AI 做法」。CSP 目前的 connect-src 不允許這些 API 網域，要一起調整。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 設定介面可以選擇四種供應商、輸入金鑰和 base URL，並從供應商的 /models 取得模型清單讓使用者選擇；只呼叫目前選定的供應商
- [x] #2 金鑰只存在使用者的瀏覽器，可以選擇只存在目前分頁，也可以一鍵清除；介面清楚說明金鑰存放位置和費用由使用者負擔
- [x] #3 送出前讓使用者看到要送給模型的完整內容；支援串流輸出、取消，以及金鑰錯誤、額度不足、CORS 被擋等錯誤的白話提示
- [x] #4 至少 3 個試點 AI 工具上線（例如商品文案、客服回覆、評價回覆），沒有設定金鑰時提示如何設定
- [x] #5 供應商呼叫邏輯有單元測試（以 mock fetch 驗證請求格式與錯誤處理），試點工具有 e2e 測試；pnpm verify 通過
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. packages/biz/src/ai/：供應商呼叫（OpenAI、OpenAI 相容、Anthropic、Gemini）的請求組裝、SSE 串流解析、模型清單與錯誤分類，fetch 可注入以便單元測試。
2. AI 工具規格 AiToolSpec：欄位＋buildPrompt(values) 產生 system/user 訊息；目錄 module 'ai'。
3. apps/web：設定面板（供應商、金鑰、base URL、模型、只存在此分頁或此瀏覽器、清除）、送出前預覽完整內容、串流輸出、取消、複製、白話錯誤。
4. CSP connect-src 允許 https: 與本機 http://localhost、127.0.0.1（OpenAI 相容 API 的 base URL 由使用者決定）。
5. 試點：商品文案、客服回覆、評價回覆三個工具。
6. 單元測試以 mock fetch 驗證請求格式、串流解析與錯誤；e2e 以 route 攔截模擬供應商回應。
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
完成自帶 API key 的 AI 模組：瀏覽器直接呼叫 OpenAI、OpenAI 相容 API、Anthropic、Gemini（串流、取消、白話錯誤），設定可選只存在此分頁或此瀏覽器並可清除，送出前可預覽完整內容；CSP connect-src 放寬為 https: 與本機。試點：商品文案、客服回覆、評價回覆。provider 單元測試以 mock fetch 驗證請求格式、SSE 解析與錯誤分類，e2e 以 page.route 驗證設定、串流、停止、錯誤與金鑰保存。驗證：合併後在 main 跑 pnpm verify 通過（格式、lint、型別、698 個單元測試、340 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
