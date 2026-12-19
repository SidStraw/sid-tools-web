import { InputError, formatMoney, readNumber, readText } from '../../format';
import type { AiToolSpec } from '../shared';
import { area, defineTool, num, pick, plain, text } from './define';

const storeTypes = plain(
  '早午餐店',
  '咖啡廳',
  '小吃店',
  '居酒屋',
  '火鍋店',
  '中式餐廳',
  '西式餐廳',
  '甜點店',
);

const calendarFields = [
  pick('storeType', '店型', '咖啡廳', storeTypes),
  text('shop', '店名', '晨光咖啡'),
  num('integer', 'perWeek', '每週篇數', '3', { unit: '篇', min: 2, max: 5 }),
  num('integer', 'weeks', '週數', '4', { unit: '週', min: 1, max: 4 }),
  { key: 'start', label: '第一週開始日', kind: 'date', default: '2027-01-04' } as const,
  area('focus', '這段期間的主打與活動', '冬季限定肉桂拿鐵\n週末加開手沖體驗\n1 月底公休三天', 3),
];

const contentTypes = ['招牌與新品', '幕後故事', '顧客與活動', '實用資訊'];
const slotOffsets: Record<number, readonly number[]> = {
  2: [1, 4],
  3: [0, 2, 4],
  4: [0, 2, 4, 5],
  5: [0, 1, 2, 4, 5],
};

const contentCalendar = defineTool({
  id: 'restaurant-content-calendar',
  fields: calendarFields,
  required: ['storeType', 'start'],
  system: [
    '你負責為餐廳排出社群貼文月曆。使用者訊息的「排程表」已經決定每篇的日期與內容類型，你只能照這個排程寫，不要增減篇數或更動日期。',
    '依週分組，每篇輸出：日期、內容類型、標題（20 字內）、文案骨架（三到四行，標出開頭、重點、結尾行動）、建議發佈平台。',
    '建議發佈時段只能寫成建議，並說明是通用做法，實際請看自己粉絲專頁或帳號的洞察報告。',
    '主打與活動只使用使用者提供的內容；沒有提供的菜單、價格與營業資訊用「〔待補：…〕」。',
    '最後用 CSV 格式再輸出一次排程（欄位：日期,類型,標題,平台），方便貼進試算表。',
  ],
  extra(values) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(readText(values, 'start'));
    if (!match) throw new InputError('「第一週開始日」要填日期。');
    const [, y, m, d] = match.map(Number) as [number, number, number, number];
    const perWeek = readNumber(values, calendarFields, 'perWeek');
    const weeks = readNumber(values, calendarFields, 'weeks');
    const offsets = slotOffsets[perWeek] ?? slotOffsets[3]!;
    const lines = ['排程表（工具產生）：'];
    let n = 0;
    for (let w = 0; w < weeks; w += 1) {
      lines.push(`第 ${w + 1} 週`);
      for (const offset of offsets) {
        const date = new Date(Date.UTC(y, m - 1, d + w * 7 + offset));
        const iso = date.toISOString().slice(0, 10);
        const weekday = date.toLocaleDateString('zh-TW', { timeZone: 'UTC', weekday: 'short' });
        lines.push(`${iso}（${weekday}）${contentTypes[n % contentTypes.length]}`);
        n += 1;
      }
    }
    return lines;
  },
  limits: ['發佈時段與貼文頻率要依你的粉絲活躍時間調整，產生後請檢查日期與營業日是否衝突。'],
});

const quizFields = [
  area('products', '要導購的商品', '冷萃咖啡禮盒\n季節手作蛋糕\n手沖濾掛 10 入', 4, {
    hint: '2 到 5 個，一行一個。',
  }),
  pick('theme', '測驗主題', 'taste', [
    { value: 'taste', label: '口味偏好' },
    { value: 'personality', label: '性格類型' },
    { value: 'mood', label: '今日心情' },
    { value: 'gift', label: '送禮對象' },
  ]),
  text('shop', '店名', '晨光咖啡'),
];

const letters = ['A', 'B', 'C', 'D', 'E'];

