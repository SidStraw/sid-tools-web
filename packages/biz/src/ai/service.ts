import { readText, type FieldSpec } from '../format';
import type { AiPrompt } from './providers';
import { BASE_RULES, optionLabel, required, toneOptions, type AiToolSpec } from './shared';

/** Reminder for tools that take pasted customer conversations or records. */
const PII_LIMIT =
  '貼上前先去識別化：把姓名、電話、地址、訂單編號改成代稱，可以用本站的個資遮罩工具處理。內容會直接送到你選的 AI 服務。';

/** System-prompt rule for tools that read pasted customer data. */
const PII_RULE =
  '使用者應已去識別化資料；若看到姓名、電話、地址、訂單編號等個資，輸出時不要重複，並在最前面用一句話提醒使用者先遮蔽再使用。';

/** System-prompt rule for tools that touch statutes or legal documents. */
const LEGAL_RULE = [
  '你只提供草稿或檢查清單，不是法律意見。輸出第一行固定寫「本內容為草稿，不是法律意見。」',
  '不要下確定的法律結論，不要寫「合法」「違法」「一定會被罰」；只能寫「可能有疑慮」「建議確認」。',
  '提到法規時只寫法規名稱（例如消費者保護法、個人資料保護法），條號沒有把握就寫「〔待補：請查證條號〕」，並提醒使用者對照全國法規資料庫的現行條文。',
  '結尾加「發布或寄出前請律師或主管機關確認」。',
].join('\n');

const opt = (value: string, label: string) => ({ value, label });

/** Joins the user's data into labelled blocks and skips empty values. */
function build(system: string, items: readonly (readonly [string, string])[]): AiPrompt {
  const user = items
    .filter(([, value]) => value)
    .map(([label, value]) => (value.includes('\n') ? `${label}：\n${value}` : `${label}：${value}`))
    .join('\n\n');
  return { system: `${BASE_RULES}\n${system}`, user };
}

const toneField = {
  key: 'tone',
  label: '語氣',
  kind: 'select',
  default: 'friendly',
  options: toneOptions,
} as const satisfies FieldSpec;

/* ---------------------------------------------------------------- 客訴分流 */

const complaintFields = [
  {
    key: 'mode',
    label: '分析方式',
    kind: 'select',
    default: 'single',
    options: [opt('single', '單筆分流'), opt('cluster', '多筆分群')],
    hint: '單筆分流看一則客訴；多筆分群一行放一筆。',
  },
  {
    key: 'complaints',
    label: '客訴內容',
    kind: 'textarea',
    rows: 6,
    default:
      '顧客甲：訂了三天還沒出貨，客服也沒回，我要退款\n顧客乙：收到的杯子杯底有裂痕，拍照給客服後等了兩天沒人回\n顧客丙：包裹延遲，物流說已經送到門市，我跑了兩趟都沒領到',
    wide: true,
  },
  {
    key: 'policy',
    label: '可以提供的處理方式',
    kind: 'textarea',
    rows: 2,
    default: '出貨延遲可全額退款或改期出貨\n商品瑕疵可換新或退款',
    hint: '回覆範本只會用這裡寫的方案。',
  },
] as const satisfies readonly FieldSpec[];

export const complaintTriage: AiToolSpec = {
  id: 'complaint-triage',
  fields: complaintFields,
  prompt(values) {
    const mode = readText(values, 'mode');
    const complaints = required(values, complaintFields, 'complaints');
    const policy = readText(values, 'policy');
    const task =
      mode === 'cluster'
        ? [
            '任務：把多筆客訴分成 3 到 7 個主題群組。',
            '每個群組寫：主題名稱、筆數與占比（依實際列出的筆數計算，無法確定時寫「約」）、主要情緒、嚴重度 P0 到 P3、一句代表性原話（已去識別化）、3 條具體改善行動。',
            '最後用一段文字指出最該先處理的群組與原因。',
          ].join('\n')
        : [
            '任務：分流一則客訴。依序輸出：',
            '1. 分類：出貨、退換貨、商品品質、客服服務、其他，擇一並寫理由。',
            '2. 嚴重度：P0（有安全疑慮或威脅公開／求助主管機關）、P1（金額或情緒高，需當天處理）、P2（一般問題，兩個工作天內處理）、P3（詢問或建議）。',
            '3. 是否升級主管，並說明原因。',
            '4. 200 到 300 字的回覆範本。',
            '5. 兩個備案回覆，各 80 字內。',
            '6. 第 0、3、7 天的追蹤動作。',
            '7. 兩條預防再發生的 SOP。',
            '若輸入包含多則客訴，只處理第一則並提醒改用「多筆分群」。',
          ].join('\n');
    return build(
      `你是客服主管，協助分析客訴。${PII_RULE}\n只能提供「可以提供的處理方式」裡的方案，不要承諾其他補償。\n${task}`,
      [
        ['客訴內容', complaints],
        ['可以提供的處理方式', policy || '尚未提供，回覆範本只說明會先確認再回覆。'],
      ],
    );
  },
  limits: [PII_LIMIT, '分類與嚴重度是模型的判斷，涉及金額、安全或法律的客訴請由人確認。'],
};

/* ------------------------------------------------------------- 合規檢核 */

