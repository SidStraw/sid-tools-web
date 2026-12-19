import html from './bundle-diff.html?raw';
import type {
  BundleComparison,
  BundleAssetChange,
  BundleLengthChange,
  ByteMetric,
} from '@sid-tools/core/bundle-diff';
export { html };
const metricName: Record<ByteMetric, string> = { raw: 'raw', gzip: 'gzip', brotli: 'Brotli' };
const budgetStatus: Record<NonNullable<BundleComparison['budget']>['status'], string> = {
  pass: '未超過',
  exceeded: '超過',
  'not-evaluated': '未判定（量測條件不同）',
};
const assetStatus: Record<BundleAssetChange['status'], string> = {
  added: '新增',
  removed: '移除',
  changed: '變更',
  unchanged: '未變',
  ambiguous: '無法配對',
};
export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const before = get<HTMLInputElement>('base-file'),
    after = get<HTMLInputElement>('candidate-file'),
    budget = get<HTMLInputElement>('budget'),
    metric = get<HTMLSelectElement>('metric'),
    search = get<HTMLInputElement>('search'),
    group = get<HTMLSelectElement>('group');
  const events = new AbortController();
  let worker: Worker | undefined,
    revision = 0,
    result: BundleComparison | undefined,
    offset = 0;
  const urls = new Set<string>();
  const node = (tag: string, text: string, className = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const compare = get<HTMLButtonElement>('compare');
  const busy = (on: boolean) =>
    on ? compare.setAttribute('aria-busy', 'true') : compare.removeAttribute('aria-busy');
  // Clearing a file input fires no event; dispatch one so FilePicker drops the file name.
  const resetFile = (input: HTMLInputElement) => {
    input.value = '';
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const number = (value: number | null) =>
    value === null ? '未知' : value.toLocaleString('en-US');
  const signed = (value: number | null) =>
    value === null ? '未知' : `${value > 0 ? '+' : ''}${value.toLocaleString('en-US')}`;
  function invalidate() {
    revision++;
    worker?.terminate();
    worker = undefined;
    busy(false);
    result = undefined;
    for (const url of urls) URL.revokeObjectURL(url);
    urls.clear();
    get('output').hidden = true;
    get('items').replaceChildren();
    for (const id of [
      'comparability',
      'totals',
      'budget-result',
      'warnings',
      'environment',
      'count',
    ])
      get(id).replaceChildren();
    get('error').hidden = true;
    get<HTMLButtonElement>('download').disabled = true;
    delete get('status').dataset.tone;
    get('status').textContent = '輸入已變更，按「比較報告」重新比較。';
  }
  function assetRow(row: BundleAssetChange) {
    const details = document.createElement('details');
    details.append(
      node(
        'summary',
        `${assetStatus[row.status]} · ${row.after?.file ?? row.before?.file} · gzip ${signed(row.delta?.gzip ?? null)} bytes`,
      ),
    );
    let shown = false;
    details.ontoggle = () => {
      if (!details.open || shown) return;
      shown = true;
      details.append(node('p', `識別：${row.identity}`));
      for (const [side, asset] of [
        ['舊版（Base）', row.before],
        ['新版（Candidate）', row.after],
      ] as const) {
        details.append(node('h3', side));
        if (!asset) {
          details.append(node('p', '沒有對應的產物，或無法唯一配對。'));
          continue;
        }
        details.append(
          node(
            'p',
            `${asset.file} · ${asset.kind} · 入口：${asset.entry ? '是' : '否'} · 動態入口：${asset.dynamicEntry ? '是' : '否'}`,
          ),
        );
        details.append(
          node(
            'p',
            `raw ${number(asset.bytes.raw)} / gzip ${number(asset.bytes.gzip)} / Brotli ${number(asset.bytes.brotli)} bytes`,
          ),
        );
        details.append(
          node(
            'p',
            `Import：${asset.imports.join(', ') || '無'}；動態 import：${asset.dynamicImports.join(', ') || '無'}`,
          ),
        );
        details.append(node('p', `SHA256：${asset.sha256}`));
        details.append(
          node(
            'p',
            asset.modules.length
              ? `${asset.modules.length} 個 module；完整清單請切換到「Module」檢視，或下載 JSON。`
              : '沒有 module 歸因資料。',
          ),
        );
      }
    };
    return details;
  }
  function lengthRow(row: BundleLengthChange) {
    const details = document.createElement('details');
    details.append(node('summary', `${row.id} · 長度差異 ${signed(row.delta)}`));
    details.append(
      node(
        'p',
        `長度 ${number(row.before)} → ${number(row.after)}；套件：${row.package ?? '不屬於套件（專案內、虛擬或外部 module）'}`,
      ),
    );
    details.append(
      node('p', `舊版 chunk：${row.beforeChunks.join(', ') || '無'}`),
      node('p', `新版 chunk：${row.afterChunks.join(', ') || '無'}`),
    );
    return details;
  }
  function rows(reset = true) {
    if (!result) return;
    if (reset) {
      offset = 0;
      get('items').replaceChildren();
    }
    const query = search.value.toLowerCase();
    const items =
      group.value === 'assets'
        ? result.assets.filter((a) =>
            `${a.identity} ${a.before?.file} ${a.after?.file} ${a.before?.modules.map((m) => m.id).join(' ')} ${a.after?.modules.map((m) => m.id).join(' ')}`
              .toLowerCase()
              .includes(query),
          )
        : (group.value === 'packages' ? result.packages : result.modules).filter((m) =>
            `${m.id} ${m.package} ${m.beforeChunks.join(' ')} ${m.afterChunks.join(' ')}`
              .toLowerCase()
              .includes(query),
          );
    for (const item of items.slice(offset, offset + 50))
      get('items').append('identity' in item ? assetRow(item) : lengthRow(item));
    offset += 50;
    get('count').textContent =
      `${items.length} 筆符合，已顯示 ${Math.min(offset, items.length)} 筆。`;
    get('more').hidden = offset >= items.length;
  }
  function render(data: BundleComparison) {
    result = data;
    get('output').hidden = false;
    busy(false);
    const comparability = get('comparability');
    comparability.className = `ui-notice ${data.comparable ? 'ui-notice--success' : 'ui-notice--warning'}`;
    comparability.textContent = data.comparable
      ? '已記錄的量測條件一致，可以比較。'
      : '量測條件不完整或不同，不能直接比較；數字只供參考，原因見「量測環境與附註」。';
    get('totals').replaceChildren(
      ...(['raw', 'gzip', 'brotli'] as const).map((m) => {
        const stat = node('p', '', 'ui-readout-stat');
        stat.append(
          node('span', signed(data.totals.delta[m]), 'ui-readout-value'),
          node(
            'span',
            `${metricName[m]} bytes（${number(data.totals.before[m])} → ${number(data.totals.after[m])}）`,
            'ui-readout-unit',
          ),
        );
        return stat;
      }),
    );
    get('budget-result').textContent = data.budget
      ? `預算 ${metricName[data.budget.metric]} ${number(data.budget.limit)} bytes：${budgetStatus[data.budget.status]}`
      : '沒有設定預算';
    const list = (items: string[]) => {
      const ul = node('ul', '');
      ul.append(...items.map((item) => node('li', item)));
      return ul;
    };
    get('warnings').replaceChildren(...(data.warnings.length ? [list(data.warnings)] : []));
    const environment = node('dl', '', 'ui-detail-list');
    for (const k of Object.keys(data.environments.before)) {
      const key = k as keyof typeof data.environments.before;
      environment.append(
        node('dt', key),
        node(
          'dd',
          `${data.environments.before[key] ?? '缺少'} → ${data.environments.after[key] ?? '缺少'}`,
        ),
      );
    }
    get('environment').replaceChildren(
      ...(data.reasons.length ? [list(data.reasons)] : []),
      environment,
    );
    get('status').textContent =
      `找到 ${data.assets.filter((a) => a.status !== 'unchanged').length} 個變動的產物。`;
    get<HTMLButtonElement>('download').disabled = false;
    rows();
    get('output-title').focus();
  }
  const fail = () => {
    worker?.terminate();
    worker = undefined;
    busy(false);
    get('error').hidden = false;
    get('error').textContent =
      '無法比較。請選兩份有效的建置報告（每份最多 8 MB）；預算要是 0 到 1,000,000,000 的整數。';
    get('status').dataset.tone = 'error';
    get('status').textContent = '請修正輸入後重試。';
  };
  get('compare').addEventListener(
    'click',
    () => {
      invalidate();
      const a = before.files?.[0],
        b = after.files?.[0];
      if (
        !a ||
        !b ||
        a.size > 8_000_000 ||
        b.size > 8_000_000 ||
        (budget.value !== '' &&
          (!/^\d+$/.test(budget.value) || Number(budget.value) > 1_000_000_000)) ||
        budget.validity.badInput
      ) {
        fail();
        return;
      }
      const token = revision,
        selectedBudget =
          budget.value === ''
            ? null
            : { metric: metric.value as ByteMetric, limit: Number(budget.value) };
      get('status').textContent = '處理中…';
      busy(true);
      void Promise.all([a.text(), b.text()])
        .then(([aText, bText]) => {
          if (token !== revision) return;
          worker = new Worker(new URL('./bundle-diff.worker.ts', import.meta.url), {
            type: 'module',
          });
          worker.onerror = () => {
            if (token === revision) fail();
          };
          worker.onmessage = (event: MessageEvent<{ ok: boolean; result: BundleComparison }>) => {
            if (token !== revision) return;
            worker?.terminate();
            worker = undefined;
            if (event.data.ok) render(event.data.result);
            else fail();
          };
          worker.postMessage({ before: aText, after: bText, budget: selectedBudget });
        })
        .catch(() => {
          if (token === revision) fail();
        });
    },
    { signal: events.signal },
  );
  for (const field of [budget, metric])
    field.addEventListener('input', invalidate, { signal: events.signal });
  for (const field of [before, after])
    field.addEventListener('change', invalidate, { signal: events.signal });
  search.addEventListener('input', () => rows(), { signal: events.signal });
  group.addEventListener('change', () => rows(), { signal: events.signal });
  get('more').addEventListener('click', () => rows(false), { signal: events.signal });
  get('clear').addEventListener(
    'click',
    () => {
      invalidate();
      resetFile(before);
      resetFile(after);
      budget.value = '';
      search.value = '';
      get('status').textContent = '資料已清除。';
    },
    { signal: events.signal },
  );
  get('download').addEventListener(
    'click',
    () => {
      if (!result) return;
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }),
      );
      urls.add(url);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bundle-comparison.json';
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        urls.delete(url);
      }, 1000);
    },
    { signal: events.signal },
  );
  return () => {
    events.abort();
    invalidate();
  };
}
