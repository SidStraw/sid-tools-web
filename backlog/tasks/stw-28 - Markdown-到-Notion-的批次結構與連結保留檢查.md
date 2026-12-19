---
id: STW-28
title: Markdown 到 Notion 的批次結構與連結保留檢查
status: Needs Refinement
assignee: []
created_date: 2026-10-04 15:33
updated_date: '2026-12-19T19:09:00Z'
labels:
  - keyword-research
  - proposal
  - monorepo-expansion
  - delivery-web-integration
  - web-first
  - demand-reviewed-2026-10-14
  - validate-next
  - user-input-needed
dependencies: []
references:
  - >-
    https://github.com/SidStraw/keyword-pipeline-auto/blob/2fe7b09f59f721a02c558cbd6f73cc8f218ce007/logs/2026_08/27_050301.md
  - >-
    https://github.com/SidStraw/keyword-pipeline-auto/blob/2fe7b09f59f721a02c558cbd6f73cc8f218ce007/logs/2026_03/15_041152.md
  - https://www.notion.com/help/import-data-into-notion
documentation:
  - docs/product-direction.md
  - research/keyword-review-2026-10-04/README.md
  - research/keyword-review-2026-10-04/keyword-decisions.json
  - research/tool-portfolio-review-2026-10-14/demand-review.md
  - research/tool-portfolio-review-2026-10-14/demand-pruning.md
priority: medium
type: feature
ordinal: 5
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## 使用情境與發展空間

Notion 已支援匯入；可發展空間是批次文件間連結、附件與不支援 block 的損失檢查，而非再做普通上傳器。

## 交付形式與首版邊界

主要形式：web-integration。順序：Web 優先候選。

Web 先預覽文件樹與預計 block 映射，對照原生匯入結果；只保留證實額外省時的步驟。

## 延伸方向與相鄰題目

可延伸受控 API 匯入與可重試的移轉作業；與 Confluence 共用哪些解析能力留待驗證，不強行共用目標格式。

## 關鍵字來源與合併

代表原始詞：`markdown to notion blocks`; `markdown to notion api`; `markdown to notion converter`。

本題合併 7 個相關唯一詞，來自 9 份報告、28 筆紀錄。完整對照：research/keyword-review-2026-10-04/keyword-decisions.json（topic: notion-import）。平台／套件詞是相鄰需求線索，不表示首版支援每一種平台，也不依變體另開卡。

來源固定 commit：2fe7b09f59f721a02c558cbd6f73cc8f218ce007。來源 competition 可能把 API 錯誤記為 0，詞頻只是同一 pipeline 的取樣；不推論搜尋量、收入或實際使用者數。

## 細化時需確認

依 docs/product-direction.md 保留有發展空間的題目。先確認真實案例、既有替代方案與增量價值、首版格式／平台、交付成本；成熟工具可整合，不要求重造底層引擎。Medium／Low 表示目前的開發順序，Low 不代表低價值。需求、技術及付費意願尚未驗證。

目前只建立候選卡，不因 monorepo 預設框架、provider、workspace 切法或基礎設施；完成必要細化後再決定是否轉 To Do。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 以至少 3 個含相對連結、圖片與巢狀文件的樣本比較原生匯入。
- [ ] #2 逐項標示保留、降級與無法處理的 block，保留來源路徑對照。
- [ ] #3 API 匯入若啟用，須有目的地預覽、已匯入項目對照與避免重複建立的策略。
- [ ] #4 若沒有可證明的額外價值，交付停止或縮小範圍的結論，不以原生功能包裝冒充新能力。
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 2026-10-14 搜尋需求與競爭複查

決策：Medium / validate。優先序代表下一輪驗證資源，不是流量預測或實作承諾。

Medium 條件式保留來源對照與損失檢查；排除普通 Markdown uploader 定位。 官方確認多檔與 ZIP 原生匯入，同頁明示 anchors／非標準 Markdown 限制及部分匯入可能。限制是直接需求機制，但不是搜尋量。

提升／重新納入條件：原卡至少 3 個樣本比較原生匯入，找到可重現損失與省時；若原生足夠，就交付停止結論。

查詢與證據：research/tool-portfolio-review-2026-10-14/demand-pruning.md；總排序見 research/tool-portfolio-review-2026-10-14/demand-review.md。

限制：未取得可信月搜尋量、固定地區 SERP 或競品／AI 操作實測。產品自述不等同 AC 驗收；未找到需求不等同無需求。保留原始功能邊界與 AC，不實作、不勾選完成；archive 僅表示排除目前獨立投資。

## 2026-10-15 實作阻礙與本輪略過

最新要求已取代先前因市場需求而暫緩的決定；本輪略過僅因下列輸入／證據尚未建立或確認，不代表完成。

- 待補項目：尚未建立至少 3 個含相對連結、圖片與巢狀文件的樣本，以及在 Notion 原生匯入的對照證據；可用的授權測試環境也尚未確認。
- 驗收影響：AC1 明定樣本與原生匯入比較，沒有比較紀錄，無法如實支持 AC2 的損失分類或 AC4 的增量價值／縮小範圍結論。
- 解除方式：確認授權測試方式，準備至少 3 個樣本並記錄來源路徑、原生結果與損失；依證據交付功能或縮小／停止結論。API 匯入為選配，不要求先提供 API 憑證。

維持原狀態、描述與既有紀錄，所有 AC 維持未勾選；本輪不宣告完成。

## 2026-10-23 介入需求盤點

需要使用者介入的最小項目：提供或授權一個可做原生匯入測試的 Notion 測試頁／工作區，或依代理步驟回傳結果。至少 3 組樣本、文件樹及損失比較由代理準備，不需要使用者整理；API token 不是原生匯入驗收的前提。

本次只分類責任與下一步，不代表驗收完成、流量需求已證實或已授權遠端發佈；保留既有 AC 與狀態。

2026-12-20 本輪全卡處理：跳過。原因：這張卡的驗收需要使用者提供或決定的項目（見 2026-10-23 介入需求盤點），代理無法自行完成，也不能用自行產生的資料替代實際平台或安全決策。狀態維持 Needs Refinement，所有 AC 未勾選。
<!-- SECTION:NOTES:END -->
