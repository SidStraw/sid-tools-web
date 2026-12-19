import {
  formatMoney,
  formatNumber,
  formatPercent,
  formatTimes,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type ResultTable,
  type ToolSpec,
} from '../format';
import { capRows, median, parseCell, parseTable, splitList, sum } from './shared';

// ---------- 廣告預算分配 ----------

const budgetFields = [
  { key: 'total', label: '下個月總預算', kind: 'money', default: '200000', unit: '元', min: 1 },
  {
    key: 'target',
    label: '目標 ROAS',
    kind: 'number',
    default: '3',
    unit: '倍',
    min: 0,
    max: 100,
    hint: '低於這個數字的通路只給探索預算。',
  },
  {
    key: 'explore',
    label: '探索預算比例',
    kind: 'percent',
    default: '10',
    unit: '%',
    min: 0,
    max: 50,
  },
  {
    key: 'cap',
    label: '單一通路上限',
    kind: 'percent',
    default: '50',
    unit: '%',
    min: 10,
    max: 100,
  },
  {
    key: 'data',
    label: '各通路上個月數據',
    kind: 'textarea',
    default: [
      '通路,花費,營收',
      'Meta,80000,320000',
      'Google 搜尋,50000,250000',
      'LINE LAP,30000,75000',
      'TikTok,10000,18000',
      '蝦皮廣告,20000,110000',
    ].join('\n'),
    rows: 7,
    hint: '第一列是欄位名稱：通路、花費、營收。新通路花費填 0。',
  },
] as const satisfies readonly FieldSpec[];

/** Splits an amount by weight with a per-item ceiling, re-spreading what the ceiling cuts. */
export function cappedSplit(amount: number, weights: readonly number[], cap: number): number[] {
  const result = weights.map(() => 0);
  let open = weights.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0);
  let left = amount;
  while (open.length && left > 1e-6) {
    const total = sum(open.map((i) => weights[i]!));
    const over = open.filter((i) => result[i]! + (left * weights[i]!) / total > cap + 1e-6);
    if (over.length === 0) {
      for (const i of open) result[i]! += (left * weights[i]!) / total;
      left = 0;
    } else {
      for (const i of over) {
        left -= cap - result[i]!;
        result[i] = cap;
      }
      open = open.filter((i) => !over.includes(i));
    }
  }
  return result;
}

