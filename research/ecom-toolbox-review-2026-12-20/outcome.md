# 原站工具在本站的處理結論

資料日期：2026-12-20（Asia/Taipei）。本文整理研究 [README](README.md) 列出的原站（ecom.atmarketing.tw）267 個工具頁，說明每個工具在本站（商業工具專區，STW-44）的處理結論。資料來源是 `tools.json`、`packages/biz/src/catalog/*.ts` 與 STW-44.3～44.13 的實作筆記；本站的工具名稱與文案都是自己撰寫，這份文件只在研究資料夾內記錄對照，不會出現在站上。

## 統計摘要

| 結論 | 數量 | 說明 |
|---|---:|---|
| 已實作 | 234 | 本站有對應的獨立工具頁（含合併後的主工具） |
| 併入 | 15 | 功能併入本站另一個工具 |
| 既有工具涵蓋 | 4 | 由首頁既有工具或 AI 試點工具涵蓋 |
| 延後 | 5 | 需要後端或外部即時資料，研究時列為延後 |
| 不做 | 9 | 研究列為不做 5 個，加上實作時評估後跳過 4 個 |
| 合計 | 267 | 與 `tools.json` 筆數相同 |

讀表須知：

- 本站目前有 237 個工具目錄項目；其中 3 個（`product-copy`、`customer-reply`、`review-reply`）是 AI 試點，計入「既有工具涵蓋」，其餘 234 個各對應一個「已實作」的原站工具，沒有本站工具找不到原站來源。
- 筆記只寫出本站 id，大部分沒有逐一寫出「原站 path → 本站 id」。原站 path 與本站 id 相同的列，理由欄留空；不同的列，是用 `core_function` 與本站 title 做語意比對，並以「本站每個 id 恰好對應一個原站工具」排除重複，理由欄標註「依功能比對」。
- 合併的工具（筆記有明說的）：每組挑一個原站工具當「已實作」主工具，其餘列為「併入」；主工具的挑選是本文的整理方式，不是筆記的說法，理由欄有寫出對應的另一方。
- 「不做」包含研究階段列出的 5 個（`auto-billing-consent`、`crm`、`lap`、`lesson-coach-bot`、`workflow`），以及實作時評估後跳過的 4 個（`bg-remover`、`image-extract`、`diagram-maker`、`client-report`）。
- 原站 path 含 `/` 者（如 `crm/points`）是原站 `crm/` 底下的子頁。

## 對照表（依原站 path 排序）

