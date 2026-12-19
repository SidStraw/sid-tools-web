import {
  formatNumber,
  formatPercent,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type Source,
  type ToolSpec,
} from '../format';
import { addDays, charCount, diffDays, formatDate, parseDate, sum } from './shared';

const chatAdSource: Source = {
  label: 'LINE for Business：LINE 廣告「開始聊天廣告」說明',
  url: 'https://tw.linebiz.com/news/line-ads-platform-chat-ad/',
  checked: '2026-12-20',
};
const chatAdGuide: Source = {
  label: 'LINE for Business：LINE 廣告素材規範下載',
  url: 'https://tw.linebiz.com/download/line-ads-platform/',
  checked: '2026-12-20',
};

/** Facts from LINE's chat ad announcement and media guide, checked 2026-12-20. */
export const chatAdRules = {
  faqMax: 5,
  faqHours: 168,
  replyDays: 7,
} as const;

// ---------- LINE 聊天廣告客服人力 ----------

const slots = [
  { label: '00–08', hours: 8 },
  { label: '08–12', hours: 4 },
  { label: '12–14', hours: 2 },
  { label: '14–18', hours: 4 },
  { label: '18–22', hours: 4 },
  { label: '22–24', hours: 2 },
] as const;

const profiles: Readonly<Record<string, { label: string; weights: readonly number[] }>> = {
  even: { label: '全天平均', weights: slots.map((s) => s.hours) },
  evening: { label: '午休和晚上較多', weights: [4, 12, 20, 14, 38, 12] },
  office: { label: '上班時間較多', weights: [2, 32, 14, 40, 10, 2] },
};

/** Splits an integer total by weights with the largest-remainder method so parts sum to the total. */
export function largestRemainder(total: number, weights: readonly number[]): number[] {
  const weightSum = sum(weights);
  const exact = weights.map((w) => (total * w) / weightSum);
  const parts = exact.map(Math.floor);
  let left = total - sum(parts);
  const order = exact
    .map((x, i) => [x - Math.floor(x), i] as const)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) {
    if (left <= 0) break;
    parts[i]!++;
    left--;
  }
  return parts;
}

const staffingFields = [
  { key: 'budget', label: '每日預算', kind: 'money', default: '3000', unit: '元', min: 0 },
  {
    key: 'cpc',
    label: '每次點擊成本',
    kind: 'money',
    default: '6',
    unit: '元',
    min: 0.1,
    step: 0.1,
  },
  {
    key: 'open',
    label: '開口比例',
    kind: 'percent',
    default: '30',
    unit: '%',
    min: 0,
    max: 100,
    hint: '點進聊天室後真的傳訊息的比例。',
  },
  {
    key: 'minutes',
    label: '每則對話處理時間',
    kind: 'number',
    default: '4',
    unit: '分鐘',
    min: 0.5,
    max: 120,
  },
  {
    key: 'hours',
    label: '每人每天專心回覆時數',
    kind: 'number',
    default: '5',
    unit: '小時',
    min: 0.5,
    max: 24,
  },
  {
    key: 'profile',
    label: '對話時段分布',
    kind: 'select',
    default: 'evening',
    options: Object.entries(profiles).map(([value, p]) => ({ value, label: p.label })),
  },
  { key: 'start', label: '廣告開始日', kind: 'date', default: '2027-01-04' },
] as const satisfies readonly FieldSpec[];

