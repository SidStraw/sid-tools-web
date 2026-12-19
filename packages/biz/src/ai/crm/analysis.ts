import { InputError, readText, type FieldSpec } from '../../format';
import { BASE_RULES, required, type AiToolSpec } from '../shared';
import { describe, PRIVACY_LIMIT } from './helpers';

// --- 會員成長提案 -------------------------------------------------------

const proposalFields = [
  { key: 'brand', label: '品牌與產業', kind: 'text', default: '小日子選物，生活雜貨電商' },
  {
    key: 'status',
    label: '目前的會員現況',
    kind: 'textarea',
    rows: 5,
    default:
      '會員 8,000 人，近 90 天有購買的約 18%\n回購率 22%，平均客單價 900 元\nLINE 好友 6,500 人，封鎖率 24%\n目前沒有會員等級，只有一次性的首購優惠',
    hint: '貼上其他工具產生的結果，或你自己整理的數據摘要。',
  },
  {
    key: 'goal',
    label: '三個月目標',
    kind: 'text',
    default: '回購率提高到 30%，LINE 封鎖率降到 18%',
  },
  {
    key: 'budget',
    label: '三個月總預算',
    kind: 'money',
    default: '150000',
    unit: '元',
    min: 0,
    max: 1000000000,
  },
  {
    key: 'limits',
    label: '限制條件',
    kind: 'text',
    default: '行銷只有 1.5 人，沒有工程師支援',
    hint: '可以不填。',
  },
] as const satisfies readonly FieldSpec[];

export const growthProposal: AiToolSpec = {
  id: 'growth-proposal',
  fields: proposalFields,
  prompt(values) {
    required(values, proposalFields, 'status');
    required(values, proposalFields, 'goal');
    const data = describe(proposalFields, values, ['brand', 'status', 'goal', 'budget', 'limits']);
    return {
      system: `${BASE_RULES}
你負責撰寫三個月的會員成長提案。
輸出：
1. 現況診斷：用使用者提供的數據列出三個主要問題與可能的根因，標明哪些是推論。
2. 三個月計畫：以月為單位，每月三項行動，各含負責的工作、完成標準與要追蹤的指標。
3. 預算分配：依使用者的總預算分配到各行動，總和不得超過預算，附比例。
4. 風險與備案：至少三項。
5. 15 張簡報的大綱，每張只寫標題與一句重點。
提案要符合使用者的人力與資源限制。目標與數據沒有提供的部分用「〔待補：…〕」。`,
      user: data,
    };
  },
  limits: [
    '本站不會儲存其他工具的結果，請自己把需要的數據與結果摘要貼在「目前的會員現況」。',
    PRIVACY_LIMIT,
    '提案中的預期成效是推論，不是保證。',
  ],
};

// --- 月度會員回顧 -------------------------------------------------------

const reviewFields = [
  { key: 'month', label: '月份', kind: 'text', default: '2026 年 11 月' },
  {
    key: 'metrics',
    label: '本月與上月指標',
    kind: 'textarea',
    rows: 6,
    default:
      '新註冊：本月 520，上月 610，目標 600\n活躍會員：本月 1,450，上月 1,380\n沉睡會員：本月 3,900，上月 3,700\nVIP 會員：本月 160，上月 152\n會員平均 LTV：本月 2,350 元，上月 2,300 元\n流失率：本月 4.2%，上月 3.6%',
    hint: '每行一個指標，寫出本月、上月，有目標也一併寫。',
  },
  {
    key: 'highlights',
    label: '本月亮點',
    kind: 'textarea',
    rows: 2,
    default: '雙 11 前舉辦 VIP 搶先購，VIP 回購率明顯提高',
    hint: '可以不填。',
  },
  {
    key: 'warnings',
    label: '本月警訊',
    kind: 'textarea',
    rows: 2,
    default: '新註冊低於目標；LINE 封鎖數在大檔期後增加',
    hint: '可以不填。',
  },
] as const satisfies readonly FieldSpec[];

