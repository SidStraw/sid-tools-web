---
id: STW-45.1
title: 制定工具頁文案規格並整理共用外殼
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:26:00Z'
updated_date: '2026-12-19T19:48:00Z'
labels:
  - copy
  - ux-writing
dependencies: []
references:
  - apps/web/scripts/ssg.ts
  - apps/web/src/router.ts
  - apps/web/src/routes.ts
parent_task_id: STW-45
priority: medium
type: docs
ordinal: 11137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`AGENTS.md` 的「介面文字」規則只有原則，沒有本站專用的寫法。後面五張子卡會分別改 22 頁，如果沒有共用規格，每批會各寫各的，標題句型、狀態列和限制說明又會變得不一致。

外殼文字由 `scripts/ssg.ts` 產生，所有頁面共用，所以要先改：頁尾的「開發與營運的小工具」是標語；「開發工具免登入；電商工具連到原站。」會在 STW-44.2 完成後變成錯的；頁首已經有「在你的裝置處理」，各頁卻又重複寫隱私聲明。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `docs/` 新增工具頁文案規格，內容包括：固定頁面結構；H1、區塊標題、按鈕、狀態列、錯誤訊息、限制說明的寫法；禁用的句型；每項附一組改前改後範例。`AGENTS.md` 的「介面文字」段落連到這份規格
- [x] #2 規格寫明 `ux-writing` skill 裡哪些規則不適用正體中文（每行字元數、sentence case、閱讀年級），以及要改用什麼替代規則
- [x] #3 頁尾刪掉標語；電商相關敘述配合 STW-44.2 的現況改寫或刪除；隱私聲明在外殼只出現一次
- [x] #4 有一個共用的「支援範圍與限制」收合區（HTML 結構與樣式），預設收合，可以用鍵盤展開，螢幕報讀器讀得到標題
- [x] #5 `router.ts` 的載入中、載入失敗訊息符合規格
- [x] #6 e2e 同步更新，pnpm verify 通過
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-20 由設計基礎子代理完成並合併（0e53901）。docs/tool-page-copy.md：固定頁面結構與 HTML 骨架、各元素寫法、禁用句型、改前改後範例；第 5 節列出 ux-writing 不適用中文的規則與替代規則；AGENTS.md 已連結。外殼：頁尾刪標語、隱私聲明只剩頁尾一句；router 載入失敗訊息依規格。收合區 HTML 定義在規格，樣式由 STW-47.2 的 .ui-disclosure 提供。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
完成工具頁文案規格（docs/tool-page-copy.md）並連結到 AGENTS.md；外殼頁尾刪標語、隱私聲明只出現一次；router 載入失敗訊息依規格；收合區結構與 STW-47.2 的 Disclosure 元件共用。驗證：全部分支合併後在 main 跑 pnpm verify 通過（格式、lint、型別、單元測試、435 個 e2e、pnpm audit）。
<!-- SECTION:FINAL_SUMMARY:END -->