export const chatAdStaffing: ToolSpec = {
  id: 'chat-ad-staffing',
  fields: staffingFields,
  compute(values) {
    const budget = readNumber(values, staffingFields, 'budget');
    const cpc = readNumber(values, staffingFields, 'cpc');
    const open = readNumber(values, staffingFields, 'open');
    const minutes = readNumber(values, staffingFields, 'minutes');
    const hoursPerPerson = readNumber(values, staffingFields, 'hours');
    const profile = profiles[readText(values, 'profile')] ?? profiles.evening!;
    const start = parseDate(readText(values, 'start'), '廣告開始日');
    const clicks = Math.floor(budget / cpc);
    const chats = Math.round(clicks * open);
    const workHours = (chats * minutes) / 60;
    const staff = Math.ceil(workHours / hoursPerPerson);
    const perSlot = largestRemainder(chats, profile.weights);
    const slotRows = slots.map((s, i) => {
      const count = perSlot[i]!;
      const hourly = count / s.hours;
      const online = count > 0 ? Math.max(1, Math.ceil((hourly * minutes) / 60)) : 0;
      return { ...s, count, hourly, online, must: hourly >= 1 };
    });
    const must = slotRows.filter((s) => s.must);
    return {
      metrics: [
        {
          label: '每天需要的客服人數',
          value: `${staff} 人`,
          note: '處理時數 ÷ 每人時數，無條件進位',
        },
        {
          label: '每天對話數',
          value: `${formatNumber(chats)} 則`,
          note: `點擊 ${formatNumber(clicks)} × ${formatPercent(open, 0)}`,
        },
        { label: '每天處理時數', value: `${formatNumber(workHours)} 小時` },
        {
          label: '一定要有人的時段',
          value: must.length ? must.map((s) => s.label).join('、') : '沒有',
        },
      ],
      tables: [
        {
          caption: `時段分布（${profile.label}）`,
          headers: ['時段', '對話數', '每小時', '同時在線', '一定要有人'],
          rows: slotRows.map((s) => [
            s.label,
            `${s.count} 則`,
            formatNumber(s.hourly),
            `${s.online} 人`,
            s.must ? '是' : '—',
          ]),
        },
        {
          caption: '非好友一對一回覆期限',
          headers: ['使用者最後一次主動傳訊', '最晚回覆日'],
          rows: Array.from({ length: 7 }, (_, i) => {
            const day = addDays(start, i);
            return [formatDate(day), formatDate(addDays(day, chatAdRules.replyDays))];
          }),
        },
      ],
      notes: [
        `非好友使用者主動傳文字訊息後，${chatAdRules.replyDays} 日內可以一對一回覆，期限從他最後一次主動傳訊起算。`,
        `FAQ 按鈕在使用者點擊廣告後 ${chatAdRules.faqHours} 小時內有效，下班時段可以先用 FAQ 回答常見問題。`,
        ...(must.length < slots.length
          ? ['沒有標示「一定要有人」的時段，可以用自動回覆告知回覆時間，隔天再一對一回覆。']
          : []),
      ],
    };
  },
  limits: [
    '每日點擊 = 每日預算 ÷ 每次點擊成本（無條件捨去），對話數 = 點擊 × 開口比例（四捨五入）。',
    '時段分布是本站設定的範例比重，各時段對話數用最大餘數法分配，讓加總等於每天對話數。',
    '同時在線人數 = 每小時對話數 × 每則分鐘 ÷ 60，無條件進位；有對話的時段至少 1 人。每小時平均 1 則以上標為一定要有人。',
  ],
  sources: [chatAdSource, chatAdGuide],
};

// ---------- LINE 聊天廣告文案檢查 ----------

const copyFields = [
  { key: 'title', label: '廣告標題', kind: 'text', default: '手作保溫瓶客製刻字', wide: true },
  {
    key: 'description',
    label: '廣告說明',
    kind: 'textarea',
    default: '想在瓶身刻名字或日期？傳訊息告訴我們，專人回覆刻字樣式與交期。',
    rows: 2,
  },
  {
    key: 'message',
    label: '初始訊息',
    kind: 'textarea',
    default: '你好，這裡是山嵐客服。想刻什麼字、需要幾支？直接回覆這則訊息，或點下方的常見問題。',
    rows: 3,
  },
  {
    key: 'faq',
    label: 'FAQ',
    kind: 'textarea',
    default: [
      '刻字要多久｜下單後 3 個工作天出貨。',
      '可以刻英文嗎｜可以，中英文和數字都能刻。',
      '請加入Line好友｜加好友領 50 元折價券。',
    ].join('\n'),
    rows: 5,
    hint: '一行一組，問題和回答用「｜」分隔。',
  },
  {
    key: 'titleMax',
    label: '標題字數上限',
    kind: 'integer',
    default: '20',
    unit: '字',
    min: 0,
    max: 500,
  },
  {
    key: 'descriptionMax',
    label: '說明字數上限',
    kind: 'integer',
    default: '75',
    unit: '字',
    min: 0,
    max: 1000,
  },
  {
    key: 'messageMax',
    label: '初始訊息字數上限',
    kind: 'integer',
    default: '0',
    unit: '字',
    min: 0,
    max: 5000,
    hint: '填 0 表示不檢查；請照 LINE 廣告後台顯示的上限填寫。',
  },
  {
    key: 'questionMax',
    label: 'FAQ 問題字數上限',
    kind: 'integer',
    default: '0',
    unit: '字',
    min: 0,
    max: 500,
    hint: '填 0 表示不檢查。',
  },
  {
    key: 'answerMax',
    label: 'FAQ 回答字數上限',
    kind: 'integer',
    default: '0',
    unit: '字',
    min: 0,
    max: 5000,
    hint: '填 0 表示不檢查。',
  },
] as const satisfies readonly FieldSpec[];

