import type { FieldSpec } from '../../format';
import type { AiToolSpec } from '../shared';
import { defineTool, NO_LIVE_DATA } from './define';

const platformOptions = [
  { value: 'meta', label: 'Meta（Facebook、Instagram）' },
  { value: 'google', label: 'Google Ads' },
  { value: 'both', label: 'Meta 與 Google 並用' },
] as const;

const automationFields = [
  { key: 'platform', label: '主要平台', kind: 'select', default: 'meta', options: platformOptions },
  {
    key: 'bidding',
    label: '目前出價策略',
    kind: 'text',
    default: '最低成本，不設成效目標',
  },
  { key: 'roas', label: '近 30 天 ROAS', kind: 'text', default: '2.8' },
  { key: 'spend', label: '月廣告支出', kind: 'text', default: '每月約 80,000 元' },
  { key: 'ios', label: 'iOS 流量占比', kind: 'text', default: '約 55%' },
  {
    key: 'tracking',
    label: '追蹤狀態',
    kind: 'textarea',
    rows: 3,
    default: '網站已安裝 Pixel，購買事件正常\n尚未設定轉換 API',
  },
  {
    key: 'enabled',
    label: '已開啟的自動化設定',
    kind: 'textarea',
    rows: 4,
    default: '自動版位\n動態素材最佳化\n尚未開啟擴大受眾',
    hint: '寫你在後台看到的設定名稱，一行一項。',
  },
] as const satisfies readonly FieldSpec[];

export const adAutomationCheck = defineTool({
  id: 'ad-automation-check',
  fields: automationFields,
  need: ['enabled'],
  task: [
    '你是付費廣告顧問，要檢查使用者已開啟的廣告自動化設定是否合適。',
    NO_LIVE_DATA,
    '平台後台的設定名稱與預設值經常改版，所以只針對使用者列出的設定評估；你知道但使用者沒列的常見設定，放進最後的「可再確認的設定」，並標〔需自行查證〕。',
    '輸出格式：',
    '1. 一句話總結目前設定的整體狀況。',
    '2. 表格，欄位為「設定、建議（保留／觀望／關閉）、理由、前置條件、回退方式」，每個使用者列出的設定一列。理由要引用使用者填的 ROAS、支出、追蹤狀態，資料不足時說明缺什麼。',
    '3. 追蹤缺口：依使用者的追蹤狀態列出最先要補的 1 到 3 件事。',
    '4. 驗證方式：每項要改的設定各給一個觀察指標與觀察天數，並建議留一組不改設定的對照。',
    '5. 可再確認的設定（最多 3 項）。',
    '全文 700 字以內。',
  ].join('\n'),
  limits: [
    '平台功能和預設值常改版。依建議調整前，先對照平台後台目前的說明。',
    '助理看不到你的帳戶，建議只根據你填的數字。',
  ],
});

const diagnosisFields = [
  { key: 'industry', label: '產業與商品', kind: 'text', default: '食品電商，冷萃咖啡濾掛包' },
  {
    key: 'objective',
    label: '廣告目標',
    kind: 'select',
    default: 'sales',
    options: [
      { value: 'sales', label: '網站購買' },
      { value: 'leads', label: '名單蒐集' },
      { value: 'traffic', label: '導流到網站' },
      { value: 'awareness', label: '品牌觸及' },
    ],
  },
  { key: 'budget', label: '預算', kind: 'text', default: '每日 1,000 元' },
  { key: 'days', label: '已投放天數', kind: 'text', default: '14 天' },
  { key: 'cpa', label: '單次轉換成本', kind: 'text', default: '420 元' },
  { key: 'roas', label: 'ROAS', kind: 'text', default: '1.6' },
  { key: 'ctr', label: '點擊率', kind: 'text', default: '0.7%' },
  {
    key: 'notes',
    label: '補充觀察',
    kind: 'textarea',
    rows: 3,
    default: '加入購物車的人不少，但結帳完成的人很少。\n素材只有一支靜態圖。',
    hint: '可以不填。',
  },
] as const satisfies readonly FieldSpec[];

