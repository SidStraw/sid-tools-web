import {
  formatNumber,
  formatPercent,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type ToolSpec,
} from '../format';
import { limitRows } from './orders';
import { median, sum } from './stats';
import { cell, mapColumns, parseTable, readCellNumber, readCellRate, splitBlocks } from './table';

const queryNames = ['熱門查詢', '查詢', '搜尋字詞', '關鍵字', 'top queries', 'query', 'queries'];
const pageNames = ['熱門網頁', '網頁', '網址', 'top pages', 'page', 'pages', 'url'];
const clickNames = ['點擊', '點擊次數', 'clicks'];
const impressionNames = ['曝光', '曝光次數', 'impressions'];
const positionNames = ['排名', '平均排名', 'position', 'average position'];

interface SearchRow {
  key: string;
  page: string;
  clicks: number;
  impressions: number;
  position: number;
}

/** Reads a Search Console export keyed by query (or page when there is no query column). */
function readSearchConsole(text: string, name: string) {
  const table = parseTable(text, name);
  const cols = mapColumns(
    table,
    [
      { key: 'query', label: '查詢', names: queryNames, optional: true },
      { key: 'page', label: '網頁', names: pageNames, optional: true },
      { key: 'clicks', label: '點擊', names: clickNames },
      { key: 'impressions', label: '曝光', names: impressionNames },
      { key: 'position', label: '排名', names: positionNames },
    ],
    name,
  );
  if (cols.query < 0 && cols.page < 0)
    throw new InputError(
      `「${name}」找不到「查詢」或「網頁」欄。可接受的欄名：${[...queryNames, ...pageNames].join('、')}。`,
    );
  const rows: SearchRow[] = table.rows.map(({ line, cells }) => ({
    key: cell(cells, cols.query >= 0 ? cols.query : cols.page),
    page: cols.query >= 0 ? cell(cells, cols.page) : '',
    clicks: readCellNumber(cells, cols.clicks, '點擊', line, 0),
    impressions: readCellNumber(cells, cols.impressions, '曝光', line, 0),
    position: readCellNumber(cells, cols.position, '排名', line, 0),
  }));
  return { rows, keyLabel: cols.query >= 0 ? '查詢' : '網頁' };
}

/** Sums duplicate keys; position is averaged weighted by impressions. */
function mergeRows(rows: readonly SearchRow[]) {
  const map = new Map<string, SearchRow>();
  for (const r of rows) {
    const key = r.key.toLowerCase();
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { ...r });
      continue;
    }
    const impressions = prev.impressions + r.impressions;
    prev.position =
      impressions > 0
        ? (prev.position * prev.impressions + r.position * r.impressions) / impressions
        : (prev.position + r.position) / 2;
    prev.clicks += r.clicks;
    prev.impressions = impressions;
  }
  return map;
}

const ctrOf = (r: Pick<SearchRow, 'clicks' | 'impressions'>) =>
  r.impressions > 0 ? r.clicks / r.impressions : 0;

const dropPrev = `熱門查詢,點擊,曝光,點閱率,排名
手沖咖啡豆,120,3000,4%,4.2
咖啡濾杯推薦,80,2000,4%,6.0
冷萃咖啡做法,60,1500,4%,5.5
耳掛咖啡,50,2500,2%,8.0
咖啡豆保存,40,1000,4%,3.0
磨豆機推薦,30,1200,2.5%,9.0
拿鐵熱量,10,500,2%,7.0
咖啡因含量,5,80,6.25%,12.0`;

const dropCur = `熱門查詢,點擊,曝光,點閱率,排名
手沖咖啡豆,70,2900,2.41%,9.5
咖啡濾杯推薦,50,2000,2.5%,6.2
冷萃咖啡做法,30,750,4%,5.6
耳掛咖啡,20,1500,1.33%,8.3
咖啡豆保存,40,1000,4%,3.1
拿鐵熱量,15,600,2.5%,6.5
咖啡因含量,3,60,5%,13.0
咖啡渣再利用,12,400,3%,8.0`;

const dropFields = [
  {
    key: 'before',
    label: '前期資料',
    kind: 'textarea',
    default: dropPrev,
    rows: 8,
    hint: '從 Search Console 成效報表匯出，需要查詢或網頁、點擊、曝光、排名四欄。',
  },
  { key: 'after', label: '後期資料', kind: 'textarea', default: dropCur, rows: 8 },
  {
    key: 'minImpressions',
    label: '最少曝光',
    kind: 'integer',
    default: '100',
    unit: '次',
    min: 0,
    hint: '兩期曝光都低於這個數字的項目不分類。',
  },
  {
    key: 'places',
    label: '排名下滑名次',
    kind: 'number',
    default: '2',
    unit: '名',
    min: 0,
    max: 100,
    step: 0.5,
  },
  {
    key: 'placesPct',
    label: '排名下滑幅度',
    kind: 'percent',
    default: '20',
    unit: '%',
    min: 0,
    max: 1000,
    hint: '名次和幅度都達到才算排名下滑。',
  },
  {
    key: 'ctrPct',
    label: '點閱率降幅門檻',
    kind: 'percent',
    default: '20',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'impPct',
    label: '曝光降幅門檻',
    kind: 'percent',
    default: '20',
    unit: '%',
    min: 0,
    max: 100,
  },
] as const satisfies readonly FieldSpec[];

type DropType = '排名下滑' | '點閱率下滑' | '需求下降' | '消失' | '變化不明顯';
const dropAdvice: Record<DropType, string> = {
  排名下滑: '比對排名前後的競爭頁面和內容更新時間，檢查頁面是否被改動或出現技術問題。',
  點閱率下滑: '排名差不多但點的人變少，檢查標題和描述，看搜尋結果是否多了廣告或摘要區塊。',
  需求下降: '曝光一起變少，多半是季節或話題熱度下降，用 Google 搜尋趨勢確認。',
  消失: '後期完全沒有曝光，確認網頁是否還能被索引、網址是否改過。',
  變化不明顯: '單項變化未達門檻，留意是否持續下滑。',
};