type Severity = '一定要改' | '建議修改';

export const chatAdCopyCheck: ToolSpec = {
  id: 'chat-ad-copy-check',
  fields: copyFields,
  compute(values) {
    const title = readText(values, 'title');
    const description = readText(values, 'description');
    const message = readText(values, 'message');
    if (!title) throw new InputError('請填寫「廣告標題」。');
    if (!message) throw new InputError('請填寫「初始訊息」。');
    const faqLines = readText(values, 'faq')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const faqs = faqLines.map((line, i) => {
      const [q, ...a] = line.split(/[｜|]/);
      if (!q?.trim() || a.join('').trim() === '')
        throw new InputError(`FAQ 第 ${i + 1} 行要用「｜」分隔問題和回答。`);
      return { q: q.trim(), a: a.join('｜').trim() };
    });
    const max = (key: 'titleMax' | 'descriptionMax' | 'messageMax' | 'questionMax' | 'answerMax') =>
      readNumber(values, copyFields, key);
    const rows: {
      item: string;
      rule: string;
      ok: boolean | undefined;
      detail: string;
      severity: Severity;
    }[] = [];
    const lengthRule = (item: string, text: string, limit: number) => {
      const length = charCount(text);
      rows.push({
        item,
        rule: limit > 0 ? `${limit} 字以內` : '沒有填上限',
        ok: limit > 0 ? length <= limit : undefined,
        detail:
          limit > 0 && length > limit
            ? `${length} 字，超過 ${length - limit} 字。`
            : `${length} 字。`,
        severity: '一定要改',
      });
    };
    lengthRule('標題字數', title, max('titleMax'));
    lengthRule('說明字數', description, max('descriptionMax'));
    lengthRule('初始訊息字數', message, max('messageMax'));
    rows.push({
      item: 'FAQ 組數',
      rule: `最多 ${chatAdRules.faqMax} 組`,
      ok: faqs.length <= chatAdRules.faqMax,
      detail: `${faqs.length} 組。`,
      severity: '一定要改',
    });
    faqs.forEach((f, i) => {
      if (max('questionMax') > 0 && charCount(f.q) > max('questionMax'))
        rows.push({
          item: `FAQ ${i + 1} 問題`,
          rule: `${max('questionMax')} 字以內`,
          ok: false,
          detail: `${charCount(f.q)} 字。`,
          severity: '一定要改',
        });
      if (max('answerMax') > 0 && charCount(f.a) > max('answerMax'))
        rows.push({
          item: `FAQ ${i + 1} 回答`,
          rule: `${max('answerMax')} 字以內`,
          ok: false,
          detail: `${charCount(f.a)} 字。`,
          severity: '一定要改',
        });
    });
    const all = [title, description, message, ...faqs.flatMap((f) => [f.q, f.a])].join('\n');
    const flat = all.toLowerCase().replace(/\s/g, '');
    const friendWords = ['加好友', '加入好友', '加入line好友', '加line'].filter((w) =>
      flat.includes(w),
    );
    rows.push({
      item: '要求加好友',
      rule: '聊天廣告的目標是開始對話，不用要求加好友',
      ok: friendWords.length === 0,
      detail: friendWords.length
        ? `找到「${friendWords.join('、')}」。非好友主動傳訊後 ${chatAdRules.replyDays} 日內就能一對一回覆。`
        : '沒有要求加好友。',
      severity: '建議修改',
    });
    const spelling = [...new Set(all.match(/\bLine\b|\bline\b|\bLINe\b/g) ?? [])];
    rows.push({
      item: 'LINE 寫法',
      rule: '品牌名稱寫成全大寫 LINE',
      ok: spelling.length === 0,
      detail: spelling.length ? `找到「${spelling.join('、')}」。` : '寫法一致。',
      severity: '建議修改',
    });
    const guides = /[？?]|回覆|輸入|點選|選擇|告訴我們|傳訊息/.test(message);
    rows.push({
      item: '引導回覆',
      rule: '初始訊息要告訴使用者下一步怎麼回',
      ok: guides,
      detail: guides ? '有提問或回覆指示。' : '沒有提問、也沒有「回覆」「點選」等指示。',
      severity: '建議修改',
    });
    const must = rows.filter((r) => r.ok === false && r.severity === '一定要改');
    const suggest = rows.filter((r) => r.ok === false && r.severity === '建議修改');
    return {
      metrics: [
        { label: '一定要改', value: `${must.length} 項`, tone: must.length ? 'bad' : 'good' },
        {
          label: '建議修改',
          value: `${suggest.length} 項`,
          tone: suggest.length ? 'warn' : 'good',
        },
        { label: '標題字數', value: `${charCount(title)} 字` },
        { label: 'FAQ', value: `${faqs.length} 組` },
      ],
      tables: [
        {
          caption: '逐項檢查',
          headers: ['項目', '規則', '結果', '說明', '類型'],
          rows: rows.map((r) => [
            r.item,
            r.rule,
            r.ok === undefined ? '不檢查' : r.ok ? '符合' : '不符合',
            r.detail,
            r.severity,
          ]),
        },
        {
          caption: '後台欄位對照',
          headers: ['欄位', '內容'],
          rows: [
            ['廣告標題', title],
            ['廣告說明', description],
            ['初始訊息', message],
            ...faqs.flatMap((f, i) => [
              [`Question ${i + 1}`, f.q],
              [`Answer ${i + 1}`, f.a],
            ]),
          ],
        },
      ],
      notes: [
        `FAQ 在使用者點擊廣告後 ${chatAdRules.faqHours} 小時內有效。`,
        '廣告圖片只支援 1200 × 628 或 1080 × 1080 像素。',
      ],
    };
  },
  limits: [
    'FAQ 最多 5 組、FAQ 有效 168 小時、非好友 7 日內可一對一回覆和廣告圖片尺寸，取自 LINE for Business 的開始聊天廣告公告與素材規範。',
    '標題 20 字、說明 75 字的預設值是 LINE 廣告圖片廣告的欄位上限；開始聊天廣告的標題、說明、初始訊息和 FAQ 字數上限，LINE 台灣官方沒有公開，請照後台顯示修改。',
    '「要求加好友」「LINE 寫法」「引導回覆」是本站的寫作建議，不是 LINE 的審核規定。',
    '字數每個中文字、英文字母、數字、空格和標點都算 1 字。',
  ],
  sources: [
    chatAdSource,
    chatAdGuide,
    {
      label: 'LINE 廣告說明：圖片廣告標題與說明字數',
      url: 'https://help2.line.me/admanager_tw/web/?contentId=20016923',
      checked: '2026-12-20',
    },
  ],
};

