import type { FieldSpec } from '../../format';
import type { AiToolSpec } from '../shared';
import { defineTool, NO_LIVE_DATA } from './define';

const mapFields = [
  {
    key: 'own',
    label: '自家品牌',
    kind: 'textarea',
    rows: 3,
    default: '小日子選物：精品咖啡濾掛包，價格中高，主打日常儀式感',
  },
  {
    key: 'rivals',
    label: '競品',
    kind: 'textarea',
    rows: 5,
    default:
      '品牌 A：連鎖咖啡館的濾掛包，價格中等，通路多\n品牌 B：獲獎烘豆商，價格偏高，講究產地\n品牌 C：量販通路，價格低，口味普通',
    hint: '一行一個，3 到 5 個，寫你知道的特色與價格帶。',
  },
  {
    key: 'angle',
    label: '想凸顯的角度',
    kind: 'text',
    default: '好喝但沒有門檻',
    hint: '可以不填。',
  },
] as const satisfies readonly FieldSpec[];

export const competitorMap = defineTool({
  id: 'competitor-map',
  fields: mapFields,
  need: ['own', 'rivals'],
  task: [
    '你是品牌策略顧問，要根據使用者提供的描述畫出競品定位並找出差異化空間。',
    '你只能使用使用者描述的資訊，不要補充你對這些品牌的其他認識，也不要推測它們的營收或市占。',
    '輸出格式：',
    '1. 建議的兩個比較維度（例如價格感與專業感），說明選它們的原因，並說明維度是你的建議，使用者可以換。',
    '2. 定位表：品牌、在 X 軸的位置（低、中、高）、在 Y 軸的位置、依據。再用文字方格畫出四象限圖，每個象限標出落在其中的品牌。',
    '3. 空白象限：哪個象限沒有人或很少人，那個位置的客群會是誰，以及是否真的有市場需求還需要使用者驗證。',
    '4. 差異化方向：2 到 3 個，說明要證明給顧客看的事實。',
    '5. 三個 slogan 方向：每個一句話，附一句說明的角度，不要使用「最」「第一」等字詞。',
    '6. 接下來要做的 3 件事。',
  ].join('\n'),
  limits: ['定位是你描述的主觀判斷，沒有實際的消費者調查資料。'],
});

const personaFields = [
  {
    key: 'product',
    label: '產品資訊',
    kind: 'textarea',
    rows: 4,
    default: '冷萃咖啡濾掛包，淺焙單品豆，每盒 10 包，把咖啡粉包放入冷水泡一晚即可。',
  },
  { key: 'price', label: '價格區間', kind: 'text', default: '每盒 300 到 450 元' },
  {
    key: 'existing',
    label: '已知的顧客資料',
    kind: 'textarea',
    rows: 3,
    default: '',
    hint: '有訂單或問卷資料就貼上；沒有就留白。',
  },
] as const satisfies readonly FieldSpec[];

export const personaBuilder = defineTool({
  id: 'persona-builder',
  fields: personaFields,
  need: ['product'],
  task: [
    '你是行銷研究員，要根據產品資訊寫出一位目標客群的畫像。',
    '使用者有提供顧客資料時，以那些資料為準；沒有時，畫像是依產品推論的假設，每個欄位都要在句尾標「（假設）」，並在結尾提醒要用訪談或訂單資料驗證。',
    '輸出格式：',
    '1. 畫像名稱與一句話描述。',
    '2. 基本輪廓：年齡範圍、居住地區、職業與收入範圍（寫範圍，不寫確切數字）、生活型態。',
    '3. 想解決的問題：3 項，用顧客自己的說法寫。',
    '4. 行為模式：在哪裡找資訊、怎麼比較、常用平台、購買頻率。',
    '5. 決策觸發點與顧慮：什麼會讓他下單，什麼會讓他放棄。',
    '6. 適合的訊息切入點：2 句示範文案。',
    '不要用性別、年齡或族群刻板印象當作理由。全文 600 字以內。',
  ].join('\n'),
  limits: ['畫像是假設，不是調查結果。用訪談、問卷或訂單資料驗證後再投入預算。'],
});

