---
id: STW-47.12
title: D11 清理舊樣式並加入防退化檢查
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T20:26:00Z'
labels:
  - design
dependencies:
  - STW-47.5
  - STW-47.6
  - STW-47.7
  - STW-47.8
  - STW-47.9
  - STW-47.10
  - STW-47.11
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: medium
type: enhancement
ordinal: 41137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
各批遷移後會留下大量不再使用的規則；沒有自動檢查，新頁面會再長出小字和低對比。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 style.css 拆成 token、base、元件、各工具少量覆寫；hex 色值只出現在 token 檔
- [ ] #2 刪除被共用元件取代的工具專屬規則，knip／build 沒有新警告
- [ ] #3 新增 Playwright 測試，在代表頁面（首頁、cron、bundle-diff、git-diff、compose、一個 biz 頁，1440 與 390）檢查：沒有小於 12px 的可見文字、沒有對比低於 4.5:1 的文字、沒有水平溢出；不新增相依套件
- [ ] #4 pnpm verify 通過
<!-- AC:END -->
