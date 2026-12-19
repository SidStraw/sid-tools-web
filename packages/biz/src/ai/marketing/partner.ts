import { readNumber, type FieldSpec } from '../../format';
import type { AiToolSpec } from '../shared';
import { defineTool } from './define';

const kolFields = [
  { key: 'product', label: '商品或服務', kind: 'text', default: '冷萃咖啡濾掛包禮盒，售價 680 元' },
  { key: 'goal', label: '合作目標', kind: 'text', default: '新品曝光與官網導流，不要求銷售保證' },
  {
    key: 'format',
    label: '合作形式',
    kind: 'select',
    default: 'post',
    options: [
      { value: 'post', label: '圖文貼文' },
      { value: 'video', label: '短影片' },
      { value: 'live', label: '直播或活動' },
      { value: 'affiliate', label: '分潤連結' },
    ],
  },
  {
    key: 'deliverables',
    label: '交付項目與日期',
    kind: 'textarea',
    rows: 4,
    default:
      'Instagram 貼文 1 則：初稿 8/10，上線 8/17\nInstagram 限時動態 3 則：上線 8/17 到 8/19',
    hint: '一行一項，寫平台、數量與日期。',
  },
  {
    key: 'messages',
    label: '重點與禁說內容',
    kind: 'textarea',
    rows: 3,
    default: '重點：冷水泡 8 小時、淺焙花香\n不可說：減肥、提神治療、功效保證',
  },
  {
    key: 'revisions',
    label: '修改次數與回覆天數',
    kind: 'text',
    default: '每則修改 2 次，每次 3 天內回覆',
  },
  {
    key: 'license',
    label: '素材授權',
    kind: 'text',
    default: '品牌方可在官網與社群使用 90 天，不含付費廣告',
  },
  {
    key: 'fee',
    label: '費用與付款方式',
    kind: 'text',
    default: '總費用 15,000 元，上線後 14 天內付款',
  },
] as const satisfies readonly FieldSpec[];

export const kolBrief = defineTool({
  id: 'kol-brief',
  fields: kolFields,
  need: ['product', 'deliverables'],
  task: [
    '你是品牌合作窗口，要根據使用者填的條件寫給創作者的合作 brief 與條款草稿。',
    '條款只是談合約前的討論稿，不是法律意見，也不能取代律師審閱。',
    '輸出格式：',
    '1. 合作 brief：合作背景、商品重點、內容方向、必須與禁止說的內容。禁說內容要寫成明確條列。',
    '2. 交付時程表：用表格列出每個項目的初稿日、回覆截止日與上線日。依使用者填的修改次數與回覆天數檢查時程是否足夠，不足時在表格後明確警示。日期缺少年份時用〔待補：年份〕。',
    '3. 條款草稿：分成素材授權、費用與付款、驗收與修改、下架與終止四段，每段 3 項內，只依使用者填的條件撰寫，缺少的條件用〔待補：…〕。授權到期日以上線日加授權天數計算，並列出算式。',
    '4. 業配揭露：提醒創作者必須清楚標示合作關係，並建議使用者到公平交易委員會網站查詢最新的揭露規範，不要編造條文或網址。',
    '5. 簽約前建議使用者確認的三件事。',
  ].join('\n'),
  limits: [
    '條款是討論稿，不是法律意見。簽約前請由律師或熟悉的法務審閱。',
    '業配揭露與廣告法規要查證官方最新規範。',
  ],
});

