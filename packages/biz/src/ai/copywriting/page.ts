import { toneOptions, type AiToolSpec } from '../shared';
import { area, defineTool, pick, text } from './helpers';

const platformOptions = [
  { value: 'shopee', label: '蝦皮' },
  { value: 'momo', label: 'momo 購物網' },
  { value: 'pchome', label: 'PChome 24h' },
  { value: 'own', label: '自家官網' },
] as const;

const landingCopy = defineTool({
  id: 'landing-copy',
  fields: [
    text('industry', '產業類別', '食品飲料'),
    text('product', '產品或服務名稱', '冷萃咖啡濾掛包 10 入'),
    area(
      'description',
      '產品說明',
      '衣索比亞淺焙豆，冷水沖泡 8 小時，每包 12 公克，可放冷藏 3 天。',
      3,
    ),
    text('audience', '目標客群', '上班族、想在家做冷萃的人'),
    area('points', '核心賣點', '不用咖啡機\n水果調的香氣\n每包獨立包裝', 3, {
      hint: '一行一個。',
    }),
    area('proof', '可以引用的口碑或認證', '', 2, {
      hint: '只寫真實存在的內容，沒有就留空，工具不會編造見證。',
    }),
    pick('tone', '語氣', 'friendly', toneOptions),
  ],
  required: ['product', 'description'],
  task: [
    '你負責撰寫一頁式銷售頁的文案，依序輸出七個區塊，各用小標：',
    '1. 首屏：主標（20 字內）、副標（40 字內）、按鈕文字。',
    '2. 痛點：2 到 3 點，各一句話。',
    '3. 賣點：3 到 4 點，每點有標題與一句說明。',
    '4. 信任：只能引用使用者提供的口碑或認證；沒有提供時寫「〔待補：口碑、認證或銷售紀錄〕」。',
    '5. 使用者見證：不要編造任何人的話，寫「〔待補：真實顧客見證〕」並建議要收集哪類內容。',
    '6. 常見問題：3 則，答案只能依使用者提供的資料。',
    '7. 結尾行動呼籲：一句話加按鈕文字。',
    '內容用 Markdown 的 ## 小標分段，方便貼進網站編輯器。',
  ].join('\n'),
  limits: ['只產生文案，不包含網頁版型。見證與數據要用真實資料取代待補標示。'],
});

const productFaq = defineTool({
  id: 'product-faq',
  fields: [
    text('product', '商品名稱', '冷萃咖啡濾掛包 10 入'),
    area(
      'facts',
      '商品資訊',
      '保存方式：未開封常溫避光，沖泡後冷藏\n沖泡後冷藏可放 3 天\n每盒 10 包\n出貨：下單後 2 個工作天\n退換貨：未拆封 7 天內可退',
      5,
    ),
    area('questions', '顧客常問的問題', '可以用熱水泡嗎？\n有咖啡因嗎？\n多久會到貨？', 4, {
      hint: '一行一個，可以不填。',
    }),
    pick('platform', '用途', 'own', [
      { value: 'own', label: '自家官網' },
      { value: 'marketplace', label: '購物平台商品頁' },
    ]),
  ],
  required: ['product', 'facts'],
  task: [
    '你負責撰寫商品常見問答。',
    '寫 10 到 12 則：先回答使用者列出的問題，再補上顧客常會問、能由商品資訊回答的問題。',
    '格式：Q 與 A 各一行，答案 60 字內、直接先給結論。',
    '商品資訊沒有的答案（成分、認證、保固、運費等）寫「〔待補：…〕」，不要猜測。',
    '用途是自家官網時，在最後另外輸出 FAQPage 的 JSON-LD；購物平台則略過 JSON-LD，並把答案縮短到 40 字內。',
    '最後用 3 點列出可以事先寫在商品頁、減少客訴的事項。',
  ].join('\n'),
  limits: ['答案要和實際的出貨與退換貨政策一致，JSON-LD 貼上前請用結構化資料測試工具檢查。'],
});

const heroImageCopy = defineTool({
  id: 'hero-image-copy',
  fields: [
    text('product', '商品名稱', '冷萃咖啡濾掛包 10 入'),
    area('points', '商品賣點', '水果香氣\n冷水泡 8 小時\n每包獨立包裝', 3),
    text('promo', '促銷資訊', '第二盒 85 折', { hint: '可以不填。' }),
    pick('platform', '平台', 'shopee', platformOptions),
    pick('style', '風格', 'clean', [
      { value: 'clean', label: '簡潔留白' },
      { value: 'lively', label: '活潑醒目' },
      { value: 'premium', label: '質感沉穩' },
    ]),
  ],
  required: ['product', 'points'],
  task: [
    '你負責撰寫商品主圖上的短文案。',
    '提出 5 組，每組含：主標（12 字內）、副標（16 字內）、促銷角標（8 字內，沒有促銷資訊就略過）。',
    '每組各用一句話說明適合搭配的版面（文字放哪裡、強調哪個字），不要指定平台沒有明文規定的尺寸或字級。',
    '不使用「最」「第一」等絕對用語，促銷內容只能使用使用者提供的資訊。',
  ].join('\n'),
  limits: ['各平台對主圖文字量與用語有規範，上架前請對照該平台最新規則。'],
});