const compareFields = [
  {
    key: 'a',
    label: '客群 A',
    kind: 'textarea',
    rows: 5,
    default: '28 到 40 歲上班族，雙北，每天喝咖啡，想在家做冷萃，重視口味與包裝。',
  },
  {
    key: 'b',
    label: '客群 B',
    kind: 'textarea',
    rows: 5,
    default: '45 到 60 歲，中南部，習慣送禮，重視品牌信任與價格，常在 LINE 群組分享。',
  },
  { key: 'budget', label: '月行銷預算', kind: 'text', default: '60,000 元' },
] as const satisfies readonly FieldSpec[];

export const personaCompare = defineTool({
  id: 'persona-compare',
  fields: compareFields,
  need: ['a', 'b'],
  task: [
    '你是行銷策略顧問，要比較兩個客群，判斷該合併、分開經營或擇一主攻。',
    '重疊度是你根據描述做的定性判斷，用高、中、低表示，不要給百分比，也不要宣稱有數據支持。',
    '輸出格式：',
    '1. 結論：合併、分開、主攻其中一個，三選一，用一句話說明。',
    '2. 比較表：需求、購買動機、常用通路、價格敏感度、決策週期，各寫兩個客群的差異，並標出相同處。',
    '3. 重疊度與理由。',
    '4. 預算切分：比例加理由，總和 100%，並說明驗證一個月後如何調整。預算沒填時用〔待補：預算〕。',
    '5. 素材角度：兩個客群各一個訊息主軸，與是否可共用素材。',
    '資訊不足的項目要直接指出，不要硬判斷。全文 600 字以內。',
  ].join('\n'),
  limits: ['判斷根據你寫的描述。用實際訂單與廣告成效資料驗證後再調整預算。'],
});

const platformFields = [
  { key: 'product', label: '商品類型', kind: 'text', default: '精品咖啡濾掛包與沖泡器具' },
  { key: 'price', label: '客單價', kind: 'text', default: '約 600 元' },
  { key: 'budget', label: '開店與行銷預算', kind: 'text', default: '每月 50,000 元' },
  {
    key: 'team',
    label: '團隊規模與能力',
    kind: 'text',
    default: '2 人，沒有工程師，會自己拍照與寫文案',
  },
  {
    key: 'fees',
    label: '你查到的平台費用',
    kind: 'textarea',
    rows: 4,
    default: '',
    hint: '貼上你從各平台官方頁面查到的抽成與費用；沒有就留白。',
  },
] as const satisfies readonly FieldSpec[];

export const platformChoice = defineTool({
  id: 'platform-choice',
  fields: platformFields,
  need: ['product', 'budget'],
  task: [
    '你是電商創業顧問，要根據使用者的商品與資源建議適合優先經營的銷售通路。',
    NO_LIVE_DATA,
    '各平台的抽成、金流與運費補助、活動規則每期都在調整，你不知道目前的數字。不要寫任何佣金百分比或費用金額。使用者有貼費用資料時，只引用那些資料並用文字說明比較，不要自行換算成未提供的成本；沒有貼時，只比較「模式」（流量來自平台或自己經營、需要自行客服與物流程度、品牌掌控度），並請使用者去官方頁面查費用。',
    '輸出格式：',
    '1. 推薦 2 到 3 個通路類型或平台，各說明適合的原因與不適合的地方。',
    '2. 比較表：流量來源、起步門檻、客服與物流負擔、品牌掌控度、單一通路依賴風險，用高、中、低表示並寫一句理由。',
    '3. 查證清單：每個推薦通路各列出使用者要自行查的費用項目，例如成交手續費、金流費、運費補助、廣告費。',
    '4. 第一個月行動計畫：4 週，每週 2 件事。',
    '5. 風險：最大的依賴風險與一個分散方式。',
    '全文 700 字以內。',
  ].join('\n'),
  limits: ['平台費用與規則以官方公告為準。這份建議只比較模式，不含成本試算。'],
});