const lotteryFields = [
  {
    key: 'rules',
    label: '活動辦法',
    kind: 'textarea',
    rows: 6,
    default:
      '活動期間：8/1 到 8/31\n參加方式：追蹤官方 Instagram，在貼文留言並標記 2 位朋友\n抽出 10 名，每名可得 1,000 元購物金\n中獎者需提供姓名、身分證字號與地址以便寄送\n主辦單位保留修改活動內容的權利',
    wide: true,
  },
  {
    key: 'prize',
    label: '獎項與價值',
    kind: 'text',
    default: '購物金 1,000 元 × 10 名，總價值 10,000 元',
  },
  { key: 'data', label: '蒐集的個人資料', kind: 'text', default: '姓名、身分證字號、電話、地址' },
  {
    key: 'platform',
    label: '活動平台',
    kind: 'select',
    default: 'instagram',
    options: [
      { value: 'instagram', label: 'Instagram' },
      { value: 'facebook', label: 'Facebook' },
      { value: 'line', label: 'LINE' },
      { value: 'website', label: '自家網站' },
    ],
  },
] as const satisfies readonly FieldSpec[];

export const lotteryChecklist = defineTool({
  id: 'lottery-checklist',
  fields: lotteryFields,
  need: ['rules'],
  task: [
    '你要為台灣的抽獎活動辦法整理一份「待確認事項清單」，協助使用者在送審或請教專業人士前先自我檢查。',
    '你不是律師，輸出不是法律意見。不要下「合法」「違法」「一定會罰」這類結論，也不要引用具體條號、罰款金額或稅率，除非是使用者自己提供的。改用「可能有疑慮」「建議確認」並寫出要查證的法規名稱。',
    '檢查面向：個人資料蒐集與告知（個人資料保護法）、對消費者的資訊揭露與活動辦法的明確性（消費者保護相關規範）、獎項與廣告表示是否可能引起誤認（公平交易相關規範）、活動平台的使用規範、獎項的所得稅與扣繳（國稅局規範）。',
    '輸出格式：',
    '1. 一句話說明這是檢查清單，不是法律意見。',
    '2. 表格：面向、辦法中的哪句話、可能的疑慮、關注程度（高、中、低）、建議修改方向。只列出辦法中實際有的內容，沒寫的重要事項放到第 3 點。',
    '3. 辦法裡沒寫但常需要的項目（例如主辦單位、開獎時間與方式、領獎期限、個資用途與保存期間、平台免責聲明）。',
    '4. 可複製的告知文字草稿：個資蒐集告知，150 字內，用〔待補：…〕標出要填的資訊。',
    '5. 查證建議：列出要查閱的官方來源名稱（例如全國法規資料庫、財政部或國稅局、平台官方規範），請使用者自行確認最新條文。',
  ].join('\n'),
  limits: [
    '這不是法律意見。上線前請查閱最新法規，或請專業人士審閱。',
    '獎品稅務與扣繳依獎項種類與金額而定，請向國稅局或會計師確認。',
  ],
});

const cobrandFields = [
  {
    key: 'own',
    label: '自家品牌',
    kind: 'textarea',
    rows: 3,
    default: '小日子選物，線上咖啡與沖泡器具，會員約 8,000 人，月營收約 120 萬元',
  },
  {
    key: 'partner',
    label: '想合作的品牌',
    kind: 'textarea',
    rows: 3,
    default: '山嵐茶行，台灣高山茶，有 3 間實體店，Instagram 追蹤約 2 萬人',
  },
  { key: 'goal', label: '合作目的', kind: 'text', default: '互相導入新客，不想大量折價' },
] as const satisfies readonly FieldSpec[];

export const cobrandReview = defineTool({
  id: 'cobrand-review',
  fields: cobrandFields,
  need: ['own', 'partner'],
  task: [
    '你是品牌合作顧問，要評估兩個品牌是否適合異業合作，並寫提案信。',
    '你只能根據使用者提供的描述評估，不要引用你對對方品牌的其他認識；資訊不足的項目寫「資訊不足」。',
    '輸出格式：',
    '1. 評分表：客群重疊度、品牌調性相容、雙方規模是否對等、資源互補、風險，各 0 到 10 分並寫一句依據。分數是估計，要註明。',
    '2. 合作模式：資源互換、聯名活動、聯名商品三者的適合度排序，各寫一句理由與第一步做法。',
    '3. 注意事項：至少 2 項，例如規模差距太大、品牌形象衝突、成本與收益分配沒談。',
    '4. 提案信：主旨一行，內文 200 字內，提出一個具體的小規模合作，不給對方壓力。缺少的資訊用〔待補：…〕。',
  ].join('\n'),
  limits: ['評分只依你提供的描述。寄出提案前，自己先研究對方品牌的近況與口碑。'],
});