// ---------- 檔期倒推排程 ----------

const kinds = {
  ecommerce: '宅配電商',
  service: '要先諮詢的服務',
  store: '門市',
} as const;

type Kind = keyof typeof kinds;

const actions: Readonly<Record<string, Readonly<Record<Kind, string>>>> = {
  蓄水: {
    ecommerce: '投放加好友與影片觀看廣告累積受眾，官方帳號預告檔期。',
    service: '投放內容型廣告介紹服務，累積再行銷名單。',
    store: '投放門市周邊地區廣告，官方帳號預告活動。',
  },
  第二段: {
    ecommerce: '開放預購或領券，對蓄水名單投放再行銷廣告。',
    service: '投放開始聊天廣告收集諮詢，客服排班接手對話。',
    store: '開放預約或線上領券，提醒到店日期。',
  },
  衝刺: {
    ecommerce: '提高預算，發送倒數訊息給已加好友與領券的人。',
    service: '提醒還沒成交的諮詢者，強調檔期名額或期限。',
    store: '發送到店提醒與交通資訊。',
  },
  檔期: {
    ecommerce: '每天檢查成效，賣得好的素材加預算，庫存低的商品停廣告。',
    service: '集中回覆諮詢，追蹤成交與預約。',
    store: '推播當天限定活動，追蹤到店與核銷數。',
  },
  檔期後: {
    ecommerce: '對購買者推送使用教學與評價邀請，對未購買者推送最後優惠。',
    service: '回訪成交客戶，邀請評價與轉介紹。',
    store: '推送回店優惠與滿意度問卷。',
  },
  出貨截止後: {
    ecommerce: '改推電子禮券或預購，文案寫清楚出貨日。',
    service: '改推下個檔期的預約。',
    store: '改推門市自取或現場購買。',
  },
};