export const monthlyMemberReview: AiToolSpec = {
  id: 'monthly-member-review',
  fields: reviewFields,
  prompt(values) {
    required(values, reviewFields, 'month');
    required(values, reviewFields, 'metrics');
    const data = describe(reviewFields, values, ['month', 'metrics', 'highlights', 'warnings']);
    return {
      system: `${BASE_RULES}
你負責撰寫會員經營月報。
輸出：
1. KPI 表：每項指標的本月、上月、變動（用數字與百分比，自行計算並檢查）、是否達標。
2. 本月成果與未達標項目。
3. 針對最重要的一到兩個未達標項目做「5 個為什麼」，每一層標明是事實還是推測，最後給出需要查證的資料。
4. 下月行動清單，分 P0（本週必做）、P1、P2，每項有負責的工作與完成標準。
5. 一則適合貼到 LINE 或 Slack 的短版（150 字內），以及給主管看的三句摘要。
只使用使用者提供的數字；沒有的指標不要補。`,
      user: data,
    };
  },
  limits: ['根因分析是依有限的數字推測，需要用實際的活動紀錄與後台資料查證。', PRIVACY_LIMIT],
};

// --- 銷售話術 -----------------------------------------------------------

const pitchFields = [
  {
    key: 'customer',
    label: '客戶資料',
    kind: 'textarea',
    rows: 4,
    default:
      '35 歲左右，行銷主管\n過去買過兩次香氛蠟燭，偏好木質調\n最近一次購買在 3 個月前\n重視包裝質感，常買來送朋友',
    hint: '用特徵描述，不要寫姓名與聯絡方式。',
  },
  {
    key: 'products',
    label: '候選商品',
    kind: 'textarea',
    rows: 4,
    default: '雪松木質香氛蠟燭 480 元\n擴香竹 720 元\n三入禮盒組 1,280 元',
    hint: '2 到 4 個，一行一個，附價格與特色。',
  },
  { key: 'brand', label: '品牌名稱', kind: 'text', default: '小日子選物' },
] as const satisfies readonly FieldSpec[];

export const salesPitch: AiToolSpec = {
  id: 'sales-pitch',
  fields: pitchFields,
  prompt(values) {
    required(values, pitchFields, 'customer');
    const products = required(values, pitchFields, 'products');
    const count = products.split('\n').filter((line) => line.trim()).length;
    if (count < 2 || count > 4) {
      throw new InputError('候選商品要填 2 到 4 個，一行一個。');
    }
    const data = describe(pitchFields, values, ['brand', 'customer', 'products']);
    return {
      system: `${BASE_RULES}
你負責為單一客戶挑選最適合的商品並撰寫成交話術。
輸出：
1. 推薦的商品與理由，只根據客戶資料與商品特色判斷；寫出把握程度（高、中、低）與判斷不足之處。
2. 提案架構：破冰、核心提案、可能的疑慮與回應、行動呼籲。
3. 三個版本的腳本：LINE 訊息（100 字內）、Email（含主旨）、電話（約一分鐘的口語稿）。
4. 建議的聯絡時機。
不要使用製造緊迫感的虛假說法（例如不實的限量或倒數），不要暗示你知道客戶沒有提供的私人資訊。`,
      user: data,
    };
  },
  limits: [PRIVACY_LIMIT, '話術是草稿，送出前請確認價格、庫存與客戶是否同意被聯絡。'],
};

// --- 沉睡會員名單查詢 ---------------------------------------------------

const dormantFields = [
  {
    key: 'platform',
    label: '平台',
    kind: 'select',
    default: 'shopify',
    options: [
      { value: 'shopify', label: 'Shopify' },
      { value: 'shopline', label: 'SHOPLINE' },
      { value: '91app', label: '91APP' },
      { value: 'woocommerce', label: 'WooCommerce' },
      { value: 'cyberbiz', label: 'CYBERBIZ' },
      { value: 'custom', label: '自架資料庫（SQL）' },
    ],
  },
  { key: 'days', label: '沉睡天數', kind: 'integer', default: '90', unit: '天', min: 1, max: 3650 },
  { key: 'tier', label: '會員等級', kind: 'text', default: '全部等級', hint: '例如「金卡以上」。' },
  {
    key: 'size',
    label: '會員總數',
    kind: 'integer',
    default: '8000',
    unit: '人',
    min: 0,
    max: 100000000,
    hint: '可以不填。',
  },
  {
    key: 'schema',
    label: '資料表或欄位名稱',
    kind: 'textarea',
    rows: 4,
    default: 'members(id, level, created_at)\norders(id, member_id, paid_at, total)',
    hint: '自架資料庫與 WooCommerce 才需要；請改成你實際的資料表與欄位。',
  },
] as const satisfies readonly FieldSpec[];

