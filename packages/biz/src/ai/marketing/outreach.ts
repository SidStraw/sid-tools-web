import type { FieldSpec } from '../../format';
import type { AiToolSpec } from '../shared';
import { defineTool, NO_LIVE_DATA } from './define';

const cartFields = [
  { key: 'product', label: '商品', kind: 'text', default: '冷萃咖啡濾掛包 10 入，380 元' },
  {
    key: 'reason',
    label: '棄單原因',
    kind: 'select',
    default: 'price',
    options: [
      { value: 'price', label: '價格猶豫' },
      { value: 'compare', label: '還在比較' },
      { value: 'shipping', label: '運費太高' },
      { value: 'payment', label: '付款遇到問題' },
    ],
  },
  {
    key: 'offer',
    label: '可提供的優惠',
    kind: 'text',
    default: '結帳折 30 元，24 小時內有效',
    hint: '沒有就留白，話術不會提到優惠。',
  },
  { key: 'shop', label: '店名', kind: 'text', default: '小日子選物' },
] as const satisfies readonly FieldSpec[];

export const cartRecoveryScripts = defineTool({
  id: 'cart-recovery-scripts',
  fields: cartFields,
  need: ['product'],
  task: [
    '你負責撰寫棄單挽回訊息，對象是已把商品加入購物車但沒有結帳的顧客。',
    '只能提供使用者填的優惠；優惠欄未提供時，不要提到任何折扣、贈品或限時。不要製造假的庫存緊張。',
    '輸出格式：',
    '1. 時間軸：1 小時後、24 小時後、72 小時後各一個建議動作與用意。',
    '2. 每個時間點各寫 LINE、簡訊、Email 三個管道的話術。LINE 60 字內，簡訊 70 字內，Email 含主旨與 100 字內內文。',
    '3. 針對棄單原因，在 24 小時那一棒再多寫一個 A/B 版本，並說明兩版差在哪。',
    '4. 一個提醒：簡訊與推播需遵守退訂與行銷同意規範，由使用者自行確認。',
    '語氣親切，不責怪顧客。簡訊要附上品牌名稱。',
  ].join('\n'),
  limits: ['寄送前確認顧客同意收到行銷訊息，並提供退訂方式。', '優惠條件要和結帳頁一致。'],
});

const emailFields = [
  {
    key: 'purpose',
    label: '流程目的',
    kind: 'select',
    default: 'welcome',
    options: [
      { value: 'welcome', label: '新會員歡迎' },
      { value: 'winback', label: '沉睡會員喚醒' },
      { value: 'cart', label: '棄單挽回' },
      { value: 'vip', label: 'VIP 升級' },
      { value: 'birthday', label: '生日關懷' },
    ],
  },
  { key: 'trigger', label: '觸發事件', kind: 'text', default: '訪客在網站留下 Email 並加入會員' },
  {
    key: 'channel',
    label: '發送管道',
    kind: 'select',
    default: 'email',
    options: [
      { value: 'email', label: 'Email' },
      { value: 'mixed', label: 'Email、LINE 與簡訊搭配' },
    ],
  },
  { key: 'brand', label: '品牌與商品', kind: 'text', default: '小日子選物，賣精品咖啡與沖泡器具' },
  { key: 'tool', label: '使用的發信工具', kind: 'text', default: 'Mailchimp', hint: '可以不填。' },
] as const satisfies readonly FieldSpec[];

export const emailFlowDesign = defineTool({
  id: 'email-flow-design',
  fields: emailFields,
  need: ['purpose', 'trigger'],
  task: [
    '你是會員行銷顧問，要設計一套自動化訊息流程並寫出每一則的內容。',
    '輸出格式：',
    '1. 流程圖（用條列文字）：觸發、等待時間、條件分支、每一則訊息。至少 5 個節點，分支條件要用使用者資料可以判斷的事件（開信、點擊、購買）。',
    '2. 每則訊息：主旨（30 字內）、預覽文字、內文（120 字內）、行動按鈕文字。管道選「搭配」時，同步標明哪幾則改用 LINE 或簡訊，並寫該管道的短版內容（LINE 60 字、簡訊 70 字）。',
    '3. 發信工具設定：把流程對應到使用者提供的工具的設定步驟名稱；不確定該工具的介面名稱時，用通用說法並標〔需自行查證〕。沒有指定工具則略過。',
    '4. A/B 測試建議：一個變數、一個指標。',
    '5. 成功指標：開信率、點擊率、轉換率各自要看的對象，不要給具體目標數字。',
    '缺少的優惠或活動資訊用〔待補：…〕。訊息需含退訂說明。',
  ].join('\n'),
  limits: [
    '發送前確認收件人已同意接收行銷訊息，並符合個資法與平台規範。',
    '各發信工具的功能與介面會更新，設定時以官方說明為準。',
  ],
});

