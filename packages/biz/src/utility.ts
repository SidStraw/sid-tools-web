import {
  formatNumber,
  InputError,
  readNumber,
  readText,
  readToggle,
  type FieldSpec,
  type ResultTable,
  type ToolSpec,
} from './format';
import {
  checkId,
  checkTaxId,
  detectIdKind,
  generateTaxIds,
  idKinds,
  type IdKind,
} from './utility/checksum';
import { aiCrawlers, crawlerPurposes, decideAccess, parseRobots } from './utility/robots';
import {
  buildUtmUrl,
  normalizeUtm,
  parseLandingUrl,
  utmScenarios,
  type UtmScenario,
} from './utility/utm';

export * from './utility/barcode';
export * from './utility/checklist';
export * from './utility/checksum';
export * from './utility/draw';
export * from './utility/metadata';
export * from './utility/og';
export * from './utility/pii';
export * from './utility/prompt';
export * from './utility/robots';
export * from './utility/s2tw';
export * from './utility/schema';
export * from './utility/signature';
export * from './utility/srt';
export * from './utility/utm';
export * from './utility/wifi';

const checked = '2026-12-20';

const lines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line, index) => ({ line: index + 1, value: line.trim() }))
    .filter((l) => l.value);

const robotsFields = [
  {
    key: 'robots',
    label: 'robots.txt 內容',
    kind: 'textarea',
    rows: 12,
    hint: '在瀏覽器開啟「你的網址/robots.txt」，把內容整份貼上。',
    default:
      'User-agent: *\nDisallow: /cart\nDisallow: /checkout\n\nUser-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\n\nUser-agent: Google-Extended\nDisallow: /\n\nSitemap: https://example.com/sitemap.xml',
  },
  {
    key: 'path',
    label: '檢查的路徑',
    kind: 'text',
    default: '/',
    hint: '例如 /products/coffee；留 / 代表首頁。',
    wide: true,
  },
] as const satisfies readonly FieldSpec[];