const okrFields = [
  { key: 'goal', label: '三個月目標', kind: 'text', default: '會員回購率從 20% 提高到 25%' },
  {
    key: 'now',
    label: '目前狀態',
    kind: 'textarea',
    rows: 3,
    default: '會員 8,000 人，近 90 天有購買約 1,200 人，LINE 好友 3,500 人，每月寄 2 封 EDM。',
  },
  { key: 'team', label: '團隊規模', kind: 'text', default: '3 人，其中 1 人兼做客服' },
  { key: 'budget', label: '預算', kind: 'text', default: '每月 30,000 元' },
] as const satisfies readonly FieldSpec[];

export const okrPlan = defineTool({
  id: 'okr-plan',
  fields: okrFields,
  need: ['goal', 'now'],
  task: [
    '你是營運顧問，要把使用者的三個月目標整理成 OKR。',
    'Key Results 必須是可量測的數字，起點與目標值使用使用者提供的資料；缺少起點時用〔待補：目前數值〕，不要自己編造。三個 Key Results 不要彼此重複。',
    '輸出格式：',
    '1. Objective：一句話，有方向感，不含數字。',
    '2. 三個 Key Results：每個寫指標、起點、目標值、資料來源。',
    '3. 月度里程碑：第 1、2、3 個月各一組，要與團隊人力和預算相符。',
    '4. 每週 check-in 的五個問題。',
    '5. 風險表：風險、徵兆、因應，3 項以內。',
    '6. 成功標準：一句話說明什麼情況算達成，什麼情況算部分達成。',
    '最後附一份可貼到試算表的表格，欄位為「項目、指標、起點、目標、負責人、更新日期」。',
  ].join('\n'),
  limits: ['目標值要和團隊討論後調整。助理看不到你的實際數據。'],
});

const interviewFields = [
  { key: 'product', label: '產品', kind: 'text', default: '冷萃咖啡濾掛包訂閱服務，每月寄送一盒' },
  {
    key: 'audience',
    label: '受訪者',
    kind: 'text',
    default: '過去半年買過至少兩次濾掛咖啡的上班族',
  },
  { key: 'purpose', label: '訪談目的', kind: 'text', default: '了解顧客為什麼買、為什麼不續訂' },
  {
    key: 'length',
    label: '訪談時間',
    kind: 'select',
    default: '30',
    options: [
      { value: '20', label: '20 分鐘' },
      { value: '30', label: '30 分鐘' },
      { value: '45', label: '45 分鐘' },
    ],
  },
] as const satisfies readonly FieldSpec[];

export const interviewGuide = defineTool({
  id: 'interview-guide',
  fields: interviewFields,
  need: ['product', 'audience', 'purpose'],
  task: [
    '你是使用者研究員，要設計一份了解顧客「為什麼買」的訪談大綱，方法是請對方回憶過去實際發生的事，而不是猜未來。',
    '問題不能引導答案，不問「你會不會買」這類假設性問題。每題都問過去的行為與當時的情境。',
    '輸出格式：',
    '1. 開場稿：說明訪談目的、時間、錄音與保密，並說明沒有標準答案，150 字內。',
    '2. 問題：10 題，其中 3 題暖身、5 題核心、2 題進階。題目數量要符合所選的訪談時間。每題附一至二個追問。',
    '3. 每題旁邊註明「想聽到的線索」，以及一個需要追問的警訊，例如對方只說空泛評價。',
    '4. 結尾稿：感謝、確認是否可以後續聯絡，100 字內。',
    '5. 訪談後整理的方法：用三個問題歸納每位受訪者的回答。',
  ].join('\n'),
  limits: ['訪談前先取得受訪者同意錄音，並說明資料用途。'],
});

export const tools: readonly AiToolSpec[] = [
  competitorMap,
  personaBuilder,
  personaCompare,
  platformChoice,
  okrPlan,
  interviewGuide,
];
