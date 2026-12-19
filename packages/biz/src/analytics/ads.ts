import {
  formatMoney,
  formatNumber,
  formatPercent,
  formatTimes,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type ToolSpec,
} from '../format';
import { detectDayFirst, readCellDate } from './dates';
import { limitRows } from './orders';
import { median, sum } from './stats';
import { cell, mapColumns, parseTable, readCellNumber } from './table';

const postSample = `貼文名稱,花費金額 (TWD),曝光次數,貼文互動次數,貼文分享次數,貼文編號
開箱影片,3000,60000,2400,180,1234567890_111
早鳥優惠,2500,45000,900,20,1234567890_112
客人回饋,1800,30000,1500,150,1234567890_113
新品預告,4000,70000,1600,60,1234567890_114
使用教學,1200,25000,1100,90,1234567890_115
限時折扣,3500,52000,700,15,1234567890_116
幕後花絮,1000,20000,500,40,1234567890_117
節日問候,800,18000,300,10,1234567890_118`;

const postFields = [
  {
    key: 'report',
    label: '廣告報表',
    kind: 'textarea',
    default: postSample,
    rows: 10,
    hint: '從廣告管理員匯出，需要名稱、花費、曝光、互動四欄；分享和貼文編號可省略。',
  },
] as const satisfies readonly FieldSpec[];

const quadrants = {
  copy: { name: '加碼複製', advice: '互動多又便宜，用同樣的題材和寫法做下一篇。' },
  costly: { name: '有共鳴但成本高', advice: '內容有人買單，試著換受眾或版位降低成本。' },
  cheap: { name: '便宜但互動少', advice: '觸及便宜但沒有引起反應，改寫開頭或換素材。' },
  stop: { name: '建議暫停', advice: '互動少又貴，先停下來，把預算移到加碼複製的貼文。' },
} as const;

