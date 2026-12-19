---
id: STW-45.6
title: 整理大量說明工具頁文案（B）：openapi、openapi-fixture、sdl
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:26:00Z'
updated_date: '2026-12-19T20:25:00Z'
labels:
  - copy
  - ux-writing
dependencies:
  - STW-45.1
parent_task_id: STW-45
priority: medium
type: enhancement
ordinal: 16137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
這三頁是 API 合約相關工具，說明量大、術語多，而且常用「X，不是 Y」句型反覆聲明限制（2026-12-20 盤點，help＋tool-guide 字數）：openapi-fixture 1,966 字、openapi 978 字、sdl 731 字。openapi.ts 還有 104 行中文動態字串，是全站最多的。

- **openapi**：導言「這次改動會不會打壞 client？」；標題「02 ／ 先看覆蓋狀態，再看數量」「04 ／ 只帶走縮減後的審查摘要」「靜態差異，是審查起點，不是上線許可。」；狀態列「按比較才建立獨立 worker，最多等待 20 秒。」講的是實作細節。
- **openapi-fixture**：導言「需要可重現的測試資料？」；標題「05 ／ 帶走內容，或只帶走來歷」「可重現的測試起點，不是真實服務的替身。」；說明裡有 token depth、ref hops、instance pointer、provenance 等術語，還寫了「本工具政策，不是 OAS 規範優先序」這種內部判斷；是全站唯一用「您」的頁面。
- **sdl**：導言「改 schema 會不會影響既有查詢？」；標題「02 ／ 分類，不省略不確定性」「03 ／ 從變更，走回實際定義」「用靜態證據，開始下一步審查。」；說明裡有 `exportSdlComparison()` 等程式內部名稱。

breaking／dangerous 的分類規則、unknown 的意思、匯出內容可能敏感等，是使用者判斷結果時需要的資訊，要保留。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 三頁的導言都改成一句陳述句，說明工具的用途
- [x] #2 三頁的步驟標題與結尾標題都改成名詞或「動詞＋受詞」
- [x] #3 收合區外的說明文字總量至少減少一半，每個區塊最多兩句；狀態列不出現 worker 等實作名詞
- [x] #4 程式內部名稱（函式名、helper、parser 細節）不出現在畫面上；分類規則、unknown 的意思、匯出內容可能敏感等事實用白話保留
- [x] #5 openapi-fixture 的人稱改成「你」
- [x] #6 三頁 TS 的動態字串都檢查過，符合規格
- [x] #7 子卡記下每頁改前、改後的說明字數；e2e 同步更新，pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
openapi、openapi-fixture、sdl 文案整理：收合區外說明 974→127、1369→230、1014→129；「您」改「你」；內部術語移除；限制與敏感資料警告移到收合區，分類規則移到結果區收合區。sdl route 說明改用「不相容、有風險」（7685948）。驗證：合併後在 main 跑 pnpm verify 通過（441 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