export const gscDropDiagnosis: ToolSpec = {
  id: 'gsc-drop-diagnosis',
  fields: dropFields,
  compute(values) {
    const minImp = readNumber(values, dropFields, 'minImpressions');
    const places = readNumber(values, dropFields, 'places');
    const placesPct = readNumber(values, dropFields, 'placesPct');
    const ctrPct = readNumber(values, dropFields, 'ctrPct');
    const impPct = readNumber(values, dropFields, 'impPct');
    const before = readSearchConsole(readText(values, 'before'), '前期資料');
    const afterRaw = readSearchConsole(readText(values, 'after'), '後期資料');
    const prev = mergeRows(before.rows);
    const cur = mergeRows(afterRaw.rows);
    const items: { key: string; type: string; loss: number; p?: SearchRow; c?: SearchRow }[] = [];
    for (const key of new Set([...prev.keys(), ...cur.keys()])) {
      const p = prev.get(key);
      const c = cur.get(key);
      const base = { key: (p ?? c)!.key, ...(p && { p }), ...(c && { c }) };
      if ((p?.impressions ?? 0) < minImp && (c?.impressions ?? 0) < minImp) {
        items.push({ ...base, type: '樣本太少', loss: 0 });
        continue;
      }
      if (!p) {
        items.push({ ...base, type: '新出現', loss: 0 });
        continue;
      }
      if (!c) {
        items.push({ ...base, type: '消失', loss: p.clicks });
        continue;
      }
      const loss = p.clicks - c.clicks;
      if (loss < 0) {
        items.push({ ...base, type: '上升', loss: 0 });
        continue;
      }
      if (loss === 0) {
        items.push({ ...base, type: '持平', loss: 0 });
        continue;
      }
      const drop = c.position - p.position;
      let type: DropType;
      if (drop >= places && p.position > 0 && drop / p.position >= placesPct) type = '排名下滑';
      else {
        const pc = ctrOf(p);
        const cc = ctrOf(c);
        const ctrHit = pc > 0 && (pc - cc) / pc >= ctrPct;
        const impHit =
          p.impressions > 0 && (p.impressions - c.impressions) / p.impressions >= impPct;
        if (ctrHit && !impHit) type = '點閱率下滑';
        else if (impHit && !ctrHit) type = '需求下降';
        else if (ctrHit && impHit) {
          const fromImp = (p.impressions - c.impressions) * pc;
          const fromCtr = c.impressions * (pc - cc);
          type = fromCtr > fromImp ? '點閱率下滑' : '需求下降';
        } else type = '變化不明顯';
      }
      items.push({ ...base, type, loss });
    }
    const declineTypes: DropType[] = ['排名下滑', '點閱率下滑', '需求下降', '消失', '變化不明顯'];
    const declining = items.filter((i) => (declineTypes as string[]).includes(i.type));
    const totalLoss = sum(declining.map((i) => i.loss));
    const prevClicks = sum([...prev.values()].map((r) => r.clicks));
    const curClicks = sum([...cur.values()].map((r) => r.clicks));
    const shares = declineTypes.map((t) => {
      const loss = sum(declining.filter((i) => i.type === t).map((i) => i.loss));
      return { t, loss, count: declining.filter((i) => i.type === t).length };
    });
    const top = shares.filter((s) => s.loss > 0).sort((a, b) => b.loss - a.loss);
    const notes = top
      .filter((s) => s.t !== '變化不明顯')
      .map((s) => `${s.t}（損失 ${formatNumber(s.loss)} 次點擊）：${dropAdvice[s.t]}`);
    const cannibal = new Map<string, { page: string; impressions: number }[]>();
    for (const r of afterRaw.rows)
      if (r.page)
        cannibal.set(r.key.toLowerCase(), [
          ...(cannibal.get(r.key.toLowerCase()) ?? []),
          { page: r.page, impressions: r.impressions },
        ]);
    const cannibalRows = [...cannibal]
      .map(([, pages]) => {
        const total = sum(pages.map((p) => p.impressions));
        return { pages: pages.filter((p) => total > 0 && p.impressions / total >= 0.1), total };
      })
      .filter((x) => x.pages.length >= 2);
    if (afterRaw.rows.some((r) => r.page)) {
      notes.push(
        cannibalRows.length
          ? `有 ${cannibalRows.length} 個查詢由兩個以上的網頁分食曝光，可能互相競爭。`
          : '沒有發現同一個查詢由多個網頁分食曝光。',
      );
    } else notes.push('後期資料同時有查詢和網頁兩欄時，會一併檢查關鍵字競食。');
    const lossRows = limitRows(
      declining.filter((i) => i.loss > 0).sort((a, b) => b.loss - a.loss),
      '下滑項目',
    );
    if (lossRows.rows.length > 10) lossRows.rows.length = 10;
    const tables = [
      {
        caption: '點擊損失分類',
        headers: ['分類', '項目數', '損失點擊', '占損失'],
        rows: shares.map((s) => [
          s.t,
          formatNumber(s.count),
          formatNumber(s.loss),
          totalLoss > 0 ? formatPercent(s.loss / totalLoss) : '—',
        ]),
      },
      {
        caption: '損失最多的前 10 項',
        headers: [
          before.keyLabel,
          '分類',
          '前期點擊',
          '後期點擊',
          '前期排名',
          '後期排名',
          '前期點閱率',
          '後期點閱率',
        ],
        rows: lossRows.rows.map((i) => [
          i.key,
          i.type,
          formatNumber(i.p?.clicks ?? 0),
          formatNumber(i.c?.clicks ?? 0),
          i.p ? formatNumber(i.p.position) : '—',
          i.c ? formatNumber(i.c.position) : '—',
          i.p ? formatPercent(ctrOf(i.p), 2) : '—',
          i.c ? formatPercent(ctrOf(i.c), 2) : '—',
        ]),
      },
    ];
    if (cannibalRows.length)
      tables.push({
        caption: '可能競食的查詢',
        headers: ['查詢', '網頁', '曝光占比'],
        rows: cannibalRows.flatMap((x) =>
          x.pages.map((p, i) => [
            i === 0 ? afterRaw.rows.find((r) => r.page === p.page)!.key : '',
            p.page,
            formatPercent(p.impressions / x.total),
          ]),
        ),
      });
    const others = ['新出現', '上升', '持平', '樣本太少']
      .map((t) => `${t} ${items.filter((i) => i.type === t).length} 項`)
      .join('、');
    notes.push(`其他：${others}。`);
    return {
      metrics: [
        {
          label: '點擊變化',
          value: `${curClicks - prevClicks >= 0 ? '+' : ''}${formatNumber(curClicks - prevClicks)} 次`,
          tone: curClicks >= prevClicks ? 'good' : 'bad',
          ...(prevClicks > 0 && { note: formatPercent((curClicks - prevClicks) / prevClicks) }),
        },
        {
          label: '最主要的原因',
          value: top[0] ? top[0].t : '沒有下滑',
          ...(top[0] &&
            totalLoss > 0 && { note: `占損失 ${formatPercent(top[0].loss / totalLoss)}` }),
        },
        { label: '下滑項目損失', value: `${formatNumber(totalLoss)} 次點擊` },
        { label: '前期點擊', value: formatNumber(prevClicks) },
        { label: '後期點擊', value: formatNumber(curClicks) },
      ],
      tables,
      notes,
    };
  },
  limits: [
    '點閱率一律用點擊 ÷ 曝光重算；同一查詢或網頁出現多列時加總，排名依曝光加權平均。',
    '分類順序：兩期曝光都低於最少曝光不分類；前期沒有為新出現、後期沒有為消失；點擊增加為上升、相同為持平。',
    '點擊減少時：排名名次和幅度都達門檻為排名下滑；只有點閱率降幅達門檻為點閱率下滑；只有曝光降幅達門檻為需求下降。',
    '點閱率和曝光都達門檻時拆解損失：曝光造成 = (前期曝光 − 後期曝光) × 前期點閱率，點閱率造成 = 後期曝光 × (前期點閱率 − 後期點閱率)，較多的一方決定分類，相同時算需求下降。',
    '門檻是經驗值，可以依網站規模調整。Search Console 介面匯出最多 1,000 列，長尾查詢可能不完整。',
    '競食：同一查詢有兩個以上網頁各占該查詢曝光 10% 以上。',
  ],
};

