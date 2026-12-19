import {
  formatMoney,
  formatNumber,
  formatPercent,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type ToolSpec,
} from '../format';
import { normalCdf, normalInv } from './stats';

const confidenceOptions = [
  { value: '90', label: '90%' },
  { value: '95', label: '95%' },
  { value: '99', label: '99%' },
] as const;

/**
 * Per-group sample size for a two-sided two-proportion z test (Fleiss, no
 * continuity correction):
 * n = (z₁₋α/₂·√(2p̄(1−p̄)) + z₁₋β·√(p₁(1−p₁)+p₂(1−p₂)))² ÷ (p₂−p₁)²
 */
export function sampleSizePerGroup(p1: number, p2: number, alpha: number, power: number): number {
  const za = normalInv(1 - alpha / 2);
  const zb = normalInv(power);
  const pBar = (p1 + p2) / 2;
  const numerator =
    za * Math.sqrt(2 * pBar * (1 - pBar)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));
  return Math.ceil((numerator * numerator) / ((p2 - p1) * (p2 - p1)));
}

/** Pooled two-proportion z test; returns z and the two-sided p-value. */
export function twoProportionTest(x1: number, n1: number, x2: number, n2: number) {
  const pooled = (x1 + x2) / (n1 + n2);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2));
  if (se === 0) return { z: 0, p: 1 };
  const z = (x2 / n2 - x1 / n1) / se;
  return { z, p: 2 * (1 - normalCdf(Math.abs(z))) };
}

const resultFields = [
  { key: 'visitorsA', label: 'A 組訪客數', kind: 'integer', default: '10000', unit: '人', min: 1 },
  { key: 'conversionsA', label: 'A 組轉換數', kind: 'integer', default: '300', unit: '次', min: 0 },
  {
    key: 'revenueA',
    label: 'A 組營收',
    kind: 'money',
    default: '360000',
    unit: '元',
    min: 0,
    hint: '沒有營收資料就填 0。',
  },
  { key: 'visitorsB', label: 'B 組訪客數', kind: 'integer', default: '10000', unit: '人', min: 1 },
  { key: 'conversionsB', label: 'B 組轉換數', kind: 'integer', default: '360', unit: '次', min: 0 },
  { key: 'revenueB', label: 'B 組營收', kind: 'money', default: '432000', unit: '元', min: 0 },
  {
    key: 'confidence',
    label: '信心水準',
    kind: 'select',
    default: '95',
    options: confidenceOptions,
  },
  { key: 'days', label: '測試天數', kind: 'integer', default: '14', unit: '天', min: 1, max: 365 },
  {
    key: 'monthly',
    label: '每月總訪客數',
    kind: 'integer',
    default: '30000',
    unit: '人',
    min: 0,
    hint: '用來估算全部改用勝出版本後，每月營收的差異。',
  },
] as const satisfies readonly FieldSpec[];

