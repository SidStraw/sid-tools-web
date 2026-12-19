# SQL 關聯圖的實作說明

2026-12-20 依 `docs/tool-page-copy.md` 整理工具頁文案時（STW-45.5），把原本寫在頁面上的實作細節移到這裡。使用者需要知道的影響（上限、逾時、結果不完整、匯出內容）仍寫在頁面的「支援範圍與限制」。

## 執行方式

- 按「繪製關聯圖」才建立一個專用 module worker（`apps/web/src/sql-ddl.worker.ts`）；載入範例或編輯內容不會觸發解析。
- 每次解析都是新的 worker。20 秒逾時、取消、編輯、重跑、清除、離開頁面或發生錯誤時都會終止 worker；沒有主執行緒 parser fallback。過期或格式不符的回應一律忽略。
- 不連資料庫、不 fetch、不執行 DDL 或 migration，也不依名稱相似度推論關聯。來源不寫入 storage、query、hash 或分享網址。

## 解析範圍

- Lexer 辨識 doubled quotes、standard／`E''`／ASCII dollar-tag 字串和巢狀註解；未加引號的非 ASCII 名稱、`U&` 字串、意義不明的反斜線和未終止的字串會讓後續內容停止解析（invalid lexical remainder），不猜 `SET` 的影響。
- 上限（`SQL_DDL_LIMITS`，`packages/core/src/sql-ddl-lexer.ts`）：500,000 UTF-16 code units、tokens 50K、單一 token 4,096 units、註解 100K、巢狀深度 32、括號 32、statements 500、tables 100、每表 columns 200、總 columns 2,000、constraints 和 edges 各 1,000、work 200K、type tokens 128／4,096 units。超過上限時不保留截斷的成功模型。
- 欄位型別是有界的字面描述，不是 catalog 驗證過的型別。主鍵欄位顯示為 not-null，但原始 `NULL`／`NOT NULL` 位置仍保留。
- `resolved-local` 只代表來源和目標都明確寫出 schema、而且欄位存在；不證明目標唯一、型別相容或資料庫會接受。未限定名稱是 `local-candidate`，不猜 `public`、同 schema 或 `search_path`。省略 target list 時，只能由結構完整、明確限定的目標表主鍵推導，並保留主鍵來源。
- `ALTER`、`DROP`、`SET` 不執行，也不改動先前已接受的 CREATE TABLE 快照。

## 關聯圖

- 圖是 app 自己產生的原生 SVG（`apps/web/src/pages/sql-ddl-svg.ts`）：名稱和型別都是純文字節點，屬性固定、幾何只用數字；沒有外部圖形依賴、圖片、連結或 `foreignObject`。
- renderer 上限 2M display units／100K lines，超過時不提供截斷的 SVG，仍可查看資料表文件和摘要。控制字元和 lone surrogate 以明確的 Unicode escape 顯示，避免產生無效的 XML；原始來源和 JSON 摘要裡的名稱不變。
- 來源位置是原始 UTF-16 end-exclusive 位移，行、欄從 1 起算；頁面上只顯示行、欄。

## 下載

- SVG 含完整的已接受模型、所有欄位、主鍵、外鍵、綁定圖例和覆蓋狀態，固定字級；不含原始 DDL、預設值、字串、註解或來源片段。partial／invalid 可以匯出已保留的模型，但會標出結果不完整；`limit` 沒有模型，不能匯出。
- 資料表摘要只呼叫公開的 `exportSqlDdlSummary` 投影，保留 metadata 和位置，不是匿名化。Blob URL 在 1 秒後回收；匯出失敗時不會改下載原始 report 或 DDL。