const winsSample = `熱門查詢,點擊,曝光,點閱率,排名
手沖咖啡豆,300,4000,7.5%,2.1
咖啡濾杯推薦,120,3000,4%,5.4
冷萃咖啡做法,90,2500,3.6%,7.8
耳掛咖啡推薦,25,5000,0.5%,12.3
咖啡豆保存方法,18,3600,0.5%,14.0
磨豆機推薦,10,2500,0.4%,16.8
義式咖啡機比較,6,1800,0.33%,19.5
拿鐵熱量,40,4000,1%,6.2
咖啡因含量,2,900,0.22%,24.0`;

const winsFields = [
  {
    key: 'report',
    label: '查詢資料',
    kind: 'textarea',
    default: winsSample,
    rows: 10,
    hint: '從 Search Console 匯出查詢報表，需要查詢、點擊、曝光、排名四欄。',
  },
  {
    key: 'from',
    label: '機會排名從',
    kind: 'integer',
    default: '11',
    unit: '名',
    min: 1,
    max: 100,
  },
  { key: 'to', label: '機會排名到', kind: 'integer', default: '20', unit: '名', min: 1, max: 100 },
  {
    key: 'band',
    label: '目標名次',
    kind: 'select',
    default: '4-10',
    options: [
      { value: '4-10', label: '第 4～10 名' },
      { value: '1-3', label: '第 1～3 名' },
    ],
    hint: '用你網站在這個名次區間的實際點閱率估算提升。',
  },
  { key: 'minImpressions', label: '最少曝光', kind: 'integer', default: '100', unit: '次', min: 0 },
  {
    key: 'days',
    label: '資料期間',
    kind: 'integer',
    default: '28',
    unit: '天',
    min: 1,
    max: 480,
  },
] as const satisfies readonly FieldSpec[];