export const abTestResult: ToolSpec = {
  id: 'ab-test-result',
  fields: resultFields,
  compute(values) {
    const n1 = readNumber(values, resultFields, 'visitorsA');
    const x1 = readNumber(values, resultFields, 'conversionsA');
    const r1 = readNumber(values, resultFields, 'revenueA');
    const n2 = readNumber(values, resultFields, 'visitorsB');
    const x2 = readNumber(values, resultFields, 'conversionsB');
    const r2 = readNumber(values, resultFields, 'revenueB');
    const days = readNumber(values, resultFields, 'days');
    const monthly = readNumber(values, resultFields, 'monthly');
    const level = Number(readText(values, 'confidence')) / 100;
    if (x1 > n1) throw new InputError('「A 組轉換數」不能大於「A 組訪客數」。');
    if (x2 > n2) throw new InputError('「B 組轉換數」不能大於「B 組訪客數」。');
    const alpha = 1 - level;
    const p1 = x1 / n1;
    const p2 = x2 / n2;
    const { z, p } = twoProportionTest(x1, n1, x2, n2);
    const significant = p < alpha;
    const zCrit = normalInv(1 - alpha / 2);
    const seDiff = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2);
    const low = p2 - p1 - zCrit * seDiff;
    const high = p2 - p1 + zCrit * seDiff;
    const lift = p1 > 0 ? (p2 - p1) / p1 : Number.NaN;
    const rpv1 = r1 / n1;
    const rpv2 = r2 / n2;
    const winner = !significant ? null : p2 > p1 ? 'B' : 'A';
    const monthlyGain = monthly * Math.abs(rpv2 - rpv1);
    const levelText = formatPercent(level, 0);

    const notes: string[] = [];
    notes.push(
      significant
        ? `p 值 ${p.toFixed(4)} 小於 ${alpha.toFixed(2)}，在 ${levelText} 信心水準下，${winner} 版的轉換率比較高。`
        : `p 值 ${p.toFixed(4)} 不小於 ${alpha.toFixed(2)}，在 ${levelText} 信心水準下還不能說兩版有差異。`,
    );
    if (p1 !== p2 && p1 > 0 && p2 > 0) {
      const needed = sampleSizePerGroup(p1, p2, alpha, 0.8);
      if (Math.min(n1, n2) < needed)
        notes.push(
          `要在檢定力 80% 下偵測到目前這麼大的差異，每組約需 ${formatNumber(needed)} 人，現在還不夠。`,
        );
    }
    if (days < 7) notes.push('測試不到 7 天，週間和週末的差異還沒涵蓋，建議跑滿一週再判斷。');
    const total = n1 + n2;
    const chi = (2 * (n1 - n2) ** 2) / total;
    const srmP = 2 * (1 - normalCdf(Math.sqrt(chi)));
    if (srmP < 0.001)
      notes.push(
        `兩組人數比例 ${formatPercent(n1 / total)} 比 ${formatPercent(n2 / total)}，如果你設定的是平均分流，分流可能有問題，請先檢查再看結果。`,
      );
    if (winner && monthly > 0 && rpv1 !== rpv2)
      notes.push(
        `${rpv2 > rpv1 ? 'B' : 'A'} 版每位訪客帶來的營收比較高，全部改用後每月營收約多 ${formatMoney(monthlyGain)}。`,
      );

    return {
      metrics: [
        {
          label: '結果',
          value: winner ? `${winner} 版勝出` : '差異不顯著',
          tone: winner ? 'good' : 'warn',
          note: `${levelText} 信心水準`,
        },
        { label: 'p 值', value: p.toFixed(4), note: `z = ${z.toFixed(3)}` },
        { label: '統計信心', value: formatPercent(1 - p, 1), note: '1 − p 值' },
        {
          label: 'B 相對 A 的轉換率提升',
          value: Number.isFinite(lift) ? formatPercent(lift) : '—',
        },
        {
          label: `轉換率差異的 ${levelText} 信賴區間`,
          value: `${formatPercent(low, 2)} ～ ${formatPercent(high, 2)}`,
        },
        {
          label: '每月營收差異',
          value: winner ? formatMoney(monthlyGain) : '—',
          note: winner ? '每位訪客營收差 × 每月訪客數' : '差異不顯著時不估算',
        },
      ],
      tables: [
        {
          caption: '各組數據',
          headers: ['組別', '訪客數', '轉換數', '轉換率', '營收', '每位訪客營收', '客單價'],
          rows: [
            ['A', n1, x1, p1, r1],
            ['B', n2, x2, p2, r2],
          ].map(([g, n, x, rate, r]) => [
            String(g),
            formatNumber(Number(n)),
            formatNumber(Number(x)),
            formatPercent(Number(rate), 2),
            formatMoney(Number(r)),
            `NT$${(Number(r) / Number(n)).toFixed(2)}`,
            Number(x) > 0 ? formatMoney(Number(r) / Number(x)) : '—',
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '檢定方法：雙比例 z 檢定（合併比例估計標準誤），雙尾。z = (p_B − p_A) ÷ √(p̄(1 − p̄)(1/n_A + 1/n_B))，p̄ 是兩組合併的轉換率。',
    'p 值小於 1 − 信心水準才算顯著。信賴區間用未合併的標準誤：(p_B − p_A) ± z × √(p_A(1 − p_A)/n_A + p_B(1 − p_B)/n_B)。',
    '所需樣本數用 Fleiss 公式（檢定力 80%、不含連續性校正）：n = (z₁₋α/₂√(2p̄(1 − p̄)) + z₁₋β√(p_A(1 − p_A) + p_B(1 − p_B)))² ÷ (p_B − p_A)²。',
    '分流檢查用卡方適合度檢定，假設兩組預期各占一半，p 值小於 0.001 才提醒。',
    '測試期間中途偷看結果、看到顯著就停，會讓誤判機率變高。請先決定樣本數，跑滿再看。',
    '每月營收差異只用每位訪客營收的點估計，沒有計算營收的顯著性。',
  ],
};

const goalDirections: Record<string, readonly (readonly [string, string])[]> = {
  title: [
    ['寫出具體數字', '把「大容量」改成「可裝 15 吋筆電」。'],
    ['換成使用情境', '用「通勤一個包就夠」取代規格描述。'],
    ['調整關鍵字位置', '把顧客最常搜尋的詞放到標題開頭。'],
  ],
  image: [
    ['情境照與去背照', '比較商品在使用場景中和白底照片的差異。'],
    ['第一張放細節', '把材質或做工特寫換到第一張。'],
    ['加上尺寸參照', '放人手或常見物品一起入鏡。'],
  ],
  price: [
    ['尾數定價', '比較 990 元和 1,000 元。'],
    ['組合價', '單件價與兩件組平均價並列。'],
    ['顯示原價', '比較有劃線原價和只顯示售價。'],
  ],
  copy: [
    ['先講問題', '開頭先描述顧客遇到的狀況，再介紹商品。'],
    ['加入顧客評價', '在說明前段放一則真實評價。'],
    ['縮短段落', '把長段落改成條列重點。'],
  ],
  cta: [
    ['按鈕文字', '比較「加入購物車」和「立即購買」。'],
    ['按鈕位置', '首屏就顯示按鈕，或固定在畫面底部。'],
    ['附加資訊', '在按鈕旁加上免運門檻或到貨時間。'],
  ],
};

const plannerFields = [
  {
    key: 'goal',
    label: '測試項目',
    kind: 'select',
    default: 'title',
    options: [
      { value: 'title', label: '商品標題' },
      { value: 'image', label: '主圖' },
      { value: 'price', label: '價格呈現' },
      { value: 'copy', label: '說明文案' },
      { value: 'cta', label: '購買按鈕' },
    ],
  },
  {
    key: 'daily',
    label: '每日訪客數',
    kind: 'integer',
    default: '500',
    unit: '人',
    min: 1,
    hint: '所有組別加總。',
  },
  {
    key: 'baseline',
    label: '目前轉換率',
    kind: 'percent',
    default: '2.5',
    unit: '%',
    min: 0.01,
    max: 99,
    step: 0.1,
  },
  {
    key: 'lift',
    label: '想偵測的相對提升',
    kind: 'percent',
    default: '20',
    unit: '%',
    min: 1,
    max: 1000,
    hint: '從 2.5% 提升到 3% 是 20%。',
  },
  {
    key: 'confidence',
    label: '信心水準',
    kind: 'select',
    default: '95',
    options: confidenceOptions,
  },
  {
    key: 'power',
    label: '檢定力',
    kind: 'select',
    default: '80',
    options: [
      { value: '80', label: '80%' },
      { value: '90', label: '90%' },
    ],
    hint: '真的有差異時，測得出來的機率。',
  },
  {
    key: 'groups',
    label: '組數',
    kind: 'integer',
    default: '2',
    unit: '組',
    min: 2,
    max: 10,
    hint: '包含原版。',
  },
] as const satisfies readonly FieldSpec[];

export const abTestSampleSize: ToolSpec = {
  id: 'ab-test-sample-size',
  fields: plannerFields,
  compute(values) {
    const daily = readNumber(values, plannerFields, 'daily');
    const p1 = readNumber(values, plannerFields, 'baseline');
    const lift = readNumber(values, plannerFields, 'lift');
    const groups = readNumber(values, plannerFields, 'groups');
    const alpha = 1 - Number(readText(values, 'confidence')) / 100;
    const power = Number(readText(values, 'power')) / 100;
    const p2 = p1 * (1 + lift);
    if (p2 >= 1) throw new InputError('目前轉換率加上提升幅度會超過 100%，請調低提升幅度。');
    const perGroup = sampleSizePerGroup(p1, p2, alpha, power);
    const total = perGroup * groups;
    const days = Math.ceil(total / daily);
    const scenarios = [0.1, 0.15, 0.2, 0.3, 0.5].map((l) => {
      const target = p1 * (1 + l);
      if (target >= 1) return [formatPercent(l, 0), '—', '—', '—'];
      const n = sampleSizePerGroup(p1, target, alpha, power);
      return [
        formatPercent(l, 0),
        formatPercent(target, 2),
        formatNumber(n),
        `${formatNumber(Math.ceil((n * groups) / daily))} 天`,
      ];
    });
    const goal = readText(values, 'goal');
    const notes: string[] = [];
    if (days > 90)
      notes.push(
        `要跑 ${formatNumber(days)} 天，時間太長，季節和活動的影響會混進結果。可以提高想偵測的提升幅度，或改測流量更大的頁面。`,
      );
    else if (days < 7) notes.push('算出來不到 7 天，仍建議跑滿 7 天，涵蓋週間和週末的差異。');
    if (groups > 2)
      notes.push(
        `${groups} 組同時比較時，至少有一組被誤判為勝出的機率會變高；可以把信心水準調到 99%。`,
      );
    return {
      metrics: [
        { label: '每組需要的訪客數', value: `${formatNumber(perGroup)} 人` },
        {
          label: '測試天數',
          value: `${formatNumber(Math.max(days, 1))} 天`,
          tone: days > 90 ? 'bad' : days < 7 ? 'warn' : 'good',
        },
        { label: '總訪客數', value: `${formatNumber(total)} 人` },
        { label: '目標轉換率', value: formatPercent(p2, 2) },
      ],
      tables: [
        {
          caption: '不同提升幅度需要的樣本',
          headers: ['相對提升', '目標轉換率', '每組訪客數', '測試天數'],
          rows: scenarios,
        },
        {
          caption: '變體設計方向',
          headers: ['方向', '做法'],
          rows: (goalDirections[goal] ?? goalDirections.title!).map((r) => [...r]),
        },
      ],
      notes,
    };
  },
  limits: [
    '雙尾雙比例 z 檢定的樣本數公式（Fleiss，不含連續性校正）：n = (z₁₋α/₂√(2p̄(1 − p̄)) + z₁₋β√(p₁(1 − p₁) + p₂(1 − p₂)))² ÷ (p₂ − p₁)²，p̄ = (p₁ + p₂) ÷ 2。',
    '測試天數 = 每組訪客數 × 組數 ÷ 每日訪客數，無條件進位。',
    '多組比較沒有做多重比較校正。',
    '變體設計方向是通用的起點，請依你的商品調整。',
  ],
};