const complianceFields = [
  {
    key: 'docType',
    label: '文件類型',
    kind: 'select',
    default: 'returns',
    options: [
      opt('privacy', '隱私權政策'),
      opt('terms', '購物條款'),
      opt('returns', '退換貨說明'),
      opt('product', '商品頁文案'),
    ],
  },
  {
    key: 'focus',
    label: '檢查重點',
    kind: 'select',
    default: 'all',
    options: [
      opt('all', '全部面向'),
      opt('personal', '個人資料保護'),
      opt('consumer', '消費者權益'),
      opt('advertising', '廣告用語'),
    ],
  },
  {
    key: 'content',
    label: '文件內容',
    kind: 'textarea',
    rows: 8,
    default:
      '商品一經拆封恕不退換。\n本店保留隨時修改條款及終止活動之權利，不另行通知。\n我們會蒐集您的姓名、電話與地址，並可能用於行銷用途。\n本產品能有效改善過敏體質，效果保證。',
    wide: true,
  },
] as const satisfies readonly FieldSpec[];

export const complianceCheck: AiToolSpec = {
  id: 'compliance-check',
  fields: complianceFields,
  prompt(values) {
    const content = required(values, complianceFields, 'content');
    const docType = optionLabel(complianceFields, 'docType', readText(values, 'docType'));
    const focus = optionLabel(complianceFields, 'focus', readText(values, 'focus'));
    return build(
      `你協助台灣電商店家做上架前的文字檢查，對象是${docType}，檢查重點是${focus}。\n${LEGAL_RULE}\n逐條列出有疑慮的句子，每條寫：原文、疑慮原因、風險程度（高／中／低）、可能相關的法規名稱（消費者保護法、個人資料保護法、公平交易法等，需查證）、修正句草稿。\n再列出這類文件常見但原文缺少的項目，標成待補。最後給一份查證清單。`,
      [['文件內容', content]],
    );
  },
  limits: [
    '結果只是檢查清單，法條內容與罰則請以全國法規資料庫的現行條文為準。',
    '不會抓取網址，也看不到頁面上的圖片與版面。',
  ],
};

/* ------------------------------------------------------------- 危機 SOP */

const crisisFields = [
  {
    key: 'type',
    label: '危機類型',
    kind: 'select',
    default: 'delay',
    options: [
      opt('negative', '負評擴散'),
      opt('delay', '爆單出貨延遲'),
      opt('logistics', '物流異常'),
      opt('stockout', '商品斷貨'),
      opt('quality', '商品瑕疵或疑慮'),
    ],
  },
  {
    key: 'severity',
    label: '嚴重程度',
    kind: 'select',
    default: 'mid',
    options: [opt('low', '輕微'), opt('mid', '中等'), opt('high', '嚴重')],
  },
  {
    key: 'facts',
    label: '目前掌握的事實',
    kind: 'textarea',
    rows: 4,
    default: '檔期活動訂單比平常多三倍，約 400 筆訂單超過承諾出貨日。\n倉庫預計三天內補完出貨。',
    hint: '只寫已確認的事實，聲明草稿不會超出這些內容。',
    wide: true,
  },
  { key: 'team', label: '團隊角色', kind: 'text', default: '客服、倉儲、行銷、老闆' },
] as const satisfies readonly FieldSpec[];

export const crisisSop: AiToolSpec = {
  id: 'crisis-sop',
  fields: crisisFields,
  prompt(values) {
    const facts = required(values, crisisFields, 'facts');
    const type = optionLabel(crisisFields, 'type', readText(values, 'type'));
    const severity = optionLabel(crisisFields, 'severity', readText(values, 'severity'));
    const team = readText(values, 'team');
    return build(
      '你協助電商店家做危機處理 SOP 卡。依序輸出：\n1. 前 30 分鐘要做的 3 件事。\n2. 對外聲明草稿：社群公開版（150 字內）和私訊版（100 字內）。聲明只能寫已確認的事實，不推測原因、不指責他人、不承諾沒有確認過的補償，缺的資訊用「〔待補：…〕」。\n3. 內部分工表（角色、任務、完成時間），角色只用使用者提供的團隊角色。\n4. 48 小時內的修復時間表。\n5. 事後預防建議 3 條。',
      [
        ['危機類型', type],
        ['嚴重程度', severity],
        ['目前掌握的事實', facts],
        ['團隊角色', team],
      ],
    );
  },
  limits: ['對外聲明發出前，請由負責人確認事實與補償方案。'],
};

/* ---------------------------------------------------------- 客服知識庫 */

const knowledgeFields = [
  {
    key: 'questions',
    label: '常見問題',
    kind: 'textarea',
    rows: 6,
    default:
      '多久會出貨？\n可以更改收件地址嗎？\n商品有瑕疵怎麼辦？\n可以用貨到付款嗎？\n發票什麼時候會寄？',
    hint: '一行一題。',
    wide: true,
  },
  {
    key: 'rules',
    label: '店家規則',
    kind: 'textarea',
    rows: 4,
    default:
      '下單後 2 個工作天內出貨\n出貨前可改地址，出貨後不能改\n收到商品 7 天內可申請換貨\n不提供貨到付款',
    hint: '答案只會依這裡寫的規則，沒寫的會標待補。',
    wide: true,
  },
  { key: 'industry', label: '產業', kind: 'text', default: '生活選物' },
  toneField,
] as const satisfies readonly FieldSpec[];

