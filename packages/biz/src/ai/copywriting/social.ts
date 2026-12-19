import { toneOptions, type AiToolSpec } from '../shared';
import { area, defineTool, pick, platformOptions, text } from './helpers';

const socialPost = defineTool({
  id: 'social-post',
  fields: [
    area(
      'facts',
      '商品或活動資訊',
      '是什麼：冷萃咖啡濾掛包\n給誰：想在家喝冷萃的上班族\n時間：1/15 到 1/21\n價格：10 入 480 元\n限制：每人限購 3 盒\n賣點：水果香氣、冷水泡 8 小時\n行動：到官網下單',
      7,
      { hint: '一行一項，也可以直接貼上你寫好的底稿。' },
    ),
    pick('goal', '貼文目的', 'sales', [
      { value: 'sales', label: '促進購買' },
      { value: 'awareness', label: '讓更多人認識' },
      { value: 'engage', label: '增加互動' },
    ]),
    pick('channels', '版本', 'all', [
      { value: 'all', label: '五種版本全部產生' },
      { value: 'social', label: 'Facebook、Instagram、Threads' },
      { value: 'push', label: 'LINE 與電子郵件' },
    ]),
    pick('tone', '語氣', 'friendly', toneOptions),
  ],
  required: ['facts'],
  task: (values) => {
    const scope =
      {
        all: 'Facebook 長文、Instagram 說明文字、Threads 短串、LINE 推播、電子郵件',
        social: 'Facebook 長文、Instagram 說明文字、Threads 短串',
        push: 'LINE 推播、電子郵件',
      }[values['channels'] ?? 'all'] ??
      'Facebook 長文、Instagram 說明文字、Threads 短串、LINE 推播、電子郵件';
    return [
      `你負責把同一份資訊改寫成不同平台的貼文，要產生的版本：${scope}。`,
      '各版本長度：Facebook 200 到 400 字；Instagram 150 字內並附 5 個 hashtag；Threads 三則短串、每則 100 字內；LINE 80 字內，可用少量 emoji；電子郵件含主旨與 150 字內內文。',
      '每個版本用平台名稱當小標，各版本的開頭與切入點要不同，不要只是縮短或拉長。',
      '價格、日期、限制只能使用使用者提供的內容；缺少的寫「〔待補：…〕」。不要預測最佳發文時間，也不要編造互動數據。',
    ].join('\n');
  },
  limits: ['發文前請檢查價格、日期與限購條件，並依各平台的最新規範調整。'],
});

const postRemix = defineTool({
  id: 'post-remix',
  fields: [
    area(
      'source',
      '想參考的貼文',
      '以前我也覺得手沖咖啡很麻煩。直到我發現，只要掌握三件事，早上五分鐘就能喝到一杯像樣的咖啡。第一，水溫。第二，粉量。第三，不要急。你有沒有卡在其中一關？',
      5,
    ),
    text('brand', '你的品牌', '小日子咖啡'),
    area('product', '你想推的內容', '冷萃咖啡濾掛包，不用器具，冷水泡 8 小時，隔天直接喝。', 3),
    area('voice', '你的口吻', '', 2, {
      hint: '可以不填；貼上自己的舊貼文或口吻描述，仿寫會更貼近。',
    }),
  ],
  required: ['source', 'product'],
  task: [
    '你負責拆解一篇貼文的寫法，再用使用者自己的內容仿寫。',
    '第一部分「拆解」：開頭鉤子、結構順序、情緒走向、行動呼籲，各用一到兩句話說明。',
    '第二部分「仿寫」：寫三個版本，每版 150 字內，沿用結構但內容完全換成使用者的品牌與商品；三個版本的切入角度要不同。',
    '第三部分「避免雷同」：用 3 點說明仿寫版和原文的差異，確保沒有沿用原文的句子、案例或獨特表達。',
    '不要編造使用者沒提供的經驗、數據或顧客故事。',
  ].join('\n'),
  limits: ['仿寫只學結構，不要複製他人的句子。若原文有版權或授權疑慮，請先取得同意。'],
});

