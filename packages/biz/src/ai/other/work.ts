import { InputError, formatMoney, readNumber, readText } from '../../format';
import type { AiToolSpec } from '../shared';
import { area, defineTool, num, pick, text } from './define';

const lines = (value: string) =>
  value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

/** Trailing hours on a line such as "回覆客服訊息、6 小時" or "整理報表 3". */
function trailingHours(line: string): number | undefined {
  const match = /(\d+(?:\.\d+)?)\s*(?:小時|hr|h|時)?\s*$/i.exec(line);
  return match ? Number(match[1]) : undefined;
}

function hoursSummary(items: readonly string[]) {
  let total = 0;
  const missing: string[] = [];
  for (const item of items) {
    const hours = trailingHours(item);
    if (hours === undefined) missing.push(item);
    else total += hours;
  }
  return { total, missing };
}

const delegation = defineTool({
  id: 'ai-delegation-audit',
  fields: [
    text('role', '你的角色', '電商小編兼客服', { hint: '可以不填。' }),
    area(
      'tasks',
      '一週實際做的事與時數',
      '回覆顧客訊息、6\n撰寫商品頁與社群文案、5\n整理訂單與出貨、4\n對帳與開發票、3\n回覆廠商報價、2\n處理客訴與退款、2',
      8,
      { hint: '一行一件事，最後寫每週時數。' },
    ),
    num('percent', 'factor', '保守係數', '50', {
      unit: '%',
      min: 10,
      max: 100,
      hint: '實際能省的時間通常比理想少，預設 50% 是假設，可自行調整。',
    }),
  ],
  required: ['tasks'],
  system: [
    '你負責協助使用者判斷一週的工作中，哪些可以交給 AI 協助。',
    '輸出以下段落並用小標分隔：',
    '1. 分類：把每件事分入三堆——「可以交給 AI」「要先備好資料才能交」「不能交」，每件事附一句理由，並保留原本的時數。涉及金額、個資、對外承諾或法律責任的事歸入「不能交」，除非只是請 AI 準備草稿並由人確認。',
    '2. 可省時數：把「可以交給 AI」的時數加總，乘以使用者的保守係數，寫出算式；「要先備好資料」的另列，不計入。使用者訊息中「時數檢查」是工具的核對，若與你加總的不同以工具為準。',
    '3. 建議先改的流程：選一個，說明理由，並寫出四個步驟。',
    '不要推估使用者沒提到的工作，也不要承諾具體省下的時間。',
  ],
  extra(values) {
    const { total, missing } = hoursSummary(lines(readText(values, 'tasks')));
    const result = [`時數檢查（工具計算）：各行最後的數字加總為 ${total} 小時。`];
    if (missing.length > 0) result.push(`沒有寫時數的行：${missing.join('、')}`);
    return result;
  },
  limits: ['分類是依你提供的描述做的判斷，涉及個資與機密的資料，貼上前請先去識別化。'],
});