export const csKnowledgeBase: AiToolSpec = {
  id: 'cs-knowledge-base',
  fields: knowledgeFields,
  prompt(values) {
    const questions = required(values, knowledgeFields, 'questions');
    const rules = required(values, knowledgeFields, 'rules');
    const tone = optionLabel(knowledgeFields, 'tone', readText(values, 'tone'));
    return build(
      `你協助客服團隊建立知識庫，語氣${tone}。\n每題回答只能依「店家規則」，規則沒寫的細節用「〔待補：…〕」。\n輸出：\n1. 把問題分類（訂單物流、退換貨、付款、商品、會員帳戶、優惠）。\n2. 每題寫「標準版」（80 字內）和「簡潔版」（30 字內），並標出是否需要轉人工。\n3. 顧客情緒升溫時的回覆結構（三步驟）和一個範例。\n4. 轉人工的判斷規則。\n5. 新人上手前要先熟悉的清單。`,
      [
        ['產業', readText(values, 'industry')],
        ['常見問題', questions],
        ['店家規則', rules],
      ],
    );
  },
  limits: ['知識庫上線前請逐題核對，確認答案和現行規則一致。'],
};

/* ------------------------------------------------------------- 客服 SOP */

const sopFields = [
  {
    key: 'scenario',
    label: '客服情境',
    kind: 'textarea',
    rows: 4,
    default: '顧客收到商品後發現少一個配件，已在社群留言表示不滿，要求補寄並賠償。',
    wide: true,
  },
  {
    key: 'kind',
    label: '情境類型',
    kind: 'select',
    default: 'complaint',
    options: [opt('complaint', '客訴'), opt('return', '退貨'), opt('vip', 'VIP 關懷')],
  },
  {
    key: 'compensation',
    label: '可以提供的補償',
    kind: 'textarea',
    rows: 3,
    default: '補寄缺少的配件\n下次訂單 9 折券\n主管可核准最高 200 元購物金',
    hint: '補償分級只會用這裡的項目。',
  },
] as const satisfies readonly FieldSpec[];

export const csSop: AiToolSpec = {
  id: 'cs-sop',
  fields: sopFields,
  prompt(values) {
    const scenario = required(values, sopFields, 'scenario');
    const kind = optionLabel(sopFields, 'kind', readText(values, 'kind'));
    const compensation = readText(values, 'compensation');
    return build(
      `你協助電商客服主管寫標準作業流程。${PII_RULE}\n依序輸出：情境分析（嚴重度與風險）、首次回應話術、跟進流程（含時限）、補償分級（輕、中、重三級，只能用提供的補償項目，沒有的寫「〔待補：…〕」）、升級條件、結案方式、新人訓練要點、常見錯誤。`,
      [
        ['情境類型', kind],
        ['客服情境', scenario],
        ['可以提供的補償', compensation || '尚未提供'],
      ],
    );
  },
  limits: [PII_LIMIT, 'SOP 是草稿，補償金額與權限請依公司規定調整。'],
};

/* ---------------------------------------------------------- 客服演練 */

const roleplayFields = [
  {
    key: 'persona',
    label: '顧客類型',
    kind: 'select',
    default: 'bargain',
    options: [
      opt('bargain', '一直要求折扣'),
      opt('threat', '威脅給負評'),
      opt('loop', '反覆要求退貨'),
      opt('seen', '已讀後一直催'),
      opt('why', '追問不停'),
    ],
  },
  { key: 'product', label: '商品情境', kind: 'text', default: '兩千元的保溫杯，顧客要求再打 7 折' },
  {
    key: 'policy',
    label: '客服可以提供的處理方式',
    kind: 'textarea',
    rows: 3,
    default: '會員可折 100 元\n滿千元免運\n不接受議價超過 5%',
    wide: true,
  },
  {
    key: 'agent',
    label: '客服回應示範',
    kind: 'select',
    default: 'model',
    options: [opt('model', '示範較好的回應'), opt('pitfall', '示範常見錯誤做對照')],
  },
  {
    key: 'rounds',
    label: '對話回合',
    kind: 'select',
    default: '4',
    options: ['3', '4', '5', '6'].map((n) => opt(n, `${n} 回合`)),
  },
] as const satisfies readonly FieldSpec[];

export const customerRoleplay: AiToolSpec = {
  id: 'customer-roleplay',
  fields: roleplayFields,
  prompt(values) {
    const product = required(values, roleplayFields, 'product');
    const persona = optionLabel(roleplayFields, 'persona', readText(values, 'persona'));
    const rounds = readText(values, 'rounds') || '4';
    const agent = readText(values, 'agent') === 'pitfall';
    return build(
      `你是客服訓練教練。這個工具一次輸出一段完整的模擬對話和講評，不是即時互動。\n先寫「模擬對話」：顧客與客服輪流${rounds}回合，格式為「顧客：」「客服：」。顧客類型是「${persona}」，態度要真實但不辱罵。客服回應${agent ? '刻意帶入兩到三個常見錯誤（例如急著辯解、承諾做不到的事），讓學員對照' : '要有同理心且只用「客服可以提供的處理方式」，不承諾清單以外的事'}。\n再寫「講評」：同理心、表達清楚度、解決方案三項各給 1 到 10 分並寫理由，列出做得好與可改進的地方，最後給三句可直接使用的建議話術。`,
      [
        ['商品情境', product],
        ['客服可以提供的處理方式', readText(values, 'policy') || '尚未提供，客服不給任何補償'],
      ],
    );
  },
  limits: ['對話是模型模擬的範例，不會根據你的回覆即時回應；評分只供練習參考。'],
};