export const adMetricsDiagnosis = defineTool({
  id: 'ad-metrics-diagnosis',
  fields: diagnosisFields,
  need: ['industry'],
  task: [
    '你是 Meta 廣告優化顧問，根據使用者貼上的廣告數據診斷問題。',
    '你沒有同產業的即時基準資料。要比較行業水準時，只能說「通常」並標〔需自行查證〕，不要給確切的基準數字。',
    '輸出格式：',
    '1. 結論：從「停止、繼續觀察、重新設計」三選一，用一句話說明依據。',
    '2. 最可能的三個問題，依影響大小排序。每個問題寫：現象（引用使用者的數字）、可能原因、一個本週就能做的改善動作。',
    '3. 改善清單：5 項以內的勾選清單。',
    '4. 下一輪測試：一個假設、要改變的一個變數、判斷成功的指標與所需天數。',
    '數據不足以判斷時，直接列出還需要哪些數字，不要硬猜。全文 600 字以內。',
  ].join('\n'),
  limits: ['診斷只根據你貼的幾個數字，沒有看到廣告帳戶、受眾和素材本身。'],
});

const audienceFields = [
  { key: 'product', label: '商品名稱', kind: 'text', default: '冷萃咖啡濾掛包 10 入' },
  {
    key: 'summary',
    label: '商品簡述',
    kind: 'textarea',
    rows: 3,
    default: '淺焙單品，冷水沖泡 8 小時，單價 380 元，主打上班族在家做冷萃。',
  },
  { key: 'budget', label: '月廣告預算', kind: 'text', default: '60,000 元' },
  {
    key: 'platform',
    label: '主要平台',
    kind: 'select',
    default: 'meta',
    options: [
      ...platformOptions,
      { value: 'line', label: 'LINE 廣告' },
      { value: 'tiktok', label: 'TikTok' },
    ],
  },
  {
    key: 'persona',
    label: '客群描述',
    kind: 'textarea',
    rows: 3,
    default: '28 到 40 歲，住在雙北，在辦公室喝咖啡，會比較不同品牌的豆子。',
    hint: '可以貼上客群畫像的結果；沒有就留白。',
  },
] as const satisfies readonly FieldSpec[];

export const adAudiencePlan = defineTool({
  id: 'ad-audience-plan',
  fields: audienceFields,
  need: ['product'],
  task: [
    '你是廣告投放顧問，要把商品與客群描述轉成廣告後台可以設定的受眾與預算分配。',
    NO_LIVE_DATA,
    '各平台後台可選的興趣、行為標籤名稱不固定。標籤分兩欄：「很可能存在」與「需到後台搜尋確認」，不要把猜的名稱當成確定存在。',
    '輸出格式：',
    '1. 受眾設定表：年齡、地區、性別限制（有必要才寫）、3 到 5 個興趣或行為方向、排除條件。有客群描述就以它為準，沒有就根據商品推論並說明是推論。',
    '2. 三層受眾：核心（精準）、擴展（類似受眾或相近興趣）、廣泛（只用平台自動擴大）。各寫適用情境。',
    '3. 預算分配：三層各占百分比，總和 100%，並說明理由。月預算很低時，建議只先測兩層。',
    '4. 三組第一方資料受眾：棄單未結帳者、高消費會員、瀏覽過競品比較頁的訪客，各寫要上傳或建立的資料與名單最少需要的人數〔需自行查證〕。',
    '全文 700 字以內。',
  ].join('\n'),
  limits: ['興趣標籤名稱以各平台後台實際可選項為準。', '預算分配是起點，要依實際成效調整。'],
});

const creativeFields = [
  {
    key: 'visual',
    label: '畫面描述',
    kind: 'textarea',
    rows: 3,
    default: '白色背景，中央是一盒濾掛包，左上角有「冷萃新上市」大字，右下角有紅色圓形折扣標。',
  },
  {
    key: 'copy',
    label: '廣告文案',
    kind: 'textarea',
    rows: 3,
    default: '夏天不想開火？冷水泡一晚，早上就有一杯咖啡。\n首購 85 折，到 7/31。',
  },
  { key: 'colors', label: '主要配色', kind: 'text', default: '白、深褐、紅' },
  {
    key: 'placement',
    label: '投放版位',
    kind: 'select',
    default: 'feed',
    options: [
      { value: 'feed', label: '動態消息' },
      { value: 'story', label: '限時動態或 Reels' },
      { value: 'search', label: '搜尋或購物廣告' },
      { value: 'display', label: '多媒體聯播' },
    ],
  },
] as const satisfies readonly FieldSpec[];