const countdownFields = [
  { key: 'name', label: '檔期名稱', kind: 'text', default: '母親節' },
  { key: 'start', label: '檔期開始日', kind: 'date', default: '2027-05-03' },
  { key: 'end', label: '檔期結束日', kind: 'date', default: '2027-05-09' },
  {
    key: 'kind',
    label: '商品類型',
    kind: 'select',
    default: 'ecommerce',
    options: Object.entries(kinds).map(([value, label]) => ({ value, label })),
  },
  {
    key: 'lastShip',
    label: '最後出貨日',
    kind: 'date',
    default: '2027-05-06',
    hint: '沒有出貨截止就留空。',
  },
  {
    key: 'warmup',
    label: '蓄水期天數',
    kind: 'integer',
    default: '21',
    unit: '天',
    min: 0,
    max: 120,
  },
  {
    key: 'second',
    label: '預購或諮詢期天數',
    kind: 'integer',
    default: '14',
    unit: '天',
    min: 0,
    max: 120,
  },
  {
    key: 'sprint',
    label: '衝刺期天數',
    kind: 'integer',
    default: '5',
    unit: '天',
    min: 0,
    max: 60,
  },
  { key: 'after', label: '檔期後天數', kind: 'integer', default: '7', unit: '天', min: 0, max: 60 },
  {
    key: 'minDays',
    label: '每段最短天數',
    kind: 'integer',
    default: '3',
    unit: '天',
    min: 1,
    max: 30,
    hint: '短於這個天數的階段會提醒。',
  },
  {
    key: 'otherStart',
    label: '下一個檔期開始日',
    kind: 'date',
    default: '',
    hint: '要檢查兩檔重疊才填。',
  },
] as const satisfies readonly FieldSpec[];