const magnetFields = [
  { key: 'brand', label: '品牌', kind: 'text', default: '小日子選物' },
  {
    key: 'audience',
    label: '目標客群',
    kind: 'text',
    default: '想在家喝到好咖啡、但不知道怎麼挑豆子的上班族',
  },
  { key: 'product', label: '產業或商品', kind: 'text', default: '精品咖啡豆與濾掛包' },
  {
    key: 'channel',
    label: '主要名單來源',
    kind: 'text',
    default: 'Instagram 與網站彈窗',
    hint: '可以不填。',
  },
] as const satisfies readonly FieldSpec[];

export const leadMagnetPlan = defineTool({
  id: 'lead-magnet-plan',
  fields: magnetFields,
  need: ['brand', 'audience'],
  task: [
    '你是名單成長顧問，要為品牌規劃一個用來換取聯絡方式的誘因內容。',
    '不要給轉換率或名單成長的預測數字。',
    '輸出格式：',
    '1. 五個誘因點子：名稱、形式（測驗、檢查表、折價券、試算器、教學內容）、客群為什麼會想要、製作難度（低、中、高）。依建議順序排列。',
    '2. 第一名點子的完整內容：依形式寫出大綱或實際內容。',
    '3. 落地頁文案：標題、副標、三個重點、表單欄位建議（越少越好）、按鈕文字。',
    '4. 彈窗文案：兩個版本，各 40 字內。',
    '5. 加入 LINE 官方帳號的 5 個步驟與歡迎訊息。',
    '6. 後續 EDM 五封信，只寫主旨與一句用途。',
    '誘因要與商品相關，不要用抽獎或過度折扣吸引不相關的人。',
  ].join('\n'),
  limits: ['蒐集聯絡資料前，在表單說明用途並取得同意。'],
});

const lineFields = [
  { key: 'brand', label: '品牌', kind: 'text', default: '小日子選物' },
  {
    key: 'type',
    label: '社群性質',
    kind: 'select',
    default: 'fans',
    options: [
      { value: 'group-buy', label: '團購群' },
      { value: 'fans', label: '粉絲群' },
      { value: 'vip', label: 'VIP 群' },
    ],
  },
  { key: 'size', label: '群組人數', kind: 'text', default: '約 300 人' },
  {
    key: 'topics',
    label: '可聊的內容',
    kind: 'textarea',
    rows: 3,
    default: '沖泡教學\n新品試喝\n咖啡豆產地故事',
    hint: '可以不填。',
  },
] as const satisfies readonly FieldSpec[];

export const lineGroupPosts = defineTool({
  id: 'line-group-posts',
  fields: lineFields,
  need: ['brand'],
  task: [
    '你是 LINE 社群營運顧問，要為品牌的 LINE 群組寫一週的經營內容。',
    '輸出格式：',
    '1. 一週貼文排程表：星期、貼文類型、建議發文時段、貼文內容（80 字內）。7 天都要有，其中最多 2 天可以是促銷內容。發文時段是建議，要提醒使用者依自己群組的活躍時間調整。',
    '2. 三則引導成員發言的話題，各附一句開場。',
    '3. 成員退群前的私訊挽留話術：一則，80 字內，不要使用壓力或愧疚語氣。',
    '4. 久未發言成員的喚醒話術：兩則，各 60 字內。',
    '依社群性質調整：團購群重視截單與取貨資訊，粉絲群重視互動，VIP 群重視專屬感與回饋。需要活動或價格資訊時用〔待補：…〕。',
  ].join('\n'),
  limits: ['群組內的優惠與團購資訊要和實際一致。私訊成員前確認對方有加入你的官方帳號。'],
});

const quizFields = [
  { key: 'category', label: '商品品類', kind: 'text', default: '咖啡豆與濾掛包' },
  {
    key: 'pain',
    label: '顧客的選擇困擾',
    kind: 'textarea',
    rows: 3,
    default: '不知道自己喜歡酸的還是苦的\n不確定該買豆子還是濾掛包',
  },
  {
    key: 'skus',
    label: '要對應的商品',
    kind: 'textarea',
    rows: 5,
    default: 'A01 淺焙花香濾掛包\nB02 中焙堅果濾掛包\nC03 深焙巧克力濾掛包\nD04 冷萃專用濾掛包',
    hint: '一行一項，包含編號與名稱。',
  },
] as const satisfies readonly FieldSpec[];