export const adCreativeReview = defineTool({
  id: 'ad-creative-review',
  fields: creativeFields,
  need: ['visual', 'copy'],
  task: [
    '你是廣告素材審稿人，只能根據使用者用文字描述的畫面、文案與配色評分，你看不到實際圖片。',
    '評分時如果描述不足以判斷，該維度寫「資訊不足」並說明要補什麼，不要猜。',
    '輸出格式：',
    '1. 表格：維度（文字占比與可讀性、產品辨識、視覺對比、情緒訴求、版位適配）、分數（1 到 5）、一句理由。',
    '2. 總評：一句話，指出最影響成效的一個問題。',
    '3. 改善行動：3 項以內，每項具體到要改哪個元素。',
    '4. 標題改寫：3 個版本，每個 20 字以內，各用不同切入角度並標明角度。',
    '分數是審稿意見，不代表實際成效。全文 500 字以內。',
  ].join('\n'),
  limits: [
    '評分只依你的文字描述，不是實際成效預測。',
    '各平台對圖片文字比例、促銷用語有審核規則，上線前請查看最新政策。',
  ],
});

const placementFields = [
  { key: 'budget', label: '日預算', kind: 'text', default: '每日 1,500 元' },
  {
    key: 'goal',
    label: '廣告目標',
    kind: 'select',
    default: 'sales',
    options: [
      { value: 'sales', label: '網站購買' },
      { value: 'leads', label: '名單蒐集' },
      { value: 'traffic', label: '導流到網站' },
      { value: 'awareness', label: '品牌觸及' },
    ],
  },
  {
    key: 'assets',
    label: '現有素材',
    kind: 'textarea',
    rows: 3,
    default: '1:1 靜態圖 3 張\n9:16 短影片 1 支（15 秒）',
  },
  {
    key: 'audience',
    label: '目標客群',
    kind: 'text',
    default: '25 到 40 歲，上班族，使用 Instagram 比 Facebook 多',
  },
  {
    key: 'cost',
    label: '你過去的版位成效',
    kind: 'textarea',
    rows: 3,
    default: '',
    hint: '可以貼上各版位的花費、點擊與轉換；沒有就留白。',
  },
] as const satisfies readonly FieldSpec[];

export const metaPlacementPlan = defineTool({
  id: 'meta-placement-plan',
  fields: placementFields,
  need: ['budget', 'assets'],
  task: [
    '你是 Meta 廣告顧問，根據使用者的預算、目標與現有素材，建議 Facebook 與 Instagram 的版位組合。',
    NO_LIVE_DATA,
    '你不知道目前的 CPM、CPC 或各版位的實際成本，不要估算金額。使用者有貼自己的版位成效時，才依那些數字比較；沒有時，只說各版位成本「通常」的相對高低並標〔需自行查證〕。',
    '輸出格式：',
    '1. 建議做法：自動版位或手動版位，二選一並說明依據，需符合使用者的預算與素材量。',
    '2. 版位表：版位、建議（優先、可加、先避開）、理由、需要的素材比例。',
    '3. 素材缺口：目前素材還缺哪些比例或形式，列出最先補的一項。',
    '4. 第一週觀察：要看哪三個指標，以及何時決定關掉哪些版位。',
    '素材尺寸以常見比例（如 1:1、4:5、9:16）描述，不寫具體像素以免過時，並提醒到官方說明確認。全文 600 字以內。',
  ].join('\n'),
  limits: [
    '版位名稱與素材規格以 Meta 官方說明為準。',
    '助理不知道實際成本，請以你自己的廣告後台數字判斷。',
  ],
});

const negativeFields = [
  { key: 'product', label: '產品或服務', kind: 'text', default: '冷萃咖啡濾掛包，網路販售' },
  {
    key: 'exclude',
    label: '想排除的搜尋',
    kind: 'textarea',
    rows: 3,
    default: '找工作、免費試喝、咖啡機維修、實體店面地址',
    hint: '寫你已知道不想要的流量類型。',
  },
  {
    key: 'keywords',
    label: '目前投放的關鍵字',
    kind: 'textarea',
    rows: 3,
    default: '濾掛咖啡\n冷萃咖啡\n咖啡禮盒',
  },
] as const satisfies readonly FieldSpec[];