export const adPostEngagement: ToolSpec = {
  id: 'ad-post-engagement',
  fields: postFields,
  compute(values) {
    const table = parseTable(readText(values, 'report'), '廣告報表');
    const cols = mapColumns(
      table,
      [
        {
          key: 'name',
          label: '名稱',
          names: ['貼文名稱', '廣告名稱', '貼文', '名稱', 'ad name', 'post'],
        },
        { key: 'spend', label: '花費', names: ['花費金額', '花費', 'amount spent', 'spend'] },
        { key: 'impressions', label: '曝光', names: ['曝光次數', '曝光', 'impressions'] },
        {
          key: 'engagements',
          label: '互動',
          names: [
            '貼文互動次數',
            '貼文互動',
            '互動次數',
            '互動',
            'post engagements',
            'engagements',
          ],
        },
        {
          key: 'shares',
          label: '分享',
          names: ['貼文分享次數', '分享次數', '分享', 'post shares', 'shares'],
          optional: true,
        },
        {
          key: 'postId',
          label: '貼文編號',
          names: ['貼文編號', '貼文ID', '粉專ID_貼文ID', 'post id'],
          optional: true,
        },
      ],
      '廣告報表',
    );
    const posts = table.rows.map(({ line, cells }) => {
      const spend = readCellNumber(cells, cols.spend, '花費', line);
      const impressions = readCellNumber(cells, cols.impressions, '曝光', line);
      const engagements = readCellNumber(cells, cols.engagements, '互動', line);
      const shares = cols.shares >= 0 ? readCellNumber(cells, cols.shares, '分享', line, 0) : null;
      const id = cell(cells, cols.postId);
      const match = /^(\d+)_(\d+)$/.exec(id);
      return {
        name: cell(cells, cols.name) || `第 ${line} 列`,
        spend,
        impressions,
        engagements,
        shares,
        cpe: engagements > 0 ? spend / engagements : Infinity,
        url: match ? `https://www.facebook.com/${match[1]}/posts/${match[2]}` : '',
      };
    });
    const engMedian = median(posts.map((p) => p.engagements));
    const cpeMedian = median(posts.map((p) => p.cpe).filter(Number.isFinite));
    const classify = (p: (typeof posts)[number]) => {
      if (p.engagements === 0) return 'stop';
      const high = p.engagements >= engMedian;
      const cheap = p.cpe <= cpeMedian;
      return high ? (cheap ? 'copy' : 'costly') : cheap ? 'cheap' : 'stop';
    };
    const ranked = [...posts].sort((a, b) => b.engagements - a.engagements);
    const totalSpend = sum(posts.map((p) => p.spend));
    const totalEng = sum(posts.map((p) => p.engagements));
    const totalImp = sum(posts.map((p) => p.impressions));
    const counts = Object.fromEntries(
      (Object.keys(quadrants) as (keyof typeof quadrants)[]).map((k) => [
        k,
        posts.filter((p) => classify(p) === k),
      ]),
    ) as Record<keyof typeof quadrants, typeof posts>;
    const limited = limitRows(ranked, '貼文');
    const notes = (Object.keys(quadrants) as (keyof typeof quadrants)[])
      .filter((k) => counts[k].length > 0)
      .map(
        (k) =>
          `${quadrants[k].name}（${counts[k].map((p) => p.name).join('、')}）：${quadrants[k].advice}`,
      );
    const stopSpend = sum(counts.stop.map((p) => p.spend));
    if (stopSpend > 0)
      notes.push(
        `建議暫停的貼文花了 ${formatMoney(stopSpend)}，占總花費 ${formatPercent(stopSpend / totalSpend)}。`,
      );
    if (limited.note) notes.push(limited.note);
    return {
      metrics: [
        { label: '加碼複製', value: `${counts.copy.length} 篇`, tone: 'good' },
        {
          label: '平均每次互動成本',
          value: totalEng > 0 ? `NT$${(totalSpend / totalEng).toFixed(2)}` : '—',
        },
        { label: '整體互動率', value: totalImp > 0 ? formatPercent(totalEng / totalImp, 2) : '—' },
        { label: '總互動', value: formatNumber(totalEng) },
        { label: '總花費', value: formatMoney(totalSpend) },
      ],
      tables: [
        {
          caption: '貼文互動排名',
          headers: [
            '排名',
            '名稱',
            '互動',
            '每次互動成本',
            '互動率',
            '分享占互動',
            '分組',
            '貼文網址',
          ],
          rows: limited.rows.map((p, i) => [
            String(i + 1),
            p.name,
            formatNumber(p.engagements),
            Number.isFinite(p.cpe) ? `NT$${p.cpe.toFixed(2)}` : '—',
            p.impressions > 0 ? formatPercent(p.engagements / p.impressions, 2) : '—',
            p.shares !== null && p.engagements > 0 ? formatPercent(p.shares / p.engagements) : '—',
            quadrants[classify(p)].name,
            p.url || '—',
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '每次互動成本 = 花費 ÷ 互動；互動率 = 互動 ÷ 曝光。',
    '分組用兩條中位數：互動數大於等於中位數算互動多，每次互動成本小於等於中位數算便宜。沒有互動的貼文直接列為建議暫停。',
    '貼文編號是「粉專編號_貼文編號」格式時，才會組出貼文網址。',
    '互動多不代表有帶來營收；要看購買成效請用 Meta 廣告組診斷。',
  ],
};

const adsetSample = `廣告組合名稱,花費金額 (TWD),曝光次數,連結點擊次數,購買次數,購買轉換值,頻率
再行銷_30天,12000,80000,2400,60,72000,3.4
類似受眾_1%,25000,300000,3600,70,98000,1.8
興趣_咖啡,18000,260000,1800,30,36000,1.6
興趣_露營,8000,150000,900,4,4800,1.4
廣泛受眾,30000,520000,4200,95,142500,1.5
影片觀看再行銷,6000,90000,500,12,30000,2.2
新品測試,2000,30000,300,1,1500,1.2`;

const adsetFields = [
  {
    key: 'report',
    label: '廣告組報表',
    kind: 'textarea',
    default: adsetSample,
    rows: 9,
    hint: '需要廣告組名稱、花費、曝光、點擊、購買、購買轉換值六欄；頻率可省略。',
  },
  {
    key: 'target',
    label: '目標 ROAS',
    kind: 'number',
    default: '3',
    unit: '倍',
    min: 0.1,
    max: 100,
    step: 0.1,
    hint: '低於這個值就建議減碼；可以填你的損益兩平 ROAS。',
  },
  {
    key: 'scale',
    label: '加碼門檻 ROAS',
    kind: 'number',
    default: '4',
    unit: '倍',
    min: 0.1,
    max: 100,
    step: 0.1,
  },
  {
    key: 'ctr',
    label: '點擊率下限',
    kind: 'percent',
    default: '1',
    unit: '%',
    min: 0,
    max: 100,
    step: 0.1,
    hint: '預設是範例，請用你帳戶過去的平均。',
  },
  {
    key: 'frequency',
    label: '頻率上限',
    kind: 'number',
    default: '3',
    unit: '次',
    min: 1,
    max: 50,
    step: 0.5,
  },
  {
    key: 'minSpend',
    label: '判斷所需最低花費',
    kind: 'money',
    default: '3000',
    unit: '元',
    min: 0,
  },
] as const satisfies readonly FieldSpec[];

const actions = {
  kill: '減碼或暫停',
  scale: '加碼',
  refresh: '換素材',
  keep: '維持',
  watch: '花費不足先觀察',
} as const;

export const metaAdsetDiagnosis: ToolSpec = {
  id: 'meta-adset-diagnosis',
  fields: adsetFields,
  compute(values) {
    const target = readNumber(values, adsetFields, 'target');
    const scale = readNumber(values, adsetFields, 'scale');
    const ctrFloor = readNumber(values, adsetFields, 'ctr');
    const cap = readNumber(values, adsetFields, 'frequency');
    const minSpend = readNumber(values, adsetFields, 'minSpend');
    if (scale < target) throw new InputError('「加碼門檻 ROAS」不能小於「目標 ROAS」。');
    const table = parseTable(readText(values, 'report'), '廣告組報表');
    const cols = mapColumns(
      table,
      [
        {
          key: 'name',
          label: '廣告組名稱',
          names: ['廣告組合名稱', '廣告組名稱', '廣告組合', '名稱', 'ad set name'],
        },
        { key: 'spend', label: '花費', names: ['花費金額', '花費', 'amount spent', 'spend'] },
        { key: 'impressions', label: '曝光', names: ['曝光次數', '曝光', 'impressions'] },
        {
          key: 'clicks',
          label: '點擊',
          names: ['連結點擊次數', '連結點擊', '點擊次數', '點擊', 'link clicks', 'clicks'],
        },
        { key: 'purchases', label: '購買', names: ['購買次數', '購買', 'purchases'] },
        {
          key: 'value',
          label: '購買轉換值',
          names: [
            '購買轉換值',
            '購買價值',
            '轉換值',
            'purchases conversion value',
            'purchase value',
          ],
        },
        { key: 'frequency', label: '頻率', names: ['頻率', 'frequency'], optional: true },
      ],
      '廣告組報表',
    );
    const sets = table.rows.map(({ line, cells }) => {
      const spend = readCellNumber(cells, cols.spend, '花費', line);
      const impressions = readCellNumber(cells, cols.impressions, '曝光', line);
      const clicks = readCellNumber(cells, cols.clicks, '點擊', line, 0);
      const purchases = readCellNumber(cells, cols.purchases, '購買', line, 0);
      const value = readCellNumber(cells, cols.value, '購買轉換值', line, 0);
      const frequency =
        cols.frequency >= 0 ? readCellNumber(cells, cols.frequency, '頻率', line, 0) : 0;
      const roas = spend > 0 ? value / spend : 0;
      const ctr = impressions > 0 ? clicks / impressions : 0;
      const action: keyof typeof actions =
        spend < minSpend
          ? 'watch'
          : roas < target
            ? 'kill'
            : roas >= scale && frequency < cap
              ? 'scale'
              : ctr < ctrFloor || frequency >= cap
                ? 'refresh'
                : 'keep';
      return {
        name: cell(cells, cols.name) || `第 ${line} 列`,
        spend,
        purchases,
        value,
        frequency,
        roas,
        ctr,
        action,
      };
    });
    const totalSpend = sum(sets.map((s) => s.spend));
    const totalValue = sum(sets.map((s) => s.value));
    if (totalSpend === 0) throw new InputError('所有廣告組的花費都是 0。');
    const overall = totalValue / totalSpend;
    const budgets = sets.map((s) =>
      s.action === 'kill' ? 0 : s.action === 'scale' ? s.spend * 1.2 : s.spend,
    );
    const leftover = totalSpend - sum(budgets);
    const scaleValue = sum(sets.filter((s) => s.action === 'scale').map((s) => s.value));
    const proposed = budgets.map((b, i) =>
      sets[i]!.action === 'scale' && scaleValue > 0
        ? b + (leftover * sets[i]!.value) / scaleValue
        : b,
    );
    const unassigned = scaleValue > 0 ? 0 : leftover;
    const list = (a: keyof typeof actions) =>
      sets
        .filter((s) => s.action === a)
        .map((s) => s.name)
        .join('、');
    const notes: string[] = [];
    if (list('kill'))
      notes.push(`${actions.kill}：${list('kill')}。ROAS 低於目標 ${formatTimes(target)}。`);
    if (list('scale'))
      notes.push(
        `${actions.scale}：${list('scale')}。ROAS 達 ${formatTimes(scale)} 以上且頻率未滿 ${cap} 次。`,
      );
    if (list('refresh'))
      notes.push(
        `${actions.refresh}：${list('refresh')}。點擊率低於 ${formatPercent(ctrFloor)} 或頻率達 ${cap} 次，受眾可能看膩了。`,
      );
    if (list('watch'))
      notes.push(`${actions.watch}：${list('watch')}。花費未滿 ${formatMoney(minSpend)}。`);
    if (unassigned > 0)
      notes.push(`沒有可以加碼的廣告組，省下的 ${formatMoney(unassigned)} 先不分配。`);
    else notes.push('預算一次調整太多會讓廣告重新進入學習期，建議分幾天逐步調整。');
    return {
      metrics: [
        {
          label: '整體 ROAS',
          value: formatTimes(overall),
          tone: overall >= target ? 'good' : 'bad',
        },
        { label: '建議減碼或暫停', value: `${sets.filter((s) => s.action === 'kill').length} 組` },
        { label: '建議加碼', value: `${sets.filter((s) => s.action === 'scale').length} 組` },
        { label: '建議換素材', value: `${sets.filter((s) => s.action === 'refresh').length} 組` },
        { label: '總花費', value: formatMoney(totalSpend) },
        { label: '購買轉換值', value: formatMoney(totalValue) },
      ],
      tables: [
        {
          caption: '廣告組診斷與預算建議',
          headers: ['廣告組', '花費', 'ROAS', '點擊率', '頻率', '每次購買成本', '建議', '建議預算'],
          rows: sets.map((s, i) => [
            s.name,
            formatMoney(s.spend),
            formatTimes(s.roas),
            formatPercent(s.ctr, 2),
            s.frequency ? formatNumber(s.frequency) : '—',
            s.purchases > 0 ? formatMoney(s.spend / s.purchases) : '—',
            actions[s.action],
            formatMoney(proposed[i]!),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    'ROAS = 購買轉換值 ÷ 花費；點擊率 = 點擊 ÷ 曝光。',
    '判斷順序：花費未達最低花費先觀察；ROAS 低於目標建議減碼或暫停；ROAS 達加碼門檻且頻率未滿上限建議加碼；點擊率低於下限或頻率達上限建議換素材；其餘維持。',
    '建議預算維持總花費不變：減碼組歸零、加碼組先加 20%，剩下的金額依加碼組的購買轉換值比例分配。',
    '門檻由你設定，本工具不提供產業 ROAS 基準。廣告平台回報的轉換值受歸因設定影響。',
  ],
};

const lineSample = `活動名稱,目標,花費,曝光,點擊,上線天數,每日預算,成果數,營收,後台實際新增,實際開口人數
加好友_A,加好友,6000,120000,2400,14,500,120,,100,
加好友_B,加好友,5000,90000,1500,10,400,50,,45,
聊天_A,開始聊天,4000,60000,900,7,300,30,,,22
聊天_B,開始聊天,3000,50000,600,2,300,10,,,8
轉換_A,網站轉換,9000,150000,3000,20,600,40,60000,,
轉換_B,網站轉換,7000,100000,1200,12,500,10,9000,,`;

const lineFields = [
  {
    key: 'report',
    label: '活動報表',
    kind: 'textarea',
    default: lineSample,
    rows: 8,
    hint: '目標欄填加好友、開始聊天或網站轉換；營收、後台實際新增、實際開口人數可留空。',
  },
  {
    key: 'friendCost',
    label: '目標每位好友成本',
    kind: 'money',
    default: '60',
    unit: '元',
    min: 1,
  },
  { key: 'chatCost', label: '目標每次開聊成本', kind: 'money', default: '150', unit: '元', min: 1 },
  { key: 'aov', label: '平均客單價', kind: 'money', default: '1200', unit: '元', min: 1 },
  {
    key: 'roas',
    label: '目標 ROAS',
    kind: 'number',
    default: '4',
    unit: '倍',
    min: 0.1,
    max: 100,
    step: 0.1,
    hint: '目標每筆轉換成本 = 平均客單價 ÷ 目標 ROAS。',
  },
  {
    key: 'minClicks',
    label: '判斷所需最少點擊',
    kind: 'integer',
    default: '50',
    unit: '次',
    min: 0,
  },
] as const satisfies readonly FieldSpec[];

type LineGoal = 'friend' | 'chat' | 'conversion';
const goalOf = (raw: string): LineGoal | null =>
  /好友|friend/i.test(raw)
    ? 'friend'
    : /聊天|開聊|chat|message/i.test(raw)
      ? 'chat'
      : /轉換|網站|購買|conversion/i.test(raw)
        ? 'conversion'
        : null;
const goalNames: Record<LineGoal, string> = {
  friend: '加好友',
  chat: '開始聊天',
  conversion: '網站轉換',
};

export const lineAdsObjective: ToolSpec = {
  id: 'line-ads-objective',
  fields: lineFields,
  compute(values) {
    const targets: Record<LineGoal, number> = {
      friend: readNumber(values, lineFields, 'friendCost'),
      chat: readNumber(values, lineFields, 'chatCost'),
      conversion: readNumber(values, lineFields, 'aov') / readNumber(values, lineFields, 'roas'),
    };
    const minClicks = readNumber(values, lineFields, 'minClicks');
    const table = parseTable(readText(values, 'report'), '活動報表');
    const cols = mapColumns(
      table,
      [
        { key: 'name', label: '活動名稱', names: ['活動名稱', '活動', '名稱', 'campaign'] },
        { key: 'goal', label: '目標', names: ['目標', '活動目標', 'objective'] },
        { key: 'spend', label: '花費', names: ['花費', '花費金額', 'cost', 'spend'] },
        { key: 'impressions', label: '曝光', names: ['曝光', '曝光數', 'impressions'] },
        { key: 'clicks', label: '點擊', names: ['點擊', '點擊數', 'clicks'] },
        { key: 'days', label: '上線天數', names: ['上線天數', '天數', 'days'] },
        { key: 'budget', label: '每日預算', names: ['每日預算', '日預算', 'daily budget'] },
        { key: 'results', label: '成果數', names: ['成果數', '成果', '好友數', 'results'] },
        { key: 'revenue', label: '營收', names: ['營收', '轉換值', 'revenue'], optional: true },
        {
          key: 'actual',
          label: '後台實際新增',
          names: ['後台實際新增', '實際新增好友', '實際新增'],
          optional: true,
        },
        {
          key: 'opened',
          label: '實際開口人數',
          names: ['實際開口人數', '開口人數'],
          optional: true,
        },
      ],
      '活動報表',
    );
    const campaigns = table.rows.map(({ line, cells }) => {
      const goal = goalOf(cell(cells, cols.goal));
      if (!goal) throw new InputError(`第 ${line} 列的「目標」要填加好友、開始聊天或網站轉換。`);
      const spend = readCellNumber(cells, cols.spend, '花費', line);
      const impressions = readCellNumber(cells, cols.impressions, '曝光', line);
      const clicks = readCellNumber(cells, cols.clicks, '點擊', line);
      const days = readCellNumber(cells, cols.days, '上線天數', line);
      const budget = readCellNumber(cells, cols.budget, '每日預算', line);
      const results = readCellNumber(cells, cols.results, '成果數', line, 0);
      const revenue = readCellNumber(cells, cols.revenue, '營收', line, 0);
      const actual =
        cols.actual >= 0
          ? readCellNumber(cells, cols.actual, '後台實際新增', line, Number.NaN)
          : Number.NaN;
      const opened =
        cols.opened >= 0
          ? readCellNumber(cells, cols.opened, '實際開口人數', line, Number.NaN)
          : Number.NaN;
      const cost = results > 0 ? spend / results : Infinity;
      const ratio = targets[goal] / cost;
      let verdict: string;
      let next: number;
      if (days < 3 || clicks < minClicks || results === 0) {
        verdict = '樣本不足';
        next = budget;
      } else if (ratio >= 1.2) {
        verdict = '贏家加碼';
        next = budget * 1.2;
      } else if (ratio >= 0.8) {
        verdict = '維持';
        next = budget;
      } else if (ratio >= 0.5) {
        verdict = '減碼';
        next = budget * 0.8;
      } else {
        verdict = '暫停';
        next = 0;
      }
      return {
        name: cell(cells, cols.name) || `第 ${line} 列`,
        goal,
        spend,
        impressions,
        clicks,
        budget,
        results,
        revenue,
        actual,
        opened,
        cost,
        ratio,
        verdict,
        next,
      };
    });
    const totalBudget = sum(campaigns.map((c) => c.budget));
    const winners = campaigns.filter((c) => c.verdict === '贏家加碼');
    const leftover = totalBudget - sum(campaigns.map((c) => c.next));
    const winnerBudget = sum(winners.map((c) => c.next));
    for (const c of winners) c.next += winnerBudget > 0 ? (leftover * c.next) / winnerBudget : 0;
    const unassigned = winners.length ? 0 : leftover;
    const ranked = [...campaigns].sort((a, b) => b.ratio - a.ratio);
    const notes: string[] = [];
    for (const goal of ['friend', 'chat', 'conversion'] as const) {
      const list = campaigns.filter((c) => c.goal === goal && c.verdict !== '樣本不足');
      if (!list.length) continue;
      const best = list.reduce((a, b) => (b.ratio > a.ratio ? b : a));
      notes.push(
        `${goalNames[goal]}：「${best.name}」每筆成本 ${formatMoney(best.cost)}，是目標 ${formatMoney(targets[goal])} 的 ${best.ratio.toFixed(2)} 倍效率。`,
      );
    }
    const gaps = campaigns.filter(
      (c) => c.goal === 'friend' && Number.isFinite(c.actual) && c.results > 0,
    );
    for (const c of gaps) {
      const gap = (c.results - c.actual) / c.results;
      if (gap > 0.1)
        notes.push(
          `「${c.name}」的廣告回報好友數比後台實際新增多 ${formatPercent(gap)}，可能有重複或封鎖，請以後台為準。`,
        );
    }
    const thin = campaigns.filter((c) => c.verdict === '樣本不足').map((c) => c.name);
    if (thin.length)
      notes.push(
        `${thin.map((n) => `「${n}」`).join('、')}上線未滿 3 天、點擊少於 ${minClicks} 次或還沒有成果，先不判斷。`,
      );
    notes.push(
      unassigned > 0
        ? `沒有贏家，省下的每日 ${formatMoney(unassigned)} 先不分配。`
        : '總每日預算不變，省下的預算依贏家調整後的預算比例分配。',
    );
    return {
      metrics: [
        {
          label: '建議加碼',
          value: winners.length ? winners.map((c) => c.name).join('、') : '沒有',
          tone: winners.length ? 'good' : 'warn',
        },
        { label: '建議暫停', value: `${campaigns.filter((c) => c.verdict === '暫停').length} 個` },
        { label: '下週總每日預算', value: formatMoney(totalBudget - unassigned) },
        { label: '目標每筆轉換成本', value: formatMoney(targets.conversion) },
      ],
      tables: [
        {
          caption: '成效排行（目標成本 ÷ 實際成本）',
          headers: [
            '活動',
            '目標',
            '點擊率',
            '每次點擊',
            '每筆成果成本',
            '比值',
            '判斷',
            '原每日預算',
            '下週每日預算',
          ],
          rows: ranked.map((c) => [
            c.name,
            goalNames[c.goal],
            c.impressions > 0 ? formatPercent(c.clicks / c.impressions, 2) : '—',
            c.clicks > 0 ? formatMoney(c.spend / c.clicks) : '—',
            Number.isFinite(c.cost) ? formatMoney(c.cost) : '—',
            c.results > 0 ? c.ratio.toFixed(2) : '—',
            c.verdict,
            formatMoney(c.budget),
            formatMoney(c.next),
          ]),
        },
        {
          caption: '各目標細項',
          headers: ['活動', '成果數', '加好友率或開口率', '好友落差率', 'ROAS'],
          rows: campaigns.map((c) => [
            c.name,
            formatNumber(c.results),
            c.goal === 'friend' && c.clicks > 0
              ? formatPercent((Number.isFinite(c.actual) ? c.actual : c.results) / c.clicks)
              : c.goal === 'chat' && c.clicks > 0 && Number.isFinite(c.opened)
                ? formatPercent(c.opened / c.clicks)
                : '—',
            c.goal === 'friend' && Number.isFinite(c.actual) && c.results > 0
              ? formatPercent((c.results - c.actual) / c.results)
              : '—',
            c.goal === 'conversion' && c.spend > 0 ? formatTimes(c.revenue / c.spend) : '—',
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '比值 = 目標成本 ÷ 實際每筆成果成本：1.2 以上加碼 20%，0.8～1.2 維持，0.5～0.8 減碼 20%，低於 0.5 暫停。這是常見的預算調整經驗法則，不是 LINE 官方規則。',
    '上線未滿 3 天（學習期）、點擊少於門檻或成果為 0 時不判斷，預算維持。',
    '總每日預算不變：減碼和暫停省下的預算，依贏家調整後的預算比例分給贏家；沒有贏家時列為未分配。',
    '好友落差率 = (廣告回報好友數 − 後台實際新增) ÷ 廣告回報好友數；加好友率 = 好友 ÷ 點擊；開口率 = 實際開口人數 ÷ 點擊。',
  ],
};

const attributionSample = `user_id,channel,timestamp,conversion_value
U1,FB 廣告,2026-12-01 10:00,0
U1,Google 搜尋,2026-12-03 20:00,0
U1,LINE,2026-12-05 21:00,1200
U2,IG,2026-12-02 12:00,0
U2,Google 搜尋,2026-12-02 18:00,800
U3,Google 搜尋,2026-12-04 09:00,1500
U4,FB 廣告,2026-11-20 08:00,0
U4,IG,2026-11-28 13:00,0
U4,Email,2026-12-01 09:00,0
U4,LINE,2026-12-06 22:00,2000
U5,FB 廣告,2026-12-07 11:00,0`;

const attributionFields = [
  {
    key: 'touches',
    label: '接觸點資料',
    kind: 'textarea',
    default: attributionSample,
    rows: 10,
    hint: '一列一次造訪，需要使用者、管道、時間、轉換金額四欄；沒有轉換的造訪金額填 0。',
  },
  {
    key: 'lookback',
    label: '回溯天數',
    kind: 'integer',
    default: '30',
    unit: '天',
    min: 1,
    max: 365,
    hint: '轉換前超過這個天數的接觸點不算。',
  },
  {
    key: 'halfLife',
    label: '時間衰減半衰期',
    kind: 'number',
    default: '7',
    unit: '天',
    min: 0.5,
    max: 90,
    step: 0.5,
  },
  {
    key: 'firstShare',
    label: '位置模型首次與最後接觸各占',
    kind: 'percent',
    default: '40',
    unit: '%',
    min: 0,
    max: 50,
    hint: '其餘平均分給中間的接觸點。',
  },
] as const satisfies readonly FieldSpec[];

type ModelKey = 'last' | 'first' | 'linear' | 'decay' | 'position';
const modelNames: Record<ModelKey, string> = {
  last: '最後點擊',
  first: '首次點擊',
  linear: '線性',
  decay: '時間衰減',
  position: '位置',
};

/** Credit weights for one path (oldest first); each model's weights sum to 1. */
export function pathWeights(
  times: readonly number[],
  conversionTime: number,
  halfLife: number,
  endShare: number,
): Record<ModelKey, number[]> {
  const n = times.length;
  const one = (index: number) => times.map((_, i) => (i === index ? 1 : 0));
  const decayRaw = times.map((t) => 2 ** (-(conversionTime - t) / halfLife));
  const decayTotal = sum(decayRaw);
  let position: number[];
  if (n === 1) position = [1];
  else if (n === 2) position = [0.5, 0.5];
  else {
    const middle = (1 - 2 * endShare) / (n - 2);
    position = times.map((_, i) => (i === 0 || i === n - 1 ? endShare : middle));
  }
  return {
    last: one(n - 1),
    first: one(0),
    linear: times.map(() => 1 / n),
    decay: decayRaw.map((w) => w / decayTotal),
    position,
  };
}

export const attributionModels: ToolSpec = {
  id: 'attribution-models',
  fields: attributionFields,
  compute(values) {
    const lookback = readNumber(values, attributionFields, 'lookback');
    const halfLife = readNumber(values, attributionFields, 'halfLife');
    const endShare = readNumber(values, attributionFields, 'firstShare');
    const table = parseTable(readText(values, 'touches'), '接觸點資料');
    const cols = mapColumns(
      table,
      [
        {
          key: 'user',
          label: '使用者',
          names: ['user_id', '使用者', '會員', '顧客', 'user', 'client_id'],
        },
        { key: 'channel', label: '管道', names: ['channel', '管道', '通路', '來源', 'source'] },
        { key: 'time', label: '時間', names: ['timestamp', '時間', '日期', 'date', 'time'] },
        {
          key: 'value',
          label: '轉換金額',
          names: ['conversion_value', '轉換金額', '轉換值', '營收', 'revenue', 'value'],
        },
      ],
      '接觸點資料',
    );
    const dayFirst = detectDayFirst(table.rows.map((r) => cell(r.cells, cols.time)));
    const touches = table.rows.map(({ line, cells }) => ({
      user: cell(cells, cols.user),
      channel: cell(cells, cols.channel) || '（未知）',
      time: readCellDate(cell(cells, cols.time), '時間', line, dayFirst).time,
      value: readCellNumber(cells, cols.value, '轉換金額', line, 0),
      line,
    }));
    const byUser = new Map<string, typeof touches>();
    for (const t of touches) byUser.set(t.user, [...(byUser.get(t.user) ?? []), t]);
    const credit = new Map<string, Record<ModelKey, number>>();
    const add = (channel: string, model: ModelKey, amount: number) => {
      const row = credit.get(channel) ?? { last: 0, first: 0, linear: 0, decay: 0, position: 0 };
      row[model] += amount;
      credit.set(channel, row);
    };
    let conversions = 0;
    let revenue = 0;
    let pathLength = 0;
    let pathDays = 0;
    for (const list of byUser.values()) {
      list.sort((a, b) => a.time - b.time || a.line - b.line);
      let pending: typeof touches = [];
      for (const t of list) {
        pending.push(t);
        if (t.value <= 0) continue;
        const path = pending.filter((p) => t.time - p.time <= lookback);
        const weights = pathWeights(
          path.map((p) => p.time),
          t.time,
          halfLife,
          endShare,
        );
        for (const model of Object.keys(modelNames) as ModelKey[])
          path.forEach((p, i) => add(p.channel, model, t.value * weights[model][i]!));
        conversions++;
        revenue += t.value;
        pathLength += path.length;
        pathDays += t.time - path[0]!.time;
        pending = [];
      }
    }
    if (conversions === 0) throw new InputError('資料中沒有轉換金額大於 0 的列，無法歸因。');
    for (const t of touches)
      if (!credit.has(t.channel))
        credit.set(t.channel, { last: 0, first: 0, linear: 0, decay: 0, position: 0 });
    const rows = [...credit].sort((a, b) => b[1].linear - a[1].linear);
    const swing = rows
      .map(([channel, c]) => ({ channel, diff: c.first - c.last }))
      .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0]!;
    const avgDays = pathDays / conversions;
    const notes = [
      swing.diff > 0
        ? `「${swing.channel}」在首次點擊比最後點擊多分到 ${formatMoney(swing.diff)}，它比較常是顧客第一次接觸的管道。`
        : swing.diff < 0
          ? `「${swing.channel}」在最後點擊比首次點擊多分到 ${formatMoney(-swing.diff)}，它比較常是成交前的最後一步。`
          : '各管道在首次點擊和最後點擊的分配相同。',
      avgDays <= 7
        ? `從第一次接觸到轉換平均 ${formatNumber(avgDays)} 天，路徑短，最後點擊和時間衰減比較貼近實際決策。`
        : `從第一次接觸到轉換平均 ${formatNumber(avgDays)} 天，路徑長，線性和位置模型比較能看出前段管道的貢獻。`,
    ];
    return {
      metrics: [
        { label: '轉換次數', value: formatNumber(conversions) },
        { label: '轉換金額', value: formatMoney(revenue) },
        { label: '平均路徑長度', value: `${formatNumber(pathLength / conversions)} 個接觸點` },
        { label: '平均轉換天數', value: `${formatNumber(avgDays)} 天` },
      ],
      tables: [
        {
          caption: '各模型分到的轉換金額',
          headers: ['管道', ...Object.values(modelNames)],
          rows: rows.map(([channel, c]) => [
            channel,
            ...(Object.keys(modelNames) as ModelKey[]).map((m) => formatMoney(c[m])),
          ]),
        },
        {
          caption: '各模型的占比',
          headers: ['管道', ...Object.values(modelNames)],
          rows: rows.map(([channel, c]) => [
            channel,
            ...(Object.keys(modelNames) as ModelKey[]).map((m) => formatPercent(c[m] / revenue)),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '同一使用者的接觸點依時間排序，轉換金額大於 0 的列代表在那次造訪轉換；從上一次轉換之後到這次轉換（含）的接觸點組成一條路徑。',
    '最後點擊和首次點擊：全部歸給路徑最後或第一個接觸點。線性：平均分配。',
    '時間衰減：權重 = 2^(−距離轉換的天數 ÷ 半衰期)，再依權重比例分配。',
    '位置模型：首次與最後接觸各占設定比例（預設 40%），其餘平均分給中間；只有兩個接觸點時各占 50%。',
    '時間照字面值計算，不換時區。沒有轉換的路徑不列入。',
  ],
};