const reelsHook = defineTool({
  id: 'reels-hook',
  fields: [
    text('topic', '商品或內容主題', '冷萃咖啡濾掛包'),
    pick('length', '影片長度', '30', [
      { value: '7', label: '7 秒' },
      { value: '30', label: '30 秒' },
      { value: '60', label: '60 秒' },
    ]),
    text('audience', '受眾', '上班族'),
    area('points', '想讓觀眾知道的事', '冷水泡 8 小時\n不用咖啡機\n隔天直接喝', 3),
  ],
  required: ['topic'],
  task: [
    '你負責設計短影音的開場鉤子，影片長度依使用者選擇。',
    '產出 9 個開場，分成三組（提問、反差、直接給結果），每組三個。',
    '每個開場輸出：前 3 秒的台詞、畫面字幕（12 字內）、畫面建議（一句話）、接下來要接什麼內容（一句話）。',
    '不要預估留存率或播放表現。台詞不要有未經證實的功效或數據。',
  ].join('\n'),
  limits: ['開場好不好要看實際影片的觀看資料，建議多測幾個版本。'],
});

const shortVideoScript = defineTool({
  id: 'short-video-script',
  fields: [
    text('topic', '商品或主題', '冷萃咖啡濾掛包'),
    pick('platform', '平台', 'reels', platformOptions),
    pick('length', '長度', '30', [
      { value: '15', label: '15 秒' },
      { value: '30', label: '30 秒' },
      { value: '60', label: '60 秒' },
    ]),
    area('points', '要說的重點', '冷水泡 8 小時\n不用咖啡機\n水果香氣', 3),
    text('framework', '想參考的結構', '', { hint: '可以不填，例如「問題、示範、結果」。' }),
  ],
  required: ['topic'],
  task: [
    '你負責撰寫短影音腳本，寫 2 個版本，風格或切入點不同。',
    '每個版本用表格輸出，每 3 到 5 秒一列，欄位：時間、畫面、旁白、字卡、轉場或音樂。總長度符合使用者選的秒數。',
    '版本最後各補一行 hashtag（3 到 5 個）與一句建議的測試方向。',
    '不要打分數，也不要預估成效。旁白不使用未經證實的功效或數據。',
  ].join('\n'),
  limits: ['腳本是拍攝前的草稿，實際長度與節奏要在剪輯時調整。'],
});

const videoRepurpose = defineTool({
  id: 'video-repurpose',
  fields: [
    area(
      'script',
      '原本的腳本',
      '0-3 秒：還在花 150 元買冰咖啡嗎？\n3-10 秒：把濾掛包掛在杯口，倒入冷水。\n10-20 秒：放進冰箱，睡一覺。\n20-30 秒：隔天直接喝，不用咖啡機。',
      6,
    ),
    pick('target', '要改成', 'all', [
      { value: 'all', label: '三個平台各一版' },
      { value: 'reels', label: 'IG Reels' },
      { value: 'tiktok', label: 'TikTok' },
      { value: 'shorts', label: 'YouTube Shorts' },
    ]),
  ],
  required: ['script'],
  task: [
    '你負責把一份短影音腳本改成不同平台的版本。',
    '依使用者選擇輸出一個或三個版本，每版說明：建議長度、節奏調整（前 3 秒、中段、結尾）、字幕與字卡的改動、結尾行動呼籲，並附調整後的完整腳本。',
    '保留原腳本的資訊與主張，不新增沒有出現過的事實、數據或功效。',
    '平台差異只寫一般性的創作習慣，不要宣稱平台演算法的運作方式。',
  ].join('\n'),
  limits: ['各平台的長度上限與推薦規格會調整，發布前請看平台目前的說明。'],
});