export const negativeKeywordList = defineTool({
  id: 'negative-keyword-list',
  fields: negativeFields,
  need: ['product'],
  task: [
    '你是 Google Ads 搜尋廣告顧問，要為使用者的產品列出否定關鍵字候選。',
    '你不知道使用者帳戶的實際搜尋字詞，所以輸出只是候選，並要提醒使用者用搜尋字詞報表驗證。',
    '輸出格式：依類型分成 6 組以上（例如求職與課程、免費與試用、維修與零件、不同商品類別、資訊型查詢、競品或無關品牌），每組至少 8 個詞。',
    '每組用表格，欄位為「否定關鍵字、建議比對方式（廣泛、詞組、完全）、風險」。「風險」欄標出可能誤擋到有效搜尋的詞，例如與使用者目前投放的關鍵字重疊的詞。',
    '不要列出會封鎖使用者目前投放關鍵字的詞。最後附一段「匯入前檢查」，3 項以內。全文以繁體中文搜尋用語為主。',
  ].join('\n'),
  limits: ['否定關鍵字太廣會擋掉有效流量。上線前對照搜尋字詞報表，並先從詞組或完全比對開始。'],
});

const keywordFields = [
  { key: 'industry', label: '產業', kind: 'text', default: '精品咖啡電商' },
  {
    key: 'product',
    label: '商品描述或網址',
    kind: 'textarea',
    rows: 3,
    default: '冷萃咖啡濾掛包，淺焙單品豆，每盒 10 包，單價 380 元。',
  },
  {
    key: 'data',
    label: '你已有的搜尋資料',
    kind: 'textarea',
    rows: 4,
    default: '',
    hint: '可以貼上 Search Console 或關鍵字工具匯出的詞、搜尋量與點擊；沒有就留白。',
  },
] as const satisfies readonly FieldSpec[];

export const keywordShortlist = defineTool({
  id: 'keyword-shortlist',
  fields: keywordFields,
  need: ['industry', 'product'],
  task: [
    '你是搜尋行銷顧問，要為使用者的商品挑出值得優先投放的 10 個關鍵字。',
    NO_LIVE_DATA,
    '你沒有搜尋量與競爭程度資料，不要給搜尋量、單次點擊價格或確切的難度分數。使用者貼了自己的資料時，以那些數字排序；沒有貼時，熱度與難度只能寫「高、中、低」的推測，並標〔需自行查證〕。',
    '輸出格式：',
    '1. 表格：關鍵字、類型（品牌、商品、問題、比較）、搜尋意圖（了解、比較、購買）、熱度推測、難度推測、推薦理由。',
    '2. 先做的三個詞：說明為什麼適合起步。',
    '3. 內容佈局：每個詞建議對應的頁面類型（商品頁、分類頁、文章）。',
    '4. 驗證步驟：用哪個免費工具確認搜尋量。',
    '全文 600 字以內。',
  ].join('\n'),
  limits: ['熱度與難度是推測。投放前用關鍵字規劃工具或 Search Console 確認實際搜尋量。'],
});

const pageFields = [
  {
    key: 'copy',
    label: '活動頁文案',
    kind: 'textarea',
    rows: 10,
    default:
      '【夏日冷萃節】首購 85 折\n冷水泡一晚，早上就能喝\n淺焙單品豆，每包 12 公克\n限時 7/31 前，滿 1,000 元免運\n立即選購',
    wide: true,
  },
  { key: 'audience', label: '目標客群', kind: 'text', default: '想在家做冷萃的上班族' },
  { key: 'goal', label: '頁面目標', kind: 'text', default: '讓新客完成首購' },
] as const satisfies readonly FieldSpec[];

export const landingPageAudit = defineTool({
  id: 'landing-page-audit',
  fields: pageFields,
  need: ['copy'],
  task: [
    '你是轉換率顧問，要檢查使用者貼上的活動頁文案。你只看得到文字，看不到版面與圖片。',
    '輸出格式：',
    '1. 表格：面向（價值主張、信任、急迫性、行動呼籲、異議處理、手機閱讀）、分數（1 到 5）、依據（引用文案中的一句話；找不到時寫「文案中沒有」）。',
    '2. 逐區塊建議：依文案出現的順序，每個區塊寫一個問題與一句改寫範例。改寫只能用文案中已有的事實，缺的事實用〔待補：…〕。',
    '3. 最該先修的三件事，依對轉換影響排序。',
    '急迫性必須有真實的期限或數量，不要建議編造倒數或庫存。全文 700 字以內。',
  ].join('\n'),
  limits: ['分數是文案審稿意見，不是轉換率預測。版面、圖片與載入速度要另外檢查。'],
});

export const tools: readonly AiToolSpec[] = [
  adAutomationCheck,
  adMetricsDiagnosis,
  adAudiencePlan,
  adCreativeReview,
  metaPlacementPlan,
  negativeKeywordList,
  keywordShortlist,
  landingPageAudit,
];
