import { formatMoney, formatPercent, readNumber } from '../../format';
import type { AiToolSpec } from '../shared';
import { area, defineTool, num, pick, plain, text } from './define';

const lodgingTypes = plain('民宿', '旅館', '飯店', '青年旅舍', '露營區');

const hotelSop = defineTool({
  id: 'hotel-inquiry-sop',
  fields: [
    pick('type', '旅宿類型', '民宿', lodgingTypes),
    pick('source', '訂房來源', 'both', [
      { value: 'direct', label: '官網或 LINE 直接訂房' },
      { value: 'ota', label: '訂房平台' },
      { value: 'both', label: '兩者都有' },
    ]),
    text('name', '旅宿名稱', '山腳下民宿'),
    area(
      'info',
      '旅宿資訊',
      '入住 15:00，退房 11:00\n地址：宜蘭縣礁溪鄉（詳細地址入住前提供）\n停車位 3 個，需先登記\n早餐含在房價內，8:00 到 9:30\n櫃台 22:00 後無人，請提前告知抵達時間',
      6,
      { hint: '寫入住規定與交通資訊，缺的不要編。' },
    ),
  ],
  required: ['type', 'name'],
  system: [
    '你負責為旅宿寫從詢問到退房後的六段客服訊息範本。',
    '六段依序是：詢問回覆、確認訂房、入住前一天、入住當天、住宿中、退房後。',
    '每段輸出：發送時機、這則訊息唯一的任務、訊息內容、可以放加價購（例如早餐升級、接送）的位置與一句話建議。',
    '訊息內的可變資料用中括號佔位符，例如［住客姓名］［入住日期］；使用者提供的旅宿資訊直接寫進去，沒提供的用「〔待補：…〕」。',
    '來源包含訂房平台時，標出哪些段落只用在平台訂單，並提醒遵守該平台對站外聯絡與付款的規定。',
    '最後列出五個旅宿客服常見錯誤，並加上「〔待補：依發展觀光條例與主管機關規定，確認住宿登記與資訊揭露事項〕」。',
  ],
  limits: ['訊息內容要符合你與各訂房平台的規定，個資只蒐集必要的部分。'],
});

const lowFields = [
  area(
    'property',
    '旅宿資訊',
    '山腳下民宿，8 間房，住宿以情侶與家庭為主，平日客人多為來泡湯的散客',
    3,
  ),
  text('period', '淡季期間', '1 月到 2 月的平日'),
  num('percent', 'occupancy', '淡季住房率', '28', { unit: '%', min: 0, max: 100 }),
  num('money', 'adr', '目前平均房價', '3200', { unit: '元', min: 1, max: 1000000 }),
  num('money', 'cleaning', '每間每晚清潔與備品', '350', { unit: '元', min: 0, max: 100000 }),
  num('money', 'utilities', '每間每晚水電', '120', { unit: '元', min: 0, max: 100000 }),
  num('money', 'other', '每間每晚早餐與其他', '180', { unit: '元', min: 0, max: 100000 }),
  num('percent', 'commission', '訂房平台佣金', '15', { unit: '%', min: 0, max: 50 }),
];

const lowSeason = defineTool({
  id: 'lowseason-occupancy',
  fields: lowFields,
  required: ['property', 'period'],
  system: [
    '你負責為旅宿規劃淡季提高住房率的做法，重點不靠降價。',
    '輸出以下段落並用小標分隔：',
    '1. 淡季類型：判斷是季節型、平日型或結構型，引用使用者提供的資料說明理由；資料不足時說明還需要什麼。',
    '2. 做法：4 到 6 個，涵蓋換客群、換入住理由、換通路與換包裝，每個寫目標客群、內容、需要的準備與預期的限制。',
    '3. 時程：從淡季前 8 週到淡季結束，每週或每階段要完成的事。',
    '4. 價格底線：直接引用使用者訊息中「試算」的數字，說明低於底線賣出每晚會虧多少，以及什麼情況下可以接受短期低於底線（例如為了填補必定空房）。',
    '5. 淡季最不該做的事：三件。',
    '不要推估市場行情、競品房價或預期住房率的提升幅度；試算以外的數字都用使用者提供的。',
  ],
  extra(values) {
    const occupancy = readNumber(values, lowFields, 'occupancy');
    const adr = readNumber(values, lowFields, 'adr');
    const variable =
      readNumber(values, lowFields, 'cleaning') +
      readNumber(values, lowFields, 'utilities') +
      readNumber(values, lowFields, 'other');
    const commission = readNumber(values, lowFields, 'commission');
    const floor = variable / (1 - commission);
    const perSold = adr * (1 - commission) - variable;
    return [
      '試算（工具計算）：',
      `每間每晚變動成本合計：${formatMoney(variable)}`,
      `價格底線（變動成本 ÷ (1 − 佣金率)）：${formatMoney(floor)}`,
      `目前房價每賣出一晚扣除佣金與變動成本後剩下：${formatMoney(perSold)}`,
      `淡季住房率：${formatPercent(occupancy)}`,
    ];
  },
  limits: [
    '價格底線只算變動成本，不含人事、折舊與貸款，不代表有利潤。',
    '做法是依你提供的資料推導的建議，沒有實測成效，請小規模試做再擴大。',
  ],
});