/* --------------------------------------------------------- FAQ 萃取 */

const faqFields = [
  {
    key: 'records',
    label: '客服紀錄',
    kind: 'textarea',
    rows: 8,
    default:
      '顧客：請問什麼時候會出貨？ 客服：下單後兩個工作天內出貨。\n顧客：可以換尺寸嗎？ 客服：收到 7 天內且未穿著可換。\n顧客：怎麼查物流？ 客服：出貨後會寄簡訊，裡面有查詢連結。\n顧客：什麼時候出貨？ 客服：目前大約兩個工作天。',
    wide: true,
  },
  {
    key: 'count',
    label: '最多列出題數',
    kind: 'select',
    default: '20',
    options: ['10', '20', '30'].map((n) => opt(n, `${n} 題`)),
  },
] as const satisfies readonly FieldSpec[];

export const faqExtractor: AiToolSpec = {
  id: 'faq-extractor',
  fields: faqFields,
  prompt(values) {
    const records = required(values, faqFields, 'records');
    const count = readText(values, 'count') || '20';
    return build(
      `你從客服紀錄整理常見問題。${PII_RULE}\n最多列出 ${count} 題，用表格輸出：問題、分類、出現次數（依紀錄中相似問題的數量，不確定寫「約」）、建議答案、是否適合自動回覆（是／否／需人工確認）。答案只能根據紀錄中客服實際說過的內容，紀錄沒提到的寫「〔待補：…〕」。最後列出 3 點給團隊的訓練重點。`,
      [['客服紀錄', records]],
    );
  },
  limits: [PII_LIMIT, '次數是模型估計的，需要精確統計請用試算表另外核對。'],
};

/* ------------------------------------------------------------ 存證信函 */

const letterFields = [
  {
    key: 'story',
    label: '事情經過',
    kind: 'textarea',
    rows: 6,
    default:
      '我在 2026 年 11 月 3 日向對方購買訂製櫃體，已付訂金 12,000 元。對方承諾 12 月 1 日交貨，截至今日仍未交貨，我多次以訊息詢問，只回覆「再等等」。',
    hint: '只寫事實與日期，不要放姓名與地址。',
    wide: true,
  },
  {
    key: 'demand',
    label: '希望對方做什麼',
    kind: 'textarea',
    rows: 2,
    default: '在期限內交貨，或退還已付訂金',
  },
  {
    key: 'days',
    label: '回覆期限',
    kind: 'select',
    default: '7',
    options: ['3', '5', '7', '10', '14'].map((n) => opt(n, `${n} 天`)),
  },
  {
    key: 'tone',
    label: '語氣',
    kind: 'select',
    default: 'gentle',
    options: [opt('gentle', '平和提醒'), opt('formal', '正式催告'), opt('final', '最後通知')],
  },
  {
    key: 'sender',
    label: '寄件人身分',
    kind: 'select',
    default: 'person',
    options: [opt('person', '個人'), opt('company', '公司或商號')],
  },
] as const satisfies readonly FieldSpec[];

export const legalLetter: AiToolSpec = {
  id: 'legal-letter',
  fields: letterFields,
  prompt(values) {
    const story = required(values, letterFields, 'story');
    const demand = required(values, letterFields, 'demand');
    const tone = optionLabel(letterFields, 'tone', readText(values, 'tone'));
    const sender = optionLabel(letterFields, 'sender', readText(values, 'sender'));
    const days = readText(values, 'days');
    return build(
      `你協助使用者把口語事情經過整理成存證信函草稿。\n${LEGAL_RULE}\n草稿格式：主旨、說明（分點寫事實與日期，不加推測與情緒字眼）、請求事項、回覆期限。語氣是「${tone}」。姓名、地址、日期一律用「〔待補：…〕」。不要寫恐嚇性字眼，不要寫自己不確定的法律主張，需要引用法律依據的地方寫「〔待補：由律師確認〕」。\n最後列出寄出前還需補齊的資料清單，並提醒存證信函有郵局規定的格式與份數，請向郵局確認。`,
      [
        ['寄件人身分', sender],
        ['事情經過', story],
        ['希望對方做什麼', demand],
        ['回覆期限', `${days} 天`],
      ],
    );
  },
  limits: [
    '姓名與地址不要填進來，草稿會留待補欄位，請在自己的文件裡補上。',
    '這只是草稿，不是法律意見；金額較大或有爭議時，請先諮詢律師。',
  ],
};

/* ---------------------------------------------------- LINE 自動回覆樹 */

const treeFields = [
  { key: 'brand', label: '品牌與產業', kind: 'text', default: '小日子選物，生活雜貨電商' },
  {
    key: 'questions',
    label: '常見問題',
    kind: 'textarea',
    rows: 5,
    default: '訂單出貨進度\n退換貨流程\n商品尺寸與規格\n優惠活動\n發票問題',
    hint: '一行一題。',
    wide: true,
  },
  {
    key: 'depth',
    label: '層數',
    kind: 'select',
    default: '3',
    options: ['3', '4', '5'].map((n) => opt(n, `${n} 層`)),
  },
  { key: 'hours', label: '真人客服時間', kind: 'text', default: '週一至週五 10:00 到 18:00' },
] as const satisfies readonly FieldSpec[];

