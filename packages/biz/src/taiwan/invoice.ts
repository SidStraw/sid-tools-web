import {
  formatMoney,
  formatNumber,
  InputError,
  readText,
  type FieldSpec,
  type ToolSpec,
} from '../format';
import { formatDay, parseDay } from './calendar';
import { invoiceDraws, invoicePrizes, type InvoiceDraw } from './data';

const latest = invoiceDraws[0]!;

const fields = [
  {
    key: 'invoices',
    label: '發票號碼',
    kind: 'textarea',
    default: ['AB-97606522', 'CD-12340352', 'EF-55556005', 'GH-11111111', 'AB-97606522'].join('\n'),
    rows: 8,
    hint: '一行一張，可以含英文字軌，也可以從 Excel 整欄貼上。',
  },
  {
    key: 'period',
    label: '期別',
    kind: 'select',
    default: latest.key,
    options: [
      ...invoiceDraws.map((d) => ({ value: d.key, label: `${d.label}（${d.drawDate} 開獎）` })),
      { value: 'custom', label: '自行輸入中獎號碼' },
    ],
  },
  {
    key: 'special',
    label: '特別獎號碼',
    kind: 'text',
    default: '',
    placeholder: '8 碼',
    hint: '期別選「自行輸入中獎號碼」時才會使用下面三格。',
  },
  { key: 'grand', label: '特獎號碼', kind: 'text', default: '', placeholder: '8 碼' },
  {
    key: 'first',
    label: '頭獎號碼',
    kind: 'text',
    default: '',
    placeholder: '8 碼，多組用逗號分開',
    wide: true,
  },
  {
    key: 'extra',
    label: '增開六獎',
    kind: 'text',
    default: '',
    placeholder: '3 碼，多組用逗號分開',
    hint: '財政部有增開六獎時填入，內建期別也適用。',
    wide: true,
  },
] as const satisfies readonly FieldSpec[];

const splitCodes = (text: string) =>
  text
    .split(/[\s,，、]+/)
    .map((s) => s.trim())
    .filter(Boolean);

function readWinning(values: Record<string, string>, period: string) {
  const extraCodes = splitCodes(readText(values, 'extra'));
  for (const code of extraCodes)
    if (!/^\d{3}$/.test(code)) throw new InputError('「增開六獎」每組要填 3 碼數字。');
  if (period !== 'custom') {
    const draw = invoiceDraws.find((d) => d.key === period) ?? latest;
    return {
      draw,
      special: draw.special,
      grand: draw.grand,
      first: draw.first,
      extra: [...draw.extraSixth, ...extraCodes],
    };
  }
  const eight = (key: 'special' | 'grand', label: string) => {
    const code = readText(values, key);
    if (code === '') return '';
    if (!/^\d{8}$/.test(code)) throw new InputError(`「${label}」要填 8 碼數字。`);
    return code;
  };
  const special = eight('special', '特別獎號碼');
  const grand = eight('grand', '特獎號碼');
  const first = splitCodes(readText(values, 'first'));
  for (const code of first)
    if (!/^\d{8}$/.test(code)) throw new InputError('「頭獎號碼」每組要填 8 碼數字。');
  if (!special && !grand && first.length === 0 && extraCodes.length === 0)
    throw new InputError('選了自行輸入，請至少填一組中獎號碼。');
  return { draw: null, special, grand, first, extra: extraCodes };
}

export interface Prize {
  label: string;
  amount: number;
}

/** The single highest prize an 8-digit number wins, or null. */
export function matchInvoice(
  number: string,
  winning: { special: string; grand: string; first: readonly string[]; extra: readonly string[] },
): Prize | null {
  if (winning.special && number === winning.special) return invoicePrizes.special;
  if (winning.grand && number === winning.grand) return invoicePrizes.grand;
  for (const tier of invoicePrizes.suffix) {
    if (winning.first.some((f) => f.slice(-tier.digits) === number.slice(-tier.digits)))
      return tier;
  }
  if (winning.extra.some((e) => number.endsWith(e))) return invoicePrizes.extraSixth;
  return null;
}

function claimText(draw: InvoiceDraw) {
  return `${formatDay(parseDay(draw.claimFrom)!)} 到 ${formatDay(parseDay(draw.claimTo)!)}`;
}

