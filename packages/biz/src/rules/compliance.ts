import {
  InputError,
  readText,
  readToggle,
  type FieldSpec,
  type ResultTable,
  type Source,
  type ToolSpec,
} from '../format';

const CHECKED = '2026-12-20';
const law = (label: string, pcode: string, article: number): Source => ({
  label,
  url: `https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=${pcode}&flno=${article}`,
  checked: CHECKED,
});

// ---------- 廣告與到達頁一致性 ----------

type FactKind = '價格' | '折扣' | '滿額門檻' | '日期' | '優惠碼';

const toNumber = (s: string) => Number(s.replace(/,/g, ''));

/** Pulls prices, discounts, thresholds, dates and coupon codes out of free text. */
export function extractFacts(text: string): Map<FactKind, Set<string>> {
  const facts = new Map<FactKind, Set<string>>(
    (['價格', '折扣', '滿額門檻', '日期', '優惠碼'] as const).map((k) => [k, new Set<string>()]),
  );
  const add = (kind: FactKind, value: string) => facts.get(kind)!.add(value);
  let rest = text.replace(/＄/g, '$').replace(/％/g, '%');
  rest = rest.replace(/滿\s*(?:NT\$|\$)?\s*([\d,]+)\s*元?/g, (_, n: string) => {
    add('滿額門檻', `滿 ${toNumber(n)} 元`);
    return ' ';
  });
  rest = rest.replace(
    /(?:優惠碼|折扣碼|折價碼|序號|代碼|code)\s*[:：]?\s*[「『"]?([A-Za-z0-9]{3,20})/gi,
    (_, c: string) => {
      add('優惠碼', c.toUpperCase());
      return ' ';
    },
  );
  rest = rest.replace(
    /(?:(\d{4})\s*[/\-年]\s*)?(\d{1,2})\s*[/\-月]\s*(\d{1,2})\s*日?/g,
    (match, _y, m: string, d: string) => {
      const month = Number(m);
      const day = Number(d);
      if (month < 1 || month > 12 || day < 1 || day > 31) return match;
      add('日期', `${month}/${day}`);
      return ' ';
    },
  );
  rest = rest.replace(/(\d{1,2}(?:\.\d)?)\s*折(?![抵價扣])/g, (_, n: string) => {
    const value = Number(n);
    const paid = value < 10 ? value * 10 : value;
    add('折扣', `${Math.round((100 - paid) * 10) / 10}% off`);
    return ' ';
  });
  rest = rest.replace(/(\d{1,2})\s*%\s*off/gi, (_, n: string) => {
    add('折扣', `${Number(n)}% off`);
    return ' ';
  });
  rest.replace(
    /(?:NT\$|\$)\s*([\d,]+)|([\d,]+)\s*元/g,
    (_, a: string | undefined, b: string | undefined) => {
      add('價格', `${toNumber((a ?? b)!)} 元`);
      return ' ';
    },
  );
  return facts;
}

const severityOf: Record<FactKind, string> = {
  價格: '高',
  折扣: '高',
  滿額門檻: '高',
  優惠碼: '高',
  日期: '中',
};

const matchFields = [
  {
    key: 'ad',
    label: '廣告文案',
    kind: 'textarea',
    default:
      '母親節限定 79 折！保溫瓶 NT$790，滿 1500 元再折 100，輸入優惠碼 MOM2027，活動到 5/10。',
    rows: 4,
  },
  {
    key: 'page',
    label: '到達頁文字',
    kind: 'textarea',
    default:
      '母親節優惠 85 折，保溫瓶特價 $790。全館滿 2000 元折 100 元，結帳輸入折扣碼 MOM2027。活動期間 5/1–5/9。',
    rows: 4,
    hint: '貼上到達頁首屏、優惠說明和按鈕文字。',
  },
] as const satisfies readonly FieldSpec[];

export const adLandingMatch: ToolSpec = {
  id: 'ad-landing-match',
  fields: matchFields,
  compute(values) {
    const adText = readText(values, 'ad');
    const pageText = readText(values, 'page');
    if (!adText) throw new InputError('請貼上「廣告文案」。');
    if (!pageText) throw new InputError('請貼上「到達頁文字」。');
    const ad = extractFacts(adText);
    const page = extractFacts(pageText);
    const rows: string[][] = [];
    let mismatches = 0;
    let matches = 0;
    for (const kind of ad.keys()) {
      const a = ad.get(kind)!;
      const p = page.get(kind)!;
      for (const value of a) {
        if (p.has(value)) {
          matches++;
          rows.push([kind, value, value, '一致', '—']);
        } else if (p.size) {
          mismatches++;
          rows.push([kind, value, [...p].join('、'), '矛盾', severityOf[kind]]);
        } else {
          mismatches++;
          rows.push([kind, value, '沒有提到', '廣告有、頁面沒有', '中']);
        }
      }
      for (const value of p) {
        if (!a.has(value) && a.size === 0)
          rows.push([kind, '沒有提到', value, '頁面有、廣告沒有', '低']);
      }
    }
    const high = rows.filter((r) => r[4] === '高').length;
    return {
      metrics: [
        {
          label: '不一致',
          value: `${mismatches} 項`,
          tone: high ? 'bad' : mismatches ? 'warn' : 'good',
        },
        { label: '高嚴重度', value: `${high} 項` },
        { label: '一致', value: `${matches} 項` },
      ],
      tables: [
        {
          caption: '比對結果',
          headers: ['類型', '廣告', '到達頁', '結果', '嚴重度'],
          rows,
        },
        {
          caption: '比對規則',
          headers: ['類型', '抓取方式', '不一致時的嚴重度'],
          rows: [
            ['價格', 'NT$、$ 或「元」前面的數字', '高'],
            ['折扣', '「79 折」換成 21% off，「8 折」換成 20% off，也抓「20% off」', '高'],
            ['滿額門檻', '「滿 1500 元」', '高'],
            ['優惠碼', '「優惠碼」「折扣碼」「序號」後面的英數字', '高'],
            ['日期', '5/10、5 月 10 日、2027-05-10，只比月日', '中'],
          ],
        },
      ],
      notes: [
        ...(high
          ? ['價格、折扣、門檻或優惠碼和頁面不同，消費者可以要求依廣告內容履行，請先修正。']
          : []),
        ...(rows.length === 0 ? ['兩邊都沒有找到價格、折扣、日期或優惠碼。'] : []),
      ],
    };
  },
  limits: [
    '只比對抓得到的數字、日期和優惠碼，不判斷賣點、適用對象或語意是否一致。',
    '同一類型兩邊都有但數值不同時標為「矛盾」；廣告有、頁面完全沒提到標為「廣告有、頁面沒有」。',
    '消費者保護法第 22 條規定企業經營者對消費者所負的義務不得低於廣告內容。本工具不是法律意見。',
  ],
  sources: [
    law('消費者保護法第 22 條', 'J0170001', 22),
    {
      label: 'Google Ads 政策：目的地要求',
      url: 'https://support.google.com/adspolicy/answer/6368661',
      checked: CHECKED,
    },
  ],
};

// ---------- 廣告違規字詞檢查 ----------

type Category = 'general' | 'food' | 'cosmetic' | 'alcohol';

interface WordRule {
  id: string;
  name: string;
  categories: readonly Category[];
  basis: string;
  penalty: string;
  severity: '高' | '中';
  advice: string;
  words: readonly string[];
}

/** Words every non-drug product must not use; from 藥事法第 69 條 and the food rules' article 5 wording. */
const medicalCore = [
  '治療',
  '治癒',
  '根治',
  '診斷',
  '療效',
  '藥效',
  '消炎',
  '抗發炎',
  '殺菌',
  '止痛',
  '抗癌',
  '防癌',
] as const;

export const wordRules: readonly WordRule[] = [
  {
    id: 'drug',
    name: '非藥品宣稱醫療效能',
    categories: ['general', 'food', 'cosmetic', 'alcohol'],
    basis: '藥事法第 69 條',
    penalty: '新臺幣 60 萬元以上 2,500 萬元以下罰鍰（藥事法第 91 條）',
    severity: '高',
    advice: '刪除治療、診斷或預防疾病的說法。',
    words: medicalCore,
  },
  {
    id: 'food-medical',
    name: '食品涉及醫療效能',
    categories: ['food'],
    basis: '食品安全衛生管理法第 28 條第 2 項；認定準則第 5 條',
    penalty: '新臺幣 60 萬元以上 500 萬元以下罰鍰（食品安全衛生管理法第 45 條）',
    severity: '高',
    advice: '改用認定準則附件一的通常可使用詞句，例如「調整體質」「幫助消化」。',
    words: [
      '治療近視',
      '恢復視力',
      '防止便秘',
      '利尿',
      '改善過敏體質',
      '壯陽',
      '強精',
      '減輕過敏性皮膚病',
      '治失眠',
      '防止貧血',
      '降血壓',
      '改善血濁',
      '清血',
      '調整內分泌',
      '防止更年期的提早',
      '消滯',
      '降肝火',
      '改善喉嚨發炎',
      '祛痰止喘',
      '消腫止痛',
      '消除心律不整',
      '解毒',
      '解肝毒',
      '降肝脂',
      '補腎',
      '健脾',
      '養胃',
      '養心',
      '潤肺',
      '疏肝',
      '活血',
      '化瘀',
    ],
  },
  {
    id: 'food-exaggerate',
    name: '食品不實誇張或易生誤解',
    categories: ['food'],
    basis: '食品安全衛生管理法第 28 條第 1 項；認定準則第 4 條',
    penalty: '新臺幣 4 萬元以上 400 萬元以下罰鍰（食品安全衛生管理法第 45 條）',
    severity: '中',
    advice: '刪除改變生理功能或外觀的說法，或改用通常可使用詞句。',
    words: [
      '保護眼睛',
      '增加血管彈性',
      '增強抵抗力',
      '強化細胞功能',
      '增智',
      '補腦',
      '增強記憶力',
      '改善體質',
      '解酒',
      '清除自由基',
      '排毒素',
      '分解有害物質',
      '改善更年期障礙',
      '平胃氣',
      '防止口臭',
      '豐胸',
      '預防乳房下垂',
      '減肥',
      '塑身',
      '增高',
      '使頭髮烏黑',
      '延遲衰老',
      '防止老化',
      '改善皺紋',
      '美白',
      '纖體',
      '瘦身',
    ],
  },
  {
    id: 'health-food',
    name: '非健康食品標示健康食品',
    categories: ['food'],
    basis: '健康食品管理法第 6 條',
    penalty: '3 年以下有期徒刑，得併科新臺幣 100 萬元以下罰金（健康食品管理法第 21 條）',
    severity: '高',
    advice: '沒有取得健康食品許可證，不能用「健康食品」字樣。',
    words: ['健康食品'],
  },
  {
    id: 'cosmetic-medical',
    name: '化粧品涉及醫療效能',
    categories: ['cosmetic'],
    basis: '化粧品衛生安全管理法第 10 條第 2 項；認定準則附件四',
    penalty: '新臺幣 60 萬元以上 500 萬元以下罰鍰（化粧品衛生安全管理法第 20 條）',
    severity: '高',
    advice: '改用認定準則附件二的通常得使用詞句，例如「淡化細紋」「改善暗沉」。',
    words: [
      '換膚',
      '平撫肌膚疤痕',
      '痘疤保證絕對完全消失',
      '除疤',
      '去痘疤',
      '減少孕斑',
      '減少褐斑',
      '消除黑眼圈',
      '揮別黑眼圈',
      '消除眼袋',
      '揮別眼袋',
      '預防橘皮組織',
      '消除橘皮組織',
      '消除狐臭',
      '預防抵抗感染',
      '抑炎',
      '退紅腫',
      '消腫止痛',
      '防止瘀斑出現',
      '除毛',
      '脫毛',
      '修復受損肌膚',
      '治療肌膚鬆弛',
      '消除皺紋',
      '消除細紋',
      '消除法令紋',
      '微針滾輪',
      '雷射',
      '鐳射',
      '光療',
      '生髮',
      '促進毛髮生長',
      '睫毛增多',
      '毛髮增多',
      '藥用',
      '藥皂',
      '藥水',
      '藥劑',
    ],
  },
  {
    id: 'cosmetic-exaggerate',
    name: '化粧品虛偽誇大',
    categories: ['cosmetic'],
    basis: '化粧品衛生安全管理法第 10 條第 1 項；認定準則附件一',
    penalty: '新臺幣 4 萬元以上 20 萬元以下罰鍰（化粧品衛生安全管理法第 20 條）',
    severity: '中',
    advice: '刪除超出化粧品用途的生理機能說法。',
    words: [
      '活化毛囊',
      '增強自體免疫力',
      '增加自體免疫力',
      '促進膠原蛋白合成',
      '刺激膠原蛋白合成',
      '有效預防落髮',
      '瘦身',
      '減肥',
      '燃燒脂肪',
      '纖體',
      '孅體',
      '塑身',
      '豐胸',
      '隆乳',
      '消除浮腫',
      '不過敏',
      '零過敏',
      '抗過敏',
      '醫藥級',
      '鎮靜劑',
    ],
  },
  {
    id: 'superlative',
    name: '最高級或獨家用語',
    categories: ['general', 'food', 'cosmetic', 'alcohol'],
    basis: '公平交易法第 21 條；公平會第 21 條案件處理原則附表二第八、二十九項',
    penalty: '新臺幣 5 萬元以上 2,500 萬元以下罰鍰（公平交易法第 42 條）',
    severity: '中',
    advice: '附上銷售數字或調查等客觀數據來源，沒有數據就刪除。',
    words: [
      '第一',
      '冠軍',
      '最多',
      '最大',
      '最好',
      '最強',
      '最便宜',
      '最低價',
      '唯一',
      '獨家',
      'No.1',
      'NO.1',
    ],
  },
];

/** Phrases the authorities list as generally acceptable; matches inside them are not flagged. */
export const allowedPhrases: Readonly<Record<Category, readonly string[]>> = {
  general: [],
  alcohol: [],
  food: [
    '幫助牙齒骨骼正常發育',
    '幫助消化',
    '幫助維持消化道機能',
    '改變細菌叢生態',
    '使排便順暢',
    '調整體質',
    '調節生理機能',
    '滋補強身',
    '增強體力',
    '精神旺盛',
    '養顏美容',
    '幫助入睡',
    '營養補給',
    '健康維持',
    '青春美麗',
    '產前產後或病後之補養',
    '促進新陳代謝',
    '清涼解渴',
    '生津止渴',
    '促進食慾',
    '開胃',
    '退火',
    '降火氣',
    '使口氣芬芳',
    '促進唾液分泌',
    '潤喉',
    '生津解渴',
  ],
  cosmetic: [
    '清潔肌膚',
    '滋潤肌膚',
    '去角質',
    '淨白肌膚',
    '嫩白肌膚',
    '美白肌膚',
    '亮白肌膚',
    '白皙',
    '控油',
    '通暢毛孔',
    '緊緻毛孔',
    '柔白',
    '改善暗沉',
    '保濕',
    '鎖水',
    '延緩肌膚老化',
    '防止肌膚老化',
    '淡化細紋',
    '撫平細紋',
    '防止髮絲分叉',
    '使頭髮柔順富彈性',
    '遮蓋斑點',
    '止汗',
    '制臭',
    '草本',
    '植萃',
    '芳香調理',
  ],
};

const categoryLabels: Record<Category, string> = {
  general: '一般商品',
  food: '食品（含保健食品）',
  cosmetic: '化粧品',
  alcohol: '酒類',
};

function findAll(text: string, word: string): number[] {
  const at: number[] = [];
  const lower = text.toLowerCase();
  const needle = word.toLowerCase();
  let i = lower.indexOf(needle);
  while (i >= 0) {
    at.push(i);
    i = lower.indexOf(needle, i + needle.length);
  }
  return at;
}

const wordingFields = [
  {
    key: 'category',
    label: '商品類別',
    kind: 'select',
    default: 'food',
    options: (Object.keys(categoryLabels) as Category[]).map((value) => ({
      value,
      label: categoryLabels[value],
    })),
  },
  {
    key: 'text',
    label: '廣告文案',
    kind: 'textarea',
    default:
      '全台銷量第一的膠原蛋白飲，每天一瓶幫助消化、養顏美容，還能降血壓、增強抵抗力，喝出美白好氣色。',
    rows: 6,
  },
  {
    key: 'licensed',
    label: '已取得健康食品許可證',
    kind: 'toggle',
    default: 'false',
    hint: '有小綠人標章才勾選。',
  },
] as const satisfies readonly FieldSpec[];

export const adWordingCheck: ToolSpec = {
  id: 'ad-wording-check',
  fields: wordingFields,
  compute(values) {
    const category = readText(values, 'category') as Category;
    if (!(category in categoryLabels)) throw new InputError('請選擇「商品類別」。');
    const text = readText(values, 'text');
    if (!text) throw new InputError('請貼上「廣告文案」。');
    const licensed = readToggle(values, 'licensed');
    const allowed = allowedPhrases[category].flatMap((phrase) =>
      findAll(text, phrase).map((start) => ({ phrase, start, end: start + phrase.length })),
    );
    const insideAllowed = (start: number, end: number) =>
      allowed.some((a) => start >= a.start && end <= a.end);
    const rules = wordRules.filter(
      (r) => r.categories.includes(category) && !(r.id === 'health-food' && licensed),
    );
    const hits: { rule: WordRule; word: string; start: number }[] = [];
    const candidates = rules
      .flatMap((rule) => rule.words.map((word) => ({ rule, word })))
      .sort((a, b) => b.word.length - a.word.length);
    for (const { rule, word } of candidates) {
      for (const start of findAll(text, word)) {
        const end = start + word.length;
        if (insideAllowed(start, end)) continue;
        if (hits.some((h) => start < h.start + h.word.length && end > h.start)) continue;
        hits.push({ rule, word, start });
      }
    }
    if (category === 'alcohol') {
      const warn = (word: string, ok: boolean, severity: '高' | '中', advice: string) => {
        if (!ok)
          hits.push({
            rule: {
              id: 'alcohol',
              name: '酒類廣告缺少警語',
              categories: ['alcohol'],
              basis: '菸酒管理法第 37 條',
              penalty: '依菸酒管理法罰則規定',
              severity,
              advice,
              words: [word],
            },
            word,
            start: -1,
          });
      };
      warn('禁止酒駕', text.includes('禁止酒駕'), '高', '加上「禁止酒駕」警語。');
      warn(
        '飲酒過量，有害健康',
        /飲酒過量[，,]?\s*有害健康/.test(text),
        '中',
        '加上「飲酒過量，有害健康」或其他警語。',
      );
    }
    hits.sort((a, b) => a.start - b.start);
    const context = (start: number, word: string) =>
      start < 0 ? '（缺少）' : `…${text.slice(Math.max(0, start - 8), start + word.length + 8)}…`;
    const high = hits.filter((h) => h.rule.severity === '高');
    const medium = hits.filter((h) => h.rule.severity === '中');
    const usedAllowed = [...new Set(allowed.map((a) => a.phrase))];
    const tables: ResultTable[] = [
      {
        caption: '命中字詞',
        headers: ['字詞', '前後文', '風險', '類型', '依據', '罰則', '建議'],
        rows: hits.map((h) => [
          h.word,
          context(h.start, h.word),
          h.rule.severity,
          h.rule.name,
          h.rule.basis,
          h.rule.penalty,
          h.rule.advice,
        ]),
      },
      {
        caption: '檢查的規則',
        headers: ['規則', '依據', '詞數'],
        rows: [
          ...rules.map((r) => [r.name, r.basis, `${r.words.length} 個`]),
          ...(category === 'alcohol' ? [['酒類廣告警語', '菸酒管理法第 37 條', '2 句']] : []),
        ],
      },
    ];
    if (allowedPhrases[category].length)
      tables.push({
        caption: '通常可使用的詞句',
        headers: ['詞句', '說明'],
        rows: usedAllowed.length
          ? usedAllowed.map((p) => [p, '主管機關列為通常可使用，仍要有佐證'])
          : [['—', '文案裡沒有用到']],
      });
    return {
      metrics: [
        {
          label: '風險等級',
          value: high.length ? '高' : medium.length ? '中' : '低',
          tone: high.length ? 'bad' : medium.length ? 'warn' : 'good',
        },
        { label: '高風險字詞', value: `${high.length} 個` },
        { label: '需注意字詞', value: `${medium.length} 個` },
        { label: '可使用詞句', value: `${usedAllowed.length} 個` },
      ],
      tables,
      notes: [
        ...(high.length ? ['有高風險字詞，刊登前請先修改。'] : []),
        ...(!high.length && !medium.length
          ? ['沒有命中詞庫裡的字詞，但詞庫沒列到的說法不代表一定合法。']
          : []),
      ],
    };
  },
  limits: [
    '這是字詞比對工具，不是法律意見。主管機關依整體廣告表現認定，詞庫沒列到的說法不代表合法，命中的字詞也可能在上下文中沒有問題。',
    '食品詞庫取自「食品及相關產品標示宣傳廣告涉及不實誇張易生誤解或醫療效能認定準則」與衛福部 Q&A 例句；化粧品詞庫取自「化粧品標示宣傳廣告涉及虛偽誇大或醫療效能認定準則」附件一、二、四。',
    '同一個詞在不同類別的判斷不同，例如「美白」在食品屬於易生誤解，在化粧品屬於通常得使用詞句。',
    '最高級用語有銷售數字或調查等客觀數據佐證時可以使用；本工具一律提醒你確認。',
    '醫療院所廣告受醫療法第 85、86 條限制，內容以法定事項為限，不適合用字詞比對，本工具不涵蓋。',
  ],
  sources: [
    law('藥事法第 69 條', 'L0030001', 69),
    law('藥事法第 91 條', 'L0030001', 91),
    law('食品安全衛生管理法第 28 條', 'L0040001', 28),
    law('食品安全衛生管理法第 45 條', 'L0040001', 45),
    {
      label: '食品及相關產品標示宣傳廣告涉及不實誇張易生誤解或醫療效能認定準則',
      url: 'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=L0040140',
      checked: CHECKED,
    },
    {
      label: '認定準則 Q&A（臺南市政府衛生局轉載）',
      url: 'https://health.tainan.gov.tw/warehouse/3746526A-9B90-4F22-882F-86FADBB737E0/F_1655103576713e.pdf',
      checked: CHECKED,
    },
    law('健康食品管理法第 6 條', 'L0040012', 6),
    law('化粧品衛生安全管理法第 10 條', 'L0030013', 10),
    law('化粧品衛生安全管理法第 20 條', 'L0030013', 20),
    {
      label: '化粧品標示宣傳廣告涉及虛偽誇大或醫療效能認定準則',
      url: 'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=L0030099',
      checked: CHECKED,
    },
    law('公平交易法第 21 條', 'J0150002', 21),
    {
      label: '公平交易委員會對於公平交易法第二十一條案件之處理原則',
      url: 'https://law.ftc.gov.tw/law/LawContent.aspx?id=FL022259',
      checked: CHECKED,
    },
    law('菸酒管理法第 37 條', 'G0330011', 37),
  ],
};

// ---------- 追蹤碼與 Cookie 盤點 ----------

interface Tracker {
  key: string;
  name: string;
  category: '分析' | '廣告';
  cookies: string;
  duration: string;
  docs: string;
}

export const trackers: readonly Tracker[] = [
  {
    key: 'ga4',
    name: 'Google Analytics 4',
    category: '分析',
    cookies: '_ga、_ga_<container-id>',
    duration: '2 年',
    docs: 'https://support.google.com/analytics/answer/11397207',
  },
  {
    key: 'meta',
    name: 'Meta 像素',
    category: '廣告',
    cookies: '_fbp',
    duration: '官方開發者文件未列',
    docs: 'https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/fbp-and-fbc',
  },
  {
    key: 'tiktok',
    name: 'TikTok 像素',
    category: '廣告',
    cookies: '_ttp、ttcsid_<pixel code>、ttclid',
    duration: '最後使用後 13 個月',
    docs: 'https://ads.tiktok.com/help/article/using-cookies-with-tiktok-pixel?lang=en',
  },
  {
    key: 'clarity',
    name: 'Microsoft Clarity',
    category: '分析',
    cookies: '_clck、_clsk（第一方）',
    duration: '官方文件未列',
    docs: 'https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-cookies',
  },
  {
    key: 'hotjar',
    name: 'Hotjar',
    category: '分析',
    cookies: '請查官方說明',
    duration: '請查官方說明',
    docs: '查不到官方說明頁',
  },
  {
    key: 'line',
    name: 'LINE Tag',
    category: '廣告',
    cookies: '請查官方說明',
    duration: '請查官方說明',
    docs: '查不到官方說明頁',
  },
];

const trackingFields = [
  ...trackers.map((t) => ({
    key: t.key,
    label: t.name,
    kind: 'toggle' as const,
    default: t.key === 'ga4' || t.key === 'meta' ? 'true' : 'false',
  })),
  { key: 'eu', label: '有歐盟訪客或在歐盟銷售', kind: 'toggle' as const, default: 'false' },
] satisfies FieldSpec[];

export const trackingInventory: ToolSpec = {
  id: 'tracking-inventory',
  fields: trackingFields,
  compute(values) {
    const used = trackers.filter((t) => readToggle(values, t.key));
    if (used.length === 0) throw new InputError('請至少勾選一個追蹤工具。');
    const eu = readToggle(values, 'eu');
    const taiwan: string[][] = [
      [
        '盤點個資',
        '個人資料保護法第 2 條：可間接識別個人的資料也是個資',
        '把追蹤 Cookie 和裝置識別碼列入個資盤點。',
      ],
      [
        '告知事項',
        '個人資料保護法第 8 條：蒐集時要明確告知',
        '隱私權政策寫明使用哪些追蹤工具、蒐集目的、資料類別、利用期間與對象。',
      ],
      [
        '蒐集要件',
        '個人資料保護法第 19 條：要有特定目的並符合法定情形，例如經當事人同意',
        '確認每個追蹤工具的目的；行銷用途建議取得同意。',
      ],
      [
        '拒絕行銷',
        '個人資料保護法第 20 條：當事人拒絕行銷時要停止利用',
        '提供關閉廣告追蹤的方式，收到拒絕後停止再行銷。',
      ],
    ];
    const europe: string[][] = [
      [
        '事先同意',
        'ePrivacy 指令第 5(3) 條：非必要的儲存或存取要先取得同意',
        '分析和廣告 Cookie 在使用者同意前不載入。',
      ],
      [
        '不預先勾選',
        'GDPR 第 4(11) 條、前言第 32 點；歐盟法院 Planet49 案（C-673/17）',
        '同意選項預設不勾選，沉默或不操作不算同意。',
      ],
      ['捲動不算同意', 'EDPB 同意指引 05/2020 第 86 段', '不能把捲動或繼續瀏覽當成同意。'],
      ['不設 Cookie 牆', 'EDPB 同意指引 05/2020 第 39 段', '拒絕 Cookie 仍要能使用網站。'],
      [
        '撤回和同意一樣容易',
        'GDPR 第 7(3) 條',
        '頁尾放「Cookie 設定」連結，拒絕和接受按鈕放在同一層。',
      ],
      [
        '告知期限與第三方',
        '歐盟法院 Planet49 案（C-673/17）',
        '橫幅或政策寫明各 Cookie 的期限和是否有第三方存取。',
      ],
    ];
    return {
      metrics: [
        { label: '追蹤工具', value: `${used.length} 個` },
        {
          label: '需要同意的工具',
          value: `${used.length} 個`,
          note: '分析與廣告 Cookie 都不是必要 Cookie',
        },
        {
          label: '檢查項目',
          value: `${taiwan.length + (eu ? europe.length : 0)} 項`,
          tone: eu ? 'warn' : 'good',
        },
      ],
      tables: [
        {
          caption: '追蹤工具盤點',
          headers: ['工具', '分類', 'Cookie', '期限', '官方說明'],
          rows: used.map((t) => [t.name, t.category, t.cookies, t.duration, t.docs]),
        },
        { caption: '台灣規定提醒', headers: ['項目', '依據', '要做的事'], rows: taiwan },
        ...(eu
          ? [{ caption: '歐盟規定提醒', headers: ['項目', '依據', '要做的事'], rows: europe }]
          : []),
      ],
      notes: [
        '台灣個人資料保護法沒有 Cookie 專門條文，以上依個資法一般規定整理。',
        ...(used.some((t) => t.cookies === '請查官方說明')
          ? [
              'Hotjar 和 LINE Tag 的 Cookie 名稱與期限查不到可信的官方來源，請到官方說明確認後再寫進隱私權政策。',
            ]
          : []),
      ],
    };
  },
  limits: [
    '這份清單是盤點與提醒，不是法律意見。上線前請和律師確認隱私權政策與同意橫幅。',
    'Cookie 名稱與期限取自各工具的官方說明，查核日 2026-12-20；工具更新後可能改變。查不到官方資料的欄位會寫明。',
    '只列出分析與廣告工具；購物車、登入等網站運作必要的 Cookie 請另外列入。',
  ],
  sources: [
    law('個人資料保護法第 8 條', 'I0050021', 8),
    law('個人資料保護法第 19 條', 'I0050021', 19),
    law('個人資料保護法第 20 條', 'I0050021', 20),
    {
      label: 'ePrivacy 指令修正（2009/136/EC）',
      url: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32009L0136',
      checked: CHECKED,
    },
    {
      label: 'GDPR（Regulation (EU) 2016/679）',
      url: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj',
      checked: CHECKED,
    },
    {
      label: 'EDPB Guidelines 05/2020 on consent',
      url: 'https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_202005_consent_en.pdf',
      checked: CHECKED,
    },
    {
      label: '歐盟法院 Planet49 判決（C-673/17）',
      url: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:62017CJ0673',
      checked: CHECKED,
    },
  ],
};

export const complianceTools: readonly ToolSpec[] = [
  adLandingMatch,
  adWordingCheck,
  trackingInventory,
];