export const robotsAiCheck: ToolSpec = {
  id: 'robots-ai-check',
  fields: robotsFields,
  compute(values) {
    const text = values.robots ?? '';
    let path = readText(values, 'path') || '/';
    if (/^https?:\/\//i.test(path)) {
      const url = new URL(path);
      path = url.pathname + url.search;
    }
    if (!path.startsWith('/')) throw new InputError('「檢查的路徑」要以 / 開頭。');
    if (new TextEncoder().encode(text).length > 500 * 1024)
      throw new InputError('robots.txt 超過 500 KiB，爬蟲只會讀前 500 KiB。請貼上前段內容。');
    const robots = parseRobots(text);
    const rows = aiCrawlers.map((crawler) => {
      const decision = decideAccess(robots, crawler.token, path);
      const basis = decision.rule
        ? `第 ${decision.rule.line} 行 ${decision.rule.allow ? 'Allow' : 'Disallow'}: ${decision.rule.path}`
        : decision.group
          ? `${decision.group === '*' ? 'User-agent: *' : `User-agent: ${decision.group}`} 沒有符合的規則`
          : '沒有適用的群組';
      return { crawler, decision, basis };
    });
    const ai = rows.filter((r) => r.crawler.purpose !== 'engine');
    const blocked = ai.filter((r) => !r.decision.allowed);
    const blockedOf = (purpose: string) =>
      ai.filter((r) => r.crawler.purpose === purpose && !r.decision.allowed).length;
    const totalOf = (purpose: string) => ai.filter((r) => r.crawler.purpose === purpose).length;
    const notes: string[] = [];
    const training = blockedOf('training');
    const search = blockedOf('search');
    if (training > 0 && search === 0)
      notes.push('你擋了部分訓練用爬蟲，但 AI 搜尋爬蟲都放行，網站仍可能出現在 AI 搜尋結果。');
    if (search > 0)
      notes.push(
        `有 ${search} 隻 AI 搜尋爬蟲被擋，ChatGPT 搜尋、Perplexity 等服務可能不會引用你的頁面。`,
      );
    if (blocked.length === 0) notes.push('所有列出的 AI 爬蟲都能讀取這個路徑。');
    const engines = rows.filter((r) => r.crawler.purpose === 'engine' && !r.decision.allowed);
    if (engines.length)
      notes.push(
        `${engines.map((r) => r.crawler.token).join('、')} 也被擋了，這個路徑不會出現在一般搜尋結果。`,
      );
    if (!robots.groups.length && text.trim())
      notes.push('找不到任何 User-agent 群組，爬蟲會把整份檔案視為沒有限制。');
    if (!robots.sitemaps.length) notes.push('沒有 Sitemap 行，可以加上網站地圖的完整網址。');
    if (robots.invalid.length)
      notes.push(
        `第 ${robots.invalid
          .slice(0, 5)
          .map((l) => l.line)
          .join('、')} 行格式不對，爬蟲會忽略。`,
      );
    const tables: ResultTable[] = [
      {
        caption: `各爬蟲讀取 ${path} 的結果`,
        csv: 'robots-ai-check.csv',
        headers: ['爬蟲', '公司', '用途', '結果', '依據'],
        rows: rows.map((r) => [
          r.crawler.token,
          r.crawler.owner,
          crawlerPurposes[r.crawler.purpose],
          r.decision.allowed ? '放行' : '封鎖',
          r.basis,
        ]),
      },
    ];
    return {
      metrics: [
        {
          label: '被封鎖的 AI 爬蟲',
          value: `${blocked.length} / ${ai.length} 隻`,
          tone: blocked.length === 0 ? 'good' : 'warn',
        },
        { label: '訓練用爬蟲封鎖', value: `${training} / ${totalOf('training')}` },
        { label: 'AI 搜尋爬蟲封鎖', value: `${search} / ${totalOf('search')}` },
        { label: '使用者要求時讀取封鎖', value: `${blockedOf('user')} / ${totalOf('user')}` },
        {
          label: 'Sitemap',
          value: robots.sitemaps.length ? `${robots.sitemaps.length} 個` : '沒有',
        },
      ],
      tables,
      notes,
    };
  },
  limits: [
    '依 RFC 9309 判斷：先找名稱符合的 User-agent 群組，找不到才用 *；同一路徑以最長的規則為準，Allow 和 Disallow 一樣長時放行。',
    'robots.txt 只是請求，不是存取控制；不守規則的爬蟲仍然可以讀取頁面。',
    '使用者要求時讀取的爬蟲（例如 ChatGPT-User），部分業者說明不一定遵守 robots.txt。',
    '這裡不連到你的網站，只分析你貼上的內容；也不檢查頁面在沒有 JavaScript 時的文字量。',
  ],
  sources: [
    {
      label: 'RFC 9309 Robots Exclusion Protocol',
      url: 'https://www.rfc-editor.org/rfc/rfc9309',
      checked,
    },
    { label: 'OpenAI 爬蟲說明', url: 'https://platform.openai.com/docs/bots', checked },
    {
      label: 'Google 爬蟲清單',
      url: 'https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers',
      checked,
    },
  ],
};

const taxCheckFields = [
  {
    key: 'list',
    label: '統一編號',
    kind: 'textarea',
    rows: 8,
    hint: '一行一筆，可以從試算表整欄貼上。',
    default: '22099131\n04595257\n10458574\n12345678',
  },
] as const satisfies readonly FieldSpec[];