const kickoff = defineTool({
  id: 'project-kickoff',
  fields: [
    text('type', '案子類型', '品牌官網改版'),
    area(
      'request',
      '客戶要做什麼',
      '把現有的介紹型官網改成可線上預約的網站，含首頁、服務介紹、預約頁、聯絡頁。',
      3,
    ),
    area('included', '包含的項目', '4 個版面設計與切版\n預約表單串接\n基本 SEO 設定', 3),
    area('excluded', '不包含的項目', '文案撰寫\n攝影\n網站上線後的維護', 3),
    { key: 'start', label: '開案日', kind: 'date', default: '2027-01-11' },
    { key: 'end', label: '結案日', kind: 'date', default: '2027-03-12' },
    area(
      'milestones',
      '里程碑',
      '2027-01-22 設計稿確認\n2027-02-19 切版與預約功能完成\n2027-03-05 驗收\n2027-03-19 上線',
      4,
      { hint: '一行一個，開頭寫日期（年-月-日）。' },
    ),
    num('integer', 'revisions', '修改次數上限', '2', { unit: '次', min: 0, max: 20 }),
    text('extraFee', '超出後的加收方式', '每次加收 NT$3,000'),
    text('channel', '溝通管道與回覆時間', 'LINE 群組，工作日 24 小時內回覆'),
    pick('meeting', '開案會議長度', '60', [
      { value: '30', label: '30 分鐘' },
      { value: '60', label: '60 分鐘' },
      { value: '90', label: '90 分鐘' },
    ]),
  ],
  required: ['type', 'request', 'start', 'end'],
  system: [
    '你負責為接案者寫專案啟動文件草稿，以雙方都看得懂的白話寫，輸出以下段落並用小標分隔：',
    '1. 交付範圍：包含與不包含兩張清單，不包含的項目要寫清楚，避免之後爭議。',
    '2. 里程碑與驗收點：每個里程碑對應一個可以檢查的驗收標準。使用者訊息中「里程碑檢查」是工具核對日期的結果，有問題的里程碑要在文件最前面提醒。',
    '3. 修改次數與追加費用：只依使用者提供的數字寫，沒提供的用「〔待補：…〕」。',
    '4. 雙方要提供的資料：接案者與客戶各一份清單，附上提供期限。',
    '5. 溝通方式與回覆時間。',
    '6. 開案會議議程：依會議長度分配時間。',
    '文件只是草稿，不要替使用者編造報酬金額、付款條件與法律條款；這些用「〔待補：…〕」並提醒找專業人士審閱。',
  ],
  extra(values) {
    const parse = (key: string) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(readText(values, key));
      return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
    };
    const start = parse('start');
    const end = parse('end');
    if (start === undefined || end === undefined) throw new InputError('請填寫開案日與結案日。');
    if (end < start) throw new InputError('「結案日」不能早於「開案日」。');
    const day = 86_400_000;
    const result = ['里程碑檢查（工具計算）：'];
    let previous = start;
    for (const line of lines(readText(values, 'milestones'))) {
      const m = /(\d{4})-(\d{2})-(\d{2})/.exec(line);
      if (!m) {
        result.push(`${line}：沒有寫日期`);
        continue;
      }
      const date = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      const notes: string[] = [];
      if (date < previous) notes.push('比前一個里程碑早，順序有誤');
      if (date < start) notes.push('早於開案日');
      if (date > end) notes.push(`超出結案日 ${Math.round((date - end) / day)} 天`);
      result.push(`${line}：${notes.length > 0 ? notes.join('；') : '日期正常'}`);
      previous = Math.max(previous, date);
    }
    return result;
  },
  limits: ['草稿不是合約，金額、付款與智慧財產權條款請與客戶書面確認，必要時請專業人士審閱。'],
});

const clock = /^(\d{1,2}):(\d{2})\s*[-~–—]\s*(\d{1,2}):(\d{2})/;