export const lineAutoReplyTree: AiToolSpec = {
  id: 'line-auto-reply-tree',
  fields: treeFields,
  prompt(values) {
    const brand = required(values, treeFields, 'brand');
    const questions = required(values, treeFields, 'questions');
    const depth = readText(values, 'depth') || '3';
    return build(
      `你協助規劃 LINE 官方帳號的自動回覆樹，共 ${depth} 層。\n輸出：\n1. 樹狀結構：用縮排列出「關鍵字或按鈕 → 回覆文案（每則 60 字內）→ 下一層選項（快速回覆按鈕名稱 20 字內）」。\n2. 每個節點的跳轉條件。\n3. 需要轉真人的情境與轉接話術，並說明真人客服時間之外怎麼回覆。\n4. 後台設定對照表：項目、設定內容。後台欄位名稱可能隨版本變動，請提醒使用者以現行介面為準。\n文案只能寫使用者提供的資訊，沒有的資訊用「〔待補：…〕」。`,
      [
        ['品牌與產業', brand],
        ['常見問題', questions],
        ['真人客服時間', readText(values, 'hours')],
      ],
    );
  },
  limits: ['回覆內容上線前請逐則測試，LINE 後台的設定名稱與限制以現行版本為準。'],
};

/* ------------------------------------------------------ 購買異議話術 */

const objectionFields = [
  { key: 'product', label: '商品', kind: 'text', default: '手沖咖啡組，定價 1,980 元' },
  {
    key: 'objections',
    label: '顧客常見異議',
    kind: 'textarea',
    rows: 4,
    default: '太貴了\n怕買到假貨\n運費太高\n我再想想',
    hint: '一行一個。',
    wide: true,
  },
  {
    key: 'values',
    label: '商品的真實賣點',
    kind: 'textarea',
    rows: 3,
    default: '台灣烘焙、當週現烘\n附原廠保固一年\n滿 1,500 元免運',
    wide: true,
  },
  {
    key: 'deadline',
    label: '真實的限時條件',
    kind: 'text',
    default: '',
    hint: '沒有就留白，話術不會捏造限量或倒數。',
  },
] as const satisfies readonly FieldSpec[];

export const objectionHandler: AiToolSpec = {
  id: 'objection-handler',
  fields: objectionFields,
  prompt(values) {
    const product = required(values, objectionFields, 'product');
    const objections = required(values, objectionFields, 'objections');
    return build(
      '你協助店家準備購買異議的回覆話術。每個異議寫三種回法：同理型、價值型、時機型。每種回法各給「LINE 對話版」（60 字內）和「公開留言版」（40 字內）。\n只能使用「商品的真實賣點」和「真實的限時條件」；沒有限時條件時，時機型改寫成提醒顧客何時做決定都可以，不要捏造限量、倒數或「最後一件」。不要貶低其他品牌，不要承諾賣點以外的效果。',
      [
        ['商品', product],
        ['顧客常見異議', objections],
        ['商品的真實賣點', readText(values, 'values')],
        ['真實的限時條件', readText(values, 'deadline')],
      ],
    );
  },
  limits: ['話術要符合你店裡的實際做法，特別是保固與退換貨說法。'],
};

/* ---------------------------------------------------------- 催繳訊息 */

const paymentFields = [
  { key: 'shop', label: '店名', kind: 'text', default: '小日子選物' },
  { key: 'product', label: '商品', kind: 'text', default: '手沖咖啡組 x 1' },
  { key: 'amount', label: '應付金額', kind: 'text', default: 'NT$1,980' },
  {
    key: 'method',
    label: '付款方式',
    kind: 'select',
    default: 'atm',
    options: [opt('atm', 'ATM 轉帳'), opt('cvs', '超商代碼繳費'), opt('other', '其他')],
  },
  {
    key: 'hold',
    label: '訂單保留時間',
    kind: 'select',
    default: '24',
    options: ['12', '24', '48', '72'].map((n) => opt(n, `${n} 小時`)),
  },
] as const satisfies readonly FieldSpec[];

/** Hours after ordering at which each of the three reminders goes out. */
export function reminderSchedule(holdHours: number): [number, number, number] {
  const first = Math.max(1, Math.round(holdHours * 0.25));
  const second = Math.max(first + 1, Math.round(holdHours * 0.75));
  const last = Math.max(second + 1, holdHours - 2);
  return [first, second, last];
}

export const paymentReminder: AiToolSpec = {
  id: 'payment-reminder',
  fields: paymentFields,
  prompt(values) {
    const product = required(values, paymentFields, 'product');
    const amount = required(values, paymentFields, 'amount');
    const hold = Number(readText(values, 'hold')) || 24;
    const [a, b, c] = reminderSchedule(hold);
    const method = optionLabel(paymentFields, 'method', readText(values, 'method'));
    return build(
      `你替店家撰寫未付款訂單的催繳訊息，共三則，力度由輕到重：友善提醒、保留期限提醒、最後保留通知。每則都寫 LINE 版（80 字內）和 Email 版（主旨加 150 字內內文）。\n不要威脅或製造恐慌，只說明訂單保留到何時、怎麼付款。付款帳號、繳費代碼、連結一律用「〔待補：…〕」。\n每則標明建議發送時間：友善提醒在下單後第 ${a} 小時，保留期限提醒在第 ${b} 小時，最後保留通知在第 ${c} 小時。`,
      [
        ['店名', readText(values, 'shop')],
        ['商品', product],
        ['應付金額', amount],
        ['付款方式', method],
        ['訂單保留時間', `${hold} 小時`],
      ],
    );
  },
  limits: ['發送前確認訂單仍未付款，避免提醒已付款的顧客。'],
};