| 原站 path | 原站名稱 | 結論 | 本站工具 | 理由 |
|---|---|---|---|---|
| `ab-analyzer` | A/B 測試結果解讀器 | 已實作 | `ab-test-result`（A/B 測試顯著性檢定） | 依功能比對（原站 path 與本站 id 不同） |
| `ab-planner` | A/B 測試規劃器 | 已實作 | `ab-test-sample-size`（A/B 測試樣本數規劃） | 依功能比對（原站 path 與本站 id 不同） |
| `ad-2026-checker` | Meta、Google 廣告自動化設定健檢 | 已實作 | `ad-automation-check`（廣告自動化設定檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `ad-budget` | 廣告預算分配器 | 已實作 | `ad-budget-split`（廣告預算分配） | 依功能比對（原站 path 與本站 id 不同） |
| `ad-calc` | 廣告 ROAS 計算器 | 已實作 | `roas`（廣告 ROAS 計算） | 依功能比對（原站 path 與本站 id 不同） |
| `ad-diagnoser` | FB/Meta 廣告健檢器 | 已實作 | `ad-metrics-diagnosis`（Meta 廣告數據診斷） | 依功能比對（原站 path 與本站 id 不同） |
| `ad-fatigue-check` | 廣告素材疲勞檢查 | 已實作 | `ad-fatigue`（廣告素材疲勞檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `ad-lp-match` | 廣告與落地頁訊息一致性檢查 | 已實作 | `ad-landing-match`（廣告與到達頁一致性檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `ad-post-harvester` | 廣告貼文成效回收器 | 已實作 | `ad-post-engagement`（廣告貼文互動成效分析） | 依功能比對（原站 path 與本站 id 不同） |
| `ai-answer-scorer` | AI 能見度記分簿 | 已實作 | `ai-visibility-score`（AI 回答品牌能見度記分） | 依功能比對（原站 path 與本站 id 不同） |
| `ai-crawler-check` | AI 爬蟲健檢器 | 已實作 | `robots-ai-check`（AI 爬蟲 robots.txt 檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `ai-delegation-audit` | AI 落點自評 | 已實作 | `ai-delegation-audit`（AI 工作分工檢視） |  |
| `ai-lifestyle-photoshoot` | AI Lifestyle 換景商攝 | 併入 | 併入 `product-scene-prompt`（商品情境圖提示詞） | 併入商品情境圖提示詞（STW-44.13）；依功能比對（原站 path 與本站 id 不同） |
| `ai-visibility-monitor` | AI 搜尋能見度監測器 | 已實作 | `ai-visibility-monitor`（AI 搜尋檢測題組） |  |
| `annual-leave-calc` | 特休天數計算機 | 已實作 | `annual-leave`（特休天數計算） | 依功能比對（原站 path 與本站 id 不同） |
| `attribution` | 廣告多管道歸因分析 | 已實作 | `attribution-models`（多通路歸因模型比較） | 依功能比對（原站 path 與本站 id 不同） |
| `audience-builder` | 廣告受眾建議師 | 已實作 | `ad-audience-plan`（廣告受眾規劃） | 與 persona-to-audience 合併為此工具（STW-44.10）；依功能比對（原站 path 與本站 id 不同） |
| `audience-expander` | 受眾名單健檢 | 已實作 | `audience-list-check`（廣告受眾名單檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `auto-billing-consent` | 自動續扣同意書 | 不做 | — | 原站自家 Pro 訂閱的自動扣款法遵頁（綁金流），不是工具；本站沒有訂閱制 |
| `barcode-ean13` | EAN-13 商品條碼產生器 | 已實作 | `ean13-barcode`（EAN-13 商品條碼） | 依功能比對（原站 path 與本站 id 不同） |
| `beauty-booking-sop` | 美業預約自動化 SOP | 已實作 | `beauty-booking-sop`（美業預約流程話術） |  |
| `bg-remover` | 商品圖去背神器 | 不做 | — | 去背模型約 40–170 MB 加 onnxruntime wasm，遠超 bundle 上限，CSP 也不允許從 CDN 載入（STW-44.4 跳過） |
| `brand-archetype` | 品牌原型診斷器 | 已實作 | `brand-archetype`（品牌原型測驗） |  |
| `brand-namer` | 品牌命名 AI 產生器 | 已實作 | `brand-name`（品牌命名發想） | 依功能比對（原站 path 與本站 id 不同） |
| `brand-profile` | 品牌調性設定器 | 併入 | 併入 `brand-tone-guide`（品牌調性守則） | 與 tov-designer 合併為品牌調性守則（STW-44.9）；原站的「登入存檔」功能本站不做（無帳號）；依功能比對（原站 path 與本站 id 不同） |
| `brand-story` | 品牌故事產生器 | 已實作 | `brand-story`（品牌故事產生） |  |
| `brand-voice-memory` | 品牌口吻記憶卡 | 已實作 | `brand-voice-extract`（品牌口吻萃取） | 依功能比對（原站 path 與本站 id 不同） |
| `bundle-builder` | 商品組合推薦器 | 已實作 | `bundle-pricing`（組合包定價試算） | 依功能比對（原站 path 與本站 id 不同） |
| `cart-rescue` | 棄單挽回話術產生器 | 已實作 | `cart-recovery-scripts`（棄單挽回話術） | 依功能比對（原站 path 與本站 id 不同） |
| `cashflow-forecast` | 現金流預測器 12 個月 | 已實作 | `cashflow-forecast`（12 個月現金流預測） |  |
| `chat-ad-inbox` | Chat Ad 聊天室接手規劃 | 已實作 | `chat-ad-staffing`（LINE 聊天廣告客服人力試算） | 依功能比對（原站 path 與本站 id 不同） |
| `chat-ad-script` | Chat Ad 對話腳本設計器 | 已實作 | `chat-ad-copy-check`（LINE 聊天廣告文案檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `checkout-flow-audit` | 結帳流程診斷 | 已實作 | `checkout-flow-audit`（結帳流程診斷） |  |
| `client-report` | 客戶報告產生器 | 不做 | — | 沒有 AI 角色，需要跨工具存檔與 PDF 輸出（STW-44.13 跳過） |
| `cobrand-evaluator` | 異業合作評估器 | 已實作 | `cobrand-review`（異業合作評估） | 依功能比對（原站 path 與本站 id 不同） |
| `competitor` | 競品監控雷達 | 已實作 | `competitor-compare`（競品價格與銷量比較） | 依功能比對（原站 path 與本站 id 不同） |
| `competitor-positioning` | 競品定位地圖 | 已實作 | `competitor-map`（競品定位分析） | 依功能比對（原站 path 與本站 id 不同） |
| `competitor-price-watch` | 競品價格爬蟲提醒 | 已實作 | `competitor-price-watch`（競品價格紀錄分析） |  |
| `complaint-cluster` | 客訴主題分群器 | 併入 | 併入 `complaint-triage`（客訴分流與分群） | 與 complaint-triage-ai 合併為客訴分流與分群（STW-44.11）；依功能比對（原站 path 與本站 id 不同） |
| `complaint-triage-ai` | 客訴 AI 分流 | 已實作 | `complaint-triage`（客訴分流與分群） | 與 complaint-cluster 合併為此工具（STW-44.11）；依功能比對（原站 path 與本站 id 不同） |
| `compliance` | 電商法規檢查器 | 已實作 | `ad-wording-check`（廣告違規字詞檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `compliance-cockpit` | 上架前合規檢核中心 | 已實作 | `compliance-check`（上架文字合規檢查） | 與 compliance-tw 合併為此工具（STW-44.11）；依功能比對（原站 path 與本站 id 不同） |
| `compliance-tw` | 台灣個資法/消保法檢核器 | 併入 | 併入 `compliance-check`（上架文字合規檢查） | 與 compliance-cockpit 合併（STW-44.11）；依筆記，法規類輸出第一行固定聲明不是法律意見；依功能比對（原站 path 與本站 id 不同） |
| `content-matrix` | 內容矩陣規劃 | 已實作 | `sales-content-matrix`（客型銷售內容矩陣） | 依功能比對（原站 path 與本站 id 不同） |
| `conversion-funnel` | 轉換漏斗瓶頸分析 | 已實作 | `conversion-funnel`（轉換漏斗瓶頸分析） |  |
| `cookie-audit` | Cookie 同意與追蹤碼盤點 | 已實作 | `tracking-inventory`（追蹤碼與 Cookie 盤點） | 依功能比對（原站 path 與本站 id 不同） |
| `copywriter` | AI 電商文案產生器 | 既有工具涵蓋 | `product-copy`（商品文案產生） | 由 AI 試點工具 product-copy 涵蓋（STW-44.8） |
| `coupon-roi` | 折扣券 ROI 計算器 | 已實作 | `coupon-roi`（折扣券回本試算） |  |
| `creative-score` | 廣告素材命中率診斷 | 已實作 | `ad-creative-review`（廣告素材評分） | 依功能比對（原站 path 與本站 id 不同） |
| `crisis-sop` | 電商危機急救 SOP 卡產生器 | 已實作 | `crisis-sop`（危機處理 SOP 卡） |  |
| `crm` | CRM 會員經營工具箱 | 不做 | — | 索引頁而非工具；索引裡的各工具已分別處理（見各自列） |
| `crm/aov` | 客單價提升建議器 | 已實作 | `aov-boost`（客單價提升建議） | 依功能比對（原站 path 與本站 id 不同） |
| `crm/birthday` | 會員生日行銷產生器 | 已實作 | `birthday-campaign`（會員生日月方案產生） | 依功能比對（原站 path 與本站 id 不同） |
| `crm/churn` | 會員流失預警器 | 已實作 | `churn-risk`（會員流失風險分級） | 依功能比對（原站 path 與本站 id 不同） |
| `crm/cohort` | 同期群分析器 | 已實作 | `cohort-retention`（同期群回購分析） | 依功能比對（原站 path 與本站 id 不同） |
| `crm/journey` | 客戶旅程地圖產生器 | 已實作 | `member-journey`（會員旅程規劃） | 與 golden-journey、line-welcome-journey 合併為此工具（STW-44.12）；依功能比對（原站 path 與本站 id 不同） |
| `crm/line-menu` | LINE 圖文選單設計器 | 已實作 | `line-rich-menu`（LINE 圖文選單規劃） | 依功能比對（原站 path 與本站 id 不同） |
| `crm/points` | 積分制度計算器 | 已實作 | `points-cost`（會員點數成本試算） | 依功能比對（原站 path 與本站 id 不同） |
| `crm/remarketing` | 再行銷訊息排程器 | 已實作 | `remarketing-schedule`（再行銷訊息排程） | 依功能比對（原站 path 與本站 id 不同） |
| `crm/repurchase` | 回購週期預測器 | 已實作 | `repurchase-cycle`（回購週期與推播時間） | 依功能比對（原站 path 與本站 id 不同） |
| `crm/repurchase-sim` | 回購率提升模擬器 | 已實作 | `repurchase-uplift`（回購率提升效益試算） | 依功能比對（原站 path 與本站 id 不同） |
| `crm/vip-offer` | VIP 專屬優惠產生器 | 已實作 | `vip-offer`（VIP 專屬優惠設計） | 依功能比對（原站 path 與本站 id 不同） |
| `cross-border` | 跨境電商成本試算 | 已實作 | `cross-border-profit`（跨境銷售利潤試算） | 依功能比對（原站 path 與本站 id 不同） |
| `cs-knowledge-base` | Q&A 客服腳本知識庫 | 已實作 | `cs-knowledge-base`（客服知識庫產生） |  |
| `cs-reply` | AI 客服回覆產生器 | 既有工具涵蓋 | `customer-reply`（客服回覆產生） | 由 AI 試點工具 customer-reply 涵蓋（STW-44.8） |
| `cs-sop` | 客服 SOP 情境產生器 | 已實作 | `cs-sop`（客服 SOP 產生） |  |
| `customer-roleplay` | 奧客演練模擬器 | 已實作 | `customer-roleplay`（客服情境演練） |  |
| `dashboard` | 多通路營收儀表板 | 已實作 | `channel-revenue`（多通路營收彙整） | 依功能比對（原站 path 與本站 id 不同） |
| `diagram-maker` | 一句話生圖解 | 不做 | — | 需要繪圖與 SVG／PNG 匯出的自訂介面，不是文字生成（STW-44.13 跳過） |
| `dynamic-pricing` | 動態定價計算 | 已實作 | `dynamic-pricing`（動態定價區間） |  |
| `e-signature` | 電子簽名產生器 | 已實作 | `signature-pad`（手寫簽名圖檔） | 依功能比對（原站 path 與本站 id 不同） |
| `edm-studio-workflow` | EDM 工作流設計 | 已實作 | `email-flow-design`（自動化訊息流程設計） | 與 marketing-message-exporter 合併為此工具（STW-44.10）；依功能比對（原站 path 與本站 id 不同） |
| `email-builder` | EDM 行銷信產生器 | 已實作 | `edm-copy`（行銷電子郵件產生） | 依功能比對（原站 path 與本站 id 不同） |
| `email-sequence` | EDM 三封序列產生器 | 已實作 | `edm-sequence`（電子郵件三封序列） | 依功能比對（原站 path 與本站 id 不同） |
| `event-booth-pnl` | 市集擺攤損益試算 | 已實作 | `booth-pnl`（市集擺攤損益試算） | 依功能比對（原站 path 與本站 id 不同） |
| `faq-builder` | FAQ 常見問答產生器 | 已實作 | `product-faq`（商品常見問答產生） | 依功能比對（原站 path 與本站 id 不同） |
| `faq-extractor` | FAQ 萃取器 | 已實作 | `faq-extractor`（FAQ 萃取） |  |
| `flash-sale-designer` | Flash Sale 倒數頁設計器 | 已實作 | `flash-sale-copy`（限時搶購頁文案） | 依功能比對（原站 path 與本站 id 不同） |
| `free-shipping-threshold` | 免運門檻試算 | 已實作 | `free-shipping-threshold`（免運門檻試算） |  |
| `fulfillment-capacity` | 大檔期出貨產能試算 | 已實作 | `fulfillment-capacity`（檔期出貨產能試算） |  |
| `ga4-event-plan` | GA4 事件追蹤規劃 | 已實作 | `ga4-event-plan`（GA4 事件追蹤規劃） |  |
| `ga4-traffic-analyzer` | GA4 流量診斷分析器 | 已實作 | `ga4-page-diagnosis`（GA4 頁面流量診斷） | 依功能比對（原站 path 與本站 id 不同） |
| `ga4-translator` | GA4 白話翻譯器 | 已實作 | `ga4-translator`（GA4 數據白話解讀） |  |
| `gamification-designer` | 遊戲化活動設計器 | 已實作 | `gamification-plan`（遊戲化活動設計） | 依功能比對（原站 path 與本站 id 不同） |
| `geo-checker` | GEO 引用檢查器 | 已實作 | `geo-checker`（文章 AI 引用檢查） |  |
| `geo-product-title-optimizer` | GEO 商品標題優化器 | 已實作 | `product-schema`（商品結構化資料產生） | 依功能比對（原站 path 與本站 id 不同） |
| `golden-journey` | 黃金 7/30/90 天複購流程設計器 | 併入 | 併入 `member-journey`（會員旅程規劃） | 與 crm/journey、line-welcome-journey 合併（STW-44.12）；依功能比對（原站 path 與本站 id 不同） |
| `google-ads-analyzer` | Google Ads 關鍵字優化器 | 已實作 | `search-terms-review`（搜尋字詞報表檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `groupbuy-campaign` | 團購檔期文案包產生器 | 已實作 | `groupbuy-posts`（團購檔期訊息） | 依功能比對（原站 path 與本站 id 不同） |
| `growth-proposal` | 會員成長提案書產生器 | 已實作 | `growth-proposal`（會員成長提案） |  |
| `gsc-drop-check` | 搜尋流量下滑診斷 | 已實作 | `gsc-drop-diagnosis`（搜尋流量下滑診斷） | 依功能比對（原站 path 與本站 id 不同） |
| `gsc-quick-wins` | GSC 搜尋詞 Quick Wins | 已實作 | `gsc-quick-wins`（Search Console 第二頁關鍵字機會） |  |
| `heic-to-jpg` | HEIC 轉 JPG | 已實作 | `heic-convert`（HEIC 照片轉檔） | 依功能比對（原站 path 與本站 id 不同） |
| `hero-image-text` | 商品主圖文案產生器 | 已實作 | `hero-image-copy`（商品主圖文案） | 依功能比對（原站 path 與本站 id 不同） |
| `holiday-campaign` | 節慶行銷企劃器 | 已實作 | `holiday-campaign-plan`（節慶活動企劃） | 依功能比對（原站 path 與本站 id 不同） |
| `hot-post-remix` | 熱門貼文拆解+仿寫器 | 已實作 | `post-remix`（貼文結構拆解與仿寫） | 依功能比對（原站 path 與本站 id 不同） |
| `hotel-inquiry-sop` | 旅宿六段訊息 SOP | 已實作 | `hotel-inquiry-sop`（旅宿六段客服訊息） |  |
| `hourly-rate` | 時薪真相計算機 | 已實作 | `hourly-rate`（年薪與時薪換算） |  |
| `ig-reels-hook` | IG Reels 鉤點設計器 | 已實作 | `reels-hook`（短影音開場鉤子） | 依功能比對（原站 path 與本站 id 不同） |
| `image-alt-batch` | AI 圖像 Alt 批次產生 | 已實作 | `image-alt-text`（圖片替代文字產生） | 依功能比對（原站 path 與本站 id 不同） |
| `image-cleaner` | 圖片標記清除器 | 已實作 | `image-metadata`（圖片中繼資料清除） | 依功能比對（原站 path 與本站 id 不同） |
| `image-compress` | 圖片壓縮 | 既有工具涵蓋 | 本站首頁既有批次圖片壓縮 | 由首頁既有的批次圖片壓縮涵蓋（STW-44.4 筆記） |
| `image-extract` | 商品圖片文字萃取 | 不做 | — | 需要讀圖，本站 AI 模組只收送文字（STW-44.13 跳過） |
| `installment` | 分期付款方案設計器 | 已實作 | `installment-fee`（分期付款手續費比較） | 依功能比對（原站 path 與本站 id 不同） |
| `interview-script` | 客戶訪談稿產生器 | 已實作 | `interview-guide`（客戶訪談大綱） | 依功能比對（原站 path 與本站 id 不同） |
| `inventory` | 庫存預警計算器 | 已實作 | `reorder-point`（安全庫存與再訂購點） | 依功能比對（原站 path 與本站 id 不同） |
| `invoice-lottery` | 統一發票對獎機 | 已實作 | `invoice-lottery`（統一發票對獎） |  |
| `keyword-digger` | 蝦皮關鍵字挖掘器 | 延後 | — | 依賴蝦皮與 Google Trends 即時資料，純靜態站有 CORS 與條款問題；需要後端或外部即時資料時再議 |
| `keyword-planner` | AI 目標關鍵字規劃器 | 已實作 | `keyword-shortlist`（目標關鍵字規劃） | 依功能比對（原站 path 與本站 id 不同） |
| `kol-brief` | KOL 合作 brief 與條款草稿 | 已實作 | `kol-brief`（KOL 合作 brief） |  |
| `kol-pricing` | KOL/團購合作報價器 | 已實作 | `kol-deal`（KOL 合作報價試算） | 依功能比對（原站 path 與本站 id 不同） |
| `kpi-calc` | 投放前 KPI 試算器 | 已實作 | `ad-kpi-plan`（廣告投放 KPI 試算） | 依功能比對（原站 path 與本站 id 不同） |
| `landed-cost` | 進口到岸成本試算 | 已實作 | `landed-cost`（進口到岸成本試算） |  |
| `landing-builder` | 一頁式網站產生器 | 已實作 | `landing-copy`（一頁式銷售頁文案） | 依功能比對（原站 path 與本站 id 不同） |
| `lap` | LINE 廣告（LAP）工具專區 | 不做 | — | LINE 廣告專區索引頁而非單一工具；專區內的各工具已分別處理（見各自列） |
| `lap-objective-compare` | LAP 三目標成效對照 | 已實作 | `line-ads-objective`（LINE 廣告三種目標成效比較） | 依功能比對（原站 path 與本站 id 不同） |
| `lap-season-planner` | LINE 廣告檔期倒推排程 | 已實作 | `campaign-countdown`（檔期倒推排程） | 依功能比對（原站 path 與本站 id 不同） |
| `launch-checklist` | 官網與活動頁上線前檢查清單 | 已實作 | `launch-checklist`（網頁上線檢查清單） |  |
| `launch-countdown` | 新品上市倒數貼文產生器 | 已實作 | `launch-countdown-posts`（新品倒數貼文） | 依功能比對（原站 path 與本站 id 不同） |
| `lead-magnet-builder` | 名單磁鐵產生器 | 已實作 | `lead-magnet-plan`（名單誘因企劃） | 依功能比對（原站 path 與本站 id 不同） |
| `legal-letter` | 存證信函草稿產生器 | 已實作 | `legal-letter`（存證信函草稿） |  |
| `lesson-coach-bot` | 8 堂課輔導機器人 | 不做 | — | 綁定原站自家 8 堂課的課程內容，對本站價值有限 |
| `line-auto-reply-tree` | LINE 自動回覆樹建構器 | 已實作 | `line-auto-reply-tree`（LINE 自動回覆樹） |  |
| `line-avatar-maker` | LINE 大頭貼產生器 | 已實作 | `line-avatar`（LINE 大頭貼製作） | 依功能比對（原站 path 與本站 id 不同） |
| `line-cost` | LINE OA 推播成本 × ROI 試算器 | 已實作 | `line-oa-cost`（LINE 官方帳號推播成本） | 依功能比對（原站 path 與本站 id 不同） |
| `line-group-scripts` | LINE 社群經營腳本產生器 | 已實作 | `line-group-posts`（LINE 群組經營腳本） | 依功能比對（原站 path 與本站 id 不同） |
| `line-welcome-journey` | 新好友 7 日旅程產生器 | 併入 | 併入 `member-journey`（會員旅程規劃） | 與 crm/journey、golden-journey 合併（STW-44.12）；依功能比對（原站 path 與本站 id 不同） |
| `link-tracker` | 短連結追蹤器 | 延後 | — | 短連結轉址與點擊記錄需後端（例如 Cloudflare Workers＋KV/D1）；UTM 組合部分已由 utm-builder 提供 |
| `listing-converter` | 多平台上架轉換器 | 已實作 | `listing-converter`（多平台上架文字改寫） |  |
| `listing-translator` | 商品描述 AI 翻譯器 | 已實作 | `listing-translator`（商品描述翻譯與在地化） |  |
| `listing-validator` | 商品上架資料驗收 | 已實作 | `listing-check`（商品上架資料檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `live-clip-scripter` | 直播切片腳本拆解器 | 已實作 | `live-clip-script`（直播切片腳本） | 依功能比對（原站 path 與本站 id 不同） |
| `live-script` | 直播腳本產生器 | 已實作 | `live-script`（直播腳本產生） |  |
| `lottery-legal` | 抽獎活動合法性檢查器 | 已實作 | `lottery-checklist`（抽獎活動辦法檢查清單） | 依功能比對（原站 path 與本站 id 不同） |
| `lowseason-occupancy` | 淡季填房計畫 | 已實作 | `lowseason-occupancy`（淡季填房計畫） |  |
| `loyalty-card-designer` | 集點卡設計器 | 已實作 | `loyalty-card-plan`（集點卡門檻與預算試算） | 依功能比對（原站 path 與本站 id 不同） |
| `lp-audit` | 活動頁六面向健檢 | 已實作 | `landing-page-audit`（活動頁文案檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `ltv-calc` | 客戶 LTV 終身價值計算器 | 已實作 | `ltv-cac`（顧客終身價值試算） | 依功能比對（原站 path 與本站 id 不同） |
| `lucky-draw` | 抽獎輪盤與留言抽獎機 | 已實作 | `lucky-draw`（名單抽獎） |  |
| `marketing-message-exporter` | LINE/EDM/SMS 推送匯出 | 併入 | 併入 `email-flow-design`（自動化訊息流程設計） | 與 edm-studio-workflow 合併（STW-44.10）；依功能比對（原站 path 與本站 id 不同） |
| `member-dashboard` | 會員指標 Dashboard 計算器 | 已實作 | `member-kpi`（會員經營指標計算） | 依功能比對（原站 path 與本站 id 不同） |
| `member-health-summary` | 會員健康度整合報告 | 已實作 | `member-health-report`（會員健康度報告） | 依功能比對（原站 path 與本站 id 不同） |
| `member-wrapped` | 會員年度回顧產生器 | 已實作 | `member-moment`（會員年度回顧與里程碑訊息） | 與 milestone-celebrator 合併為此工具（STW-44.12）；依功能比對（原站 path 與本站 id 不同） |
| `membership-designer` | 會員等級制度設計器 | 已實作 | `membership-tiers`（會員等級制度設計） | 依功能比對（原站 path 與本站 id 不同） |
| `menu-engineering` | 菜單工程獲利矩陣 | 已實作 | `menu-matrix`（菜單獲利矩陣） | 依功能比對（原站 path 與本站 id 不同） |
| `message-house` | 訊息屋產生器 | 已實作 | `message-house`（訊息屋整理） |  |
| `meta-ads-analyzer` | Meta Ads 廣告組診斷 | 已實作 | `meta-adset-diagnosis`（Meta 廣告組成效診斷） | 依功能比對（原站 path 與本站 id 不同） |
| `meta-placement` | Meta 廣告版位選擇器 | 已實作 | `meta-placement-plan`（Meta 版位規劃） | 依功能比對（原站 path 與本站 id 不同） |
| `mgm-cockpit` | 推薦營運中心 | 已實作 | `referral-funnel`（推薦計畫漏斗分析） | 與 mgm-tracker 合併為此工具（STW-44.7）；依功能比對（原站 path 與本站 id 不同） |
| `mgm-designer` | MGM 推薦機制設計器 | 已實作 | `referral-program-design`（推薦獎勵機制設計） | 依功能比對（原站 path 與本站 id 不同） |
| `mgm-tracker` | MGM 推薦碼追蹤儀表板 | 併入 | 併入 `referral-funnel`（推薦計畫漏斗分析） | 與 mgm-cockpit 合併為 referral-funnel（STW-44.7）；依功能比對（原站 path 與本站 id 不同） |
| `milestone-celebrator` | 會員里程碑慶祝產生器 | 併入 | 併入 `member-moment`（會員年度回顧與里程碑訊息） | 與 member-wrapped 合併（STW-44.12）；依功能比對（原站 path 與本站 id 不同） |
| `monthly-review` | 月度 Review Template | 已實作 | `monthly-member-review`（會員經營月報） | 依功能比對（原站 path 與本站 id 不同） |
| `negative-keywords` | Google Ads 否定關鍵字產生器 | 已實作 | `negative-keyword-list`（否定關鍵字清單） | 依功能比對（原站 path 與本站 id 不同） |
| `objection-handler` | 購買異議話術庫產生器 | 已實作 | `objection-handler`（購買異議話術） |  |
| `og-image-maker` | 社群封面圖產生器 | 併入 | 併入 `social-cover`（社群封面圖製作） | 與 social-cover-maker 合併成同一頁（STW-44.4）。原站是「標題＋品牌名畫 1200×630 分享圖」，本站社群封面圖製作已涵蓋；依功能比對（原站 path 與本站 id 不同） |
| `og-preview` | OG / Meta Tag 產生器 + 預覽器 | 已實作 | `og-preview`（分享預覽與 meta 標籤） |  |
| `okr-designer` | 3 個月 OKR 設計器 | 已實作 | `okr-plan`（三個月 OKR 規劃） | 依功能比對（原站 path 與本站 id 不同） |
| `order-heatmap` | 訂單淡旺季與時段熱力圖 | 已實作 | `order-time-heatmap`（訂單時段熱力表） | 依功能比對（原站 path 與本站 id 不同） |
| `order-merge` | 多平台訂單合併器 | 已實作 | `order-merge`（多平台訂單合併） |  |
| `ota-review-reply` | OTA 評論回覆產生器 | 已實作 | `ota-review-reply`（訂房平台評論回覆） |  |
| `overtime-pay-calc` | 加班費計算機 | 已實作 | `overtime-pay`（加班費計算） | 依功能比對（原站 path 與本站 id 不同） |
| `page-doctor` | 商品頁轉換率診斷 | 已實作 | `page-doctor`（商品頁內容檢查） |  |
| `payment-reminder` | 未付款訂單催繳信產生器 | 已實作 | `payment-reminder`（未付款催繳訊息） |  |
| `payroll-calc` | 月薪資試算 | 已實作 | `payroll-insurance`（勞健保與勞退試算） | 依功能比對（原站 path 與本站 id 不同） |
| `peak-experience` | 峰值體驗設計器 | 已實作 | `peak-experience`（峰值體驗設計） |  |
| `persona-builder` | 目標受眾深度畫像 Persona 產生器 | 已實作 | `persona-builder`（目標客群畫像） |  |
| `persona-compare` | 客群對照器 | 已實作 | `persona-compare`（客群對照） |  |
| `persona-to-audience` | 客群轉廣告受眾 | 併入 | 併入 `ad-audience-plan`（廣告受眾規劃） | 與 audience-builder 合併（STW-44.10）；依功能比對（原站 path 與本站 id 不同） |
| `photo-guide` | 商品攝影指南 | 已實作 | `photo-guide`（商品拍攝與主圖企劃） | product-image-ai 併入此工具（STW-44.13） |
| `pii-scrub` | 貼給 AI 前的去識別化檢查器 | 已實作 | `pii-mask`（個資代號化） | 依功能比對（原站 path 與本站 id 不同） |
| `platform-decision` | 電商通路選擇決策樹 | 已實作 | `platform-choice`（銷售通路選擇） | 依功能比對（原站 path 與本站 id 不同） |
| `platform-profit-compare` | 多平台實拿比較器 | 已實作 | `platform-compare`（多平台實拿比較） | 依功能比對（原站 path 與本站 id 不同） |
| `pnl-report` | 電商損益表產生器 | 已實作 | `pnl-statement`（電商損益表） | 依功能比對（原站 path 與本站 id 不同） |
| `pos-loyalty-designer` | POS 線上線下整合設計師 | 已實作 | `pos-loyalty-plan`（門市與線上會員整合規劃） | 依功能比對（原站 path 與本站 id 不同） |
| `post-purchase` | 售後關懷信產生器 | 已實作 | `post-purchase`（售後關懷信） |  |
| `post-purchase-friction` | 購後使用障礙診斷 | 已實作 | `post-purchase-friction`（購後使用障礙診斷） |  |
| `predictive-score-engine` | 預測式分數計算機 | 已實作 | `customer-score-formulas`（顧客預測分數公式） | 依功能比對（原站 path 與本站 id 不同） |
| `prepaid-liability` | 預收款與課程堂數試算 | 已實作 | `prepaid-sessions`（預收課程堂數試算） | 依功能比對（原站 path 與本站 id 不同） |
| `press-release` | 新聞稿產生器 | 已實作 | `press-release`（新聞稿產生） |  |
| `price-change` | 漲價通知產生器 | 已實作 | `price-change-notice`（漲價通知產生） | 依功能比對（原站 path 與本站 id 不同） |
| `pricing` | 商品定價策略器 | 已實作 | `target-price`（成本反推售價） | 依功能比對（原站 path 與本站 id 不同） |
| `product-image-ai` | 商品圖 AI 強化 | 併入 | 併入 `photo-guide`（商品拍攝與主圖企劃） | 併入商品拍攝與主圖企劃（STW-44.13）；依功能比對（原站 path 與本站 id 不同） |
| `product-lifecycle` | 商品生命週期管理器 | 已實作 | `product-stage`（商品生命週期判斷） | 依功能比對（原站 path 與本站 id 不同） |
| `product-picker` | 爆款選品分析器 | 延後 | — | 宣稱的市場數據沒有外部資料來源，需要外部即時資料；研究也標註可能只是模型通識，尚未決定 |
| `product-quiz-designer` | 產品推薦測驗腳本 | 已實作 | `quiz-flow-design`（商品推薦測驗設計） | 依功能比對（原站 path 與本站 id 不同） |
| `product-scene-prompt` | AI 商品情境圖 Prompt 設計器 | 已實作 | `product-scene-prompt`（商品情境圖提示詞） | ai-lifestyle-photoshoot 併入此工具（STW-44.13） |
| `profit` | 利潤計算器 & 促銷模擬 | 已實作 | `discount-profit`（折扣利潤試算） | 依功能比對（原站 path 與本站 id 不同） |
| `project-kickoff` | 接案專案啟動包 | 已實作 | `project-kickoff`（接案專案啟動文件） |  |
| `promo-calendar` | 促銷檔期日曆 | 已實作 | `promo-calendar`（電商促銷檔期日曆） |  |
| `promo-cohort-check` | 促銷新客回購檢查 | 已實作 | `promo-new-customer`（檔期新客回購比較） | 依功能比對（原站 path 與本站 id 不同） |
| `promo-package-designer` | 整檔促銷方案總設計器 | 已實作 | `promo-compare`（促銷方案利潤比較） | 依功能比對（原站 path 與本站 id 不同） |
| `promo-stack` | 優惠疊加試算 | 已實作 | `promo-stack`（優惠疊加損益） |  |
| `prompt-builder` | AI Prompt 產生器（R-T-C-F） | 已實作 | `prompt-builder`（AI 提示詞組合） |  |
| `push-check` | 推播訊息健檢 | 已實作 | `push-check`（推播訊息檢查） |  |
| `qr-code-maker` | QR Code 產生器 | 已實作 | `qr-code`（QR Code 產生） | 依功能比對（原站 path 與本站 id 不同） |
| `remit-match` | 匯款對帳小幫手 | 已實作 | `remit-match`（匯款對帳） |  |
| `restaurant-content-calendar` | 社群內容月曆排程器 | 已實作 | `restaurant-content-calendar`（餐廳社群貼文月曆） |  |
| `restaurant-quiz-funnel` | LINE 心理測驗導購產生器 | 已實作 | `restaurant-quiz-funnel`（LINE 測驗導購內容） |  |
| `restaurant-reservation` | 餐廳訂位話術產生器 | 已實作 | `restaurant-reservation`（餐廳訂位話術） |  |
| `restaurant-review-reply` | 餐廳評論回覆與邀評小卡產生器 | 已實作 | `restaurant-review-reply`（餐廳評論回覆與邀評小卡） |  |
| `restaurant-segment-broadcast` | 四類客人分眾推播產生器 | 已實作 | `restaurant-segment-broadcast`（分眾推播文案） |  |
| `restaurant-welcome` | 加好友歡迎訊息產生器 | 已實作 | `restaurant-welcome`（加好友歡迎訊息） |  |
| `return-analysis` | 退貨率分析器 | 已實作 | `return-rate`（退貨原因與退貨率分析） | 依功能比對（原站 path 與本站 id 不同） |
| `return-analyzer` | 退貨健檢分類器 | 已實作 | `return-analyzer`（退貨原因分析） |  |
| `return-policy` | 退換貨政策產生器 | 已實作 | `return-policy`（退換貨政策草稿） |  |
| `revenue-backcast` | 營收目標全通路反推器 | 已實作 | `revenue-target-backcast`（營收目標反推） | 依功能比對（原站 path 與本站 id 不同） |
| `review-alert` | AI 差評預警分析 | 已實作 | `review-alert`（差評預警分析） |  |
| `review-reply` | 買家評價回覆產生器 | 既有工具涵蓋 | `review-reply`（評價回覆產生） | 由 AI 試點工具 review-reply 涵蓋（STW-44.8） |
| `review-request-designer` | 評論索取 SOP 設計師 | 已實作 | `review-request-designer`（評價邀請流程設計） |  |
| `rfm` | 會員 RFM 分群分析 | 已實作 | `rfm-segments`（RFM 會員分群） | 依功能比對（原站 path 與本站 id 不同） |
| `roi-calculator` | KOL 合作 ROI 計算器 | 已實作 | `kol-roi`（KOL 合作 ROI 試算） | 依功能比對（原站 path 與本站 id 不同） |
| `run-of-show` | 活動流程表產生器 | 已實作 | `run-of-show`（活動流程表） |  |
| `s2tw` | 簡體轉繁體（台灣用語） | 已實作 | `s2tw`（簡體轉台灣繁體） |  |
| `sales-pitch` | 銷售話術產生器 | 已實作 | `sales-pitch`（銷售話術產生） |  |
| `schema-generator` | Schema.org 結構化資料產生器 | 已實作 | `schema-jsonld`（結構化資料產生） | 依功能比對（原站 path 與本站 id 不同） |
| `scv` | SCV 會員視圖 | 已實作 | `single-customer-view`（會員單一視圖） | 依功能比對（原站 path 與本站 id 不同） |
| `sentiment-analyzer` | 社群輿情分析器 | 已實作 | `sentiment-analyzer`（社群留言與聲量分析） | trend-monitor 併入此工具（STW-44.13） |
| `seo-longform` | 部落格 SEO 長文產生器 | 已實作 | `seo-article`（部落格長文產生） | 依功能比對（原站 path 與本站 id 不同） |
| `shift-scheduler` | 門市與兼職排班表 | 已實作 | `shift-check`（排班勞基法檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `ship-date` | 出貨工作天計算機 | 已實作 | `ship-date`（出貨工作天計算） |  |
| `ship-sla-check` | 出貨時效檢查 | 已實作 | `ship-sla`（出貨時效檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `shipping` | 物流成本比較器 | 已實作 | `shipping-compare`（物流運費比較） | 依功能比對（原站 path 與本站 id 不同） |
| `shipping-label-maker` | 出貨標籤產生器 | 已實作 | `shipping-label`（出貨標籤列印） | 依功能比對（原站 path 與本站 id 不同） |
| `shopee-fee-calc` | 蝦皮手續費試算器 | 已實作 | `shopee-fee`（蝦皮手續費試算） | 依功能比對（原站 path 與本站 id 不同） |
| `short-video-script` | 短影音腳本產生器 | 已實作 | `short-video-script`（短影音腳本產生） |  |
| `sleep-detector` | 沉睡用戶 SQL Helper | 已實作 | `dormant-member-query`（沉睡會員名單查詢說明） | 依功能比對（原站 path 與本站 id 不同） |
| `social-cover-maker` | 社群封面製作器 | 已實作 | `social-cover`（社群封面圖製作） | og-image-maker 併入此工具（STW-44.4）；依功能比對（原站 path 與本站 id 不同） |
| `social-post` | 社群貼文產生器 | 已實作 | `social-post`（多平台社群貼文） | 與 social-rewriter 合併為此工具（STW-44.9） |
| `social-rewriter` | 社群多平台改寫器 | 併入 | 併入 `social-post`（多平台社群貼文） | 與 social-post 合併（STW-44.9）；依功能比對（原站 path 與本站 id 不同） |
| `soho-pricing` | SOHO 接案報價計算機 | 已實作 | `soho-pricing`（接案報價準備） |  |
| `srt-maker` | 口播稿轉 SRT 字幕檔 | 已實作 | `srt-subtitle`（口播稿轉字幕檔） | 依功能比對（原站 path 與本站 id 不同） |
| `stock-planner` | 庫存備貨計算機 | 已實作 | `stock-planner`（安全庫存與叫貨量） |  |
| `store-checkup` | 電商與實體店體檢報告 | 已實作 | `store-checkup`（店鋪經營健檢） |  |
| `store-efficiency` | 門市坪效與時段效率計算機 | 已實作 | `store-efficiency`（門市坪效與時段效率） |  |
| `subscription-box-recommender` | 訂閱箱方案設計器 | 已實作 | `subscription-box-recommender`（訂閱盒設計） |  |
| `subscription-designer` | 訂閱制電商設計器 | 已實作 | `subscription-designer`（訂閱方案設計） | subscription-tier-designer 併入此工具（STW-44.13） |
| `subscription-pricer` | 訂閱定價計算機 | 已實作 | `subscription-pricing`（訂閱方案定價） | 依功能比對（原站 path 與本站 id 不同） |
| `subscription-save-flow` | 訂閱挽留腳本樹 | 已實作 | `subscription-save-flow`（訂閱挽留流程） |  |
| `subscription-tier-designer` | 訂閱模式設計器 | 併入 | 併入 `subscription-designer`（訂閱方案設計） | 併入訂閱方案設計（STW-44.13）；依功能比對（原站 path 與本站 id 不同） |
| `supplier-email` | 供應商議價信產生器 | 已實作 | `supplier-negotiation`（供應商議價信產生） | 依功能比對（原站 path 與本站 id 不同） |
| `survey-builder` | 滿意度問卷產生器 | 已實作 | `survey-builder`（滿意度問卷產生） |  |
| `tag-system` | 會員標籤系統設計 | 已實作 | `member-tag-system`（會員標籤系統設計） | 依功能比對（原站 path 與本站 id 不同） |
| `tax-calc` | 營業稅試算器 | 已實作 | `business-tax`（營業稅試算） | 依功能比對（原站 path 與本站 id 不同） |
| `tax-id-checker` | 統一編號驗證器 | 已實作 | `tax-id-check`（統一編號檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `tax-id-generator` | 統一編號產生器 | 已實作 | `tax-id-test`（測試用統一編號） | 依功能比對（原站 path 與本站 id 不同） |
| `testimonial` | 客戶見證收集器 | 已實作 | `testimonial-copy`（顧客見證整理） | 依功能比對（原站 path 與本站 id 不同） |
| `tier-discount-designer` | 階梯折扣 + 買X送Y 設計器 | 已實作 | `tier-discount`（滿額階梯折扣設計） | 依功能比對（原站 path 與本站 id 不同） |
| `title-ab` | 產品標題 A/B 變體機 | 已實作 | `title-variants`（商品標題變體） | 依功能比對（原站 path 與本站 id 不同） |
| `title-scorer` | 商品標題 SEO 評分器 | 已實作 | `title-score`（商品標題評分） | 依功能比對（原站 path 與本站 id 不同） |
| `tov-designer` | 品牌調性 TOV 設定器 | 已實作 | `brand-tone-guide`（品牌調性守則） | 與 brand-profile 合併為此工具（STW-44.9）；依功能比對（原站 path 與本站 id 不同） |
| `trend-keyword-planner` | 即時熱門關鍵字規劃器 | 延後 | — | 即時熱門關鍵字需要後端爬取 |
| `trend-monitor` | 熱搜關鍵字爆紅監測 | 併入 | 併入 `sentiment-analyzer`（社群留言與聲量分析） | 併入社群留言與聲量分析（STW-44.13）；依功能比對（原站 path 與本站 id 不同） |
| `trend-piggyback` | 熱點借勢決策台 | 已實作 | `trend-reaction-check`（熱點借勢評估） | 依功能比對（原站 path 與本站 id 不同） |
| `trend-radar` | TrendRadar 熱搜雷達 | 延後 | — | 需訂閱、排程與外部資料，純靜態站做不到 |
| `tw-id-checker` | 手機條碼驗證器 | 已實作 | `id-number-check`（證號與載具條碼檢查） | 依功能比對（原站 path 與本站 id 不同） |
| `unbox-designer` | 開箱體驗設計器 | 已實作 | `unboxing-plan`（開箱體驗規劃） | 依功能比對（原站 path 與本站 id 不同） |
| `utm-builder` | UTM 追蹤連結產生器 | 已實作 | `utm-builder`（UTM 追蹤連結產生） |  |
| `video-repurpose` | 短影音多平台改寫器 | 已實作 | `video-repurpose`（短影音平台改寫） |  |
| `viral-video-breakdown` | 爆款影片拆解器 | 已實作 | `video-breakdown`（影片結構拆解） | 依功能比對（原站 path 與本站 id 不同） |
| `voc-persona-enricher` | 真實顧客原話回填器 | 已實作 | `voc-persona`（顧客原話整理） | 依功能比對（原站 path 與本站 id 不同） |
| `weekly-planner` | 每週工作計畫生成器 | 已實作 | `weekly-planner`（每週工作計畫） |  |
| `weekly-report` | AI 營運週報產生器 | 已實作 | `weekly-ops-report`（營運週報） | 依功能比對（原站 path 與本站 id 不同） |
| `wifi-qr` | WiFi QR Code 產生器 | 已實作 | `wifi-qr`（WiFi QR Code 產生） |  |
| `winback-sop` | 沉睡會員喚醒 SOP 產生器 | 已實作 | `winback-sop`（沉睡會員喚醒流程） |  |
| `workflow` | 一鍵流程 | 不做 | — | 只有導覽列的流程編排入口，不是單一工具；研究判斷不確定，實際未實作 |
| `workflow-templates` | AI 工作流範本庫 | 已實作 | `workflow-checklist`（電商工作流程範本） | 依功能比對（原站 path 與本站 id 不同） |