const runOfShow = defineTool({
  id: 'run-of-show',
  fields: [
    text('type', '活動類型', '品牌快閃市集'),
    { key: 'date', label: '日期', kind: 'date', default: '2027-02-06' },
    text('start', '開始時間', '10:00', { placeholder: '例如 10:00' }),
    text('end', '結束時間', '18:00', { placeholder: '例如 18:00' }),
    text('venue', '場地', '戶外廣場，附近有一處騎樓可避雨'),
    area(
      'segments',
      '主要環節',
      '10:00-10:30 開幕與來賓入場\n12:00-13:00 午間試吃\n15:00-16:00 講座\n17:30-18:00 抽獎與閉幕',
      5,
      { hint: '一行一個；有固定時間的開頭寫「時:分-時:分」。' },
    ),
    area('roles', '人力角色與人數', '現場主持 1 人\n接待 2 人\n攤位 3 人\n機動 1 人', 3),
    num('integer', 'crowd', '預估人潮', '300', { unit: '人', min: 1, max: 100000 }),
    area('extra', '其他條件', '', 2, { hint: '可以不填，例如預算與音響限制。' }),
  ],
  required: ['type', 'start', 'end', 'segments'],
  system: [
    '你負責把活動規劃排成當天流程表，輸出以下段落並用小標分隔：',
    '1. 時間軸：用表格，欄位為時間、環節、負責角色、需要的物品。使用者有固定時間的環節不能移動，其餘環節排進空檔。使用者訊息中「時間檢查」是工具核對結果，有衝突的地方要在表格前提醒並提出調整建議。',
    '2. 準備清單：分成「前一週」「前一天」「當天」。',
    '3. 備案：下雨、主持人或講者遲到、設備故障、人潮超出預期各一個，每個寫觸發條件與處理方式。',
    '只能使用使用者提供的角色與人數分配工作，人力不夠時直接指出，不要憑空增加人員。',
    '沒有提供的細節（預算、場地規定）用「〔待補：…〕」。',
  ],
  extra(values) {
    const toMinutes = (h: string, m: string) => Number(h) * 60 + Number(m);
    const range = /^(\d{1,2}):(\d{2})$/;
    const s = range.exec(readText(values, 'start'));
    const e = range.exec(readText(values, 'end'));
    if (!s || !e) throw new InputError('「開始時間」與「結束時間」要用「時:分」填寫，例如 10:00。');
    const from = toMinutes(s[1]!, s[2]!);
    const to = toMinutes(e[1]!, e[2]!);
    if (to <= from) throw new InputError('「結束時間」要晚於「開始時間」。');
    const slots: { line: string; a: number; b: number }[] = [];
    const result = ['時間檢查（工具計算）：'];
    for (const line of lines(readText(values, 'segments'))) {
      const m = clock.exec(line);
      if (!m) continue;
      const a = toMinutes(m[1]!, m[2]!);
      const b = toMinutes(m[3]!, m[4]!);
      if (b <= a) result.push(`${line}：結束時間不晚於開始時間`);
      else if (a < from || b > to) result.push(`${line}：超出活動時段`);
      else slots.push({ line, a, b });
    }
    slots.sort((x, y) => x.a - y.a);
    for (let i = 1; i < slots.length; i += 1) {
      if (slots[i]!.a < slots[i - 1]!.b)
        result.push(`「${slots[i - 1]!.line}」與「${slots[i]!.line}」時間重疊`);
    }
    if (result.length === 1) result.push('固定時間的環節沒有衝突。');
    return result;
  },
  limits: ['流程表只是草稿，場地規定、安全與消防要求請依場地方與主管機關確認。'],
});

const weeklyFields = [
  area(
    'tasks',
    '本週待辦',
    '回覆廠商報價、1\n寫新品上市文案、3\n整理 12 月帳務、2\n規劃 1 月廣告預算、2\n拍攝新品照片、4\n更新常見問題頁、1',
    8,
    { hint: '5 到 15 件，一行一件，最後寫預估時數；可以加上期限。' },
  ),
  pick('energy', '精神最好的時段', 'morning', [
    { value: 'morning', label: '早上' },
    { value: 'night', label: '下午到晚上' },
  ]),
  num('integer', 'slotHours', '每個半日時段可用時數', '3', { unit: '小時', min: 1, max: 6 }),
];

const weeklyPlanner = defineTool({
  id: 'weekly-planner',
  fields: weeklyFields,
  required: ['tasks'],
  system: [
    '你負責把一週待辦排進週一到週五共十個半日時段（每天上午、下午）。',
    '輸出以下段落並用小標分隔：',
    '1. 優先度：每件事標 A、B、C，並用一句話說明理由，依使用者寫的期限與影響判斷，沒寫期限的事用「〔待補：期限〕」。',
    '2. 排程表：週一到週五，上午與下午各一格，列出排入的事項與預計時數。需要專注的事排在使用者精神最好的時段，並把同類工作集中成批次。',
    '3. 過載提醒：使用者訊息中「容量檢查」是工具的核對結果。待辦時數超過容量時，指出哪些事先延後或刪減，並說明理由。',
    '只排入使用者列出的事，不要自行加入事項。',
  ],
  extra(values) {
    const items = lines(readText(values, 'tasks'));
    if (items.length < 5 || items.length > 15)
      throw new InputError('「本週待辦」請填 5 到 15 件，一行一件。');
    const { total, missing } = hoursSummary(items);
    const slotHours = readNumber(values, weeklyFields, 'slotHours');
    const capacity = slotHours * 10;
    const result = [
      '容量檢查（工具計算）：',
      `待辦共 ${items.length} 件，各行最後的數字加總為 ${total} 小時；一週容量 ${capacity} 小時（${slotHours} 小時 × 10 個時段）。`,
      total > capacity
        ? `待辦時數超過容量 ${total - capacity} 小時。`
        : `待辦時數在容量內，剩餘 ${capacity - total} 小時。`,
    ];
    if (missing.length > 0) result.push(`沒有寫時數的事項：${missing.join('、')}`);
    return result;
  },
  limits: ['時數是你的預估，排程只是建議；臨時插入的工作請預留空檔。'],
});