const titleVariants = defineTool({
  id: 'title-variants',
  fields: [
    text('product', '商品名稱', '冷萃咖啡濾掛包 10 入'),
    area('points', '賣點', '衣索比亞淺焙\n冷水泡 8 小時\n每包獨立包裝', 3),
    pick('platform', '平台', 'shopee', platformOptions),
    text('keywords', '想放進標題的關鍵字', '冷萃咖啡、濾掛', { hint: '可以不填。' }),
  ],
  required: ['product', 'points'],
  task: [
    '你負責撰寫商品標題。',
    '用五種策略各寫 2 個標題，共 10 個：關鍵字導向、規格與數字、使用情境、對象、差異賣點。',
    '標題長度依平台習慣控制在 25 到 40 字內，關鍵字要自然，不要堆疊。',
    '每個標題後面用一句話寫適用情境。',
    '不要打分數、不要預估點擊率；標題裡不放「最」「第一」「保證」等可能違規的字，並在最後列出使用者資料中有哪些詞要留意。',
  ].join('\n'),
  limits: ['標題效果要靠實際的 A/B 測試判斷，各平台的標題字數與禁用詞以官方規定為準。'],
});

const imageAltText = defineTool({
  id: 'image-alt-text',
  fields: [
    text('product', '商品名稱', '冷萃咖啡濾掛包 10 入'),
    text('keyword', '目標關鍵字', '冷萃咖啡'),
    area(
      'images',
      '各張圖片的內容描述',
      '白色桌面上放著一盒濾掛咖啡和一個玻璃杯\n手拿著撕開的濾掛包，掛在杯口\n冷萃咖啡倒進加了冰塊的杯子',
      6,
      { hint: '一行一張圖，寫你看到的畫面。工具不會讀取圖片檔案。' },
    ),
  ],
  required: ['images'],
  task: [
    '你負責撰寫圖片的替代文字（alt）。',
    '依使用者一行一張的描述，每張輸出一行：序號、alt 文字（40 字內）。',
    'alt 要描述圖片的實際內容，關鍵字只在自然的地方出現一次，不要為了關鍵字寫進圖片裡沒有的東西。',
    '純裝飾的圖片建議留空 alt，並標示「建議留空」。',
    '最後輸出一段 Product 結構化資料（JSON-LD）範例，只放使用者提供的名稱與描述，價格、品牌等沒提供的欄位寫「〔待補〕」。',
  ].join('\n'),
  limits: ['這個工具只依你寫的文字描述產生，請確認描述和實際圖片一致。'],
});

const testimonialCopy = defineTool({
  id: 'testimonial-copy',
  fields: [
    text('brand', '品牌或商品', '小日子咖啡'),
    area(
      'feedback',
      '顧客的原始回饋',
      '「濾掛包很好沖，早上五分鐘就能喝到。」\n「香氣比我預期的好，冷萃之後酸味很柔和。」\n「包裝裝在包包裡不會壓壞。」',
      5,
      { hint: '貼上真實的評論、訊息或訪談，一則一行。' },
    ),
    text('permission', '授權狀況', '已取得顧客同意引用', {
      hint: '請先取得同意；沒有授權的內容不要公開使用。',
    }),
  ],
  required: ['brand', 'feedback'],
  task: [
    '你負責把顧客回饋整理成見證文案。只能使用使用者貼上的內容，可以刪減贅字與調整順序，不可以新增顧客沒說過的話、數字或成效。',
    '輸出：',
    '1. 官網版：每則 60 字內，保留顧客的說法。',
    '2. 社群版：每則 40 字內，適合配圖。',
    '3. 廣告版：只挑一則最具體的，30 字內。',
    '4. 影片見證訪談問題：5 題，由使用情境問到感受。',
    '5. 邀請好評的訊息：80 字內，不提供回饋金或贈品作為好評的交換。',
    '署名用「〔待補：顧客稱呼〕」，由使用者依授權情況填寫。',
  ].join('\n'),
  limits: ['見證要有真實顧客的同意；各平台對誘導好評的規定不同，請先確認。'],
});

