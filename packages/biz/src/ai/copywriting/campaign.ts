import { InputError } from '../../format';
import { toneOptions, type AiToolSpec } from '../shared';
import { area, day, defineTool, pick, text } from './helpers';

const edmCopy = defineTool({
  id: 'edm-copy',
  fields: [
    pick('goal', '信件目的', 'promo', [
      { value: 'promo', label: '促銷活動' },
      { value: 'launch', label: '新品上市' },
      { value: 'repurchase', label: '會員回購' },
      { value: 'holiday', label: '節慶問候' },
      { value: 'clearance', label: '庫存出清' },
    ]),
    text('audience', '收件對象', '買過一次的會員'),
    area(
      'info',
      '商品或活動資訊',
      '冷萃咖啡濾掛包 10 入\n活動期間 1/15 到 1/21\n第二盒 85 折\n滿 1,000 元免運',
      4,
    ),
    text('shop', '店名', '小日子咖啡'),
    pick('tone', '語氣', 'friendly', toneOptions),
  ],
  required: ['info'],
  task: [
    '你負責撰寫行銷電子郵件。輸出：',
    '1. 三個主旨（30 字內），各用不同切入點：利益、時間、好奇。',
    '2. 預覽文字：40 字內。',
    '3. 純文字內文：問候、主要訊息、2 到 3 個重點、行動呼籲（附按鈕文字）、結尾補充一句（P.S.），整封 250 字內。',
    '急迫感只能依活動資訊裡真實的期限，不要編造「限量」「只剩」等未提供的資訊。',
    '不要預估開信率或點擊率。信件結尾保留「〔待補：退訂連結與店家聯絡方式〕」。',
  ].join('\n'),
  limits: ['寄送前請確認收件者同意接收行銷信，並放上退訂連結。'],
});

const edmSequence = defineTool({
  id: 'edm-sequence',
  fields: [
    pick('type', '序列類型', 'welcome', [
      { value: 'welcome', label: '新會員歡迎' },
      { value: 'cart', label: '購物車挽回' },
      { value: 'sales', label: '活動銷售' },
      { value: 'winback', label: '沉睡會員召回' },
    ]),
    text('shop', '店名', '小日子咖啡'),
    area('info', '商品或品牌資訊', '冷萃與手沖濾掛咖啡\n新會員首購 9 折\n烘焙日期標示在包裝上', 4),
    text('audience', '收件對象', '剛加入會員、還沒下單的人'),
    pick('tone', '語氣', 'friendly', toneOptions),
  ],
  required: ['info'],
  task: [
    '你負責撰寫三封連續的行銷電子郵件，三封的訊息要前後呼應、不重複。',
    '每封輸出：建議的寄送時間點（相對於觸發事件，例如「加入後第 1 天」）、兩個主旨（A 與 B，用來測試）、內文（180 字內，含行動呼籲）。',
    '最後輸出：怎麼判斷這組序列有沒有用（建議觀察的指標，不要給具體的數字基準），與可以如何依行為分眾。',
    '折扣、期限只能使用使用者提供的資訊，沒有的寫「〔待補：…〕」。',
  ].join('\n'),
  limits: ['寄送時間與頻率請依你的名單狀況調整，並放上退訂連結。'],
});

const flashSaleCopy = defineTool({
  id: 'flash-sale-copy',
  fields: [
    text('product', '商品名稱', '冷萃咖啡濾掛包 10 入'),
    text('price', '原價與活動價', '原價 480 元，活動價 380 元'),
    text('period', '活動期間', '1/15 20:00 到 1/15 23:59'),
    text('stock', '活動數量', '', { hint: '只填真實的庫存數量，沒有限量就留空。' }),
    pick('intensity', '緊迫感強度', 'moderate', [
      { value: 'subtle', label: '克制' },
      { value: 'moderate', label: '中等' },
      { value: 'strong', label: '明確' },
    ]),
  ],
  required: ['product', 'price', 'period'],
  task: [
    '你負責撰寫限時搶購頁的文案。輸出：主標與副標、倒數區塊的提示文字、庫存提示、行動按鈕文字、活動結束後的導流文字（引導到常態商品或下次活動）。',
    '緊迫感只能建立在真實的期限與庫存上；使用者沒有提供數量就不要寫剩餘數量，也不要編造「已有多少人購買」「熱銷」等社會認同。需要時用「〔待補：…〕」。',
    '強度為「克制」時用平實的口氣、「明確」時可以加強時間提醒，但都不使用恐嚇式的字眼。',
    '價格只使用使用者提供的數字，不自行計算折數。',
  ].join('\n'),
  limits: ['折扣價格與原價要有實際售價紀錄，限量與倒數要和真實狀況一致。'],
});