/* ---------------------------------------------------------- 售後關懷信 */

const afterFields = [
  { key: 'product', label: '商品類型', kind: 'text', default: '手沖咖啡濾杯與咖啡豆' },
  { key: 'brand', label: '品牌名稱', kind: 'text', default: '小日子選物' },
  {
    key: 'usage',
    label: '使用與保養重點',
    kind: 'textarea',
    rows: 3,
    default: '咖啡豆開封後兩週內喝完\n濾杯用完以清水沖洗，不用洗碗機',
    wide: true,
  },
  { key: 'cycle', label: '回購週期', kind: 'text', default: '咖啡豆約 3 到 4 週用完' },
  toneField,
] as const satisfies readonly FieldSpec[];

export const postPurchase: AiToolSpec = {
  id: 'post-purchase',
  fields: afterFields,
  prompt(values) {
    const product = required(values, afterFields, 'product');
    const tone = optionLabel(afterFields, 'tone', readText(values, 'tone'));
    return build(
      `你替店家撰寫售後關懷信件，語氣${tone}。共五封：訂單確認、出貨通知、到貨關懷、使用教學、回購引導。每封寫主旨與 120 字內內文，再附 60 字內的 LINE 版。\n訂單編號、物流單號、查詢連結、優惠代碼一律用「〔待補：…〕」。回購引導只能依回購週期推算時機，不要編造折扣或限時優惠。`,
      [
        ['品牌名稱', readText(values, 'brand')],
        ['商品類型', product],
        ['使用與保養重點', readText(values, 'usage')],
        ['回購週期', readText(values, 'cycle')],
      ],
    );
  },
  limits: ['寄出前確認每封信的資訊與店裡的實際流程一致。'],
};

/* ------------------------------------------------------ 購後使用障礙 */

const frictionFields = [
  {
    key: 'feedback',
    label: '顧客回饋',
    kind: 'textarea',
    rows: 7,
    default:
      '不知道該選 M 還是 L，量了好幾次\n盒子很難拆，不知道從哪裡打開\n濾杯放上去一直晃，是不是壞了\n第一次沖不知道水溫要多少\n濾杯用一週就發霉，該怎麼保養',
    hint: '客服紀錄、退貨原因、評價都可以，一行一筆。',
    wide: true,
  },
  {
    key: 'product',
    label: '商品資訊',
    kind: 'textarea',
    rows: 2,
    default: '手沖咖啡濾杯，陶瓷材質',
  },
] as const satisfies readonly FieldSpec[];

export const postPurchaseFriction: AiToolSpec = {
  id: 'post-purchase-friction',
  fields: frictionFields,
  prompt(values) {
    const feedback = required(values, frictionFields, 'feedback');
    return build(
      `你分析顧客在購買後卡在哪個步驟。${PII_RULE}\n步驟分為：選尺寸或規格、開箱、安裝或組裝、第一次使用、保養。\n輸出：\n1. 表格：步驟、提到的筆數、一句顧客原話。\n2. 「可能是商品本身問題」的項目，單獨標出，不替它們寫說明文字。\n3. 針對操作類障礙，寫說明卡文字、出貨後的 LINE 教學訊息（80 字內）和簡訊（70 字內）、商品頁補充段落。\n說明內容只能依「商品資訊」，沒有的規格用「〔待補：…〕」。`,
      [
        ['商品資訊', readText(values, 'product')],
        ['顧客回饋', feedback],
      ],
    );
  },
  limits: [PII_LIMIT, '筆數由模型歸納，可能與實際不同。'],
};

/* ------------------------------------------------------------- 退貨分析 */

const returnFields = [
  {
    key: 'records',
    label: '退貨原因',
    kind: 'textarea',
    rows: 7,
    default:
      '穿起來太小\n顏色跟照片差很多\n外箱壓壞，裡面的杯子破了\n收到的是別款\n尺寸不合\n用了兩天就壞\n不喜歡',
    hint: '一行一筆。',
    wide: true,
  },
  { key: 'category', label: '商品品類', kind: 'text', default: '生活雜貨與服飾' },
] as const satisfies readonly FieldSpec[];

export const returnAnalyzer: AiToolSpec = {
  id: 'return-analyzer',
  fields: returnFields,
  prompt(values) {
    const records = required(values, returnFields, 'records');
    return build(
      `你分析電商退貨原因。${PII_RULE}\n每筆歸入：尺寸不合、商品品質、與商品頁不符、物流損壞、出貨錯誤、個人因素、其他。\n輸出：\n1. 表格：類別、筆數、占比（以列出的筆數計算）。\n2. 各類別最可能的根因與該修正的環節（商品頁、倉儲、包裝、品管等）。\n3. 改善優先序，依筆數與修正難易度排序並簡述理由。\n不要編造業界平均或基準數字。`,
      [
        ['商品品類', readText(values, 'category')],
        ['退貨原因', records],
      ],
    );
  },
  limits: [PII_LIMIT, '筆數由模型歸類，資料超過幾十筆時請另外用試算表核對。'],
};