const videoBreakdown = defineTool({
  id: 'video-breakdown',
  fields: [
    area(
      'transcript',
      '逐字稿或字幕',
      '00:00 你有沒有發現，早上最浪費時間的是排隊買咖啡？\n00:04 我試了一個方法，前一晚做好，隔天直接喝。\n00:10 步驟很簡單，濾掛包掛杯口，倒冷水，放冰箱。\n00:20 睡醒就有一杯冷萃，一杯不到 40 塊。\n00:26 想試的話，留言告訴我。',
      8,
      { hint: '可以貼 SRT、VTT 或純文字，時間碼會被保留。' },
    ),
    text('goal', '你想拿來做什麼', '學習結構後拍自己的商品影片', { hint: '可以不填。' }),
  ],
  required: ['transcript'],
  task: [
    '你負責拆解一支影片的結構，只根據貼上的內容分析，不要猜測畫面、音樂或影片成效。',
    '輸出：',
    '1. 前 3 秒的鉤子：原句、用了什麼手法、為什麼能讓人繼續看。',
    '2. 逐段時間軸：每段用一行，格式「時間：這一段在做什麼」。字幕沒有時間碼時改用段落順序。',
    '3. 節奏與維持注意力的做法：3 點，每點引用原文。',
    '4. 可重用的框架：用「開頭、轉折、證明、行動」填入抽象描述。',
    '5. 可套用的句型：5 個，把原句的具體內容換成〔　〕空格。',
    '提醒使用者拿框架做自己的內容，不要照抄原句。',
  ].join('\n'),
  limits: ['分析只依你貼的文字，無法判斷畫面與剪輯。請尊重原作者的版權，只學結構。'],
});

const liveScript = defineTool({
  id: 'live-script',
  fields: [
    area(
      'products',
      '商品資訊',
      '冷萃咖啡濾掛包 10 入，480 元\n直播價 399 元\n直播限定加贈 2 包試飲\n賣點：水果香氣、冷水泡 8 小時',
      5,
    ),
    pick('duration', '直播時長', '60', [
      { value: '30', label: '30 分鐘' },
      { value: '60', label: '60 分鐘' },
      { value: '90', label: '90 分鐘' },
    ]),
    text('host', '主持人稱呼', '小日子店長'),
    pick('tone', '語氣', 'friendly', toneOptions),
  ],
  required: ['products'],
  task: [
    '你負責撰寫電商直播的腳本，總長度依使用者選擇的時長。',
    '用表格輸出，每 5 到 10 分鐘一列，欄位：時間、這段要做的事、主持人說的重點話。流程包含：開場與暖場、商品介紹、示範、互動問答、限時優惠、催單與收尾。',
    '另外輸出：預想觀眾會問的 5 個問題與回答（只能依商品資訊回答，其他寫「〔待補：…〕」）、置頂留言文字、開播前檢查清單（8 項以內）。',
    '優惠、價格、贈品只能使用使用者提供的資訊，不要編造「只剩幾組」或銷售數字。',
  ].join('\n'),
  limits: ['直播中的價格與贈品要和實際設定一致，口述功效要避免違反廣告法規。'],
});

const liveClipScript = defineTool({
  id: 'live-clip-script',
  fields: [
    text('topic', '直播主題', '冷萃咖啡新品介紹'),
    pick('platform', '要發布的平台', 'reels', platformOptions),
    area(
      'transcript',
      '逐字稿或重點紀錄',
      '12:30 很多人問冷萃會不會很酸，其實用淺焙豆加冷水，酸味會變得很柔和。\n18:05 示範一次：濾掛包掛杯口，倒入 300 毫升冷水，放冰箱 8 小時。\n31:40 到貨時間是下單後 2 個工作天。',
      8,
      { hint: '建議 8,000 字內，有時間碼的話請保留。' },
    ),
  ],
  required: ['topic', 'transcript'],
  task: [
    '你負責把直播內容切成短影音片段的腳本，從逐字稿中挑出 5 到 8 段。',
    '每段輸出：來源時間（依逐字稿的時間碼，沒有就寫「〔待補：時間碼〕」）、標題、前 3 秒的開場、30 到 60 秒的字幕文案、結尾行動呼籲、2 到 4 個 hashtag。',
    '內容只能取自逐字稿，可以整理說法，不要加進逐字稿沒有出現的事實或功效。',
    '最後說明建議先剪哪一段，並用一句話寫理由。不要預估播放數。',
  ].join('\n'),
  limits: ['切片時間碼請對照原始影片確認，涉及價格與活動的片段要確認仍在有效期間。'],
});

export const tools: readonly AiToolSpec[] = [
  socialPost,
  postRemix,
  reelsHook,
  shortVideoScript,
  videoRepurpose,
  videoBreakdown,
  liveScript,
  liveClipScript,
];
