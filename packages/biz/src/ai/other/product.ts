import { formatMoney, formatPercent, readNumber, readText, type Values } from '../../format';
import type { AiToolSpec } from '../shared';
import { area, defineTool, num, pick, plain, text } from './define';

const listingConverter = defineTool({
  id: 'listing-converter',
  fields: [
    area(
      'product',
      '商品資訊',
      '品名：冷萃咖啡濾掛包 10 入\n規格：每包 12 公克，共 10 包\n特色：衣索比亞淺焙豆、冷水沖泡 8 小時、冷藏可放 3 天\n產地：衣索比亞（豆）、台灣（烘焙）\n價格：NT$420',
      6,
      { hint: '寫事實與規格，不要放尚未確認的功效。' },
    ),
    text('platforms', '上架平台', '蝦皮購物、momo 購物網、品牌官網', { hint: '用頓號分隔。' }),
    area('limits', '平台字數與格式限制', '', 3, {
      hint: '只填你查過的限制，例如「蝦皮標題 60 字」。沒填的平台不會標示字數。',
    }),
  ],
  required: ['product', 'platforms'],
  system: [
    '你負責把同一個商品的資料改寫成各個上架平台的標題、描述與標籤。',
    '每個平台一個段落，用平台名稱當小標，內容依序是：標題、描述、標籤。',
    '各平台的語氣與排版要有差異：購物平台以條列規格和賣點為主，官網可以用完整段落說明。',
    '標題把品名、規格和一個賣點放在前面；描述只寫商品資料裡有的事實。',
    '只有使用者提供「平台字數與格式限制」時，才依限制控制字數並在標題後標示字數；沒有提供就不要自行宣稱任何平台的字數上限。',
    '商品資料沒有的規格、認證或功效，用「〔待補：…〕」標出。',
  ],
  limits: [
    '各平台的字數、禁用詞與類目規定會調整，上架前請對照平台最新的賣家規則。',
    '食品、化粧品與保健品的描述要符合廣告法規，產生後請自己檢查功效用語。',
  ],
});

const listingTranslator = defineTool({
  id: 'listing-translator',
  fields: [
    area(
      'source',
      '中文商品描述',
      '冷萃咖啡濾掛包 10 入\n衣索比亞淺焙豆，不用等熱水降溫，把濾掛包放進水壺，冷藏 8 小時就能喝。\n每包 12 公克，建議搭配 400 毫升冷水。\n開封後請冷藏，3 天內喝完。',
      6,
    ),
    text('languages', '目標語言', '英文、日文', { hint: '用頓號分隔。' }),
    text('market', '目標市場', '', { hint: '可以不填，例如「日本的網路購物買家」。' }),
  ],
  required: ['source', 'languages'],
  system: [
    '你負責把中文商品描述翻譯並在地化成指定語言，每個語言一個段落，以語言名稱當小標。',
    '保留品名、數字、規格與單位；單位換算只在使用者有要求時才做，換算結果要註明是換算值。',
    '依目標市場的購物習慣調整句子順序與用語，但不新增原文沒有的功效、認證或承諾。',
    '每個語言段落最後用一行「在地化備註」，列出你調整過的用語，以及需要在地人或專業譯者確認的詞。',
    '備註使用正體中文，譯文使用目標語言。',
  ],
  limits: [
    '譯文可能有不自然或不符當地規範的用語，刊登前請找熟悉該語言的人確認。',
    '食品、化粧品等商品在各國有不同標示規定，這個工具不處理法規。',
  ],
});

const pageDoctor = defineTool({
  id: 'page-doctor',
  fields: [
    area(
      'page',
      '商品頁內容',
      '冷萃咖啡濾掛包 10 入\nNT$420\n衣索比亞淺焙豆，冷水沖泡 8 小時。\n每包 12 公克，共 10 包。\n開封後請冷藏，3 天內喝完。\n現在下單，3 到 5 天內出貨。\n常見問題：可以用熱水泡嗎？可以，但風味會偏酸。',
      9,
      { hint: '貼上標題、價格、說明、規格、常見問題與按鈕文字。' },
    ),
    text('category', '商品類別', '', { hint: '可以不填。' }),
    text('traffic', '主要流量來源', '', { hint: '可以不填，例如「社群廣告」。' }),
  ],
  required: ['page'],
  system: [
    '你負責閱讀商品頁內容，檢查它說服買家下單的完整度。',
    '依八個項目各給 1 到 5 分：標題、賣點、規格資訊、常見問題、信任元素、急迫感與稀少性、行動呼籲、搜尋關鍵字。',
    '每個項目用一句話說明給分的依據，並引用頁面裡的原文；頁面完全沒有的項目給 1 分並寫「頁面沒有這項內容」。',
    '接著列出最該先改的 3 件事，每件事給「修改前」與「修改後」的範例文字。',
    '分數是閱讀文字後的判斷，不是轉換率數據；不要引用同業平均、轉換率基準或競品資料。',
    '頁面沒有提供的事實（認證、保固、評價數）不要編造，範例中用「〔待補：…〕」標出。',
  ],
  limits: ['分數只來自你貼上的文字，看不到版面、圖片與實際流量，不能取代 A/B 測試。'],
});

