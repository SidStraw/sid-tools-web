---
id: STW-47.11
title: D12 商業工具專區接上新 token 與元件
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T19:07:00Z'
updated_date: '2026-12-19T19:48:00Z'
labels:
  - design
dependencies:
  - STW-47.1
  - STW-47.2
documentation:
  - research/design-audit-2026-12-20/README.md
parent_task_id: STW-47
priority: high
type: enhancement
ordinal: 40137
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
biz.css 用 --biz-* 對應外殼 token，但 --muted 對比不足、--ink 沒有定義；後續 100 多個商業工具都用這份版面。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 --biz-* 直接引用 D1 token，沒有 fallback 色值生效
- [ ] #2 biz 的輸入、按鈕、結果、提示改用 D2 元件
- [ ] #3 /biz/ 目錄頁和至少一個試算工具頁附 1440、390 截圖，可見文字 ≥12px、對比 ≥4.5:1
- [ ] #4 pnpm verify 通過
<!-- AC:END -->
