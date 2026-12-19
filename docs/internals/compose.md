# Compose 預檢的實作說明

2026-12-20 依 `docs/tool-page-copy.md` 整理工具頁文案時（STW-45.5），把原本寫在頁面上的實作細節移到這裡。使用者需要知道的影響（上限、逾時、結果不完整、匯出內容）仍寫在頁面的「支援範圍與限制」。

## 執行方式

- 按「檢查設定」才建立一個專用 module worker（`apps/web/src/compose.worker.ts`）；載入範例或編輯內容不會觸發解析。
- 每次檢查都是新的 worker。20 秒逾時、取消、編輯、重跑、清除、離開頁面或發生錯誤時都會終止 worker。
- worker 失敗時不會改在主執行緒解析（沒有 fallback），也不會顯示舊結果。回應以 revision、worker 身分、訊息 id、kind 和資料形狀檢查，過期或格式不符的回應一律忽略。
- 來源只存在頁面和 worker 的記憶體，不寫入 storage、query、hash 或分享網址。

## 解析範圍

- 規格參考固定在 compose-spec `914ec15d1fa498969c0df5c1d672306db3256089`（2026-09-17 schema 更新），只當版本參考，執行時不下載 schema，也不宣稱和官方 CLI 內嵌的規格完全相同。
- YAML 解析先建立 CST，再轉成有限的靜態模型。上限（`COMPOSE_LIMITS`，`packages/core/src/compose-parser.ts`）：每份 500K UTF-16 code units、CST／nodes 100K、depth 64、每個 collection 10K、token／scalar 65,536、name／key 256、services／networks／volumes 各 128、references 合計 4,000、diagnostics 500、graph work 100K、path 2,048（合計 1M units）。超過上限時清除整個模型，不截斷成功。
- 不支援 anchors、aliases、tags、directives、merge key 和多文件。
- 插值（`$VAR`、`${…}`，含預設值）一律保持未解析，不代空字串；`$$` 只視為跳脫。include、extends、多個 `-f` 合併和 `env_file` 不處理；`x-*` 明示略過，其他不支援的設定標為 partial。
- 相依循環以 SCC（強連通元件）偵測：只有 profile 條件的 SCC 不代表每種 activation 都失敗；較大的條件 SCC 裡若含無條件子循環，仍回報具體錯誤。condition、required、restart 無法解析時不猜預設值。
- implicit default network 只由 service 的 `networks` 不存在或為空 collection 推導；`networks: null` 是錯誤；`network_mode` 或繼承來源未知時不猜 attachment。宣告但沒被使用的 volume 不會產生掛載。

## 和官方 CLI 的比對

官方 Docker Compose v5.5.0 在隔離環境執行 23 組人工案例、46 次 `config`。primary 指令是 `config --format json --no-env-resolution --no-path-resolution`，secondary 另外加 `--no-interpolate`。在這個版本，secondary 會接受 primary 拒絕的 missing refs 和 cycles，所以它的 exit 0 不能當成一致性證明。完整結果與逐項差異見 [`docs/validation/stw-8/cli/README.md`](../validation/stw-8/cli/README.md)、`results.json` 和 `comparison.md`。產品不執行 CLI。

## 來源位置與畫面

- 來源位置是原始 UTF-16 end-exclusive 位移，行、欄從 1 起算；YAML path 用 JSON Pointer 跳脫，dynamic key 用 `@dynamic:index`，不複製插值內容。頁面上只顯示 path 和行、欄。
- 關聯圖和清單都用純文字節點產生，不渲染使用者的 HTML。

## 下載

- 「下載摘要」只呼叫公開的 `exportComposeSummary` 投影：狀態、規格參考、服務與資源 metadata、條件、引用、cycles、static codes、來源位置、限額與範圍。不含原始 YAML、image、environment、command、mount path 或任意值。這不是匿名化。
- `limit` 狀態沒有模型，不能下載；其他狀態保留不完整標記。Blob URL 在 1 秒後回收，編輯或離開頁面時也會回收；匯出失敗時不會改下載原始 report 或 YAML。