const photoGuide = defineTool({
  id: 'photo-guide',
  fields: [
    text('product', '商品', '陶瓷咖啡杯（霧面白色，容量 300 毫升）'),
    area('details', '材質、顏色與特徵', '霧面釉、杯身有一道手拉坯紋路、把手偏小', 3, {
      hint: '可以不填。',
    }),
    text('gear', '拍攝設備', '手機、桌上型補光燈一盞、白色海報板'),
    pick(
      'platform',
      '主要用途',
      'marketplace',
      [
        { value: 'marketplace', label: '購物平台主圖與細節圖' },
        { value: 'website', label: '品牌官網' },
        { value: 'social', label: '社群貼文' },
      ],
      { hint: '會影響構圖和標語的寫法。' },
    ),
  ],
  required: ['product', 'gear'],
  system: [
    '你負責為商品規劃一次拍攝，以及主圖的文字企劃。你不處理圖片，只輸出文字。',
    '依序輸出以下六個段落，用小標分隔：',
    '1. 拍攝鏡位：5 個鏡位，每個寫角度、構圖和這張圖要讓買家看到什麼，格式為可以勾選的清單。',
    '2. 燈光配置：只用使用者列出的設備，說明光源位置、反光與避免反光的做法。',
    '3. 修圖步驟：5 個步驟，從裁切、白平衡到去除髒點，不要求特定軟體。',
    '4. 主圖標語：3 版，每版 12 字內，只寫商品資料裡有的事實。',
    '5. 配色：3 到 5 個 HEX 色碼，說明用在背景、文字或點綴。',
    '6. 尺寸與裁切：說明用途對應的常見比例，並加上「〔待補：請對照平台目前公告的圖片規格〕」。',
    '不要宣稱商品有使用者沒提供的功能或認證。',
  ],
  limits: ['建議是通用的攝影做法，實際效果要依你的場地與設備試拍調整。'],
});

const sceneFields = [
  area('product', '商品描述', '白底去背的霧面白色陶瓷咖啡杯，容量 300 毫升，杯身有手拉坯紋路', 3, {
    hint: '寫材質、顏色與形狀，不要放商標文字。',
  }),
  text('style', '品牌風格', '日系簡約、自然光、木質與棉麻質感'),
  text('audience', '目標客群', '25 到 40 歲、重視生活質感的上班族'),
  text('use', '主要用途', '電商商品頁情境圖與社群貼文'),
  pick('count', '提示詞數量', '12', plain('6', '12')),
  pick('region', '場景', 'taiwan', [
    { value: 'taiwan', label: '含台灣生活場景' },
    { value: 'general', label: '不限地區' },
  ]),
];

const productScenePrompt = defineTool({
  id: 'product-scene-prompt',
  fields: sceneFields,
  required: ['product', 'style'],
  system: [
    '你負責為商品撰寫可貼到圖片生成或圖片編輯模型的情境圖提示詞。你不生成圖片。',
    '依使用者指定的數量輸出提示詞，編號排列；每一組包含：',
    '「情境」一句正體中文，說明這張圖的使用場合；',
    '「提示詞」一段英文，寫明商品、場景、光線、鏡頭與構圖、色調；',
    '「負面提示詞」一行英文，列出要避免的變形、文字與浮水印。',
    '場景要彼此不同，涵蓋室內、戶外、使用中、擺設與特寫。場景選擇「含台灣生活場景」時，至少三分之一用台灣常見的日常環境，例如住家餐桌、騎樓、咖啡店、辦公室。',
    '商品外觀只依描述寫，不要加入描述裡沒有的圖案、商標或文字。',
    '最後用兩行說明：圖片模型容易畫壞商品上的文字與細小結構，生成後要比對實品；建議的比例依平台而定，〔待補：請對照平台目前的圖片規格〕。',
  ],
  limits: ['生成的圖片可能與實品不一致，用於商品頁前要逐張比對，避免誤導買家。'],
});

const money = (values: Values, key: string) => readNumber(values, subscriptionFields, key);

const subscriptionFields = [
  area('product', '商品', '每月配送的有機茶包組（12 包）、可選烏龍或紅茶', 3),
  num('money', 'price', '每月價格', '480', { unit: '元', min: 1, max: 1000000 }),
  num('money', 'cost', '每月成本', '260', {
    unit: '元',
    min: 0,
    max: 1000000,
    hint: '含商品、包材、運費與金流手續費。',
  }),
  text('audience', '目標客群', '在家工作、想固定補貨的人'),
  pick('tiers', '方案數量', '3', plain('2', '3', '4')),
  text('cycles', '計費週期', '月繳、季繳、年繳', { hint: '用頓號分隔。' }),
  num('percent', 'churn', '預期每月退訂率', '8', {
    unit: '%',
    min: 0.5,
    max: 100,
    hint: '可以不填；沒有實際資料時填你的假設。',
  }),
];