export const taxIdCheck: ToolSpec = {
  id: 'tax-id-check',
  fields: taxCheckFields,
  compute(values) {
    const items = lines(values.list ?? '');
    if (!items.length) throw new InputError('請貼上至少一筆統一編號。');
    if (items.length > 2000) throw new InputError('一次最多檢查 2,000 筆。');
    const results = items.map((item) => ({
      ...item,
      result: checkTaxId(item.value.replace(/\s/g, '')),
    }));
    const valid = results.filter((r) => r.result.valid).length;
    const newOnly = results.filter((r) => r.result.valid && r.result.legacy === false).length;
    return {
      metrics: [
        {
          label: '通過檢查',
          value: `${valid} / ${results.length} 筆`,
          tone: valid === results.length ? 'good' : 'bad',
        },
        { label: '沒有通過', value: `${results.length - valid} 筆` },
        { label: '只符合新規則', value: `${newOnly} 筆`, note: '2023 年起核發的號碼可能如此' },
      ],
      tables: [
        {
          caption: '逐筆結果',
          csv: 'tax-id-check.csv',
          headers: ['行', '統一編號', '結果', '說明'],
          rows: results.map((r) => [
            String(r.line),
            r.value,
            r.result.valid ? '通過' : '不通過',
            r.result.reason,
          ]),
        },
      ],
      notes:
        newOnly > 0
          ? [
              '只符合新規則的號碼，在舊系統可能被判定錯誤。請確認你的系統已改成「可被 5 整除」的規則。',
            ]
          : [],
    };
  },
  limits: [
    '統一編號第 1 到 8 碼依序乘以 1、2、1、2、1、2、4、1，把每個乘積的十位數和個位數相加，總和可以被 5 整除就通過。',
    '第 7 碼是 7 時，乘積 28 的位數和 10 可以當成 1 或 0，任一種可被 5 整除就通過。',
    '通過檢查只代表號碼格式合理，不代表公司存在或仍在營業；請到經濟部商工登記公示資料查詢。',
  ],
  sources: [
    {
      label: '財政部營利事業統一編號檢查碼邏輯修正說明',
      url: 'https://www.fia.gov.tw/singlehtml/3?cntId=c4d9cff38c8642ef8872774ee9987283',
      checked,
    },
  ],
};

const taxTestFields = [
  { key: 'count', label: '產生數量', kind: 'integer', default: '10', unit: '筆', min: 1, max: 50 },
  {
    key: 'batch',
    label: '批次編號',
    kind: 'integer',
    default: '1',
    min: 1,
    max: 999999,
    hint: '換一個編號會產生另一組號碼；同一個編號每次結果相同。',
  },
  {
    key: 'legacy',
    label: '只產生舊系統也能通過的號碼',
    kind: 'toggle',
    default: 'true',
    hint: '總和可被 10 整除，新舊規則都通過。',
  },
] as const satisfies readonly FieldSpec[];

export const taxIdTest: ToolSpec = {
  id: 'tax-id-test',
  fields: taxTestFields,
  compute(values) {
    const count = readNumber(values, taxTestFields, 'count');
    const batch = readNumber(values, taxTestFields, 'batch');
    const legacy = readToggle(values, 'legacy');
    const ids = generateTaxIds(count, batch, legacy);
    return {
      metrics: [
        { label: '產生數量', value: `${ids.length} 筆` },
        { label: '第一筆', value: ids[0] ?? '—' },
      ],
      tables: [
        {
          caption: '測試用統一編號',
          csv: 'test-tax-ids.csv',
          headers: ['序號', '統一編號'],
          rows: ids.map((id, i) => [String(i + 1), id]),
        },
      ],
      notes: [
        '這些號碼只符合檢查碼規則，可能剛好是真實公司的統編，只能用在測試環境，不能開立發票或填寫正式文件。',
      ],
    };
  },
  limits: [
    '號碼由批次編號決定的亂數產生，再用檢查碼規則篩選，不會連到任何資料庫。',
    '要檢查既有號碼，請用「統一編號檢查」。',
  ],
};