const quizFunnel = defineTool({
  id: 'restaurant-quiz-funnel',
  fields: quizFields,
  required: ['products', 'theme'],
  system: [
    '你負責為餐廳設計 LINE 上的小測驗，讓顧客答完後看到適合自己的商品。',
    '使用者訊息的「選項對應」已經指定每個選項對應哪個商品，每個選項只對應一個商品，不能更動。',
    '輸出以下段落並用小標分隔：',
    '1. 測驗題目：3 題，每題的選項數與商品數相同，選項文字不要直接寫出商品名稱。',
    '2. 結果說明：每個商品一則，先寫貼近該類型的描述，再用一句話帶出商品與購買方式。購買方式只寫使用者提供的資訊，沒有提供的用「〔待補：…〕」。',
    '3. 圖片提示詞：每個結果一則英文提示詞，用於圖片生成，畫面中不要出現文字。',
    '4. 關鍵字自動回覆表：顧客輸入的關鍵字（選項字母）對應要回覆的訊息，用表格呈現。',
    '測驗是娛樂性質，不要寫成預測運勢、性格診斷或健康建議。',
  ],
  extra(values) {
    const items = readText(values, 'products')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length < 2 || items.length > 5)
      throw new InputError('「要導購的商品」要填 2 到 5 個，一行一個。');
    return ['選項對應（工具指定）：', ...items.map((p, i) => `選項 ${letters[i]} → ${p}`)];
  },
  limits: ['LINE 官方帳號的自動回覆與推播規則會調整，設定前請對照 LINE 官方說明。'],
});

const reservationFields = [
  pick('storeType', '店型', '西式餐廳', storeTypes),
  text('shop', '店名', '晨光小館'),
  num('money', 'ticket', '平均客單價', '650', { unit: '元', min: 1, max: 100000 }),
  pick('turnover', '翻桌方式', 'limit', [
    { value: 'limit', label: '用餐 90 分鐘' },
    { value: 'none', label: '不限用餐時間' },
    { value: 'slots', label: '分時段開桌' },
  ]),
  text('hold', '訂位保留時間', '10 分鐘', { hint: '遲到後保留座位多久。' }),
  area('deposit', '訂金或取消規定', '', 2, { hint: '可以不填；沒有規定就不會寫。' }),
];

const reservation = defineTool({
  id: 'restaurant-reservation',
  fields: reservationFields,
  required: ['storeType', 'shop'],
  system: [
    '你負責為餐廳寫訂位流程的訊息，分成六段，每段標明使用情境：',
    '1. 接收訂位（確認日期、人數、聯絡方式、特殊需求）。',
    '2. 訂位確認。',
    '3. 用餐前提醒。',
    '4. 客人遲到或未到的處理。',
    '5. 餐後感謝。',
    '6. 邀請留下評論。',
    '每段提供 LINE 與電話兩種版本，電話版寫成店員可以照著唸的短句。',
    '客單價與翻桌方式決定語氣與規則細節：客單價較高時語氣偏正式；有用餐時間限制時，確認訊息要清楚說明。',
    '只寫使用者提供的規定（保留時間、訂金、取消）；沒提供訂金或取消規定就不要編造，用「〔待補：…〕」提醒。',
    '最後附：引導顧客加入 LINE 官方帳號的一句話，以及五則評論回應範本（對應 5 星到 1 星，每則 60 字內）。',
    '邀請評論時不要提供折扣、贈品等回饋來交換評論。',
  ],
  limits: ['訂金與取消條款涉及消費糾紛，使用前請確認符合你的實際作法與相關規定。'],
});

const reviewReply = defineTool({
  id: 'restaurant-review-reply',
  fields: [
    area(
      'review',
      'Google 評論',
      '餐點不錯，但假日等了 40 分鐘才入座，店員也沒說大概要等多久。',
      4,
    ),
    pick('stars', '星等', '3', [
      { value: '', label: '不確定' },
      ...['5', '4', '3', '2', '1'].map((s) => ({ value: s, label: `${s} 顆星` })),
    ]),
    text('shop', '店名', '晨光小館'),
    area('facts', '可以提到的事實', '假日候位已改為現場叫號並告知預估時間', 2, {
      hint: '已改善的事或實際原因；沒填就不會寫。',
    }),
  ],
  required: ['review'],
  system: [
    '你代表餐廳公開回覆 Google 評論，並準備邀請顧客留下評論的小卡。',
    '輸出以下段落並用小標分隔：',
    '1. 回覆：三個版本（版本一到版本三），每個 100 字內。感謝顧客，具體回應評論提到的內容；有負面內容先致歉，再說明已改善的事實，不要辯解或指責顧客。星等沒提供時，依評論內容判斷語氣。',
    '2. 邀評小卡：一則 40 字內的桌邊小卡文案。',
    '3. 店員話術：兩句，在結帳時口頭邀請，不強迫、不暗示好評。',
    '4. QR 擺放建議：三個擺放位置與各自的優缺點。',
    '只能使用「可以提到的事實」裡的資訊，不要編造改善措施、補償或原因；不要寫出顧客姓名。',
    '邀請評論時不得提供折扣、贈品等回饋換取評論，也不要要求只給好評。',
  ],
  limits: ['公開回覆前請確認事實，並避免透露顧客的個人資料。'],
});