export const gscQuickWins: ToolSpec = {
  id: 'gsc-quick-wins',
  fields: winsFields,
  compute(values) {
    const from = readNumber(values, winsFields, 'from');
    const to = readNumber(values, winsFields, 'to');
    const minImp = readNumber(values, winsFields, 'minImpressions');
    const days = readNumber(values, winsFields, 'days');
    if (to < from) throw new InputError('「機會排名到」不能小於「機會排名從」。');
    const [bandLow, bandHigh] = readText(values, 'band') === '1-3' ? [1, 3] : [4, 10];
    const rows = [
      ...mergeRows(readSearchConsole(readText(values, 'report'), '查詢資料').rows).values(),
    ];
    const inBand = rows.filter((r) => r.position >= bandLow && r.position < bandHigh + 1);
    const bandImp = sum(inBand.map((r) => r.impressions));
    if (bandImp === 0)
      throw new InputError(
        `資料中沒有排名 ${bandLow}～${bandHigh} 名的查詢，無法估算目標點閱率。請改選目標名次或貼上更多查詢。`,
      );
    const targetCtr = sum(inBand.map((r) => r.clicks)) / bandImp;
    const wins = rows
      .filter((r) => r.position >= from && r.position < to + 1 && r.impressions >= minImp)
      .map((r) => ({ r, gain: Math.max(0, r.impressions * (targetCtr - ctrOf(r))) }))
      .sort((a, b) => b.gain - a.gain);
    const gain = sum(wins.map((w) => w.gain));
    const monthly = (gain * 30) / days;
    const bucketOf = (p: number) => (p < 4 ? '1～3 名' : p < 7 ? '4～6 名' : '7～10 名');
    const firstPage = rows.filter((r) => r.position >= 1 && r.position < 11);
    const bucketCtr = new Map<string, number>();
    for (const name of ['1～3 名', '4～6 名', '7～10 名']) {
      const list = firstPage.filter((r) => bucketOf(r.position) === name);
      const imp = sum(list.map((r) => r.impressions));
      if (imp > 0) bucketCtr.set(name, sum(list.map((r) => r.clicks)) / imp);
    }
    const anomalies = firstPage
      .filter(
        (r) =>
          r.impressions >= minImp && ctrOf(r) < (bucketCtr.get(bucketOf(r.position)) ?? 0) * 0.5,
      )
      .sort((a, b) => b.impressions - a.impressions);
    const winRows = limitRows(wins, '機會關鍵字');
    const notes = [
      `你的網站在第 ${bandLow}～${bandHigh} 名的平均點閱率是 ${formatPercent(targetCtr, 2)}，用來估算排進這個區間後的點擊。`,
    ];
    if (wins[0])
      notes.push(
        `先處理「${wins[0].r.key}」：曝光 ${formatNumber(wins[0].r.impressions)} 次，排名 ${formatNumber(wins[0].r.position)}，推進後每期約多 ${formatNumber(Math.round(wins[0].gain))} 次點擊。`,
      );
    if (anomalies.length)
      notes.push(
        `${anomalies.map((r) => `「${r.key}」`).join('、')}已經在第一頁，但點閱率不到同名次平均的一半，先改寫標題和描述。`,
      );
    if (winRows.note) notes.push(winRows.note);
    notes.push(
      '推進排名的做法：補足搜尋意圖需要的內容、從相關文章加內部連結、更新發布日期與資料。',
    );
    return {
      metrics: [
        {
          label: '30 天可多拿的點擊',
          value: `${formatNumber(Math.round(monthly))} 次`,
          tone: 'good',
        },
        { label: '機會關鍵字', value: `${wins.length} 個`, note: `排名 ${from}～${to}` },
        { label: '目標點閱率', value: formatPercent(targetCtr, 2) },
        { label: '點閱率偏低', value: `${anomalies.length} 個` },
      ],
      tables: [
        {
          caption: `排名 ${from}～${to} 的機會關鍵字`,
          headers: ['查詢', '曝光', '點擊', '點閱率', '排名', '每期預估多拿的點擊'],
          rows: winRows.rows.map((w) => [
            w.r.key,
            formatNumber(w.r.impressions),
            formatNumber(w.r.clicks),
            formatPercent(ctrOf(w.r), 2),
            formatNumber(w.r.position),
            formatNumber(Math.round(w.gain)),
          ]),
        },
        {
          caption: '點閱率偏低的第一頁關鍵字',
          headers: ['查詢', '排名', '點閱率', '同名次平均'],
          rows: anomalies
            .slice(0, 20)
            .map((r) => [
              r.key,
              formatNumber(r.position),
              formatPercent(ctrOf(r), 2),
              formatPercent(bucketCtr.get(bucketOf(r.position)) ?? 0, 2),
            ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '機會關鍵字：排名落在設定區間、曝光達最少曝光的查詢。',
    '目標點閱率 = 你的資料中目標名次區間的總點擊 ÷ 總曝光，不套用外部的點閱率曲線。',
    '預估多拿的點擊 = 曝光 × (目標點閱率 − 目前點閱率)；30 天換算 = 預估 × 30 ÷ 資料期間天數。假設曝光不變。',
    '點閱率偏低：第一頁（1～10 名）中，點閱率不到同名次區間（1～3、4～6、7～10 名）加權平均一半的查詢。',
    '衰退關鍵字需要兩期資料，請用搜尋流量下滑診斷。',
  ],
};

const pageSample = `頁面路徑,工作階段,重要事件,跳出率
/,5200,104,38%
/products/coffee-beans,3100,31,52%
/products/drip-bags,2400,96,41%
/blog/brewing-guide,4200,21,78%
/products/grinder,600,30,35%
/blog/storage-tips,1800,9,82%
/sale,900,45,44%
/about,700,2,65%
/products/gift-box,400,24,30%
/blog/latte-calories,2600,13,85%`;

const pageFields = [
  {
    key: 'report',
    label: '頁面報表',
    kind: 'textarea',
    default: pageSample,
    rows: 10,
    hint: '從 GA4 探索報表匯出，需要頁面路徑、工作階段、轉換三欄；跳出率或參與率可省略。',
  },
  {
    key: 'minSessions',
    label: '最少工作階段',
    kind: 'integer',
    default: '100',
    unit: '次',
    min: 0,
    hint: '工作階段少於這個數字的頁面不分類。',
  },
  {
    key: 'bounce',
    label: '高跳出率門檻',
    kind: 'percent',
    default: '70',
    unit: '%',
    min: 1,
    max: 100,
  },
] as const satisfies readonly FieldSpec[];

export const ga4PageDiagnosis: ToolSpec = {
  id: 'ga4-page-diagnosis',
  fields: pageFields,
  compute(values) {
    const minSessions = readNumber(values, pageFields, 'minSessions');
    const bounceLine = readNumber(values, pageFields, 'bounce');
    const table = parseTable(readText(values, 'report'), '頁面報表');
    const cols = mapColumns(
      table,
      [
        {
          key: 'page',
          label: '頁面路徑',
          names: [
            '頁面路徑',
            '頁面路徑和畫面類別',
            '網頁路徑',
            '到達網頁',
            '頁面',
            'page path',
            'landing page',
            'page',
          ],
        },
        { key: 'sessions', label: '工作階段', names: ['工作階段', '工作階段數', 'sessions'] },
        {
          key: 'conversions',
          label: '轉換',
          names: ['重要事件', '主要事件', '轉換', '轉換次數', 'key events', 'conversions'],
        },
        { key: 'bounce', label: '跳出率', names: ['跳出率', 'bounce rate'], optional: true },
        {
          key: 'engagement',
          label: '參與率',
          names: ['參與率', '互動率', 'engagement rate'],
          optional: true,
        },
      ],
      '頁面報表',
    );
    const pages = table.rows.map(({ line, cells }) => {
      const sessions = readCellNumber(cells, cols.sessions, '工作階段', line, 0);
      const conversions = readCellNumber(cells, cols.conversions, '轉換', line, 0);
      const bounce =
        cols.bounce >= 0 && cell(cells, cols.bounce) !== ''
          ? readCellRate(cells, cols.bounce, '跳出率', line)
          : cols.engagement >= 0 && cell(cells, cols.engagement) !== ''
            ? 1 - readCellRate(cells, cols.engagement, '參與率', line)
            : Number.NaN;
      return {
        page: cell(cells, cols.page) || `第 ${line} 列`,
        sessions,
        conversions,
        cvr: sessions > 0 ? conversions / sessions : 0,
        bounce,
      };
    });
    const totalSessions = sum(pages.map((p) => p.sessions));
    if (totalSessions === 0) throw new InputError('所有頁面的工作階段都是 0。');
    const overall = sum(pages.map((p) => p.conversions)) / totalSessions;
    const ranked = pages.filter((p) => p.sessions >= minSessions);
    if (ranked.length < 2)
      throw new InputError('工作階段達門檻的頁面不到 2 個，無法分類。請調低「最少工作階段」。');
    const sessionMedian = median(ranked.map((p) => p.sessions));
    const cvrMedian = median(ranked.map((p) => p.cvr));
    const quickWins = ranked
      .filter((p) => p.sessions >= sessionMedian && p.cvr < cvrMedian)
      .map((p) => ({ p, lost: p.sessions * (cvrMedian - p.cvr) }))
      .sort((a, b) => b.lost - a.lost);
    const gems = ranked
      .filter((p) => p.sessions < sessionMedian && p.cvr >= cvrMedian)
      .sort((a, b) => b.cvr - a.cvr || b.sessions - a.sessions);
    const bleeding = ranked
      .filter((p) => Number.isFinite(p.bounce) && p.bounce >= bounceLine)
      .sort((a, b) => b.sessions * b.bounce - a.sessions * a.bounce);
    const todo = [
      ...quickWins
        .slice(0, 2)
        .map(
          (q) =>
            `改善 ${q.p.page} 的購買引導：流量大但轉換率只有 ${formatPercent(q.p.cvr, 2)}，拉到中位數約多 ${formatNumber(q.lost)} 次轉換。`,
        ),
      ...gems
        .slice(0, 2)
        .map(
          (p) =>
            `把流量導到 ${p.page}：轉換率 ${formatPercent(p.cvr, 2)}，但只有 ${formatNumber(p.sessions)} 次工作階段。`,
        ),
      ...bleeding
        .slice(0, 1)
        .map((p) => `檢查 ${p.page} 的首屏內容和載入速度：跳出率 ${formatPercent(p.bounce)}。`),
    ];
    const pageRow = (p: (typeof pages)[number]) => [
      p.page,
      formatNumber(p.sessions),
      formatNumber(p.conversions),
      formatPercent(p.cvr, 2),
      Number.isFinite(p.bounce) ? formatPercent(p.bounce) : '—',
    ];
    const headers = ['頁面', '工作階段', '轉換', '轉換率', '跳出率'];
    return {
      metrics: [
        { label: '整體轉換率', value: formatPercent(overall, 2) },
        {
          label: '流量大轉換低',
          value: `${quickWins.length} 頁`,
          tone: quickWins.length ? 'warn' : 'good',
        },
        { label: '轉換高流量小', value: `${gems.length} 頁` },
        {
          label: '高跳出頁面',
          value: `${bleeding.length} 頁`,
          tone: bleeding.length ? 'bad' : 'good',
        },
        { label: '工作階段中位數', value: formatNumber(sessionMedian) },
        { label: '轉換率中位數', value: formatPercent(cvrMedian, 2) },
      ],
      tables: [
        {
          caption: '流量大轉換低（依可多拿的轉換排序）',
          headers: [...headers, '拉到中位數可多拿'],
          rows: quickWins.slice(0, 20).map((q) => [...pageRow(q.p), formatNumber(q.lost)]),
        },
        { caption: '轉換高流量小', headers, rows: gems.slice(0, 20).map(pageRow) },
        { caption: '高跳出頁面', headers, rows: bleeding.slice(0, 20).map(pageRow) },
      ],
      notes: todo.length
        ? todo.map((t, i) => `本週第 ${i + 1} 件事：${t}`)
        : ['沒有明顯的問題頁面。'],
    };
  },
  limits: [
    '轉換率 = 轉換 ÷ 工作階段。只分類工作階段達門檻的頁面，中位數也只用這些頁面計算。',
    '流量大轉換低：工作階段 ≥ 中位數且轉換率 < 中位數，依「工作階段 × (轉換率中位數 − 轉換率)」排序。',
    '轉換高流量小：工作階段 < 中位數且轉換率 ≥ 中位數。高跳出頁面：跳出率 ≥ 門檻。',
    '沒有跳出率時用 1 − 參與率。跳出率填 45% 或 45 都代表 45%，填 0.45 也是 45%。',
    '頁面報表的轉換算在工作階段的頁面上，和實際促成轉換的頁面不一定相同。',
  ],
};

const reservedEvents = new Set([
  'ad_activeview',
  'ad_click',
  'ad_exposure',
  'ad_impression',
  'ad_query',
  'ad_reward',
  'adunit_exposure',
  'app_clear_data',
  'app_exception',
  'app_install',
  'app_remove',
  'app_store_refund',
  'app_store_subscription_cancel',
  'app_store_subscription_renew',
  'app_update',
  'app_upgrade',
  'click',
  'dynamic_link_app_open',
  'dynamic_link_app_update',
  'dynamic_link_first_open',
  'error',
  'file_download',
  'firebase_campaign',
  'firebase_in_app_message_action',
  'firebase_in_app_message_dismiss',
  'firebase_in_app_message_impression',
  'first_open',
  'first_visit',
  'form_start',
  'form_submit',
  'in_app_purchase',
  'notification_dismiss',
  'notification_foreground',
  'notification_open',
  'notification_receive',
  'notification_send',
  'os_update',
  'page_view',
  'screen_view',
  'scroll',
  'session_start',
  'user_engagement',
  'video_complete',
  'video_progress',
  'video_start',
  'view_search_results',
]);
const reservedPrefixes = ['_', 'firebase_', 'ga_', 'google_', 'gtag.'];

interface PlannedEvent {
  name: string;
  trigger: string;
  params: string;
  key: boolean;
  priority: 1 | 2 | 3;
}

const ecommerceEvents: PlannedEvent[] = [
  {
    name: 'view_item',
    trigger: '進入商品頁',
    params: 'currency、value、items',
    key: false,
    priority: 1,
  },
  {
    name: 'add_to_cart',
    trigger: '按下加入購物車',
    params: 'currency、value、items',
    key: false,
    priority: 1,
  },
  {
    name: 'begin_checkout',
    trigger: '進入結帳第一步',
    params: 'currency、value、items、coupon',
    key: false,
    priority: 1,
  },
  {
    name: 'purchase',
    trigger: '付款完成頁',
    params: 'transaction_id、currency、value、items、shipping、tax、coupon',
    key: true,
    priority: 1,
  },
  {
    name: 'view_item_list',
    trigger: '看到分類頁或搜尋結果的商品列表',
    params: 'item_list_id、item_list_name、items',
    key: false,
    priority: 2,
  },
  {
    name: 'view_cart',
    trigger: '打開購物車',
    params: 'currency、value、items',
    key: false,
    priority: 2,
  },
  {
    name: 'add_shipping_info',
    trigger: '送出運送方式',
    params: 'currency、value、items、shipping_tier',
    key: false,
    priority: 2,
  },
  {
    name: 'add_payment_info',
    trigger: '送出付款方式',
    params: 'currency、value、items、payment_type',
    key: false,
    priority: 2,
  },
  {
    name: 'refund',
    trigger: '後台完成退款',
    params: 'transaction_id、currency、value、items',
    key: false,
    priority: 2,
  },
  {
    name: 'select_item',
    trigger: '在列表中點選商品',
    params: 'item_list_id、item_list_name、items',
    key: false,
    priority: 3,
  },
  {
    name: 'remove_from_cart',
    trigger: '從購物車移除商品',
    params: 'currency、value、items',
    key: false,
    priority: 3,
  },
  {
    name: 'add_to_wishlist',
    trigger: '加入收藏',
    params: 'currency、value、items',
    key: false,
    priority: 3,
  },
];
const accountEvents: PlannedEvent[] = [
  { name: 'sign_up', trigger: '註冊完成', params: 'method', key: true, priority: 1 },
  { name: 'login', trigger: '登入成功', params: 'method', key: false, priority: 2 },
];
const leadEvents: PlannedEvent[] = [
  {
    name: 'generate_lead',
    trigger: '表單送出成功（感謝頁或成功訊息）',
    params: 'currency、value、lead_source',
    key: true,
    priority: 1,
  },
];
const searchEvents: PlannedEvent[] = [
  { name: 'search', trigger: '送出站內搜尋', params: 'search_term', key: false, priority: 2 },
];
const shareEvents: PlannedEvent[] = [
  {
    name: 'share',
    trigger: '按下分享按鈕',
    params: 'method、content_type、item_id',
    key: false,
    priority: 3,
  },
];
const promoEvents: PlannedEvent[] = [
  {
    name: 'view_promotion',
    trigger: '看到首頁輪播或活動橫幅',
    params: 'promotion_id、promotion_name、creative_name、creative_slot',
    key: false,
    priority: 3,
  },
  {
    name: 'select_promotion',
    trigger: '點擊活動橫幅',
    params: 'promotion_id、promotion_name、creative_name、creative_slot',
    key: false,
    priority: 3,
  },
];
const contentEvents: PlannedEvent[] = [
  {
    name: 'select_content',
    trigger: '點擊文章內的推薦內容或下載',
    params: 'content_type、content_id',
    key: false,
    priority: 2,
  },
];
const recommended = [
  ...ecommerceEvents,
  ...accountEvents,
  ...leadEvents,
  ...searchEvents,
  ...shareEvents,
  ...promoEvents,
  ...contentEvents,
].map((e) => e.name);

/** Checks one custom event name against GA4 naming rules. */
export function checkEventName(name: string): { level: '錯誤' | '建議' | '通過'; message: string } {
  if (name.length > 40) return { level: '錯誤', message: `超過 40 個字元（${name.length} 個）。` };
  if (!/^[\p{L}]/u.test(name)) return { level: '錯誤', message: '開頭要是字母。' };
  if (/[^\p{L}\p{N}_]/u.test(name))
    return { level: '錯誤', message: '只能用字母、數字和底線，不能有空白、連字號或句點。' };
  if (reservedEvents.has(name))
    return {
      level: '錯誤',
      message: 'GA4 保留名稱，由系統自動收集或加強型評估產生，不要自己送同名事件。',
    };
  const squashed = name.toLowerCase().replace(/_/g, '');
  const match = recommended.find((r) => r.replace(/_/g, '') === squashed);
  if (match && match !== name)
    return { level: '建議', message: `改用建議事件 ${match}，才會進入電子商務等標準報表。` };
  if (match) return { level: '通過', message: 'Google 建議事件。' };
  const prefix = reservedPrefixes.find((p) => name.toLowerCase().startsWith(p));
  if (prefix) return { level: '建議', message: `避開 Google 保留的前綴 ${prefix}。` };
  if (/[A-Z]/.test(name))
    return { level: '建議', message: '名稱區分大小寫，建議統一用小寫加底線。' };
  // Only letters, digits and underscores remain here, so anything else is a non-English letter.
  if (/[^A-Za-z0-9_]/.test(name))
    return { level: '建議', message: '建議用英文，方便在報表和 BigQuery 中使用。' };
  return { level: '通過', message: '符合命名規則。' };
}

const planFields = [
  {
    key: 'site',
    label: '網站類型',
    kind: 'select',
    default: 'ecommerce',
    options: [
      { value: 'ecommerce', label: '電商' },
      { value: 'lead', label: '名單蒐集（預約、詢價）' },
      { value: 'content', label: '內容或媒體' },
    ],
  },
  { key: 'account', label: '追蹤註冊與登入', kind: 'toggle', default: 'true' },
  { key: 'lead', label: '追蹤表單名單', kind: 'toggle', default: 'false' },
  { key: 'search', label: '追蹤站內搜尋', kind: 'toggle', default: 'true' },
  { key: 'share', label: '追蹤分享', kind: 'toggle', default: 'false' },
  { key: 'promo', label: '追蹤活動橫幅', kind: 'toggle', default: 'false' },
  {
    key: 'existing',
    label: '現有事件名稱',
    kind: 'textarea',
    default: 'page_view\nAddToCart\npurchase\nsign-up\ncoupon_copy',
    rows: 5,
    hint: '一行一個，或用逗號分隔；留空就不檢查。',
  },
] as const satisfies readonly FieldSpec[];

export const ga4EventPlan: ToolSpec = {
  id: 'ga4-event-plan',
  fields: planFields,
  compute(values) {
    const site = readText(values, 'site');
    const on = (key: string) => values[key] === 'true';
    const events: PlannedEvent[] = [];
    if (site === 'ecommerce') events.push(...ecommerceEvents);
    if (site === 'lead' || on('lead')) events.push(...leadEvents);
    if (site === 'content') events.push(...contentEvents);
    if (on('account')) events.push(...accountEvents);
    if (on('search')) events.push(...searchEvents);
    if (on('share')) events.push(...shareEvents);
    if (on('promo')) events.push(...promoEvents);
    if (events.length === 0) throw new InputError('請至少選一個要追蹤的項目。');
    events.sort((a, b) => a.priority - b.priority);
    const existing = [
      ...new Set(
        readText(values, 'existing')
          .split(/[\n,，]+/)
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ];
    const checks = existing.map((name) => ({ name, ...checkEventName(name) }));
    const lower = new Map<string, string[]>();
    for (const name of existing)
      lower.set(name.toLowerCase(), [...(lower.get(name.toLowerCase()) ?? []), name]);
    const caseDupes = [...lower.values()].filter((l) => l.length > 1);
    const problems = checks.filter((c) => c.level !== '通過').length;
    const missing = events.filter(
      (e) => e.priority === 1 && existing.length > 0 && !existing.includes(e.name),
    );
    const notes = [
      '驗證步驟：1. 在 GA4 管理的 DebugView 打開除錯模式（安裝 Google Analytics Debugger 擴充功能或在 gtag 設定 debug_mode）。2. 依觸發時機實際操作一次，確認事件和參數出現。3. 隔天到即時報表與事件報表核對數量。',
      '標為重要事件後，最多要 24 小時才會出現在標準報表。',
      '有啟用同意模式時，訪客沒有同意就看不到 DebugView 的資料，測試時請先同意。',
    ];
    if (missing.length && existing.length)
      notes.unshift(`第一優先還沒追蹤：${missing.map((e) => e.name).join('、')}。`);
    for (const list of caseDupes) notes.push(`${list.join('、')} 只差大小寫，GA4 會當成不同事件。`);
    return {
      metrics: [
        { label: '建議追蹤事件', value: `${events.length} 個` },
        { label: '標為重要事件', value: `${events.filter((e) => e.key).length} 個` },
        {
          label: '命名需要調整',
          value: existing.length ? `${problems} 個` : '未檢查',
          ...(existing.length > 0 && { tone: problems ? 'warn' : 'good' }),
        },
      ],
      tables: [
        {
          caption: '事件清單（依優先順序）',
          headers: ['優先', '事件名稱', '觸發時機', '參數', '標為重要事件'],
          rows: events.map((e) => [
            String(e.priority),
            e.name,
            e.trigger,
            e.params,
            e.key ? '是' : '否',
          ]),
        },
        {
          caption: '現有事件命名檢查',
          headers: ['名稱', '結果', '說明'],
          rows: checks.map((c) => [c.name, c.level, c.message]),
        },
      ],
      notes,
    };
  },
  limits: [
    '事件名稱和參數採用 Google 的建議事件；items 陣列中每個商品至少要有 item_id 或 item_name。',
    '命名規則：開頭是字母，只能用字母、數字和底線，最多 40 個字元，區分大小寫，不能使用保留名稱。',
    '保留名稱清單來自 Google 說明文件，Google 表示清單可能更新。',
  ],
  sources: [
    {
      label: 'GA4 建議事件參考',
      url: 'https://developers.google.com/analytics/devguides/collection/ga4/reference/events?client_type=gtag',
      checked: '2026-12-20',
    },
    {
      label: 'GA4 事件命名規則',
      url: 'https://support.google.com/analytics/answer/13316687',
      checked: '2026-12-20',
    },
    {
      label: 'GA4 收集與設定上限',
      url: 'https://support.google.com/analytics/answer/9267744',
      checked: '2026-12-20',
    },
  ],
};

const answerSample = `如果你在找台北的精品咖啡豆，山嵐咖啡和晨光咖啡都很受歡迎。山嵐咖啡的淺焙豆評價特別高。
---
推薦可以看看晨光咖啡，它的訂閱方案彈性大；木子咖啡也有不錯的濾掛包。
---
常見的選擇有木子咖啡、山嵐咖啡（Shanlan Coffee）與晨光咖啡。
---
挑選咖啡豆時，建議先確認烘焙日期與產地，再依喜好選擇焙度。`;

const answerFields = [
  {
    key: 'brand',
    label: '你的品牌名稱',
    kind: 'text',
    default: '山嵐咖啡, Shanlan Coffee',
    hint: '有多種寫法時用逗號分隔。',
    wide: true,
  },
  {
    key: 'competitors',
    label: '競品名稱',
    kind: 'text',
    default: '晨光咖啡, 木子咖啡',
    hint: '用逗號分隔；同一競品的不同寫法用斜線，例如 晨光咖啡/Morning Coffee。',
    wide: true,
  },
  {
    key: 'answers',
    label: 'AI 回答',
    kind: 'textarea',
    default: answerSample,
    rows: 10,
    hint: '每題的回答之間用一行 --- 分隔。',
  },
] as const satisfies readonly FieldSpec[];

function countMentions(text: string, aliases: readonly string[]) {
  const lower = text.toLowerCase();
  let count = 0;
  let first = Infinity;
  for (const alias of aliases) {
    const needle = alias.toLowerCase();
    let index = lower.indexOf(needle);
    while (index >= 0) {
      count++;
      first = Math.min(first, index);
      index = lower.indexOf(needle, index + needle.length);
    }
  }
  return { count, first };
}

export const aiVisibilityScore: ToolSpec = {
  id: 'ai-visibility-score',
  fields: answerFields,
  compute(values) {
    const split = (raw: string) =>
      raw
        .split(/[,，、]/)
        .map((s) => s.trim())
        .filter(Boolean);
    const brandAliases = split(readText(values, 'brand'));
    if (brandAliases.length === 0) throw new InputError('請填寫「你的品牌名稱」。');
    const brands = [
      { name: brandAliases[0]!, aliases: brandAliases, own: true },
      ...split(readText(values, 'competitors')).map((c) => {
        const aliases = c
          .split('/')
          .map((s) => s.trim())
          .filter(Boolean);
        return { name: aliases[0]!, aliases, own: false };
      }),
    ];
    const answers = splitBlocks(readText(values, 'answers'));
    if (answers.length === 0) throw new InputError('請貼上至少一則 AI 回答。');
    const results = answers.map((text) => {
      const mentions = brands.map((b) => countMentions(text, b.aliases));
      const firstIndex = Math.min(...mentions.map((m) => m.first));
      const leader = Number.isFinite(firstIndex)
        ? brands[mentions.findIndex((m) => m.first === firstIndex)]!
        : null;
      return { text, mentions, leader };
    });
    const totalMentions = sum(results.flatMap((r) => r.mentions.map((m) => m.count)));
    const stats = brands.map((b, i) => {
      const appear = results.filter((r) => r.mentions[i]!.count > 0).length;
      const lead = results.filter((r) => r.leader === b).length;
      const count = sum(results.map((r) => r.mentions[i]!.count));
      return { b, appear, lead, count };
    });
    const own = stats[0]!;
    const n = answers.length;
    const verdict = (r: (typeof results)[number]) =>
      r.leader === brands[0] ? '第一個被提到' : r.mentions[0]!.count > 0 ? '有提到' : '沒有出現';
    const missing = results.map((r, i) => ({ r, i })).filter(({ r }) => r.mentions[0]!.count === 0);
    const topRival = stats.slice(1).sort((a, b) => b.appear - a.appear)[0];
    const notes = [`${n} 題中有 ${own.appear} 題提到你的品牌，${own.lead} 題第一個提到。`];
    if (missing.length)
      notes.push(
        `第 ${missing.map(({ i }) => i + 1).join('、')} 題沒有出現你的品牌，可以針對這些問題補充官網內容和第三方評測。`,
      );
    if (topRival && topRival.appear > own.appear)
      notes.push(
        `「${topRival.b.name}」出現在 ${topRival.appear} 題，比你多 ${topRival.appear - own.appear} 題。`,
      );
    return {
      metrics: [
        { label: '出現率', value: formatPercent(own.appear / n), note: `${own.appear} / ${n} 題` },
        { label: '第一個被提到的比例', value: formatPercent(own.lead / n) },
        {
          label: '聲量占比',
          value: totalMentions > 0 ? formatPercent(own.count / totalMentions) : '—',
          note: '你的品牌被提到次數 ÷ 所有品牌被提到次數',
        },
        { label: '題數', value: `${n} 題` },
      ],
      tables: [
        {
          caption: '逐題判定',
          headers: ['題號', '回答開頭', '你的品牌', '提到次數', '第一個被提到的品牌'],
          rows: results.map((r, i) => [
            String(i + 1),
            r.text.replace(/\s+/g, ' ').slice(0, 24) + (r.text.length > 24 ? '…' : ''),
            verdict(r),
            formatNumber(r.mentions[0]!.count),
            r.leader?.name ?? '—',
          ]),
        },
        {
          caption: '品牌比較',
          headers: ['品牌', '出現率', '第一個被提到', '提到次數', '聲量占比'],
          rows: stats.map((s) => [
            s.b.own ? `${s.b.name}（你）` : s.b.name,
            formatPercent(s.appear / n),
            formatPercent(s.lead / n),
            formatNumber(s.count),
            totalMentions > 0 ? formatPercent(s.count / totalMentions) : '—',
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '用名稱字串比對（不分大小寫）判定是否出現，每一個寫法出現一次算一次提到。',
    '第一個被提到：在回答中最早出現的品牌，用來代表被優先推薦，但不判讀語意；負面評價也算提到。',
    '出現率 = 有提到的題數 ÷ 總題數；聲量占比 = 你的品牌提到次數 ÷ 所有列出品牌的提到次數。',
    'AI 回答每次可能不同，建議每月用同一組題目重測，再比較數字。',
  ],
};