const groupbuyPosts = defineTool({
  id: 'groupbuy-posts',
  fields: [
    text('product', '團購商品', '冷萃咖啡濾掛包 3 盒組'),
    text('condition', '成團條件', '滿 30 組成團，未成團全額退款'),
    text('period', '團購檔期', '1/15 到 1/21，1/22 統一出貨'),
    text('price', '團購價', '', { hint: '可以不填，沒填會標示待補。' }),
    pick('channel', '發送管道', 'both', [
      { value: 'both', label: '社群與 LINE' },
      { value: 'social', label: '只要社群' },
      { value: 'line', label: '只要 LINE' },
    ]),
  ],
  required: ['product', 'condition', 'period'],
  task: [
    '你負責撰寫團購檔期的四階段訊息：預熱、開團、衝單（過半與倒數各一則）、收單最後召集。',
    '依使用者選的管道，每階段輸出社群貼文版（120 字內）與 LINE 訊息版（80 字內，可以分行），只選一個管道時只寫該版本。',
    '每階段標出建議的發送時間點，用相對於檔期的時間表示（例如「開團前 2 天晚上」）。',
    '成團進度、已成團組數等數字沒有提供時，寫「〔待補：目前組數〕」，不要編造。',
  ].join('\n'),
  limits: ['成團條件、退款與出貨時間要在訊息中和實際約定一致。'],
});

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

/** Countdown dates counted back from launch day, formatted M/D（週X）. */
export function countdownSchedule(launch: string): string[] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(launch);
  const base = match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : NaN;
  if (Number.isNaN(base)) throw new InputError('請填寫「開賣日」。');
  return [
    ['D-7', 7],
    ['D-3', 3],
    ['D-1', 1],
    ['D-Day', 0],
  ].map(([name, offset]) => {
    const date = new Date(base - Number(offset) * 86_400_000);
    return `${name}：${date.getUTCMonth() + 1}/${date.getUTCDate()}（週${WEEKDAYS[date.getUTCDay()]}）`;
  });
}

const launchCountdown = defineTool({
  id: 'launch-countdown-posts',
  fields: [
    text('product', '新品名稱', '冷萃咖啡濾掛包 10 入'),
    day('date', '開賣日', '2027-01-15'),
    area('points', '賣點', '水果香氣\n冷水泡 8 小時\n每包獨立包裝', 3),
    pick('platform', '平台', 'ig', [
      { value: 'ig', label: 'Instagram' },
      { value: 'fb', label: 'Facebook' },
      { value: 'threads', label: 'Threads' },
      { value: 'line', label: 'LINE 官方帳號' },
    ]),
  ],
  required: ['product', 'date'],
  extra: (values) => [
    '發文日期（已依開賣日算好，請照用）：',
    ...countdownSchedule(values['date'] ?? ''),
  ],
  task: [
    '你負責撰寫新品上市前的四篇預熱貼文，依「發文日期」的 D-7、D-3、D-1、D-Day 各一篇。',
    '每篇輸出：貼文內文（120 字內，內容由神祕、揭露賣點到開賣通知逐步推進）、配圖或影片建議（一句話）、3 到 5 個 hashtag。',
    '日期與星期照使用者訊息裡算好的內容，不要自行重算。價格、開賣時間沒有提供時寫「〔待補：…〕」。',
  ].join('\n'),
  limits: ['日期依你選的開賣日往前推算，請確認和實際的發售安排一致。'],
});