const referralFields = [
  { key: 'brand', label: '品牌與商品', kind: 'text', default: '小日子選物，精品咖啡與沖泡器具' },
  { key: 'aov', label: '客單價', kind: 'money', default: '600', unit: '元', min: 1, max: 1000000 },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '45', unit: '%', min: 1, max: 100 },
  {
    key: 'share',
    label: '發出邀請的會員比例',
    kind: 'percent',
    default: '10',
    unit: '%',
    min: 0,
    max: 100,
    hint: '實際寄出邀請的會員占比。',
  },
  { key: 'invites', label: '每人平均邀請人數', kind: 'number', default: '3', min: 0, max: 100 },
  {
    key: 'conversion',
    label: '受邀者首購率',
    kind: 'percent',
    default: '15',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'rewardA',
    label: '推薦人獎勵',
    kind: 'money',
    default: '60',
    unit: '元',
    min: 0,
    max: 100000,
  },
  {
    key: 'rewardB',
    label: '受邀者獎勵',
    kind: 'money',
    default: '60',
    unit: '元',
    min: 0,
    max: 100000,
  },
] as const satisfies readonly FieldSpec[];

export const referralProgramDesign = defineTool({
  id: 'referral-program-design',
  fields: referralFields,
  need: ['brand'],
  task: [
    '你是會員成長顧問，要設計雙方都有獎勵的推薦機制。',
    '使用者訊息末尾已列出程式算好的病毒係數與每筆推薦成本，請直接引用，不要重新計算或改動數字。',
    '輸出格式：',
    '1. 對算好的數字做解讀：病毒係數是否小於 1、每筆推薦的獎勵成本與首購毛利比較，各一句話，並說明這些數字是假設而非預測。',
    '2. 獎勵設計：推薦人與受邀者的獎勵形式，建議用購物金或折扣而非現金，並設定使用條件。',
    '3. 分級：最多三級的推薦等級與條件。',
    '4. 防刷機制：至少 4 條，例如同裝置、同地址、同付款方式不計入，獎勵在訂單過鑑賞期後才發放。',
    '5. 文案：邀請訊息 60 字內、受邀者落地頁標題與說明、獎勵通知。',
    '6. 上線步驟：先用小範圍測試的三個步驟與要看的指標。',
  ].join('\n'),
  limits: [
    '病毒係數是用你填的假設算出來的，真實值要上線測試後才知道。',
    '獎勵發放的條件請寫進活動辦法，避免後續爭議。',
  ],
  derive(values) {
    const aov = readNumber(values, referralFields, 'aov');
    const margin = readNumber(values, referralFields, 'margin');
    const share = readNumber(values, referralFields, 'share');
    const invites = readNumber(values, referralFields, 'invites');
    const conversion = readNumber(values, referralFields, 'conversion');
    const reward =
      readNumber(values, referralFields, 'rewardA') + readNumber(values, referralFields, 'rewardB');
    const k = share * invites * conversion;
    const profit = aov * margin;
    const round = (n: number) => Math.round(n * 100) / 100;
    return [
      '',
      '程式算好的數字：',
      `病毒係數 K = 邀請比例 × 平均邀請人數 × 首購率 = ${round(k)}`,
      `每筆成功推薦的獎勵成本 = 推薦人獎勵 + 受邀者獎勵 = ${reward} 元`,
      `首購毛利 = 客單價 × 毛利率 = ${round(profit)} 元`,
      `首購毛利扣除獎勵成本 = ${round(profit - reward)} 元`,
    ];
  },
});

export const tools: readonly AiToolSpec[] = [
  kolBrief,
  lotteryChecklist,
  cobrandReview,
  referralProgramDesign,
];