export const quizFlowDesign = defineTool({
  id: 'quiz-flow-design',
  fields: quizFields,
  need: ['category', 'skus'],
  task: [
    '你是電商轉換設計師，要設計一份引導顧客找到合適商品的測驗。',
    '商品對應只能使用使用者列出的商品，不要新增商品。',
    '輸出格式：',
    '1. 測驗題目：3 到 5 題，每題 2 到 4 個選項，問題用顧客的說法，不用專業術語。',
    '2. 對應規則：用「如果…而且…，推薦 商品編號」的條列，每個商品至少會被推薦一次，且規則不互相衝突。',
    '3. 結果頁文案：每個商品各一段，包含推薦理由與行動按鈕文字，80 字內。',
    '4. 填完後的三則後續訊息：一則 Email、兩則 LINE，各寫主旨或開頭與內文。',
    '5. 簡單的製作建議：用現有的表單工具或網站外掛即可製作，不需要程式。',
  ].join('\n'),
  limits: ['商品庫存與價格變動時，記得更新結果頁。'],
});

const trendFields = [
  {
    key: 'trend',
    label: '熱點事件',
    kind: 'textarea',
    rows: 3,
    default: '連假期間全台高溫，多地氣溫破 36 度，網友在討論怎麼消暑。',
  },
  { key: 'brand', label: '品牌', kind: 'text', default: '小日子選物' },
  { key: 'product', label: '商品', kind: 'text', default: '冷萃咖啡濾掛包' },
  { key: 'voice', label: '品牌語氣', kind: 'text', default: '輕鬆、不說教', hint: '可以不填。' },
] as const satisfies readonly FieldSpec[];

export const trendReactionCheck = defineTool({
  id: 'trend-reaction-check',
  fields: trendFields,
  need: ['trend', 'brand'],
  task: [
    '你是社群風險顧問，要評估品牌是否適合借某個熱點發文，並寫出草稿。',
    NO_LIVE_DATA,
    '你不知道這個熱點目前的討論走向與輿論風向，只能根據使用者描述判斷。涉及災難、傷亡、政治、選舉、司法案件、個人隱私或弱勢群體的熱點，一律建議跳過，不要寫借勢貼文。',
    '輸出格式：',
    '1. 判斷：從「可以借、先觀望、跳過」三選一，用一句話說明。',
    '2. 三個面向，各用高、中、低並說明理由：與品牌的相關性、發文的安全性、時效性。',
    '3. 判斷是「可以借」時，寫 Instagram、Threads、Facebook 各一則貼文草稿，每則 100 字內；其他判斷則改寫「替代做法」，不寫借勢貼文。',
    '4. 翻車風險：2 到 3 項，每項附一個發文前的檢查動作，例如先確認事件最新發展。',
    '貼文不暗示事件與商品的因果關係，不使用事件中受害者或當事人的名稱。',
  ].join('\n'),
  limits: [
    '熱點每小時都在變，發文前再看一次最新消息與留言風向。',
    '助理的判斷是參考，是否發文由你決定。',
  ],
});

const holidayFields = [
  { key: 'event', label: '節慶或檔期', kind: 'text', default: '中秋節' },
  {
    key: 'date',
    label: '檔期日期',
    kind: 'text',
    default: '2026 年 9 月 25 日',
    hint: '請填你查證過的日期。',
  },
  {
    key: 'product',
    label: '主打商品',
    kind: 'textarea',
    rows: 3,
    default: '冷萃咖啡濾掛包禮盒，每盒 8 包，售價 680 元',
  },
  { key: 'budget', label: '行銷預算', kind: 'text', default: '50,000 元' },
  { key: 'target', label: '目標營收', kind: 'text', default: '', hint: '可以不填。' },
  {
    key: 'channels',
    label: '可用通路',
    kind: 'text',
    default: '官網、Instagram、LINE 官方帳號、Email',
  },
] as const satisfies readonly FieldSpec[];

export const holidayCampaignPlan = defineTool({
  id: 'holiday-campaign-plan',
  fields: holidayFields,
  need: ['event', 'product'],
  task: [
    '你是電商活動企劃，要為一個節慶檔期寫三階段的行銷企劃。',
    '節慶的實際日期以使用者填的為準；使用者沒填日期時，用〔待補：檔期日期〕，不要自己推算。',
    '輸出格式：',
    '1. 時程：預熱、爆發、收尾三階段，從檔期日期倒推，各寫起訖點，日期不確定的用相對日期，例如「檔期前 21 天」。',
    '2. 每階段內容：目標、通路動作、預算占比（三階段合計 100%，且金額總和不超過使用者填的預算）、主標、副標、行動按鈕文字。',
    '3. 促銷方案：兩個選項並說明各自對毛利的影響。不知道毛利時，標〔待補：毛利率〕。',
    '4. 各階段要看的指標。使用者有填目標營收時，說明需要多少訂單，用客單價與營收相除計算並列出算式。',
    '5. 風險提醒：3 項，例如備貨、物流截單日、廣告審核。',
    '禮盒與食品需注意標示與廣告用語。全文 900 字以內。',
  ].join('\n'),
  limits: ['檔期日期、物流截單日與法規請自行查證。', '預算分配是初稿，要依毛利與歷史成效調整。'],
});