/* ------------------------------------------------------- 退換貨政策 */

const policyFields = [
  { key: 'shop', label: '店名', kind: 'text', default: '小日子選物' },
  { key: 'category', label: '商品類別', kind: 'text', default: '生活雜貨、食品' },
  {
    key: 'channel',
    label: '銷售平台',
    kind: 'select',
    default: 'own',
    options: [
      opt('own', '自有官網'),
      opt('marketplace', '購物平台賣場'),
      opt('both', '官網與平台並行'),
    ],
  },
  {
    key: 'rules',
    label: '店家實際做法',
    kind: 'textarea',
    rows: 4,
    default:
      '收到商品後 7 天內可申請退換貨\n商品需保持全新未使用\n退貨運費瑕疵由我們負擔，其他由顧客負擔\n退款在收到退貨後 7 個工作天內處理',
    hint: '政策全文只會寫這裡的做法。',
    wide: true,
  },
  {
    key: 'special',
    label: '特殊商品',
    kind: 'textarea',
    rows: 2,
    default: '食品拆封後不退換\n客製商品不退換',
    hint: '可以不填。',
  },
] as const satisfies readonly FieldSpec[];

export const returnPolicy: AiToolSpec = {
  id: 'return-policy',
  fields: policyFields,
  prompt(values) {
    const rules = required(values, policyFields, 'rules');
    const channel = optionLabel(policyFields, 'channel', readText(values, 'channel'));
    return build(
      `你協助店家起草退換貨政策頁。\n${LEGAL_RULE}\n輸出：政策全文草稿（申請方式、期限、商品狀態、運費、退款流程、例外商品）、客服快速回覆 3 則、發布前查證清單。\n政策內容只依「店家實際做法」，不要自行增加或縮短期限。通訊交易的解除權、例外情形等法定內容寫成「〔待補：依消費者保護法及主管機關公告查證〕」，並提醒例外商品需在下單前明確告知消費者。購物平台有自己的規則時，提醒以平台規則為準。`,
      [
        ['店名', readText(values, 'shop')],
        ['商品類別', readText(values, 'category')],
        ['銷售平台', channel],
        ['店家實際做法', rules],
        ['特殊商品', readText(values, 'special')],
      ],
    );
  },
  limits: [
    '政策內容必須和實際做法一致，也要核對消費者保護法的最新規定。',
    '這只是草稿，不是法律意見。',
  ],
};

/* ----------------------------------------------------------- 差評預警 */

const alertFields = [
  {
    key: 'reviews',
    label: '近期評價',
    kind: 'textarea',
    rows: 7,
    default:
      '5｜包裝很好，出貨很快\n4｜品質不錯，但顏色比照片深\n2｜等了八天才收到，客服不回\n1｜收到時已經破損，聯絡客服沒有處理\n2｜等很久，包裝也被壓壞\n5｜喜歡，會再買',
    hint: '一行一則，格式「星等｜內容」，星等可以省略。',
    wide: true,
  },
  { key: 'platform', label: '平台', kind: 'text', default: '自有官網' },
] as const satisfies readonly FieldSpec[];

export const reviewAlert: AiToolSpec = {
  id: 'review-alert',
  fields: alertFields,
  prompt(values) {
    const reviews = required(values, alertFields, 'reviews');
    return build(
      `你分析近期買家評價，找出需要預警的問題。${PII_RULE}\n輸出：\n1. 整體情緒：依列出的順序描述正負面比例，沒有日期就不要說「近期上升」之類的趨勢。\n2. 問題分類表：商品品質、物流包裝、客服服務、價格、其他，附筆數。\n3. 預警等級：紅（1 到 2 星占三成以上，或同一問題出現三筆以上，或有安全疑慮）、黃（同一問題出現兩筆，或 1 到 2 星占兩成以上）、綠（其他），並說明判定依據。\n4. 建議的應對策略 3 條。\n5. 針對最常見問題的一則公開回覆範本，不寫買家個資。`,
      [
        ['平台', readText(values, 'platform')],
        ['近期評價', reviews],
      ],
    );
  },
  limits: [PII_LIMIT, '評價筆數少時，等級只能當參考。'],
};

/* ------------------------------------------------------- 評論索取 SOP */

const requestFields = [
  { key: 'category', label: '商品品類', kind: 'text', default: '保養品' },
  { key: 'price', label: '客單價', kind: 'text', default: '約 800 元' },
  {
    key: 'timing',
    label: '評價時機',
    kind: 'select',
    default: 'wait',
    options: [opt('now', '到貨後就能評'), opt('wait', '需使用一段時間')],
  },
  { key: 'usage', label: '使用週期', kind: 'text', default: '約 14 天' },
  {
    key: 'goal',
    label: '邀評重點',
    kind: 'select',
    default: 'photo',
    options: [
      opt('count', '增加評價數'),
      opt('photo', '請買家附照片'),
      opt('feedback', '蒐集改善意見'),
    ],
  },
] as const satisfies readonly FieldSpec[];