export const dormantMemberQuery: AiToolSpec = {
  id: 'dormant-member-query',
  fields: dormantFields,
  prompt(values) {
    required(values, dormantFields, 'platform');
    required(values, dormantFields, 'days');
    const platform = readText(values, 'platform');
    const data = describe(dormantFields, values, ['platform', 'days', 'tier', 'size', 'schema']);
    return {
      system: `${BASE_RULES}
你負責說明如何從指定平台找出超過指定天數沒有購買的會員。
輸出：
1. 依平台給出操作步驟：Shopify、SHOPLINE、91APP 說明後台建立客群或區隔的條件；CYBERBIZ 與試算表說明匯出訂單後的公式；WooCommerce 與自架資料庫給 SQL。平台後台介面常更新，請提醒使用者以官方文件與目前畫面為準，不確定的選單名稱用「〔待補：…〕」。
2. ${platform === 'custom' || platform === 'woocommerce' ? 'SQL 必須標明是範例，欄位與資料表名稱要依使用者的結構調整；使用者沒有提供結構時，先請使用者提供資料表與欄位名稱，再給用範例名稱的版本。SQL 只做查詢（SELECT），不要包含修改或刪除資料的語句。' : '不需要寫 SQL，除非平台提供查詢功能。'}
3. 建議匯出的欄位（只列行銷必要的，不包含不必要的個資）。
4. 有提供會員總數時，用「天數」估算名單可能的規模範圍，並說明這只是粗估，要以實際查詢結果為準。
最後加一段「執行前檢查」：先在測試或唯讀環境執行，確認筆數合理。`,
      user: data,
    };
  },
  limits: [
    'SQL 與後台步驟只是範例，請依自己的資料表結構與平台目前的畫面調整，並先在測試環境確認。',
    '匯出的名單含個人資料，請限制存取並在使用後刪除。',
  ],
};

// --- 顧客原話整理 -------------------------------------------------------

const vocFields = [
  {
    key: 'voices',
    label: '顧客原話',
    kind: 'textarea',
    rows: 7,
    default:
      '蠟燭味道很好聞，但燒到一半就開始黑煙，有點擔心\n包裝很漂亮，送人很有面子\n價格比超市貴，我不知道值不值得\n想買擴香，但怕味道太濃，有沒有試用組？\n上次買的燭台太小，希望尺寸寫清楚',
    hint: '貼上評價、留言或客服紀錄，一行一則，去掉姓名與聯絡方式。',
  },
  {
    key: 'persona',
    label: '客型草稿',
    kind: 'textarea',
    rows: 3,
    default: '28 到 38 歲的上班族，重視生活質感，會買來自用或送禮',
    hint: '可以不填。',
  },
] as const satisfies readonly FieldSpec[];

export const vocPersona: AiToolSpec = {
  id: 'voc-persona',
  fields: vocFields,
  prompt(values) {
    required(values, vocFields, 'voices');
    const data = describe(vocFields, values, ['persona', 'voices']);
    return {
      system: `${BASE_RULES}
你負責從顧客原話整理客型的痛點、用語與反對意見。
輸出：
1. 痛點、顧客用語、反對意見三個區塊，每項都要附上支持它的原話（逐字引用，不要改寫）；只有一則原話支持的項目標記「單一來源」。
2. 沒有原話支持的客型草稿內容，標為「草稿內容，沒有原話佐證」。
3. 顧客用語銀行：依主題分類，列出可以直接用在文案的原詞。
4. 資料不足之處，與建議再蒐集的問題。
不要自行新增原話裡沒有出現的痛點或說法。`,
      user: data,
    };
  },
  limits: [PRIVACY_LIMIT, '原話數量少的時候，歸納的結果只代表這幾則；請用更多資料驗證。'],
};

export const tools: readonly AiToolSpec[] = [
  growthProposal,
  monthlyMemberReview,
  salesPitch,
  dormantMemberQuery,
  vocPersona,
];