## 待確認

沒有找不到對應的工具：267 個原站工具都已歸類，237 個本站目錄項目也都有原站來源。以下幾項屬於證據較弱或筆記不一致，請有空時確認。

1. `geo-product-title-optimizer`（GEO 商品標題優化器）：筆記沒有提到它。依功能比對與排除法，對到 B5 的 `product-schema`（商品結構化資料產生，產出標題版本、meta 說明和 Product JSON-LD），但原站這個工具標為 AI 類，與本站的規則式工具性質不同；若實際另有對應，請更正。
2. `compliance`（電商法規檢查器）：依功能比對對到 B5 的 `ad-wording-check`（廣告違規字詞檢查，依多部法規逐條標示）。但 AI-3 合併的 `compliance-check` 也是法規類，兩者邊界筆記沒有說明。
3. 合併組的主從：筆記只說「A 與 B 合併」，沒有說哪一個是主體。本文的「已實作／併入」分法是整理方式，不影響本站工具實際內容。
4. STW-44.4 筆記寫「22 個原站工具做成 21 頁」，但列出的本站 id 有 22 個，原站 B2 扣掉 `image-compress` 與 `bg-remover` 後有 23 個；本文依目錄與 id 列表，把 `og-image-maker` 與 `social-cover-maker` 算成合併成一頁（`social-cover`），共 22 頁。筆記的「21 頁」可能是筆誤。
5. `product-picker`（爆款選品分析器）：研究的備註說也可視為 AI 核心工具、「不確定」，這裡依研究分批計畫列為延後，尚未做過最終決定。