const idFields = [
  {
    key: 'list',
    label: '號碼',
    kind: 'textarea',
    rows: 10,
    hint: '一行一筆，最多 2,000 筆。',
    default: '/ABC+123\nA123456789\nA800000014\nAB12345678901234\n168\n22099131\n/abc1234',
  },
  {
    key: 'kind',
    label: '號碼種類',
    kind: 'select',
    default: 'auto',
    options: [
      { value: 'auto', label: '自動判斷' },
      ...Object.entries(idKinds).map(([value, label]) => ({ value, label })),
    ],
  },
] as const satisfies readonly FieldSpec[];

export const idNumberCheck: ToolSpec = {
  id: 'id-number-check',
  fields: idFields,
  compute(values) {
    const items = lines(values.list ?? '');
    if (!items.length) throw new InputError('請貼上至少一筆號碼。');
    if (items.length > 2000) throw new InputError('一次最多檢查 2,000 筆。');
    const chosen = readText(values, 'kind');
    const results = items.map((item) => {
      const kind = chosen === 'auto' ? detectIdKind(item.value) : (chosen as IdKind);
      const result = kind
        ? checkId(kind, item.value)
        : { valid: false, reason: '看不出是哪一種號碼，請指定號碼種類。' };
      return { ...item, kind, result };
    });
    const valid = results.filter((r) => r.result.valid).length;
    const byKind = new Map<string, number>();
    for (const r of results) {
      const label = r.kind ? idKinds[r.kind] : '無法判斷';
      byKind.set(label, (byKind.get(label) ?? 0) + 1);
    }
    return {
      metrics: [
        {
          label: '通過檢查',
          value: `${valid} / ${results.length} 筆`,
          tone: valid === results.length ? 'good' : 'bad',
        },
        { label: '沒有通過', value: `${results.length - valid} 筆` },
        ...[...byKind].map(([label, n]) => ({ label, value: formatNumber(n, ' 筆') })),
      ],
      tables: [
        {
          caption: '逐筆結果',
          csv: 'id-number-check.csv',
          headers: ['行', '號碼', '種類', '結果', '說明'],
          rows: results.map((r) => [
            String(r.line),
            r.value,
            r.kind ? idKinds[r.kind] : '—',
            r.result.valid ? '通過' : '不通過',
            r.result.reason,
          ]),
        },
      ],
    };
  },
  limits: [
    '身分證與居留證：第 1 碼英文字母換成兩位數，連同後面的數字依序乘以 1、9、8、7、6、5、4、3、2、1、1，總和可被 10 整除就通過。舊式居留證第 2 碼的字母取代號的個位數。',
    '統一編號依財政部 2023 年起的規則，總和可被 5 整除就通過。',
    '手機條碼是「/」加 7 碼數字、大寫英文或 + - .；自然人憑證條碼是 2 碼大寫英文加 14 碼數字；捐贈碼是 3 到 7 碼數字。這三種沒有檢查碼，只能檢查格式。',
    '通過檢查不代表號碼真實存在或屬於某個人。身分證號是個資，檢查在你的瀏覽器完成，不會上傳。',
  ],
};

const utmFields = [
  {
    key: 'url',
    label: '活動頁網址',
    kind: 'text',
    default: 'https://example.com/products/coffee',
    wide: true,
  },
  {
    key: 'scenario',
    label: '推廣管道',
    kind: 'select',
    default: 'instagram',
    options: Object.entries(utmScenarios).map(([value, s]) => ({ value, label: s.label })),
    hint: '來源和媒介留空時，會帶入這個管道的建議值。',
  },
  { key: 'campaign', label: '活動名稱 utm_campaign', kind: 'text', default: '2026 Xmas Sale' },
  {
    key: 'source',
    label: '來源 utm_source',
    kind: 'text',
    default: '',
    placeholder: '依管道自動帶入',
  },
  {
    key: 'medium',
    label: '媒介 utm_medium',
    kind: 'text',
    default: '',
    placeholder: '依管道自動帶入',
  },
  {
    key: 'content',
    label: '內容 utm_content',
    kind: 'text',
    default: '',
    placeholder: '選填，例如 banner-a',
  },
  { key: 'term', label: '關鍵字 utm_term', kind: 'text', default: '', placeholder: '選填' },
  {
    key: 'kols',
    label: 'KOL 名單',
    kind: 'textarea',
    rows: 4,
    default: '',
    placeholder: '選填，一行一位',
    hint: '每位各產生一條連結，名字會成為 utm_source。',
  },
] as const satisfies readonly FieldSpec[];