export const campaignCountdown: ToolSpec = {
  id: 'campaign-countdown',
  fields: countdownFields,
  compute(values) {
    const name = readText(values, 'name') || '檔期';
    const start = parseDate(readText(values, 'start'), '檔期開始日');
    const end = parseDate(readText(values, 'end'), '檔期結束日');
    if (end < start) throw new InputError('「檔期結束日」不能早於開始日。');
    const kind = (
      readText(values, 'kind') in kinds ? readText(values, 'kind') : 'ecommerce'
    ) as Kind;
    const lastShipText = readText(values, 'lastShip');
    const lastShip = lastShipText ? parseDate(lastShipText, '最後出貨日') : undefined;
    const n = (key: 'warmup' | 'second' | 'sprint' | 'after' | 'minDays') =>
      readNumber(values, countdownFields, key);
    const minDays = n('minDays');
    const secondName = kind === 'service' ? '諮詢期' : kind === 'store' ? '預約期' : '預購期';

    const sprintEnd = lastShip && lastShip < start ? lastShip : addDays(start, -1);
    const sprintStart = addDays(sprintEnd, -n('sprint') + 1);
    const secondEnd = addDays(sprintStart, -1);
    const secondStart = addDays(secondEnd, -n('second') + 1);
    const warmupEnd = addDays(secondStart, -1);
    const warmupStart = addDays(warmupEnd, -n('warmup') + 1);
    type Phase = { name: string; key: string; from: Date; to: Date };
    const phases: Phase[] = [
      { name: '蓄水期', key: '蓄水', from: warmupStart, to: warmupEnd },
      { name: secondName, key: '第二段', from: secondStart, to: secondEnd },
      { name: '衝刺期', key: '衝刺', from: sprintStart, to: sprintEnd },
    ];
    if (lastShip && lastShip < start) {
      phases.push({ name: '出貨截止後', key: '出貨截止後', from: addDays(lastShip, 1), to: end });
    } else if (lastShip && lastShip < end) {
      phases.push({ name: `${name}檔期`, key: '檔期', from: start, to: lastShip });
      phases.push({ name: '出貨截止後', key: '出貨截止後', from: addDays(lastShip, 1), to: end });
    } else {
      phases.push({ name: `${name}檔期`, key: '檔期', from: start, to: end });
    }
    phases.push({
      name: '檔期後',
      key: '檔期後',
      from: addDays(end, 1),
      to: addDays(end, n('after')),
    });
    const shown = phases.filter((p) => diffDays(p.from, p.to) >= 0);
    const warnings: string[] = [];
    for (const p of shown) {
      const days = diffDays(p.from, p.to) + 1;
      if (days < minDays && p.key !== '出貨截止後')
        warnings.push(`${p.name}只有 ${days} 天，短於 ${minDays} 天，廣告可能來不及累積成效。`);
    }
    if (lastShip && lastShip < start)
      warnings.push(
        `最後出貨日 ${formatDate(lastShip)} 早於檔期開始，衝刺期改在出貨截止當天結束。`,
      );
    const otherText = readText(values, 'otherStart');
    let overlap = 0;
    if (otherText) {
      const other = parseDate(otherText, '下一個檔期開始日');
      const lastDay = shown.at(-1)!.to;
      overlap = Math.max(0, diffDays(other, lastDay) + 1);
      if (overlap > 0)
        warnings.push(`和下一個檔期重疊 ${overlap} 天，兩檔的廣告受眾和預算要分開規劃。`);
    }
    return {
      metrics: [
        {
          label: '開始蓄水',
          value: formatDate(warmupStart),
          note: `檔期前 ${diffDays(warmupStart, start)} 天`,
        },
        { label: '整體天數', value: `${diffDays(warmupStart, shown.at(-1)!.to) + 1} 天` },
        { label: '提醒', value: `${warnings.length} 項`, tone: warnings.length ? 'warn' : 'good' },
      ],
      tables: [
        {
          caption: `${name}排程（${kinds[kind]}）`,
          headers: ['階段', '開始', '結束', '天數', '做法'],
          rows: shown.map((p) => [
            p.name,
            formatDate(p.from),
            formatDate(p.to),
            `${diffDays(p.from, p.to) + 1} 天`,
            actions[p.key]![kind],
          ]),
        },
      ],
      notes: warnings,
    };
  },
  limits: [
    '預設天數（蓄水 21、預購或諮詢 14、衝刺 5、檔期後 7 天）是常見排法，不是官方規定，請依預算和商品調整。',
    '每段最短天數是本站的提醒門檻，不是 LINE 的學習期規定。',
    '最後出貨日早於檔期開始時，衝刺期提前到出貨截止當天結束，之後改推電子禮券或預購。',
    `要先諮詢的服務在第二段改用開始聊天廣告；非好友主動傳訊後 ${chatAdRules.replyDays} 日內可以一對一回覆。`,
  ],
  sources: [chatAdSource],
};

export const lineTools: readonly ToolSpec[] = [chatAdStaffing, chatAdCopyCheck, campaignCountdown];