export const reviewRequestDesigner: AiToolSpec = {
  id: 'review-request-designer',
  fields: requestFields,
  prompt(values) {
    const category = required(values, requestFields, 'category');
    const timing = optionLabel(requestFields, 'timing', readText(values, 'timing'));
    const goal = optionLabel(requestFields, 'goal', readText(values, 'goal'));
    return build(
      `你協助店家設計請買家留評價的流程。輸出：\n1. 建議邀請時機（以到貨日為基準的第幾天），並說明理由。\n2. 三個管道的話術：Email（主旨加 100 字內）、LINE（60 字內）、簡訊（70 字內）。\n3. 二次提醒的時機與話術。\n4. 印在卡片上的 QR 線下版文字。\n不要要求買家給好評或五星，不要用折扣、贈品交換好評；若提到回饋，只能是「不論評價內容都有的感謝」。不要估算回收率。連結一律用「〔待補：評價頁連結〕」。`,
      [
        ['商品品類', category],
        ['客單價', readText(values, 'price')],
        ['評價時機', timing],
        ['使用週期', readText(values, 'usage')],
        ['邀評重點', goal],
      ],
    );
  },
  limits: ['各購物平台對邀評話術有自己的規定，送出前請先確認。'],
};

/* --------------------------------------------------------- 訂閱挽留 */

const saveFields = [
  { key: 'product', label: '訂閱商品', kind: 'text', default: '每月咖啡豆訂閱' },
  { key: 'fee', label: '月費', kind: 'text', default: 'NT$680' },
  { key: 'churn', label: '目前每月流失率', kind: 'text', default: '8%' },
  {
    key: 'offers',
    label: '可以提供的挽留方案',
    kind: 'textarea',
    rows: 4,
    default: '暫停一個月\n改為雙月配送\n下一期折 100 元\n降級為半磅方案',
    hint: '挽留話術只會用這裡的方案。',
    wide: true,
  },
] as const satisfies readonly FieldSpec[];

export const subscriptionSaveFlow: AiToolSpec = {
  id: 'subscription-save-flow',
  fields: saveFields,
  prompt(values) {
    const product = required(values, saveFields, 'product');
    const offers = required(values, saveFields, 'offers');
    return build(
      '你協助訂閱制店家設計取消挽留流程。輸出：\n1. 5 到 7 個常見取消原因分支，每個寫：顧客可能的說法、對應的挽留方案（只能用提供的方案）、挽留話術（60 字內）、顧客仍想取消時的處理。\n2. 暫停訂閱的設定建議。\n3. 取消後第 30、60、90 天的喚回計畫與訊息重點。\n4. 要追蹤的指標。\n5. P0、P1、P2 優先行動。\n不要預測挽留率，不要用難以取消或罪惡感話術，要讓顧客能順利取消。',
      [
        ['訂閱商品', product],
        ['月費', readText(values, 'fee')],
        ['目前每月流失率', readText(values, 'churn')],
        ['可以提供的挽留方案', offers],
      ],
    );
  },
  limits: ['挽留方案的成本與可行性請自己評估，工具不會試算。'],
};

/* ----------------------------------------------------------- 滿意度問卷 */

const surveyFields = [
  { key: 'product', label: '商品或服務', kind: 'text', default: '手沖咖啡組' },
  {
    key: 'goal',
    label: '調查目的',
    kind: 'select',
    default: 'delivery',
    options: [
      opt('delivery', '到貨後的整體滿意度'),
      opt('support', '客服處理後的滿意度'),
      opt('loyalty', '回購與推薦意願'),
    ],
  },
  {
    key: 'count',
    label: '題數',
    kind: 'select',
    default: '10',
    options: ['8', '10', '12'].map((n) => opt(n, `${n} 題`)),
  },
  {
    key: 'channel',
    label: '問卷工具',
    kind: 'select',
    default: 'form',
    options: [opt('form', 'Google 表單'), opt('line', 'LINE 訊息'), opt('email', 'Email')],
  },
] as const satisfies readonly FieldSpec[];

export const surveyBuilder: AiToolSpec = {
  id: 'survey-builder',
  fields: surveyFields,
  prompt(values) {
    const product = required(values, surveyFields, 'product');
    const goal = optionLabel(surveyFields, 'goal', readText(values, 'goal'));
    const channel = optionLabel(surveyFields, 'channel', readText(values, 'channel'));
    const count = readText(values, 'count') || '10';
    return build(
      `你協助店家設計顧客滿意度問卷，共 ${count} 題，會貼到${channel}。\n輸出：問卷說明與感謝語、題目清單（每題標明題型：單選、量表、複選或開放題，並列出選項）、低分或負面回答之後的追蹤建議。題目要涵蓋推薦意願（0 到 10 分）、整體滿意度（1 到 5 分）、使用或購買過程的費力程度（1 到 7 分），其餘題目依目的設計。\n題目不要引導作答，不要問與目的無關的個人資料；需要聯絡方式時寫成「選填，僅用於後續聯絡」。`,
      [
        ['商品或服務', product],
        ['調查目的', goal],
      ],
    );
  },
  limits: ['量表題的分數說明要在問卷裡寫清楚，同一份問卷不要中途改變方向。'],
};

export const tools: readonly AiToolSpec[] = [
  complaintTriage,
  complianceCheck,
  crisisSop,
  csKnowledgeBase,
  csSop,
  customerRoleplay,
  faqExtractor,
  legalLetter,
  lineAutoReplyTree,
  objectionHandler,
  paymentReminder,
  postPurchase,
  postPurchaseFriction,
  returnAnalyzer,
  returnPolicy,
  reviewAlert,
  reviewRequestDesigner,
  subscriptionSaveFlow,
  surveyBuilder,
];