export const invoiceLottery: ToolSpec = {
  id: 'invoice-lottery',
  fields,
  compute(values) {
    const period = readText(values, 'period');
    const winning = readWinning(values, period);
    const lines = readText(values, 'invoices')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) throw new InputError('請在「發票號碼」貼上至少一張發票。');

    const seen = new Set<string>();
    let duplicates = 0;
    const unreadable: string[] = [];
    const wins: string[][] = [];
    const byPrize = new Map<string, { count: number; amount: number }>();
    let total = 0;
    for (const line of lines) {
      const compact = line.toUpperCase().replace(/[\s-]/g, '');
      const match = /^([A-Z]{2})?(\d{8})$/.exec(compact);
      if (!match) {
        unreadable.push(line);
        continue;
      }
      if (seen.has(compact)) {
        duplicates++;
        continue;
      }
      seen.add(compact);
      const prize = matchInvoice(match[2]!, winning);
      if (!prize) continue;
      total += prize.amount;
      wins.push([
        match[1] ? `${match[1]}-${match[2]}` : match[2]!,
        prize.label,
        formatMoney(prize.amount),
      ]);
      const entry = byPrize.get(prize.label) ?? { count: 0, amount: prize.amount };
      entry.count++;
      byPrize.set(prize.label, entry);
    }

    const notes: string[] = [];
    if (winning.draw)
      notes.push(`${winning.draw.label}期的領獎期間是 ${claimText(winning.draw)}，逾期不能領。`);
    notes.push(
      `內建號碼只到 ${latest.label}期（${latest.drawDate} 開獎），之後的期別請選「自行輸入中獎號碼」，號碼以財政部公告為準。`,
    );
    if (unreadable.length)
      notes.push(
        `${unreadable.length} 行看不出 8 碼號碼，沒有對獎：${unreadable.slice(0, 5).join('、')}${unreadable.length > 5 ? ' 等' : ''}。`,
      );
    if (duplicates) notes.push(`${duplicates} 張重複的發票只算一次。`);
    if (total >= invoicePrizes.suffix[2].amount)
      notes.push('三獎以上會先扣 20% 所得稅，上面是稅前金額。');

    const order: string[] = [
      invoicePrizes.special.label,
      invoicePrizes.grand.label,
      ...invoicePrizes.suffix.map((t) => t.label),
      invoicePrizes.extraSixth.label,
    ];
    wins.sort((a, b) => order.indexOf(a[1]!) - order.indexOf(b[1]!));

    return {
      metrics: [
        {
          label: '中獎金額',
          value: formatMoney(total),
          ...(total > 0 ? { tone: 'good' as const } : {}),
        },
        { label: '中獎張數', value: formatNumber(wins.length, ' 張') },
        {
          label: '對獎張數',
          value: formatNumber(seen.size, ' 張'),
          note: '已去掉重複和看不懂的行',
        },
      ],
      tables: [
        ...(wins.length
          ? [{ caption: '中獎發票', headers: ['發票號碼', '獎別', '獎金'], rows: wins }]
          : []),
        {
          caption: winning.draw ? `${winning.draw.label}中獎號碼` : '自行輸入的中獎號碼',
          headers: ['獎別', '號碼', '中獎張數'],
          rows: [
            [
              invoicePrizes.special.label,
              winning.special || '—',
              formatNumber(byPrize.get('特別獎')?.count ?? 0),
            ],
            [
              invoicePrizes.grand.label,
              winning.grand || '—',
              formatNumber(byPrize.get('特獎')?.count ?? 0),
            ],
            ...invoicePrizes.suffix.map((t) => [
              `${t.label}（${formatMoney(t.amount)}）`,
              t.digits === 8 ? winning.first.join('、') || '—' : `頭獎末 ${t.digits} 碼`,
              formatNumber(byPrize.get(t.label)?.count ?? 0),
            ]),
            [
              invoicePrizes.extraSixth.label,
              winning.extra.join('、') || '本期沒有',
              formatNumber(byPrize.get('增開六獎')?.count ?? 0),
            ],
          ],
        },
      ],
      notes,
    };
  },
  limits: [
    '特別獎 1,000 萬元、特獎 200 萬元要 8 碼全中；頭獎 20 萬元 8 碼全中，末 7 到 3 碼相同依序是二獎到六獎。每張發票只算最高的獎。',
    '雲端發票專屬獎不在比對範圍。',
    '買受人有打統一編號的發票依規定不能領獎，貼上前請先排除。',
    '號碼只在你的瀏覽器裡比對，不會上傳。',
  ],
  sources: invoiceDraws.map((d) => d.source),
};