const broadcastFields = [
  area('event', '本次活動', '冬季新菜單上市：加點招牌湯品，即日起到 1 月 31 日', 3),
  pick('storeType', '店型', '中式餐廳', storeTypes),
  num('money', 'ticket', '平均客單價', '500', { unit: '元', min: 1, max: 100000 }),
  num('percent', 'cap', '誘因占客單價上限', '5', { unit: '%', min: 0, max: 30 }),
  text('rule', '分眾條件', '', {
    hint: '可以不填；例如「沉睡客是 90 天沒消費」。沒填會給建議條件。',
  }),
];

const segmentBroadcast = defineTool({
  id: 'restaurant-segment-broadcast',
  fields: broadcastFields,
  required: ['event', 'ticket'],
  system: [
    '你負責為同一個活動寫四個客群的 LINE 推播：新客、熟客、沉睡客、VIP。',
    '每個客群輸出：分眾條件（使用者有提供就用提供的，否則寫成建議）、推播文案（60 字內，並標示字數）、建議發送時機。',
    '四則文案的切入角度要不同：新客重在認識店與首次到訪的理由，熟客重在新鮮感，沉睡客重在回來的理由，VIP 重在優先與感謝。',
    '使用者訊息中「誘因金額上限」是工具算好的，任何優惠都不能超過；也可以不給金額誘因，改用優先預約或試吃。優惠內容用「〔待補：…〕」讓店家確認，不要自己訂折扣。',
    '發送時機只寫成通用建議，實際請看自己帳號的開信與到訪紀錄。',
  ],
  extra(values) {
    const ticket = readNumber(values, broadcastFields, 'ticket');
    const cap = readNumber(values, broadcastFields, 'cap');
    return [`誘因金額上限（客單價 × ${(cap * 100).toFixed(0)}%）：${formatMoney(ticket * cap)}`];
  },
  limits: ['LINE 官方帳號的訊息則數與費用會調整，發送前請確認方案與當月用量。'],
});

const welcomeFields = [
  pick('storeType', '店型', '咖啡廳', storeTypes),
  text('shop', '店名', '晨光咖啡'),
  text('audience', '主要客群', '附近上班族與學生'),
  num('money', 'ticket', '平均客單價', '180', {
    unit: '元',
    min: 0,
    max: 100000,
    hint: '可以不填。',
  }),
  num('percent', 'cap', '誘因占客單價上限', '5', { unit: '%', min: 0, max: 30 }),
];

const welcome = defineTool({
  id: 'restaurant-welcome',
  fields: welcomeFields,
  required: ['storeType', 'shop'],
  system: [
    '你負責為餐廳寫 LINE 官方帳號的加好友歡迎訊息。',
    '輸出三個版本：親切、活潑、簡潔，每則 80 字內並標示字數，內容包含歡迎、這個帳號會提供什麼、一個下一步行動。',
    '再建議 2 到 3 個小誘因，每個寫：內容、估計成本、為什麼適合、核銷方式。成本不得超過使用者訊息中「誘因金額上限」；沒有客單價就不寫金額，用「〔待補：…〕」。',
    '只寫使用者提供的店家資訊，不編造營業時間、地址或菜單。',
  ],
  extra(values) {
    if (readText(values, 'ticket') === '') return [];
    const ticket = readNumber(values, welcomeFields, 'ticket');
    const cap = readNumber(values, welcomeFields, 'cap');
    if (ticket === 0) return [];
    return [`誘因金額上限（客單價 × ${(cap * 100).toFixed(0)}%）：${formatMoney(ticket * cap)}`];
  },
  limits: ['LINE 訊息則數、好友加入優惠的規則請對照 LINE 官方說明。'],
});

export const tools: readonly AiToolSpec[] = [
  contentCalendar,
  quizFunnel,
  reservation,
  reviewReply,
  segmentBroadcast,
  welcome,
];