const seoArticle = defineTool({
  id: 'seo-article',
  fields: [
    text('keyword', '主要關鍵字', '冷萃咖啡怎麼泡'),
    text('related', '相關關鍵字', '冷萃咖啡比例、冷萃咖啡保存', { hint: '用頓號分隔，可以不填。' }),
    text('audience', '讀者', '第一次想自己做冷萃咖啡的人'),
    area(
      'facts',
      '可以引用的事實或經驗',
      '冷水沖泡 8 小時\n水量與咖啡粉比例 1：10\n冷藏保存 3 天',
      4,
      {
        hint: '文章只能使用這裡的事實，其他內容會標示待補。',
      },
    ),
    pick('length', '長度', 'mid', [
      { value: 'short', label: '約 1,200 字' },
      { value: 'mid', label: '約 2,000 字' },
      { value: 'long', label: '約 3,000 字' },
    ]),
  ],
  required: ['keyword'],
  task: (values) => {
    const length =
      { short: '1,200', mid: '2,000', long: '3,000' }[values['length'] ?? ''] ?? '2,000';
    return [
      `你負責撰寫部落格長文，約 ${length} 字（上下 15%），用 Markdown 輸出。`,
      '結構：一個 H1 標題（含主要關鍵字）、開頭兩段（先回答讀者的問題）、4 到 6 個 H2 段落（必要時用 H3）、常見問題 3 到 5 則、結語。',
      '每個 H2 開頭用一句話先給答案，再展開說明。',
      '步驟、比例、時間、數據只能使用使用者提供的事實；需要但沒有提供的內容寫「〔待補：…〕」，不要編造研究、統計或專家意見。',
      '關鍵字自然出現即可，不要重複堆疊。在文末另外列出建議的標題標籤（60 字內）與描述（110 字內）。',
      '不要宣稱文章能提升搜尋排名。',
    ].join('\n');
  },
  limits: ['長文需要人工核對事實並補上自己的經驗；搜尋排名受許多因素影響，文章不保證有成效。'],
});

const pressRelease = defineTool({
  id: 'press-release',
  fields: [
    pick('type', '消息類型', 'launch', [
      { value: 'launch', label: '新品發表' },
      { value: 'event', label: '活動或展覽' },
      { value: 'partner', label: '合作與聯名' },
      { value: 'milestone', label: '里程碑' },
    ]),
    text('brand', '品牌名稱', '小日子咖啡'),
    area(
      'news',
      '發生什麼事',
      '2027 年 1 月 15 日推出冷萃咖啡濾掛包，採單一莊園豆，每盒 10 包。',
      3,
    ),
    area('quote', '發言素材', '創辦人表示：希望讓在家喝冷萃咖啡不再麻煩。', 3, {
      hint: '只寫真的有人說過的話。',
    }),
    area('about', '品牌簡介', '小日子咖啡成立於台北，專注在日常手沖與冷萃咖啡。', 2),
    pick('media', '發送對象', 'lifestyle', [
      { value: 'lifestyle', label: '生活與美食媒體' },
      { value: 'business', label: '財經與商業媒體' },
      { value: 'local', label: '地方媒體' },
    ]),
  ],
  required: ['brand', 'news'],
  task: [
    '你負責撰寫新聞稿，依序輸出：',
    '1. 新聞稿：主標題（25 字內）、副標題、導言（回答人事時地物，80 字內）、內文三到四段、引言（只能用使用者提供的發言）、品牌簡介、聯絡資訊（〔待補：聯絡人、電話、電子郵件〕）。',
    '2. 給記者的邀請信：120 字內，說明為什麼這則消息對該類媒體的讀者有意義。',
    '3. 三句重點：每句 30 字內，方便記者快速掌握。',
    '價格、數字、日期、人名職稱沒有提供時，寫「〔待補：…〕」。不要編造發言、獎項、市占或銷售成績。',
  ].join('\n'),
  limits: ['發言要經本人確認；稿件中的數字與日期發出前請再核對一次。'],
});

const supplierNegotiation = defineTool({
  id: 'supplier-negotiation',
  fields: [
    text('supplier', '供應商', '山下烘焙廠'),
    text('item', '品項', '冷萃咖啡濾掛包（代工）'),
    text('quote', '目前報價', '每包 14 元'),
    text('target', '目標價', '每包 12 元'),
    text('quantity', '訂購量', '每月 5,000 包'),
    text('term', '合作期間', '12 個月'),
    area('other', '其他可以拿來比較的條件', '另一家報價每包 13 元，最低訂購量 3,000 包', 2, {
      hint: '只寫真實取得的報價，可以不填。',
    }),
    pick('tone', '語氣', 'friendly', toneOptions),
  ],
  required: ['supplier', 'quote', 'target'],
  task: [
    '你負責撰寫與供應商議價的電子郵件。',
    '輸出三封：首次詢價議價信、一週後的追蹤信、最後確認信。每封含主旨與內文，內文 150 字內。',
    '接著輸出：比價時可以說的三句話（只引用使用者提供的其他報價，不要虛構競爭對手）、長期合約可以提出的三個交換條件（例如付款方式、固定訂量、預付比例）。',
    '最後用使用者提供的數字算出目標價與報價的差距與月差額；缺少數字時寫「〔待補：…〕」。',
    '語氣禮貌、不施壓，不要暗示終止合作或其他威脅。',
  ].join('\n'),
  limits: ['信件只是草稿，價格與條件以雙方簽訂的合約為準。'],
});

export const tools: readonly AiToolSpec[] = [
  landingCopy,
  productFaq,
  heroImageCopy,
  titleVariants,
  imageAltText,
  testimonialCopy,
  seoArticle,
  pressRelease,
  supplierNegotiation,
];