export const utmBuilder: ToolSpec = {
  id: 'utm-builder',
  fields: utmFields,
  compute(values) {
    const url = parseLandingUrl(readText(values, 'url'));
    if (!url) throw new InputError('「活動頁網址」要是 http 或 https 開頭的完整網址。');
    const scenario = utmScenarios[(readText(values, 'scenario') || 'instagram') as UtmScenario];
    const campaign = normalizeUtm(readText(values, 'campaign'));
    if (!campaign) throw new InputError('請填寫「活動名稱」，同一檔活動的連結要用同一個名稱。');
    const medium = normalizeUtm(readText(values, 'medium')) || scenario.medium;
    const content = normalizeUtm(readText(values, 'content'));
    const term = normalizeUtm(readText(values, 'term'));
    const kols = lines(values.kols ?? '').map((l) => l.value);
    const source = normalizeUtm(readText(values, 'source')) || scenario.source;
    if (!kols.length && !source)
      throw new InputError('KOL 合作請在「KOL 名單」填名字，或在「來源」填寫一個名稱。');
    const targets = kols.length
      ? kols.map((name) => ({ name, source: normalizeUtm(name) }))
      : [{ name: source, source }];
    const links = targets.map((t) => ({
      ...t,
      url: buildUtmUrl(url.toString(), { source: t.source, medium, campaign, content, term }),
    }));
    const notes: string[] = [];
    const raw = [
      readText(values, 'campaign'),
      readText(values, 'source'),
      readText(values, 'medium'),
    ];
    if (raw.some((v) => v && v !== normalizeUtm(v)))
      notes.push('已把參數改成小寫，空白換成連字號；GA4 會把大小寫不同的值算成不同來源。');
    if (url.searchParams.has('gclid'))
      notes.push('網址已有 gclid。Google Ads 開啟自動標記時，不用再加 UTM。');
    if ([...url.searchParams.keys()].some((k) => k.startsWith('utm_')))
      notes.push('原網址的 UTM 參數已被新的值取代。');
    const duplicate = targets.length !== new Set(targets.map((t) => t.source)).size;
    if (duplicate) notes.push('KOL 名單有重複的名字，產生的連結會一樣，報表上無法分開。');
    return {
      metrics: [
        { label: '產生的連結', value: `${links.length} 條` },
        { label: 'utm_campaign', value: campaign },
        { label: 'utm_medium', value: medium },
        { label: 'utm_source', value: kols.length ? '依 KOL 名單' : source },
      ],
      tables: [
        {
          caption: '追蹤連結',
          csv: 'utm-links.csv',
          headers: ['utm_source', '連結'],
          rows: links.map((l) => [l.source, l.url]),
        },
      ],
      notes,
    };
  },
  limits: [
    '參數值一律轉成小寫，空白換成連字號；中文名字會經過網址編碼，在 GA4 報表會正常顯示。',
    '建議值依 GA4 預設管道分組：社群貼文用 social、付費社群廣告用 paid_social、電子報用 email。',
    '短網址服務會保留 UTM；請先產生完整連結再縮短。',
  ],
  sources: [
    {
      label: 'GA4 預設管道分組',
      url: 'https://support.google.com/analytics/answer/9756891',
      checked,
    },
  ],
};

export const tools: readonly ToolSpec[] = [
  robotsAiCheck,
  taxIdCheck,
  taxIdTest,
  idNumberCheck,
  utmBuilder,
];