const priceChangeNotice = defineTool({
  id: 'price-change-notice',
  fields: [
    text('product', '調整的商品', '全系列濾掛咖啡'),
    text('change', '調整內容', '每盒從 480 元調整為 520 元，2027/2/1 起生效'),
    area('reason', '調整原因', '生豆採購成本上升，包材價格也調高。', 3, {
      hint: '寫真實原因，不要誇大。',
    }),
    text('offer', '調整前可以提供的優惠', '1/31 前下單維持原價', { hint: '可以不填。' }),
    pick('tone', '語氣', 'friendly', toneOptions),
  ],
  required: ['product', 'change'],
  task: [
    '你負責撰寫漲價通知。輸出：',
    '1. 官網公告：200 字內，先說明調整內容與生效日，再說明原因，最後表達感謝。',
    '2. 電子郵件：主旨加內文 150 字內。',
    '3. LINE 訊息：80 字內。',
    '4. 社群貼文：100 字內。',
    '5. 客服回覆範本：針對「為什麼漲價」「可不可以維持原價」兩個問題各寫一則，80 字內，只能引用使用者提供的原因與優惠。',
    '6. 通知時程建議：用相對生效日的時間表列出各管道的發送時點。',
    '不要用「搶購」「最後機會」等催促字眼，語氣要誠懇透明；使用者沒給的資訊用「〔待補：…〕」。',
  ].join('\n'),
  limits: ['調價前請確認公告日期與優惠內容，已付款或已預購的訂單另有規範時要一併處理。'],
});

const pushCheck = defineTool({
  id: 'push-check',
  fields: [
    pick('channel', '通路', 'line', [
      { value: 'line', label: 'LINE 訊息' },
      { value: 'edm', label: '電子郵件' },
      { value: 'sms', label: '簡訊' },
      { value: 'app', label: 'App 推播' },
    ]),
    text('audience', '發送對象', '30 天內買過的會員', { hint: '可以不填。' }),
    area(
      'message',
      '推播原文',
      '【限時 3 天】冷萃咖啡第二盒 85 折！今晚 24:00 前下單，現在就點我搶購 👉 https://example.com/sale',
      4,
    ),
  ],
  required: ['message'],
  task: [
    '你負責檢查推播訊息並提出改寫。依序檢查七項：開頭是否在第一行就說明重點、單一訴求、利益是否明確、行動呼籲、字數是否符合該通路習慣、是否有可能違反廣告法規或平台規範的用字、是否有退訂或聯絡方式（簡訊與電子郵件）。',
    '每項輸出「通過」「建議調整」或「需要修改」，並用一句話說明原因，引用原文裡的詞。',
    '接著輸出：原文字數、改寫版（保留使用者提供的優惠與期限，不新增資訊）。',
    '不要打總分，也不要預估點擊率。',
  ].join('\n'),
  limits: ['檢查結果是文字上的建議，法規與平台規範請以主管機關與平台公告為準。'],
});

const salesMatrix = defineTool({
  id: 'sales-content-matrix',
  fields: [
    text('product', '產品名稱', '企業用冷萃咖啡訂閱'),
    text('price', '價格', '', { hint: '可以不填。' }),
    area('segments', '客型', '新創公司行政\n中型企業福委會\n共享辦公室經營者', 4, {
      hint: '一行一種，建議 3 到 5 種。',
    }),
    area('facts', '產品事實', '每月配送一次\n可選手沖或濾掛\n可開統一發票', 3, {
      hint: '只寫真的做得到的事。',
    }),
  ],
  required: ['product', 'segments'],
  task: [
    '你負責為每個客型各寫一組銷售內容。每個客型輸出：',
    '1. 這個客型最在意什麼、你的說服切入點（各一句話）。',
    '2. 開發信：主旨加 100 字內內文。',
    '3. LINE 跟進訊息：60 字內。',
    '4. 電話開場：兩句話。',
    '5. 一頁提案的重點：3 條。',
    '6. 口碑腳本：向既有客戶請求推薦時的訊息，60 字內。',
    '最後用表格整理各客型的切入點。價格與承諾只能使用使用者提供的資料，沒有的寫「〔待補：…〕」；不要編造客戶名稱與案例。',
  ].join('\n'),
  limits: ['開發信寄送前請確認符合個資與行銷相關法規，並避免未經同意的大量寄送。'],
});

export const tools: readonly AiToolSpec[] = [
  edmCopy,
  edmSequence,
  flashSaleCopy,
  groupbuyPosts,
  launchCountdown,
  priceChangeNotice,
  pushCheck,
  salesMatrix,
];
