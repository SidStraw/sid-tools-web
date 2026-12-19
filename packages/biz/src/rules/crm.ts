import {
  formatMoney,
  formatNumber,
  formatPercent,
  InputError,
  readNumber,
  readText,
  readToggle,
  type FieldSpec,
  type ResultTable,
  type ToolSpec,
} from '../format';
import { addDays, capRows, formatDate, parseDate, taipeiToday } from './shared';

// ---------- 廣告受眾名單檢查 ----------

const disposableDomains = [
  'mailinator.com',
  'guerrillamail.com',
  'sharklasers.com',
  '10minutemail.com',
  'temp-mail.org',
  'tempmail.com',
  'yopmail.com',
  'trashmail.com',
  'getnada.com',
  'maildrop.cc',
  'dispostable.com',
  'throwawaymail.com',
  'fakeinbox.com',
  'mintemail.com',
  'mohmal.com',
] as const;

const domainTypos: Readonly<Record<string, string>> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmali.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'yaho.com.tw': 'yahoo.com.tw',
  'yahooo.com.tw': 'yahoo.com.tw',
  'yahoo.com.t': 'yahoo.com.tw',
  'yahoo.con.tw': 'yahoo.com.tw',
  'yahoo.com.tww': 'yahoo.com.tw',
  'outlok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'iclould.com': 'icloud.com',
  'icloud.co': 'icloud.com',
};

const roleLocals = [
  'info',
  'service',
  'services',
  'support',
  'admin',
  'sales',
  'contact',
  'hr',
  'office',
  'marketing',
  'billing',
  'noreply',
  'no-reply',
  'webmaster',
  'postmaster',
  'cs',
  'help',
] as const;

const fakeLocals = [
  'test',
  'abc',
  'asdf',
  'aaa',
  'qwerty',
  'xxx',
  'none',
  'null',
  'noemail',
  'example',
  '123',
  '1234',
  '12345',
] as const;
const fakeDomains = ['example.com', 'example.org', 'example.net', 'test.com'] as const;

const emailPattern =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/;

const audienceFields = [
  {
    key: 'data',
    label: 'Email 名單',
    kind: 'textarea',
    default: [
      'amy.chen@gmail.com',
      ' Bob.Lin@Yahoo.com.tw ',
      'amy.chen@gmail.com',
      'carol@gmial.com',
      'service@shop.example.tw',
      'test@test.com',
      'dave@mailinator.com',
      'eric.wang@outlook',
      'fiona.huang@hotmail.com',
    ].join('\n'),
    rows: 9,
    hint: '一行一個，或用逗號分隔。',
  },
  {
    key: 'excludeRole',
    label: '排除公司共用信箱',
    kind: 'toggle',
    default: 'true',
    hint: '例如 service@、info@，通常對不到個人的社群帳號。',
  },
] as const satisfies readonly FieldSpec[];