export const adBudget: ToolSpec = {
  id: 'ad-budget-split',
  fields: budgetFields,
  compute(values) {
    const total = readNumber(values, budgetFields, 'total');
    const target = readNumber(values, budgetFields, 'target');
    const exploreRate = readNumber(values, budgetFields, 'explore');
    const capRate = readNumber(values, budgetFields, 'cap');
    const channels = parseTable(
      readText(values, 'data'),
      [
        {
          key: 'name',
          label: '通路',
          aliases: ['通路', '渠道', 'channel', '平台'],
          required: true,
        },
        {
          key: 'spend',
          label: '花費',
          aliases: ['花費', '廣告費', 'spend', 'cost'],
          required: true,
        },
        { key: 'revenue', label: '營收', aliases: ['營收', '銷售額', 'revenue'], required: true },
      ],
      '通路數據',
    ).map((r) => {
      const spend = parseCell(r.get('spend'), '花費', r.line);
      const revenue = parseCell(r.get('revenue'), '營收', r.line);
      const roas = spend > 0 ? revenue / spend : undefined;
      return {
        name: r.get('name') || `第 ${r.line} 行`,
        spend,
        revenue,
        roas,
        core: roas !== undefined && roas >= target,
      };
    });
    const core = channels.filter((c) => c.core);
    const trial = channels.filter((c) => !c.core);
    if (core.length === 0)
      throw new InputError('沒有通路達到目標 ROAS，請調低目標或先檢查各通路成效。');
    const cap = total * capRate;
    const exploreBudget = trial.length ? total * exploreRate : 0;
    const exploreEach = trial.length ? Math.min(cap, exploreBudget / trial.length) : 0;
    const coreBudget = total - exploreEach * trial.length;
    const coreSplit = cappedSplit(
      coreBudget,
      core.map((c) => c.revenue),
      cap,
    );
    const allocation = new Map<string, number>();
    core.forEach((c, i) => allocation.set(c.name, coreSplit[i]!));
    for (const c of trial) allocation.set(c.name, exploreEach);
    const allocated = sum([...allocation.values()]);
    const unallocated = total - allocated;
    const rows = channels.map((c) => {
      const budget = allocation.get(c.name) ?? 0;
      const expected = c.roas !== undefined ? budget * c.roas : Number.NaN;
      return { ...c, budget, expected };
    });
    const expectedRevenue = sum(
      rows.filter((r) => Number.isFinite(r.expected)).map((r) => r.expected),
    );
    const notes: string[] = [];
    if (trial.length === 0) notes.push('所有通路都達到目標 ROAS，探索預算併入主力預算。');
    if (unallocated > 1)
      notes.push(
        `每個通路都到上限，還有 ${formatMoney(unallocated)} 沒有分配，可以調高單一通路上限或新增通路。`,
      );
    for (const r of rows.filter((x) => x.core && x.budget >= cap - 1))
      notes.push(`${r.name} 已經到單一通路上限 ${formatPercent(capRate, 0)}。`);
    return {
      metrics: [
        {
          label: '預估營收',
          value: formatMoney(expectedRevenue),
          note: '用各通路上個月 ROAS 估算',
        },
        {
          label: '預估 ROAS',
          value: allocated > 0 ? formatTimes(expectedRevenue / allocated) : '—',
        },
        { label: '主力預算', value: formatMoney(sum(coreSplit)), note: `${core.length} 個通路` },
        {
          label: '探索預算',
          value: formatMoney(exploreEach * trial.length),
          note: `${trial.length} 個通路`,
        },
      ],
      tables: [
        {
          caption: '預算分配',
          headers: ['通路', '上個月 ROAS', '分類', '分配預算', '占比', '預估營收', '規則'],
          rows: rows.map((r) => [
            r.name,
            r.roas !== undefined ? formatTimes(r.roas) : '新通路',
            r.core ? '主力' : '探索',
            formatMoney(r.budget),
            formatPercent(r.budget / total),
            Number.isFinite(r.expected) ? formatMoney(r.expected) : '—',
            r.core
              ? `ROAS ≥ ${formatTimes(target)}，依上個月營收占比分配主力預算`
              : r.roas === undefined
                ? '沒有花費紀錄，平分探索預算'
                : `ROAS < ${formatTimes(target)}，平分探索預算`,
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '假設每個通路的 ROAS 和上個月一樣。預算加倍時 ROAS 通常會下降，預估營收偏樂觀。',
    '主力預算依上個月營收占比分配，單一通路超過上限時，多出的部分再分給其他主力通路。',
    '探索預算平分給沒達標或沒有紀錄的通路，用來測試新受眾或新素材。',
  ],
};

// ---------- 廣告素材疲勞檢查 ----------

const fatigueSample = (() => {
  const lines = ['日期,廣告名稱,曝光次數,連結點擊次數,花費金額,成果,頻率'];
  const a = {
    freq: [1.2, 1.3, 1.4, 1.6, 1.8, 2.0, 2.2],
    clicks: [100, 98, 95, 80, 70, 65, 60],
    results: [10, 10, 9, 8, 7, 7, 6],
  };
  const b = {
    freq: [1.1, 1.1, 1.2, 1.1, 1.2, 1.2, 1.2],
    clicks: [80, 82, 79, 80, 81, 78, 80],
    results: [8, 8, 8, 6, 5, 5, 4],
  };
  for (let d = 0; d < 7; d++) {
    const date = `2026-12-${String(d + 1).padStart(2, '0')}`;
    lines.push(`${date},春季新品-影片A,5000,${a.clicks[d]},2000,${a.results[d]},${a.freq[d]}`);
    lines.push(`${date},春季新品-圖片B,4000,${b.clicks[d]},1500,${b.results[d]},${b.freq[d]}`);
    if (d < 4) lines.push(`${date},再行銷-輪播,3000,60,1000,5,1.5`);
  }
  return lines.join('\n');
})();

const fatigueFields = [
  {
    key: 'data',
    label: '每日廣告報表',
    kind: 'textarea',
    default: fatigueSample,
    rows: 10,
    hint: '從 Meta 廣告管理員匯出「依天細分」的報表，需要日期、廣告名稱、曝光、連結點擊、花費、成果欄位；頻率可省略。',
  },
  {
    key: 'freqUp',
    label: '頻率上升門檻',
    kind: 'percent',
    default: '20',
    unit: '%',
    min: 1,
    max: 500,
  },
  {
    key: 'ctrDown',
    label: '點擊率下降門檻',
    kind: 'percent',
    default: '20',
    unit: '%',
    min: 1,
    max: 99,
  },
  {
    key: 'costUp',
    label: '成果成本上升門檻',
    kind: 'percent',
    default: '20',
    unit: '%',
    min: 1,
    max: 500,
  },
  {
    key: 'minImpressions',
    label: '每段最少曝光',
    kind: 'integer',
    default: '1000',
    unit: '次',
    min: 0,
  },
  {
    key: 'budgetFactor',
    label: '預算大改倍數',
    kind: 'number',
    default: '2',
    unit: '倍',
    min: 1.1,
    max: 100,
    hint: '近期日均花費和前期差超過這個倍數，就不判斷。',
  },
] as const satisfies readonly FieldSpec[];

const fatigueColumns = [
  {
    key: 'date',
    label: '日期',
    aliases: ['日期', '天', '報告開始', 'day', 'date', 'reportingstarts'],
    required: true,
  },
  { key: 'ad', label: '廣告名稱', aliases: ['廣告名稱', '廣告', 'adname', 'ad'], required: true },
  {
    key: 'impressions',
    label: '曝光次數',
    aliases: ['曝光次數', '曝光', 'impressions'],
    required: true,
  },
  {
    key: 'clicks',
    label: '連結點擊次數',
    aliases: ['連結點擊次數', '連結點擊', '點擊', 'linkclicks', 'clicks'],
    required: true,
  },
  {
    key: 'spend',
    label: '花費金額',
    aliases: ['花費金額', '花費金額twd', '花費', 'amountspent', 'amountspenttwd', 'spend'],
    required: true,
  },
  {
    key: 'results',
    label: '成果',
    aliases: ['成果', '購買', '轉換', 'results', 'purchases', 'conversions'],
    required: true,
  },
  { key: 'frequency', label: '頻率', aliases: ['頻率', 'frequency'] },
] as const;

interface Window {
  impressions: number;
  clicks: number;
  spend: number;
  results: number;
  frequency: number | undefined;
  days: number;
}

function aggregate(
  days: readonly {
    impressions: number;
    clicks: number;
    spend: number;
    results: number;
    frequency: number | undefined;
  }[],
): Window {
  const freqs = days.map((d) => d.frequency).filter((f): f is number => f !== undefined);
  return {
    impressions: sum(days.map((d) => d.impressions)),
    clicks: sum(days.map((d) => d.clicks)),
    spend: sum(days.map((d) => d.spend)),
    results: sum(days.map((d) => d.results)),
    frequency: freqs.length === days.length && freqs.length ? sum(freqs) / freqs.length : undefined,
    days: days.length,
  };
}

const change = (before: number, after: number) => (before > 0 ? after / before - 1 : Number.NaN);

export const adFatigue: ToolSpec = {
  id: 'ad-fatigue',
  fields: fatigueFields,
  compute(values) {
    const freqUp = readNumber(values, fatigueFields, 'freqUp');
    const ctrDown = readNumber(values, fatigueFields, 'ctrDown');
    const costUp = readNumber(values, fatigueFields, 'costUp');
    const minImpressions = readNumber(values, fatigueFields, 'minImpressions');
    const budgetFactor = readNumber(values, fatigueFields, 'budgetFactor');
    const rows = parseTable(readText(values, 'data'), fatigueColumns, '廣告報表');
    const byAd = new Map<
      string,
      {
        date: string;
        impressions: number;
        clicks: number;
        spend: number;
        results: number;
        frequency: number | undefined;
      }[]
    >();
    for (const r of rows) {
      const ad = r.get('ad');
      if (!ad) throw new InputError(`第 ${r.line} 行沒有廣告名稱。`);
      const date = r.get('date');
      if (!date) throw new InputError(`第 ${r.line} 行沒有日期。`);
      const freqText = r.get('frequency');
      const day = {
        date,
        impressions: parseCell(r.get('impressions'), '曝光次數', r.line),
        clicks: parseCell(r.get('clicks'), '連結點擊次數', r.line, true),
        spend: parseCell(r.get('spend'), '花費金額', r.line, true),
        results: parseCell(r.get('results'), '成果', r.line, true),
        frequency: freqText === '' ? undefined : parseCell(freqText, '頻率', r.line),
      };
      const list = byAd.get(ad) ?? [];
      list.push(day);
      byAd.set(ad, list);
    }

    const verdicts = [...byAd.entries()].map(([ad, daysRaw]) => {
      const days = [...daysRaw].sort((a, b) => a.date.localeCompare(b.date));
      const empty = {
        ad,
        before: undefined as Window | undefined,
        after: undefined as Window | undefined,
        start: '',
      };
      if (days.length < 6)
        return {
          ...empty,
          action: '判斷不了',
          reason: `只有 ${days.length} 天資料，至少要 6 天。`,
        };
      const before = aggregate(days.slice(0, 3));
      const after = aggregate(days.slice(-3));
      const base = { ...empty, before, after };
      if (before.impressions < minImpressions || after.impressions < minImpressions)
        return {
          ...base,
          action: '判斷不了',
          reason: `前 3 天或最近 3 天曝光少於 ${formatNumber(minImpressions)} 次。`,
        };
      const spendRatio = before.spend > 0 ? after.spend / before.spend : Infinity;
      if (spendRatio > budgetFactor || spendRatio < 1 / budgetFactor)
        return {
          ...base,
          action: '判斷不了',
          reason: `花費變成前期的 ${formatTimes(spendRatio)}，預算改動太大。`,
        };
      if (before.results === 0)
        return { ...base, action: '判斷不了', reason: '前 3 天沒有成果，無法比較成果成本。' };
      if (after.results === 0)
        return {
          ...base,
          action: '檢查追蹤與結帳',
          reason: '最近 3 天成果歸零，先確認追蹤碼、商品頁和結帳流程。',
        };
      const ctrBefore = before.clicks / before.impressions;
      const ctrAfter = after.clicks / after.impressions;
      const costBefore = before.spend / before.results;
      const costAfter = after.spend / after.results;
      const freqRise =
        before.frequency !== undefined && after.frequency !== undefined
          ? change(before.frequency, after.frequency)
          : Number.NaN;
      const isFreqUp = freqRise >= freqUp - 1e-9;
      const isCtrDown = change(ctrBefore, ctrAfter) <= -ctrDown + 1e-9;
      const isCostUp = change(costBefore, costAfter) >= costUp - 1e-9;
      const spendUp = spendRatio >= 1.2;
      let action = '維持';
      let reason = '頻率、點擊率和成果成本都沒有超過門檻。';
      if (isFreqUp && isCtrDown) {
        action = '換素材';
        reason = '頻率上升、點擊率下降：同一批人看太多次，素材疲乏。';
      } else if (isFreqUp && isCostUp) {
        action = spendUp ? '降預算' : '換受眾';
        reason = spendUp
          ? '頻率和成本上升、點擊率沒掉，而且有加預算：受眾不夠大，先把預算降回來。'
          : '頻率和成本上升、點擊率沒掉：受眾已經被打完，換或擴大受眾。';
      } else if (isCtrDown && isCostUp) {
        action = '換切角';
        reason = '點擊率下降、成本上升，但頻率沒升：新觀眾對這個訴求沒興趣，換不同切角的素材。';
      } else if (isCostUp) {
        action = '檢查頁面與結帳';
        reason = '只有成果成本上升：廣告本身正常，檢查商品頁、價格、庫存和結帳流程。';
      } else if (Number.isNaN(freqRise) && isCtrDown) {
        action = '換素材';
        reason = '點擊率下降（報表沒有頻率欄位，無法確認是否看太多次）。';
      }
      let start = '';
      if (isCtrDown) {
        const line = ctrBefore * (1 - ctrDown);
        start =
          days.slice(3).find((d) => d.impressions > 0 && d.clicks / d.impressions <= line)?.date ??
          '';
      }
      return { ...base, action, reason, start };
    });

    const act = verdicts.filter((v) => !['維持', '判斷不了'].includes(v.action));
    const pct = (w: Window | undefined, f: (w: Window) => number) => (w ? f(w) : Number.NaN);
    const ctr = (w: Window) => (w.impressions ? w.clicks / w.impressions : Number.NaN);
    const cost = (w: Window) => (w.results ? w.spend / w.results : Number.NaN);
    const { rows: shown } = capRows(verdicts);
    return {
      metrics: [
        { label: '需要處理的廣告', value: `${act.length} 支`, tone: act.length ? 'warn' : 'good' },
        { label: '廣告數', value: `${verdicts.length} 支` },
        {
          label: '判斷不了',
          value: `${verdicts.filter((v) => v.action === '判斷不了').length} 支`,
        },
      ],
      tables: [
        {
          caption: '每支廣告的判斷',
          headers: [
            '廣告',
            '建議',
            '頻率 前→後',
            '點擊率 前→後',
            '成果成本 前→後',
            '疲勞開始',
            '理由',
          ],
          rows: shown.map((v) => [
            v.ad,
            v.action,
            v.before?.frequency !== undefined && v.after?.frequency !== undefined
              ? `${v.before.frequency.toFixed(2)} → ${v.after.frequency.toFixed(2)}`
              : '—',
            v.before
              ? `${formatPercent(pct(v.before, ctr), 2)} → ${formatPercent(pct(v.after, ctr), 2)}`
              : '—',
            v.before
              ? `${formatMoney(pct(v.before, cost))} → ${formatMoney(pct(v.after, cost))}`
              : '—',
            v.start || '—',
            v.reason,
          ]),
        },
        {
          caption: '判斷規則（由上往下）',
          headers: ['條件', '建議'],
          rows: [
            ['少於 6 天、曝光太少、預算大改或前期沒有成果', '判斷不了'],
            ['最近 3 天成果歸零', '檢查追蹤與結帳'],
            [
              `頻率升 ≥ ${formatPercent(freqUp, 0)} 且點擊率降 ≥ ${formatPercent(ctrDown, 0)}`,
              '換素材',
            ],
            [
              `頻率升且成本升 ≥ ${formatPercent(costUp, 0)}，點擊率沒掉`,
              '有加預算 20% 以上：降預算；否則換受眾',
            ],
            ['點擊率降且成本升，頻率沒升', '換切角'],
            ['只有成本升', '檢查頁面與結帳'],
          ],
        },
      ],
    };
  },
  limits: [
    '每支廣告用前 3 天當基準、最近 3 天比較。點擊率 = 連結點擊 ÷ 曝光，成果成本 = 花費 ÷ 成果，頻率取每日平均。',
    '門檻是經驗值，不是 Meta 官方標準。請依你的產業和預算調整。',
    '跨越檔期（例如雙 11 前後）的資料會讓點擊率和成本自然變動，請只比較同一個檔期內的日子。',
    '疲勞開始日是基準期後第一天點擊率低於門檻的日期。',
  ],
};

// ---------- 搜尋字詞報表檢查 ----------

const termsFields = [
  {
    key: 'data',
    label: '搜尋字詞報表',
    kind: 'textarea',
    default: [
      '搜尋字詞,點擊,費用,轉換',
      '保溫瓶 推薦,320,4800,12',
      '保溫瓶 500ml,180,2700,9',
      '保溫瓶 評價,140,2100,0',
      '保溫瓶 ptt,95,1300,0',
      '免費 保溫瓶,60,620,0',
      '不鏽鋼保溫杯,210,3600,4',
      '保溫瓶 清洗,40,380,0',
      '真空保溫瓶,150,2600,3',
      '保溫瓶 品牌,85,1500,1',
    ].join('\n'),
    rows: 10,
    hint: '從 Google Ads 下載搜尋字詞報表，需要搜尋字詞、點擊、費用、轉換欄位。',
  },
  { key: 'wasteCost', label: '零轉換花費門檻', kind: 'money', default: '1000', unit: '元', min: 0 },
  {
    key: 'minConversions',
    label: '加碼最少轉換數',
    kind: 'number',
    default: '3',
    unit: '次',
    min: 1,
  },
  { key: 'days', label: '報表天數', kind: 'integer', default: '28', unit: '天', min: 1, max: 366 },
  {
    key: 'lowIntent',
    label: '低購買意圖字詞',
    kind: 'text',
    default: '免費、評價、ptt、dcard、教學、怎麼用、清洗、二手、維修、徵才',
    hint: '零轉換且含這些字的搜尋字詞，列為負面關鍵字候選。',
    wide: true,
  },
] as const satisfies readonly FieldSpec[];

export const searchTermsReview: ToolSpec = {
  id: 'search-terms-review',
  fields: termsFields,
  compute(values) {
    const wasteCost = readNumber(values, termsFields, 'wasteCost');
    const minConversions = readNumber(values, termsFields, 'minConversions');
    const days = readNumber(values, termsFields, 'days');
    const lowIntent = splitList(readText(values, 'lowIntent')).map((w) => w.toLowerCase());
    const terms = parseTable(
      readText(values, 'data'),
      [
        {
          key: 'term',
          label: '搜尋字詞',
          aliases: ['搜尋字詞', '搜尋字詞報表', 'searchterm', '字詞', '關鍵字'],
          required: true,
        },
        { key: 'clicks', label: '點擊', aliases: ['點擊', '點擊次數', 'clicks'] },
        { key: 'cost', label: '費用', aliases: ['費用', '成本', '花費', 'cost'], required: true },
        {
          key: 'conversions',
          label: '轉換',
          aliases: ['轉換', '轉換次數', 'conversions', 'conv.'],
          required: true,
        },
      ],
      '搜尋字詞報表',
    ).map((r) => ({
      term: r.get('term'),
      clicks: parseCell(r.get('clicks'), '點擊', r.line, true),
      cost: parseCell(r.get('cost'), '費用', r.line),
      conversions: parseCell(r.get('conversions'), '轉換', r.line, true),
    }));
    const converting = terms.filter((t) => t.conversions > 0);
    const cpaLine = median(converting.map((t) => t.cost / t.conversions));
    const negative: { term: string; cost: number; clicks: number; rule: string }[] = [];
    const winners: { term: string; conversions: number; cpa: number; rule: string }[] = [];
    for (const t of terms) {
      if (t.conversions === 0) {
        const word = lowIntent.find((w) => t.term.toLowerCase().includes(w));
        if (t.cost >= wasteCost && t.cost > 0)
          negative.push({ ...t, rule: `零轉換且花費 ≥ ${formatMoney(wasteCost)}` });
        else if (word && t.cost > 0) negative.push({ ...t, rule: `零轉換且含低意圖字「${word}」` });
      } else {
        const cpa = t.cost / t.conversions;
        if (t.conversions >= minConversions && cpa <= cpaLine)
          winners.push({
            term: t.term,
            conversions: t.conversions,
            cpa,
            rule: `轉換 ≥ ${minConversions} 且 CPA ≤ 中位數 ${formatMoney(cpaLine)}`,
          });
      }
    }
    negative.sort((a, b) => b.cost - a.cost);
    winners.sort((a, b) => a.cpa - b.cpa);
    const wasted = sum(negative.map((n) => n.cost));
    const totalCost = sum(terms.map((t) => t.cost));
    const monthly = (wasted * 30) / days;
    const tables: ResultTable[] = [
      {
        caption: '負面關鍵字候選',
        headers: ['搜尋字詞', '費用', '點擊', '規則'],
        rows: capRows(negative).rows.map((n) => [
          n.term,
          formatMoney(n.cost),
          formatNumber(n.clicks),
          n.rule,
        ]),
      },
      {
        caption: '加碼字詞',
        headers: ['搜尋字詞', '轉換', 'CPA', '規則'],
        rows: capRows(winners).rows.map((w) => [
          w.term,
          formatNumber(w.conversions),
          formatMoney(w.cpa),
          w.rule,
        ]),
      },
    ];
    return {
      metrics: [
        {
          label: '每月可省',
          value: formatMoney(monthly),
          tone: monthly > 0 ? 'warn' : 'good',
          note: `報表期間浪費 ${formatMoney(wasted)} × 30 ÷ ${days} 天`,
        },
        { label: '負面候選', value: `${negative.length} 個` },
        { label: '加碼字詞', value: `${winners.length} 個` },
        { label: '浪費占總花費', value: totalCost > 0 ? formatPercent(wasted / totalCost) : '—' },
      ],
      tables,
      notes: [
        ...(negative.length ? ['負面關鍵字先用詞組比對加入，避免擋掉相近但有轉換的字詞。'] : []),
        ...(converting.length === 0
          ? ['報表裡沒有任何轉換，無法挑出加碼字詞。請確認轉換追蹤有沒有設定。']
          : []),
      ],
    };
  },
  limits: [
    '只用報表數字和你填的低意圖字詞判斷，不判斷字詞和商品的相關性。加入負面關鍵字前請逐一確認。',
    '每月可省是把報表期間的浪費換算成 30 天，假設流量和出價不變。',
    'CPA 中位數只用有轉換的字詞計算。',
  ],
};

// ---------- KOL 合作報價 ----------

const kolModes = { fixed: '固定業配費', commission: '銷售分潤', hybrid: '業配費＋分潤' } as const;

const kolFields = [
  {
    key: 'mode',
    label: '合作方式',
    kind: 'select',
    default: 'hybrid',
    options: Object.entries(kolModes).map(([value, label]) => ({ value, label })),
  },
  { key: 'followers', label: '粉絲數', kind: 'integer', default: '50000', unit: '人', min: 1 },
  {
    key: 'engagement',
    label: '平均互動率',
    kind: 'percent',
    default: '3',
    unit: '%',
    min: 0,
    max: 100,
    hint: '請 KOL 提供近期貼文的後台數據。',
  },
  {
    key: 'cpe',
    label: '每次互動成本',
    kind: 'money',
    default: '5',
    unit: '元',
    min: 0,
    hint: '用你過去合作或廣告的實際數字。',
  },
  {
    key: 'reach',
    label: '觸及率',
    kind: 'percent',
    default: '20',
    unit: '%',
    min: 0,
    max: 100,
    hint: '貼文觸及人數占粉絲數的比例。',
  },
  { key: 'ctr', label: '點擊率', kind: 'percent', default: '2', unit: '%', min: 0, max: 100 },
  { key: 'cvr', label: '購買轉換率', kind: 'percent', default: '3', unit: '%', min: 0, max: 100 },
  { key: 'aov', label: '客單價', kind: 'money', default: '1200', unit: '元', min: 0 },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '50', unit: '%', min: 0, max: 100 },
  {
    key: 'targetNet',
    label: '目標淨利率',
    kind: 'percent',
    default: '15',
    unit: '%',
    min: 0,
    max: 100,
  },
  { key: 'fee', label: '業配費', kind: 'money', default: '6000', unit: '元', min: 0 },
  {
    key: 'commission',
    label: '分潤比例',
    kind: 'percent',
    default: '20',
    unit: '%',
    min: 0,
    max: 100,
  },
] as const satisfies readonly FieldSpec[];

export const kolDeal: ToolSpec = {
  id: 'kol-deal',
  fields: kolFields,
  compute(values) {
    const mode = (
      readText(values, 'mode') in kolModes ? readText(values, 'mode') : 'hybrid'
    ) as keyof typeof kolModes;
    const n = (key: (typeof kolFields)[number]['key']) => readNumber(values, kolFields, key);
    const followers = n('followers');
    const engagement = n('engagement');
    const cpe = n('cpe');
    const aov = n('aov');
    const margin = n('margin');
    const targetNet = n('targetNet');
    const fee = mode === 'commission' ? 0 : n('fee');
    const rate = mode === 'fixed' ? 0 : n('commission');
    const quote = followers * engagement * cpe;
    const reach = followers * n('reach');
    const clicks = reach * n('ctr');
    const orders = clicks * n('cvr');
    const revenue = orders * aov;
    const gross = revenue * margin;
    const commissionCost = revenue * rate;
    const cost = fee + commissionCost;
    const net = gross - cost;
    const maxRate = Math.max(0, margin - targetNet);
    const unitProfit = aov * (margin - rate);
    const breakeven = fee === 0 ? 0 : unitProfit > 0 ? Math.ceil(fee / unitProfit) : Infinity;
    const notes: string[] = [];
    if (rate > maxRate)
      notes.push(
        `分潤 ${formatPercent(rate, 0)} 超過上限 ${formatPercent(maxRate, 0)}，每筆訂單達不到目標淨利率。`,
      );
    if (fee > 0 && quote > 0 && fee > quote * 1.5)
      notes.push(
        `業配費比參考報價高 ${formatPercent(fee / quote - 1, 0)}，可以用互動數據議價，或改成部分分潤。`,
      );
    if (fee > 0 && Number.isFinite(breakeven) && orders < breakeven)
      notes.push(
        `預估 ${formatNumber(Math.round(orders))} 筆訂單，比保底的 ${breakeven} 筆少，這次合作可能虧錢。`,
      );
    if (!Number.isFinite(breakeven)) notes.push('分潤比例大於等於毛利率，賣越多虧越多。');
    return {
      metrics: [
        {
          label: '合作淨利',
          value: formatMoney(net),
          tone: net >= 0 ? 'good' : 'bad',
          note: '毛利 − 業配費 − 分潤',
        },
        { label: '參考報價', value: formatMoney(quote), note: '粉絲數 × 互動率 × 每次互動成本' },
        { label: '分潤上限', value: formatPercent(maxRate, 0), note: '毛利率 − 目標淨利率' },
        {
          label: '保底訂單數',
          value: fee === 0 ? '不需要' : Number.isFinite(breakeven) ? `${breakeven} 筆` : '無法回本',
          note: '回收業配費需要的訂單',
        },
        { label: '投資報酬率', value: cost > 0 ? formatPercent(net / cost) : '—' },
      ],
      tables: [
        {
          caption: '預估明細',
          headers: ['項目', '公式', '數值'],
          rows: [
            ['觸及人數', '粉絲數 × 觸及率', formatNumber(Math.round(reach))],
            ['點擊', '觸及 × 點擊率', formatNumber(Math.round(clicks))],
            ['訂單', '點擊 × 購買轉換率', formatNumber(orders)],
            ['營收', '訂單 × 客單價', formatMoney(revenue)],
            ['毛利', '營收 × 毛利率', formatMoney(gross)],
            ['業配費', kolModes[mode], formatMoney(fee)],
            ['分潤', `營收 × ${formatPercent(rate, 0)}`, formatMoney(commissionCost)],
            ['每筆訂單毛利', '客單價 × (毛利率 − 分潤比例)', formatMoney(unitProfit)],
          ],
        },
      ],
      notes,
    };
  },
  limits: [
    '本站沒有內建產業互動成本或觸及率基準，所有比例都用你填的數字。',
    '參考報價只用互動數估算，KOL 的內容品質、受眾輪廓和授權範圍也會影響價格。',
    '合約至少寫清楚：交付內容與次數、上架期間、素材授權範圍、分潤計算與對帳方式、退貨是否扣回分潤，以及貼文標示業配合作的方式。',
  ],
};

export const adTools: readonly ToolSpec[] = [adBudget, adFatigue, searchTermsReview, kolDeal];
