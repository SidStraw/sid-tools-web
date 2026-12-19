---
id: STW-45.2
title: 整理簡易工具頁文案：cron、json-diff、lighthouse、images、mock-api
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T18:26:00Z'
updated_date: '2026-12-19T20:30:00Z'
labels:
  - copy
  - ux-writing
dependencies:
  - STW-45.1
references:
  - apps/web/src/tools.ts
  - apps/web/src/main.ts
parent_task_id: STW-45
priority: medium
type: enhancement
ordinal: 12137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
這五頁說明量最少，問題集中在修辭和填充文字（2026-12-20 盤點）：

- **問句或口號導言**：cron「下一次幾點跑？」、json-diff「API 回應哪裡變了？」、images「圖片太大傳不上去？」、mock-api「前端要測錯誤狀態？」、lighthouse「分數變了，先確認測試條件一樣。」
- **cron、json-diff、lighthouse**（共用 `tools.ts`）：面板 H2 跟 H1 重複；狀態列初始文字是「準備好後即可開始。」；「使用前先知道」最後一段是三頁一字不差的隱私聲明。
- **images**：說明區有英文 eyebrow「GOOD TO KNOW」和標語「小一點，也要清楚一點。」，但 KB／KiB 差異等說明本身有用。

要保留的事實：Lighthouse 分數受量測條件影響、cron 遇到夏令時間的行為、json-diff 的上限和忽略規則、images 的檔案數量與大小上限。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 五頁的導言都改成一句陳述句，說明工具的用途
- [x] #2 cron、json-diff、lighthouse 刪掉跟 H1 重複的 H2；狀態列初始文字改成下一步操作
- [x] #3 刪掉各頁重複的隱私段落；量測條件、夏令時間、上限等限制保留在「支援範圍與限制」收合區
- [x] #4 images 刪掉英文 eyebrow 和標語，KB／KiB、尺寸、格式說明保留並符合規格
- [x] #5 `tools.ts`、`main.ts`、`mock-api.ts` 的動態字串都檢查過，符合規格
- [x] #6 子卡記下每頁改前、改後的說明字數；e2e 同步更新，pnpm verify 通過
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
簡易工具文案整理（cron 已於 STW-47.4 完成）：json-diff、lighthouse、images、mock-api 導言改陳述句，刪除與 H1 重複的 H2、隱私標籤與段落、英文標語與編號；狀態列初始寫下一步、完成時說出結果；上限、版本、KB／KiB、EXIF、mock 範例不會匿名化等警告移到「支援範圍與限制」，影響結果正確性的提示以 Notice 留在結果。第一屏主區塊可見字數：images 650→334、json-diff 353→178、lighthouse 339→173、mock-api 425→265。e2e 只改 3 個斷言字串。route 說明移除重複隱私句（78d2e53）。驗證：合併後在 main 跑 pnpm verify 通過（445 個 e2e）。
<!-- SECTION:FINAL_SUMMARY:END -->