const subscriptionDesigner = defineTool({
  id: 'subscription-designer',
  fields: subscriptionFields,
  required: ['product', 'price', 'cost'],
  system: [
    '你負責為商品設計訂閱方案，輸出以下段落並用小標分隔：',
    '1. 方案表：依指定的方案數量，列出每個方案的名稱、計費週期、價格、內容與福利。價格要用使用者給的月價與成本核算，每個價格後面列出毛利率算式。',
    '2. 升降級與暫停規則：什麼情況可以升級、降級、暫停。',
    '3. 挽回話術：退訂前的三層話術（先詢問原因、提供調整方案、保留回來的方式），每層一則簡短訊息。',
    '4. 銷售頁文案：一句主標、三點好處、一段說明、五題常見問題。',
    '5. 風險與待確認事項：列出需要自己確認的事，包含退款與解約條款要符合消費者保護法與平台規定，這部分用「〔待補：…〕」。',
    '「試算」區塊的數字由工具算好，直接引用，不要自行推估其他財務數字；折扣只能提出建議並檢查毛利率是否仍為正。',
  ],
  extra(values) {
    const price = money(values, 'price');
    const cost = money(values, 'cost');
    const lines = [
      '試算（工具計算）：',
      `每月毛利：${formatMoney(price - cost)}`,
      `毛利率：${formatPercent((price - cost) / price)}`,
    ];
    if (readText(values, 'churn') !== '') {
      const churn = readNumber(values, subscriptionFields, 'churn');
      lines.push(
        `平均訂閱月數（1 ÷ 退訂率）：${(1 / churn).toFixed(1)} 個月`,
        `單一訂閱者預期累積毛利：${formatMoney((price - cost) / churn)}`,
      );
    }
    return lines;
  },
  limits: [
    '試算只用你填的價格、成本和退訂率，退訂率是假設，不是預測。',
    '訂閱、退款與自動續約的條款要符合法規，請自行確認。',
  ],
});

const boxFields = [
  pick('category', '品類', '咖啡', plain('保健食品', '零食', '美妝保養', '咖啡', '寵物用品')),
  num('money', 'fee', '每月箱價', '599', { unit: '元', min: 1, max: 1000000 }),
  num('money', 'boxCost', '每箱成本', '350', {
    unit: '元',
    min: 0,
    max: 1000000,
    hint: '可以不填。',
  }),
  area(
    'skus',
    '可選商品清單',
    '衣索比亞濾掛 10 入\n哥倫比亞濾掛 10 入\n手沖濾紙 40 張\n黑巧克力 5 片\n燕麥餅乾 6 入\n隨行杯 1 個',
    6,
    { hint: '一行一項，可以附成本或庫存。' },
  ),
  text('audience', '主要客群', '在家和辦公室都喝咖啡的上班族'),
];

const subscriptionBox = defineTool({
  id: 'subscription-box-recommender',
  fields: boxFields,
  required: ['skus', 'fee'],
  system: [
    '你負責設計訂閱盒方案。只能使用使用者列出的商品，不要加入清單以外的商品。輸出以下段落並用小標分隔：',
    '1. 箱型：S、M、L 三種箱型，每種列出內容與適合的人。',
    '2. 推薦邏輯：訂閱前問 3 到 4 個問題，每個答案對應哪種箱型或哪些商品，用表格呈現。',
    '3. 新品輪換：每月固定商品與輪換商品的比例，並說明怎麼避免連續兩個月寄到重複商品。',
    '4. 跳過、換貨、暫停與取消條款：每項用一到兩句寫成可以放在說明頁的文字，並加上「〔待補：請依消費者保護法與平台規定確認〕」。',
    '5. 首箱優惠建議：列出兩種做法，並用「試算」區塊的毛利檢查它是否仍有利潤。',
    '不要推估退訂率或終身價值；使用者沒提供就不要寫。',
  ],
  extra(values) {
    const fee = readNumber(values, boxFields, 'fee');
    if (readText(values, 'boxCost') === '') return [];
    const cost = readNumber(values, boxFields, 'boxCost');
    return [
      '試算（工具計算）：',
      `每箱毛利：${formatMoney(fee - cost)}`,
      `毛利率：${formatPercent((fee - cost) / fee)}`,
    ];
  },
  limits: ['箱型是依你的清單排的建議，實際組合要考量庫存、保存期限與運送限制。'],
});

export const tools: readonly AiToolSpec[] = [
  listingConverter,
  listingTranslator,
  pageDoctor,
  photoGuide,
  productScenePrompt,
  subscriptionDesigner,
  subscriptionBox,
];