const sohoFields = [
  pick('kind', '案子類型', 'design', [
    { value: 'design', label: '設計' },
    { value: 'engineering', label: '工程' },
    { value: 'writing', label: '文案' },
    { value: 'video', label: '剪輯' },
    { value: 'consulting', label: '顧問' },
  ]),
  area('scope', '案件範圍', '品牌識別設計：標誌、色彩與字體規範、名片與社群頭像。含 2 次修改。', 3),
  num('integer', 'hours', '預估工時', '40', { unit: '小時', min: 1, max: 5000 }),
  num('money', 'rate', '你的目標時薪', '1200', { unit: '元', min: 1, max: 100000 }),
  num('percent', 'rush', '急件加成', '0', {
    unit: '%',
    min: 0,
    max: 200,
    hint: '不是急件就填 0。',
  }),
  num('integer', 'days', '交期', '21', { unit: '天', min: 1, max: 1000 }),
  num('money', 'budget', '客戶預算', '', {
    unit: '元',
    min: 0,
    max: 100000000,
    hint: '客戶有說才填。',
  }),
  text('client', '客戶稱呼', '王小姐'),
];

const sohoPricing = defineTool({
  id: 'soho-pricing',
  fields: sohoFields,
  required: ['scope', 'hours', 'rate'],
  system: [
    '你負責協助接案者準備報價。你沒有市場行情資料，不要說出任何「市場行情」「同業報價」或百分位數字；報價只依使用者的工時與目標時薪。',
    '輸出以下段落並用小標分隔：',
    '1. 報價結構：直接引用使用者訊息中「試算」的數字，拆成幾個項目（例如設計、修改、檔案交付），各項金額加總要等於試算的報價，算式寫出來。',
    '2. 報價信：給客戶的 Email，含案件範圍、報價、交期、修改次數與付款方式的位置，付款條件用「〔待補：…〕」。',
    '3. 客戶要求降價時的三則回覆：每則 80 字內，不貶低自己的報價，並提出縮減範圍或調整交期等替代方案，而不是直接打折。',
    '4. 合約條款要點：列出應該寫進合約的條目（範圍、修改次數、付款、驗收、著作權、解約），不替使用者編造具體條文，並提醒找專業人士審閱。',
    '5. 風險：依案件描述指出可能讓工時超出的因素。有客戶預算時，使用者訊息中的時薪是工具算的，說明它與目標時薪的差距。',
  ],
  extra(values) {
    const hours = readNumber(values, sohoFields, 'hours');
    const rate = readNumber(values, sohoFields, 'rate');
    const rush = readNumber(values, sohoFields, 'rush');
    const quote = hours * rate * (1 + rush);
    const result = [
      '試算（工具計算）：',
      `報價（工時 × 時薪 × (1 + 急件加成)）：${formatMoney(quote)}`,
    ];
    if (readText(values, 'budget') !== '' && readNumber(values, sohoFields, 'budget') > 0) {
      const budget = readNumber(values, sohoFields, 'budget');
      result.push(
        `以客戶預算計算的實際時薪（預算 ÷ 工時）：${formatMoney(budget / hours)}，與目標時薪差 ${formatMoney(budget / hours - rate)}`,
      );
    }
    return result;
  },
  limits: [
    '工時與時薪都是你填的數字；報價不含營業稅、勞務報酬扣繳與其他稅務處理，請自行確認。',
    '合約條款只是要點，不是法律意見。',
  ],
});

export const tools: readonly AiToolSpec[] = [
  delegation,
  kickoff,
  runOfShow,
  weeklyPlanner,
  sohoPricing,
];