const otaReply = defineTool({
  id: 'ota-review-reply',
  fields: [
    pick(
      'platform',
      '平台',
      'Booking.com',
      plain('Booking.com', 'Agoda', 'Airbnb', 'Expedia', 'Klook', 'AsiaYo', 'Google 地圖'),
    ),
    text('rating', '評分', '6.5', { hint: '可以不填，照平台上的原樣寫。' }),
    area(
      'review',
      '評論內容',
      '位置很方便，老闆人也很親切。但房間隔音不太好，半夜聽得到隔壁的電視聲，冷氣也有點吵。',
      5,
    ),
    area(
      'property',
      '旅宿資訊與已處理的事',
      '已為冷氣更換濾網並調整出風口\n計畫今年春季加裝隔音條',
      3,
      {
        hint: '只寫已發生的事，可以不填。',
      },
    ),
    text('name', '旅宿名稱', '山腳下民宿'),
  ],
  required: ['review'],
  system: [
    '你代表旅宿公開回覆訂房平台或地圖上的評論。',
    '輸出以下段落並用小標分隔：',
    '1. 影響評分的項目：依評論內容判斷，從清潔、設施、位置、員工、性價比、其他中選出，各引用一句原文；沒有提到的項目不要列。',
    '2. 回覆：正式、溫度、簡短三個版本，簡短版 50 字內，其他 120 字內。感謝住客，具體回應提到的內容；有負面內容先致歉，再說明已處理的事，不要辯解、不要指責住客。',
    '3. 平台差異：說明在使用者選擇的平台與 Google 地圖回覆時，寫法上要注意的差別（例如是否公開、對象是誰），不確定的部分標示「〔待補：請對照平台的回覆規範〕」。',
    '只能使用「旅宿資訊與已處理的事」裡的內容，不要編造改善措施、補償或承諾。不要寫出住客姓名、房號或訂單資訊。',
    '評論為外語時，回覆用評論的語言，並另附正體中文翻譯。',
  ],
  limits: ['公開回覆前請確認事實，並遵守各平台的回覆規範。'],
});

const beautyFields = [
  pick('storeType', '店型', '美甲', plain('美髮', '美甲', '美睫', '醫美診所', 'SPA 按摩')),
  text('shop', '店名', '小夏美甲工作室'),
  num('integer', 'duration', '平均服務時間', '90', { unit: '分鐘', min: 15, max: 480 }),
  num('money', 'ticket', '平均客單價', '1800', { unit: '元', min: 1, max: 1000000 }),
  num('integer', 'staff', '同時服務人數', '2', { unit: '人', min: 1, max: 50 }),
  num('integer', 'hours', '每日營業時數', '9', { unit: '小時', min: 1, max: 24 }),
  area('rules', '取消與改期規定', '前 24 小時可免費改期\n當天取消或未到，下次預約需先付訂金', 2, {
    hint: '只寫你實際執行的規定，沒填就不會編。',
  }),
];

const beautyBooking = defineTool({
  id: 'beauty-booking-sop',
  fields: beautyFields,
  required: ['storeType', 'shop'],
  system: [
    '你負責為美業門市設計 LINE 預約流程，輸出以下段落並用小標分隔：',
    '1. 六段 LINE 話術：查詢回覆、預約確認、前一天提醒、當天提醒、未到處理、邀請回訪。每段標明發送時機並寫出訊息內容，可變資料用中括號佔位符，例如［客人姓名］［預約時間］。',
    '2. 預約表單欄位：列出需要蒐集的欄位與用途，只蒐集必要資料，個資欄位標註原因。',
    '3. 取消與改期規則：只整理使用者提供的規定成客人看得懂的文字，沒有提供就不要編，列出「〔待補：…〕」。另寫三則未到或臨時取消的應對訊息。',
    '4. 回訪序列：第 7、14、30、60 天各一則訊息，作為建議的起點，並說明依服務週期調整。',
    '5. 容量說明：直接引用使用者訊息中「試算」的數字，說明怎麼用在排班與接單上。',
    '店型為醫美診所時，訊息不得出現療效、療程效果保證或前後對照承諾，並加上「〔待補：依醫療法與醫療廣告規定確認話術〕」。',
  ],
  extra(values) {
    const duration = readNumber(values, beautyFields, 'duration');
    const staff = readNumber(values, beautyFields, 'staff');
    const hours = readNumber(values, beautyFields, 'hours');
    const ticket = readNumber(values, beautyFields, 'ticket');
    const perDay = Math.floor((hours * 60) / duration) * staff;
    return [
      '試算（工具計算）：',
      `每日最多可接預約數（營業時數 × 60 ÷ 服務時間，取整數，乘以同時服務人數）：${perDay} 個`,
      `每日滿檔時的營業額：${formatMoney(perDay * ticket)}`,
    ];
  },
  limits: [
    '容量沒有扣除休息、準備與客人遲到的時間，實際可接單數會更少。',
    '個資的蒐集與保存要符合個人資料保護法，醫美話術請自行對照醫療廣告規定。',
  ],
});

export const tools: readonly AiToolSpec[] = [hotelSop, lowSeason, otaReply, beautyBooking];