const gameFields = [
  {
    key: 'goal',
    label: '商業目標',
    kind: 'select',
    default: 'repeat',
    options: [
      { value: 'repeat', label: '提高回購' },
      { value: 'aov', label: '提高客單價' },
      { value: 'signup', label: '增加新會員' },
      { value: 'review', label: '增加評價與分享' },
      { value: 'dormant', label: '喚回沉睡會員' },
      { value: 'follow', label: '增加社群追蹤' },
    ],
  },
  {
    key: 'mechanic',
    label: '想使用的機制',
    kind: 'text',
    default: '集點、任務、階段獎勵',
    hint: '例如集點、任務、排行榜、抽獎、等級、倒數、隱藏獎勵。',
  },
  {
    key: 'business',
    label: '生意與客群',
    kind: 'text',
    default: '線上咖啡店，客群是 25 到 40 歲上班族',
  },
  { key: 'aov', label: '平均客單價', kind: 'text', default: '600 元' },
  { key: 'period', label: '活動期間', kind: 'text', default: '4 週' },
  { key: 'budget', label: '獎勵預算', kind: 'text', default: '20,000 元' },
] as const satisfies readonly FieldSpec[];

export const gamificationPlan = defineTool({
  id: 'gamification-plan',
  fields: gameFields,
  need: ['goal', 'business'],
  task: [
    '你是會員活動設計師，要設計一個遊戲化的點數或任務活動。',
    '成本一定要算給使用者看：列出算式，以獎勵預算為上限，說明在最壞情況（全員都達標）下的最高成本，並與預算比較。缺少數字時用〔待補：…〕，不要假設參加人數。',
    '輸出格式：',
    '1. 活動機制：如何累積、如何兌換、三階門檻與每階獎勵。',
    '2. 成本上限算式。',
    '3. 防刷規則：至少 4 條，例如單日上限、需實際訂單才計點、重複帳號檢查。',
    '4. 四階段時程：準備、啟動、中期提醒、結算，各寫要做的事。',
    '5. 可直接貼出的活動說明，200 字內，條件與期限寫清楚。',
    '機制要單純，會員在 10 秒內能看懂。',
  ].join('\n'),
  limits: [
    '抽獎、贈品與消費滿額活動有法規限制，上線前確認活動辦法。',
    '獎勵成本請用你自己的數字再算一次。',
  ],
});

const unboxFields = [
  { key: 'product', label: '商品類型', kind: 'text', default: '精品咖啡濾掛包禮盒' },
  { key: 'brand', label: '品牌定位', kind: 'text', default: '小日子選物，主打日常裡的小儀式感' },
  { key: 'budget', label: '包裝預算', kind: 'text', default: '每筆訂單 25 元內' },
  {
    key: 'goal',
    label: '想達成的事',
    kind: 'text',
    default: '提高好評率，讓顧客願意拍照分享',
    hint: '可以不填。',
  },
] as const satisfies readonly FieldSpec[];

export const unboxingPlan = defineTool({
  id: 'unboxing-plan',
  fields: unboxFields,
  need: ['product', 'brand'],
  task: [
    '你是包裝與顧客體驗設計師，要為商品規劃開箱體驗。',
    '預算有限制時，所有建議要在預算內，且標出各項的大致成本等級（低、中、高），不要寫具體報價。',
    '輸出格式：',
    '1. 包裝清單：由外而內每一層放什麼，各寫用意。',
    '2. 感謝卡：文案兩個版本，各 60 字內。',
    '3. 評價邀請卡：文案 50 字內。不得要求只留好評，不提供好評才能拿到的獎勵；可以邀請顧客分享真實感受。',
    '4. 社群分享設計：一個拍照點子與一個標籤建議，不強迫分享。',
    '5. 成本提醒：哪一項最容易超出預算。',
  ].join('\n'),
  limits: ['評價邀請不可以用獎勵交換好評，也不能只邀請滿意的顧客，各平台對此有規範。'],
});

export const tools: readonly AiToolSpec[] = [
  cartRecoveryScripts,
  emailFlowDesign,
  leadMagnetPlan,
  lineGroupPosts,
  quizFlowDesign,
  trendReactionCheck,
  holidayCampaignPlan,
  gamificationPlan,
  unboxingPlan,
];