export const audienceListCheck: ToolSpec = {
  id: 'audience-list-check',
  fields: audienceFields,
  compute(values) {
    const excludeRole = readToggle(values, 'excludeRole');
    const raw = readText(values, 'data')
      .split(/[\n,;]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (raw.length === 0) throw new InputError('請貼上 Email 名單。');
    if (raw.length > 50_000) throw new InputError('名單最多 50,000 筆，請分批檢查。');
    const seen = new Set<string>();
    const issues: { index: number; original: string; problem: string; action: string }[] = [];
    const clean: string[] = [];
    let fixed = 0;
    raw.forEach((original, i) => {
      let email = original
        .replace(/^["'<]+|["'>]+$/g, '')
        .replace(/＠/g, '@')
        .toLowerCase()
        .trim();
      const add = (problem: string, action: string) =>
        issues.push({ index: i + 1, original, problem, action });
      if (!emailPattern.test(email) || email.includes('..')) return add('格式錯誤', '排除');
      const [local, domain] = email.split('@') as [string, string];
      const typo = domainTypos[domain];
      if (typo) {
        email = `${local}@${typo}`;
        fixed++;
        add(`網域疑似打錯（${domain}）`, `改成 ${email}`);
      }
      if (seen.has(email)) return add('重複', '排除');
      seen.add(email);
      if ((disposableDomains as readonly string[]).includes(domain)) return add('免洗信箱', '排除');
      if (
        (fakeLocals as readonly string[]).includes(local) ||
        (fakeDomains as readonly string[]).includes(domain)
      )
        return add('疑似假資料', '排除');
      if ((roleLocals as readonly string[]).includes(local)) {
        add('公司共用信箱', excludeRole ? '排除' : '保留');
        if (excludeRole) return;
      }
      clean.push(email);
    });
    const count = (problem: string) => issues.filter((i) => i.problem.startsWith(problem)).length;
    const { rows: shownIssues, cut } = capRows(issues);
    return {
      metrics: [
        { label: '可上傳', value: `${formatNumber(clean.length)} 筆`, tone: 'good' },
        {
          label: '排除',
          value: `${formatNumber(raw.length - clean.length)} 筆`,
          tone: raw.length > clean.length ? 'warn' : 'good',
        },
        { label: '修正網域', value: `${fixed} 筆` },
        { label: '原始筆數', value: `${formatNumber(raw.length)} 筆` },
      ],
      tables: [
        {
          caption: '問題清單',
          headers: ['第幾筆', '原始資料', '問題', '處理'],
          rows: shownIssues.map((i) => [String(i.index), i.original, i.problem, i.action]),
        },
        {
          caption: '檢查規則',
          headers: ['規則', '條件', '命中'],
          rows: [
            ['格式錯誤', '不符合「名稱@網域.頂級網域」格式', `${count('格式錯誤')} 筆`],
            [
              '網域疑似打錯',
              `內建 ${Object.keys(domainTypos).length} 個常見錯字，例如 gmial.com → gmail.com`,
              `${count('網域疑似打錯')} 筆`,
            ],
            ['重複', '轉小寫、去空白後相同', `${count('重複')} 筆`],
            [
              '免洗信箱',
              `內建 ${disposableDomains.length} 個臨時信箱網域`,
              `${count('免洗信箱')} 筆`,
            ],
            [
              '疑似假資料',
              '名稱是 test、abc、123 等，或網域是 example.com、test.com',
              `${count('疑似假資料')} 筆`,
            ],
            [
              '公司共用信箱',
              '名稱是 info、service、support、sales 等',
              `${count('公司共用信箱')} 筆`,
            ],
          ],
        },
        {
          caption: '可上傳名單',
          headers: ['email'],
          rows: capRows(clean).rows.map((e) => [e]),
        },
      ],
      notes: [
        '名單已轉成小寫並去掉前後空白，符合 Meta 和 Google 的格式要求；上傳時平台會再做 SHA256 雜湊。',
        ...(cut ? [`問題太多，只列出前 ${shownIssues.length} 筆。`] : []),
        ...(clean.length > 200
          ? [`可上傳名單只顯示前 200 筆，按「複製結果」也只會複製顯示的部分。`]
          : []),
      ],
    };
  },
  limits: [
    '免洗信箱、錯字和共用信箱清單是本站內建的常見樣本，不是完整清單。',
    '只檢查格式，不會寄信確認信箱是否存在。',
    '上傳名單前，請確認你取得這些 Email 時有告知會用於廣告行銷，並遵守個人資料保護法。',
  ],
  sources: [
    {
      label: 'Meta Marketing API：自訂廣告受眾資料格式',
      url: 'https://developers.facebook.com/docs/marketing-api/audiences/guides/custom-audiences',
      checked: '2026-12-20',
    },
    {
      label: 'Google Ads 說明：目標客戶比對資料格式',
      url: 'https://support.google.com/google-ads/answer/7476159',
      checked: '2026-12-20',
    },
  ],
};

// ---------- 推薦計畫漏斗分析 ----------

const referralFields = [
  { key: 'members', label: '會員總數', kind: 'integer', default: '20000', unit: '人', min: 1 },
  { key: 'invites', label: '本月寄出邀請', kind: 'integer', default: '3000', unit: '次', min: 0 },
  { key: 'clicks', label: '邀請連結點擊', kind: 'integer', default: '1200', unit: '次', min: 0 },
  { key: 'signups', label: '被推薦人註冊', kind: 'integer', default: '360', unit: '人', min: 0 },
  { key: 'purchases', label: '被推薦人首購', kind: 'integer', default: '120', unit: '筆', min: 0 },
  {
    key: 'reward',
    label: '每筆獎勵',
    kind: 'money',
    default: '100',
    unit: '元',
    min: 0,
    hint: '雙邊獎勵填單邊金額。',
  },
  {
    key: 'sides',
    label: '獎勵對象',
    kind: 'select',
    default: '2',
    options: [
      { value: '1', label: '只給推薦人' },
      { value: '2', label: '推薦人和被推薦人都給' },
    ],
  },
  { key: 'aov', label: '首購客單價', kind: 'money', default: '1200', unit: '元', min: 0 },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '45', unit: '%', min: 0, max: 100 },
  {
    key: 'mechanism',
    label: '推薦機制說明',
    kind: 'textarea',
    default: '會員分享專屬連結，好友首購滿 800 元後，雙方各得 100 元購物金。',
    rows: 3,
    hint: '寫出誰可以推薦、獎勵條件和發放時間。',
  },
] as const satisfies readonly FieldSpec[];

const multiLevelWords = [
  '多層',
  '上線',
  '下線',
  '層級',
  '下一代',
  '第二代',
  '第三代',
  '間接推薦',
  '組織獎金',
  '團隊業績',
  '下下線',
] as const;

export const referralFunnel: ToolSpec = {
  id: 'referral-funnel',
  fields: referralFields,
  compute(values) {
    const n = (key: (typeof referralFields)[number]['key']) =>
      readNumber(values, referralFields, key);
    const members = n('members');
    const invites = n('invites');
    const clicks = n('clicks');
    const signups = n('signups');
    const purchases = n('purchases');
    if (signups > clicks) throw new InputError('「被推薦人註冊」不能多於「邀請連結點擊」。');
    if (purchases > signups) throw new InputError('「被推薦人首購」不能多於「被推薦人註冊」。');
    const reward = n('reward') * (readText(values, 'sides') === '1' ? 1 : 2);
    const aov = n('aov');
    const margin = n('margin');
    const mechanism = readText(values, 'mechanism');
    const k = purchases / members;
    const totalReward = reward * purchases;
    const unitProfit = aov * margin - reward;
    const rate = (a: number, b: number) => (b > 0 ? a / b : Number.NaN);
    const steps = [
      ['邀請率', '寄出邀請 ÷ 會員總數', rate(invites, members)],
      ['點擊率', '點擊 ÷ 寄出邀請', rate(clicks, invites)],
      ['註冊率', '註冊 ÷ 點擊', rate(signups, clicks)],
      ['首購率', '首購 ÷ 註冊', rate(purchases, signups)],
    ] as const;
    const weakest = steps
      .slice(1)
      .filter((s) => Number.isFinite(s[2]))
      .sort((a, b) => a[2] - b[2])[0];
    const flagged = multiLevelWords.filter((w) => mechanism.includes(w));
    const checks: string[][] = [
      [
        'K 係數',
        'K ≥ 1 才會自己擴散',
        k >= 1 ? '符合' : '不符合',
        `本月 K = ${k.toFixed(3)}，每位會員帶來 ${k.toFixed(3)} 筆新顧客首購。`,
      ],
      [
        '獎勵成本',
        '每筆首購毛利要大於獎勵',
        unitProfit > 0 ? '符合' : '不符合',
        `首購毛利 ${formatMoney(aov * margin)} − 獎勵 ${formatMoney(reward)} = ${formatMoney(unitProfit)}。`,
      ],
      [
        '多層次獎勵',
        '機制說明不含多層級獎勵字詞',
        flagged.length ? '不符合' : '符合',
        flagged.length
          ? `找到「${flagged.join('、')}」。若獎勵會延伸到被推薦人再推薦的人，可能屬於多層次傳銷，開始前要向公平會報備。`
          : '沒有找到多層級獎勵字詞。',
      ],
    ];
    return {
      metrics: [
        {
          label: 'K 係數',
          value: k.toFixed(3),
          tone: k >= 1 ? 'good' : 'warn',
          note: '首購數 ÷ 會員總數',
        },
        {
          label: '每筆首購的獎勵成本',
          value: purchases ? formatMoney(totalReward / purchases) : '—',
        },
        { label: '每位註冊的獎勵成本', value: signups ? formatMoney(totalReward / signups) : '—' },
        { label: '本月獎勵總額', value: formatMoney(totalReward) },
        {
          label: '每筆首購淨毛利',
          value: formatMoney(unitProfit),
          tone: unitProfit > 0 ? 'good' : 'bad',
        },
      ],
      tables: [
        {
          caption: '漏斗轉換',
          headers: ['步驟', '公式', '轉換率'],
          rows: steps.map(([name, formula, value]) => [
            name,
            formula,
            Number.isFinite(value) ? formatPercent(value) : '—',
          ]),
        },
        { caption: '機制檢查', headers: ['項目', '規則', '結果', '理由'], rows: checks },
        {
          caption: '防作弊檢查清單',
          headers: ['風險', '做法'],
          rows: [
            ['自己推薦自己', '同一個付款資訊、收件地址或手機號碼的推薦不發獎勵。'],
            ['同一裝置大量註冊', '註冊要手機驗證，並限制同一裝置或 IP 的註冊數。'],
            ['首購後退貨', '獎勵在鑑賞期或退貨期結束後才發放。'],
            ['獎勵疊加套利', '推薦獎勵不和其他新客優惠疊加，或設定每人獎勵上限。'],
          ],
        },
        {
          caption: 'GA4 追蹤事件',
          headers: ['步驟', '事件', '建議參數'],
          rows: [
            ['寄出邀請', 'share', 'method: referral、content_type: referral_link'],
            ['被推薦人註冊', 'sign_up', 'method、自訂參數 referral_code'],
            ['被推薦人首購', 'purchase', 'transaction_id、value、currency、自訂參數 referral_code'],
          ],
        },
      ],
      notes: [
        ...(weakest
          ? [`轉換率最低的步驟是${weakest[0]}（${formatPercent(weakest[2])}），先從這一步改善。`]
          : []),
        'K 係數沒有可靠的同業基準，請和自己上個月比較。',
      ],
    };
  },
  limits: [
    'K 係數 = 被推薦人首購數 ÷ 會員總數，等於邀請率 × 每次邀請帶來的首購。',
    '獎勵在首購完成後發放；雙邊獎勵以單邊金額 × 2 計算。',
    '多層級字詞只是提醒，是否屬於多層次傳銷依多層次傳銷管理法第 3 條的定義判斷，不是法律意見。',
  ],
  sources: [
    {
      label: '多層次傳銷管理法第 3 條',
      url: 'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=J0150017&flno=3',
      checked: '2026-12-20',
    },
    {
      label: '多層次傳銷管理法第 6 條（報備）',
      url: 'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=J0150017&flno=6',
      checked: '2026-12-20',
    },
    {
      label: 'GA4 建議事件',
      url: 'https://developers.google.com/analytics/devguides/collection/ga4/reference/events',
      checked: '2026-12-20',
    },
  ],
};

// ---------- 品牌原型測驗 ----------

type Archetype =
  | 'innocent'
  | 'explorer'
  | 'sage'
  | 'hero'
  | 'outlaw'
  | 'magician'
  | 'everyman'
  | 'lover'
  | 'jester'
  | 'caregiver'
  | 'creator'
  | 'ruler';

/** Tone positions on four axes, 1 = left label, 5 = right label. */
interface ArchetypeInfo {
  name: string;
  drive: string;
  voice: string;
  tone: readonly [number, number, number, number];
}

export const archetypes: Readonly<Record<Archetype, ArchetypeInfo>> = {
  innocent: {
    name: '天真者',
    drive: '單純、安心、樂觀',
    voice: '用簡單、正面的句子，少用專業術語，強調安心和自然',
    tone: [3, 4, 2, 2],
  },
  explorer: {
    name: '探險家',
    drive: '自由、新鮮、發現',
    voice: '用動詞開頭，描寫場景和可能性，鼓勵嘗試',
    tone: [3, 4, 3, 2],
  },
  sage: {
    name: '智者',
    drive: '知識、真相、理解',
    voice: '先給事實和數據，再給結論，用詞精準',
    tone: [5, 2, 2, 4],
  },
  hero: {
    name: '英雄',
    drive: '突破、成就、勇氣',
    voice: '用短句和行動詞，強調目標與成果',
    tone: [4, 3, 2, 1],
  },
  outlaw: {
    name: '叛逆者',
    drive: '打破規則、改變現況',
    voice: '直接點出產業問題，語氣大膽，敢說不',
    tone: [2, 5, 5, 2],
  },
  magician: {
    name: '魔法師',
    drive: '轉變、驚奇、實現願景',
    voice: '描寫使用前後的轉變，營造驚喜感',
    tone: [3, 3, 2, 2],
  },
  everyman: {
    name: '凡人',
    drive: '歸屬、實在、被理解',
    voice: '用日常口語和生活例子，不誇大',
    tone: [3, 5, 2, 3],
  },
  lover: {
    name: '情人',
    drive: '親密、美感、享受',
    voice: '描寫感官細節，語氣細膩溫柔',
    tone: [4, 3, 1, 2],
  },
  jester: {
    name: '弄臣',
    drive: '樂趣、輕鬆、當下',
    voice: '用玩笑、反差和流行用語，讓人會心一笑',
    tone: [1, 5, 4, 1],
  },
  caregiver: {
    name: '照顧者',
    drive: '照顧、保護、付出',
    voice: '先同理對方的處境，再提供具體協助',
    tone: [4, 4, 1, 2],
  },
  creator: {
    name: '創造者',
    drive: '創作、表達、獨特',
    voice: '分享想法與製作過程，強調細節和原創',
    tone: [3, 3, 3, 2],
  },
  ruler: {
    name: '統治者',
    drive: '秩序、掌控、領導',
    voice: '用肯定句和完整資訊，展現穩定與權威',
    tone: [5, 1, 1, 4],
  },
};

const toneAxes = [
  ['幽默', '嚴肅'],
  ['正式', '輕鬆'],
  ['尊敬', '調皮'],
  ['熱情', '平實'],
] as const;

/** Each option scores its first archetype 2 points and its second 1 point. */
export const archetypeQuestions: readonly {
  label: string;
  options: readonly { label: string; scores: readonly [Archetype, Archetype] }[];
}[] = [
  {
    label: '顧客選擇你的主要原因',
    options: [
      { label: '用起來安心、單純', scores: ['innocent', 'everyman'] },
      { label: '能幫他突破、達成目標', scores: ['hero', 'ruler'] },
      { label: '帶來新鮮、與眾不同的體驗', scores: ['explorer', 'outlaw'] },
      { label: '讓生活更有質感與享受', scores: ['lover', 'creator'] },
    ],
  },
  {
    label: '品牌最常用的說話方式',
    options: [
      { label: '溫暖體貼，先替對方著想', scores: ['caregiver', 'innocent'] },
      { label: '有根據、講道理', scores: ['sage', 'ruler'] },
      { label: '幽默輕鬆、愛開玩笑', scores: ['jester', 'everyman'] },
      { label: '大膽直接、敢說別人不敢說的', scores: ['outlaw', 'hero'] },
    ],
  },
  {
    label: '你希望顧客用哪個詞形容你',
    options: [
      { label: '可靠', scores: ['ruler', 'caregiver'] },
      { label: '有趣', scores: ['jester', 'explorer'] },
      { label: '有想法', scores: ['creator', 'sage'] },
      { label: '神奇', scores: ['magician', 'lover'] },
    ],
  },
  {
    label: '面對競爭對手的做法',
    options: [
      { label: '正面比拚，拿出成績', scores: ['hero', 'ruler'] },
      { label: '走自己的路，不跟風', scores: ['outlaw', 'explorer'] },
      { label: '專注照顧好自己的顧客', scores: ['caregiver', 'everyman'] },
      { label: '用新技術或新方法改變規則', scores: ['magician', 'creator'] },
    ],
  },
  {
    label: '品牌最想避免的形象',
    options: [
      { label: '冷漠、不在乎人', scores: ['lover', 'caregiver'] },
      { label: '無聊、一成不變', scores: ['explorer', 'jester'] },
      { label: '外行、說不清楚', scores: ['sage', 'ruler'] },
      { label: '平庸、沒有個性', scores: ['creator', 'outlaw'] },
    ],
  },
  {
    label: '你的理想顧客',
    options: [
      { label: '重視家人與身邊的人', scores: ['caregiver', 'innocent'] },
      { label: '追求自由、喜歡探索', scores: ['explorer', 'hero'] },
      { label: '講究美感與感受', scores: ['lover', 'creator'] },
      { label: '務實、不想花冤枉錢', scores: ['everyman', 'sage'] },
    ],
  },
  {
    label: '品牌故事的主軸',
    options: [
      { label: '從無到有、克服困難', scores: ['hero', 'magician'] },
      { label: '回到簡單、自然的初衷', scores: ['innocent', 'explorer'] },
      { label: '研究與知識累積', scores: ['sage', 'creator'] },
      { label: '打破產業陳規', scores: ['outlaw', 'jester'] },
    ],
  },
  {
    label: '廣告主視覺',
    options: [
      { label: '明亮乾淨、留白多', scores: ['innocent', 'sage'] },
      { label: '戶外、旅途、遠方', scores: ['explorer', 'hero'] },
      { label: '親密、細膩的特寫', scores: ['lover', 'caregiver'] },
      { label: '誇張、反差、搞笑', scores: ['jester', 'outlaw'] },
    ],
  },
  {
    label: '顧客用完商品後的感受',
    options: [
      { label: '被照顧、被理解', scores: ['caregiver', 'lover'] },
      { label: '掌控全局、有地位', scores: ['ruler', 'hero'] },
      { label: '像發生了轉變', scores: ['magician', 'innocent'] },
      { label: '跟大家一樣自在', scores: ['everyman', 'jester'] },
    ],
  },
  {
    label: '定價與通路',
    options: [
      { label: '高價、限量、精選通路', scores: ['ruler', 'lover'] },
      { label: '平實價格、到處買得到', scores: ['everyman', 'caregiver'] },
      { label: '讓顧客自己組合、客製', scores: ['creator', 'explorer'] },
      { label: '限定聯名、製造話題', scores: ['outlaw', 'magician'] },
    ],
  },
  {
    label: '社群上最常做的事',
    options: [
      { label: '分享知識與觀點', scores: ['sage', 'magician'] },
      { label: '跟粉絲玩梗、互動', scores: ['jester', 'everyman'] },
      { label: '展示作品與製作過程', scores: ['creator', 'magician'] },
      { label: '發起挑戰、號召行動', scores: ['hero', 'outlaw'] },
    ],
  },
  {
    label: '品牌的長期願景',
    options: [
      { label: '讓更多人過得簡單快樂', scores: ['innocent', 'jester'] },
      { label: '成為產業標準', scores: ['ruler', 'sage'] },
      { label: '讓不可能變成可能', scores: ['magician', 'innocent'] },
      { label: '陪伴每個平凡日子', scores: ['everyman', 'lover'] },
    ],
  },
];

const archetypeDefaults = ['a', 'b', 'c', 'a', 'c', 'd', 'c', 'a', 'a', 'b', 'a', 'b'];

const archetypeFields: FieldSpec[] = [
  { key: 'brand', label: '品牌名稱', kind: 'text', default: '山嵐' },
  ...archetypeQuestions.map((q, i) => ({
    key: `q${i + 1}`,
    label: `${i + 1}. ${q.label}`,
    kind: 'select' as const,
    default: archetypeDefaults[i]!,
    options: q.options.map((o, j) => ({ value: 'abcd'[j]!, label: o.label })),
    wide: true,
  })),
];

const toneWord = (value: number, [left, right]: readonly [string, string]) =>
  value < 2.5 ? `偏${left}` : value > 3.5 ? `偏${right}` : '中間';

export const brandArchetype: ToolSpec = {
  id: 'brand-archetype',
  fields: archetypeFields,
  compute(values) {
    const brand = readText(values, 'brand') || '你的品牌';
    const score = new Map<Archetype, number>();
    const firsts = new Map<Archetype, number>();
    for (const key of Object.keys(archetypes) as Archetype[]) {
      score.set(key, 0);
      firsts.set(key, 0);
    }
    archetypeQuestions.forEach((q, i) => {
      const answer = readText(values, `q${i + 1}`);
      const option = q.options['abcd'.indexOf(answer)];
      if (!answer || !option) throw new InputError(`請回答第 ${i + 1} 題。`);
      const [first, second] = option.scores;
      score.set(first, score.get(first)! + 2);
      score.set(second, score.get(second)! + 1);
      firsts.set(first, firsts.get(first)! + 1);
    });
    const ranked = (Object.keys(archetypes) as Archetype[]).sort(
      (a, b) => score.get(b)! - score.get(a)! || firsts.get(b)! - firsts.get(a)!,
    );
    const same = (a: Archetype, b: Archetype) =>
      score.get(a) === score.get(b) && firsts.get(a) === firsts.get(b);
    const main = ranked.filter((a) => same(a, ranked[0]!));
    const rest = ranked.filter((a) => !main.includes(a));
    const sub = main.length > 1 ? [] : rest.filter((a) => same(a, rest[0]!));
    const lowest = Math.min(...ranked.map((a) => score.get(a)!));
    const avoid = ranked.filter((a) => score.get(a) === lowest);
    const names = (list: readonly Archetype[]) => list.map((a) => archetypes[a].name).join('／');
    const primary = main[0]!;
    const secondary = main.length > 1 ? main[1]! : sub[0]!;
    const tone = toneAxes.map((axis, i) => {
      const value = (archetypes[primary].tone[i]! * 2 + archetypes[secondary].tone[i]!) / 3;
      return { axis, value };
    });
    const instruction = `替「${brand}」寫文案時，以${archetypes[primary].name}為主、${archetypes[secondary].name}為輔：${archetypes[primary].voice}；${archetypes[secondary].voice}。語氣${tone
      .map((t) => toneWord(t.value, t.axis))
      .join(
        '、',
      )}，避免${names(avoid)}的說話方式（${avoid.map((a) => archetypes[a].drive).join('；')}）。`;
    const tables: ResultTable[] = [
      {
        caption: '原型得分',
        headers: ['原型', '得分', '首選次數', '核心動機'],
        rows: ranked.map((a) => [
          archetypes[a].name,
          `${score.get(a)} 分`,
          `${firsts.get(a)} 次`,
          archetypes[a].drive,
        ]),
      },
      {
        caption: '語氣四軸',
        headers: ['軸', '落點（1–5）', '位置'],
        rows: tone.map((t) => [
          `${t.axis[0]}—${t.axis[1]}`,
          t.value.toFixed(1),
          toneWord(t.value, t.axis),
        ]),
      },
    ];
    return {
      metrics: [
        { label: '主原型', value: names(main), ...(main.length > 1 ? { note: '同分並列' } : {}) },
        {
          label: '副原型',
          value: main.length > 1 ? '—' : names(sub),
          ...(sub.length > 1 ? { note: '同分並列' } : {}),
        },
        { label: '要避開的原型', value: names(avoid) },
      ],
      tables,
      notes: [instruction],
    };
  },
  limits: [
    '十二原型架構出自 Margaret Mark 與 Carol S. Pearson 的《The Hero and the Outlaw》（2001）；題目、選項和原型對應是本站自己設計的。',
    '每題選項對應兩個原型：第一個加 2 分、第二個加 1 分。每個原型在 12 題中各當 4 次第一順位、4 次第二順位，滿分相同。',
    '同分時先比首選次數，仍相同就並列。得分最低的原型列為要避開的原型。',
    '語氣四軸參考 Nielsen Norman Group 的語氣四個維度，落點 = 主原型預設值 × 2/3 + 副原型預設值 × 1/3；主原型並列時，用前兩個並列原型計算。',
  ],
  sources: [
    {
      label: 'Nielsen Norman Group：The Four Dimensions of Tone of Voice',
      url: 'https://www.nngroup.com/articles/tone-of-voice-dimensions/',
      checked: '2026-12-20',
    },
  ],
};

// ---------- 電商工作流程範本 ----------

interface Step {
  day: number;
  task: string;
  role: string;
  check: string;
}

export const workflowTemplates: Readonly<Record<string, { name: string; steps: readonly Step[] }>> =
  {
    launch: {
      name: '新品上市（14 天）',
      steps: [
        {
          day: 0,
          task: '確認上市日、售價、庫存與目標客群',
          role: '負責人',
          check: '上市規格表完成並簽核',
        },
        {
          day: 1,
          task: '撰寫商品頁文案與規格，拍攝主圖',
          role: '內容',
          check: '商品頁草稿與圖片齊全',
        },
        {
          day: 4,
          task: '檢查商品頁用字是否涉及違規宣稱',
          role: '內容',
          check: '廣告字詞檢查沒有高風險項目',
        },
        {
          day: 5,
          task: '設定廣告受眾、預算與追蹤碼',
          role: '廣告',
          check: '測試訂單能在後台看到轉換',
        },
        {
          day: 7,
          task: '預告上市：官方帳號訊息、社群貼文',
          role: '社群',
          check: '預告貼文排程完成',
        },
        { day: 10, task: '客服準備常見問題與回覆範本', role: '客服', check: 'FAQ 至少 10 題' },
        {
          day: 13,
          task: '上架前最後檢查價格、庫存、運費',
          role: '營運',
          check: '下單流程走過一次',
        },
        {
          day: 14,
          task: '正式上市，每天看銷售與廣告數據',
          role: '負責人',
          check: '上市日報表寄出',
        },
      ],
    },
    campaign: {
      name: '大型檔期（30 天）',
      steps: [
        { day: 0, task: '訂出檔期目標營收、毛利與預算', role: '負責人', check: '目標表確認' },
        {
          day: 2,
          task: '選定主打商品並試算折扣利潤',
          role: '營運',
          check: '每個主打商品的每單毛利為正',
        },
        {
          day: 5,
          task: '依銷量預估備貨並確認物流產能',
          role: '營運',
          check: '補貨單已下、物流確認出貨上限',
        },
        {
          day: 10,
          task: '製作活動頁、廣告素材與訊息排程',
          role: '內容',
          check: '素材至少 3 組版本',
        },
        { day: 18, task: '開始蓄水廣告與會員預告', role: '廣告', check: '再行銷名單持續增加' },
        { day: 25, task: '客服排班與話術準備', role: '客服', check: '檔期當天每個時段都有人' },
        {
          day: 28,
          task: '壓力測試：結帳、優惠碼、庫存扣減',
          role: '工程',
          check: '測試訂單全部成功',
        },
        {
          day: 30,
          task: '檔期開跑，每 2 小時檢查數據',
          role: '負責人',
          check: '異常處理流程有人負責',
        },
      ],
    },
    membership: {
      name: '會員制度建立（45 天）',
      steps: [
        { day: 0, task: '分析現有顧客的回購率與客單價', role: '數據', check: '分群報表完成' },
        {
          day: 7,
          task: '設計會員等級、門檻與權益',
          role: '負責人',
          check: '每個等級的權益成本有試算',
        },
        { day: 14, task: '確認系統可以記錄等級與點數', role: '工程', check: '測試帳號能升降級' },
        {
          day: 21,
          task: '撰寫會員條款與個資告知事項',
          role: '法務',
          check: '條款寫明個資蒐集目的與利用期間',
        },
        { day: 30, task: '製作會員說明頁與通知訊息', role: '內容', check: '說明頁上線前預覽' },
        {
          day: 40,
          task: '客服訓練：等級、點數與退貨規則',
          role: '客服',
          check: '客服能回答 10 個常見問題',
        },
        { day: 45, task: '正式上線並追蹤升級率', role: '負責人', check: '第一週報表寄出' },
      ],
    },
    clearance: {
      name: '換季清倉（21 天）',
      steps: [
        { day: 0, task: '列出庫存天數過長的商品', role: '營運', check: '清倉清單與目標去化量確認' },
        { day: 3, task: '排出分階段折扣與底價', role: '營運', check: '最低折扣不低於成本' },
        { day: 6, task: '製作清倉活動頁與素材', role: '內容', check: '活動頁標示折扣期間' },
        { day: 9, task: '推播給曾購買相關品類的會員', role: '社群', check: '訊息排程完成' },
        {
          day: 14,
          task: '檢查去化進度，決定是否進入下一階段折扣',
          role: '營運',
          check: '去化率報表',
        },
        {
          day: 21,
          task: '結算清倉成果，剩餘庫存轉組合包或出清',
          role: '負責人',
          check: '清倉檢討完成',
        },
      ],
    },
    kol: {
      name: 'KOL 合作（28 天）',
      steps: [
        {
          day: 0,
          task: '訂出合作目標與預算，列出候選名單',
          role: '行銷',
          check: '候選名單至少 5 位',
        },
        {
          day: 5,
          task: '取得近期貼文的觸及與互動數據',
          role: '行銷',
          check: '每位候選人都有後台截圖',
        },
        {
          day: 8,
          task: '試算報價、分潤與保底訂單',
          role: '行銷',
          check: '合作淨利試算為正或可接受',
        },
        {
          day: 12,
          task: '簽約：交付內容、授權範圍、分潤對帳',
          role: '負責人',
          check: '合約雙方簽署',
        },
        {
          day: 16,
          task: '寄送商品與素材規範，確認業配標示方式',
          role: '行銷',
          check: 'KOL 確認收到',
        },
        { day: 22, task: '審稿：檢查宣稱用語與價格資訊', role: '內容', check: '草稿沒有違規字詞' },
        {
          day: 28,
          task: '上線並追蹤專屬連結或優惠碼成效',
          role: '行銷',
          check: '7 天後交成效報表',
        },
      ],
    },
    gift: {
      name: '節慶禮盒（60 天）',
      steps: [
        { day: 0, task: '決定禮盒品項、售價與預購期間', role: '負責人', check: '禮盒規格確認' },
        { day: 7, task: '包材打樣與成本試算', role: '營運', check: '每盒成本與毛利確認' },
        { day: 20, task: '確認產能、出貨日與最後下單日', role: '營運', check: '最後出貨日公告' },
        { day: 28, task: '拍攝禮盒照片，製作預購頁', role: '內容', check: '預購頁寫明出貨日' },
        { day: 35, task: '開放預購，通知過去的禮盒買家', role: '行銷', check: '預購訂單開始進來' },
        { day: 50, task: '安排企業訂購與大量出貨流程', role: '客服', check: '大宗訂單報價單範本' },
        {
          day: 60,
          task: '最後出貨日，切換成到貨不保證的文案',
          role: '營運',
          check: '頁面與廣告文案已更新',
        },
      ],
    },
  };

const workflowFields = [
  {
    key: 'template',
    label: '範本',
    kind: 'select',
    default: 'launch',
    options: Object.entries(workflowTemplates).map(([value, t]) => ({ value, label: t.name })),
  },
  { key: 'start', label: '開始日期', kind: 'date', default: '', hint: '留空就從今天開始。' },
] as const satisfies readonly FieldSpec[];

export const workflowChecklist: ToolSpec = {
  id: 'workflow-checklist',
  fields: workflowFields,
  compute(values) {
    const template = workflowTemplates[readText(values, 'template')];
    if (!template) throw new InputError('請選擇範本。');
    const startText = readText(values, 'start');
    const start = startText ? parseDate(startText, '開始日期') : taipeiToday();
    const last = template.steps.at(-1)!;
    const roles = new Set(template.steps.map((s) => s.role));
    return {
      metrics: [
        { label: '完成日', value: formatDate(addDays(start, last.day)) },
        { label: '步驟', value: `${template.steps.length} 步` },
        { label: '參與角色', value: `${roles.size} 個`, note: [...roles].join('、') },
      ],
      tables: [
        {
          caption: template.name,
          headers: ['日期', '第幾天', '任務', '負責', '完成檢查點'],
          rows: template.steps.map((s) => [
            formatDate(addDays(start, s.day)),
            `D+${s.day}`,
            s.task,
            s.role,
            s.check,
          ]),
        },
      ],
    };
  },
  limits: [
    '範本是本站整理的常見流程，天數可以依團隊規模調整。',
    '按「複製結果」可以把整份清單貼到試算表或專案管理工具。',
  ],
};

export const crmTools: readonly ToolSpec[] = [
  audienceListCheck,
  referralFunnel,
  brandArchetype,
  workflowChecklist,
];
