import html from './explain.html?raw';
import { explainDemos } from './explain-demos';
import { locateExplainSources, type ExplainSourceRange } from './explain-source';
import type {
  ExplainDiagnosticCode,
  ExplainMetric,
  ExplainNode,
  ExplainReport,
} from '@sid-tools/core/explain';
export { html };

const messages: Record<ExplainDiagnosticCode, string> = {
  'input-limit': '超過 1,000,000 個字元，沒有解析，也不顯示部分的計畫樹。',
  'json-depth-limit': 'JSON 超過 96 層，沒有解析。',
  'container-limit': 'JSON 的物件和陣列超過 10,000 個，沒有解析。',
  'invalid-json': 'JSON 語法錯誤。',
  'invalid-shape':
    '不支援的結構：要是一個查詢的 [{"Plan": …}]，Plans 要是節點陣列，每個節點都要有 Node Type。',
  'node-limit': '超過 2,000 個節點，不顯示部分的計畫樹。',
  'plan-depth-limit': '計畫超過 32 層，不顯示部分的計畫樹。',
  'invalid-field': '欄位型別或數值無效；請修正，不會以 0 代替。',
  'missing-metric':
    '缺少 Cost、Plan Rows，或 Actual Rows 和 Actual Loops 沒有成對；結果不完整，不補數值。',
  'omitted-fields': '有不支援的欄位沒有列出，結果不完整。',
  'inconsistent-metrics': 'Startup 大於 Total，數值不一致。',
  'derived-overflow': '乘積或倍數超出範圍，顯示為未知。',
  'never-executed': 'Actual Loops 是 0：沒有執行，不比較估計，也不計算乘積。',
  'estimate-under': '每個 loop 的實際 rows 比估計多 10 倍以上：估計偏低，只是觀察。',
  'estimate-over': '每個 loop 的實際 rows 比估計少 10 倍以上：估計偏高，只是觀察。',
  'estimate-zero': '估計 rows 是 0，但實際大於 0：估計偏低，無法算倍數。',
  'actual-zero':
    '每個 loop 的實際 rows 顯示為 0，但估計大於 0：估計偏高，無法算倍數。PostgreSQL 17 以前會四捨五入，實際平均可能小於 0.5，不代表真的沒有資料列。',
};
const modes = {
  'explain-only': '只有 EXPLAIN 估計',
  analyze: '具 ANALYZE rows／loops',
  'partial-actuals': '部分實測',
  unknown: '模式未知',
} as const;
function gap(node: ExplainNode): string {
  const estimate = node.estimate;
  if (estimate.state === 'never-executed') return '未執行 · 不比較';
  if (estimate.state === 'unavailable') return '未知 · 缺少可比較資訊';
  if (estimate.state === 'estimate-zero') return '估計為零／actual>0 · 低估，倍數不定義';
  if (estimate.state === 'actual-zero') return 'actual 顯示為 0／估計>0 · 高估，倍數不定義';
  const direction =
    estimate.direction === 'equal'
      ? '相同'
      : estimate.direction === 'underestimated'
        ? '低估'
        : '高估';
  return `${direction} · ${estimate.factor === null ? '倍數未知（衍生溢位）' : `${estimate.factor} 倍`}`;
}

export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const input = get<HTMLTextAreaElement>('plan'),
    output = get('output'),
    status = get('status'),
    error = get('error'),
    download = get<HTMLButtonElement>('export');
  const runLabel = get('run').textContent?.trim() ?? '';
  const events = new AbortController();
  let rendering = new AbortController(),
    detailEvents = new AbortController();
  let revision = 0,
    report: ExplainReport | undefined;
  let ranges = new Map<string, ExplainSourceRange>();
  const nodes = new Map<string, ExplainNode>(),
    treeButtons = new Map<string, HTMLButtonElement>(),
    urls = new Set<string>();
  function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }
  function setStatus(text: string, tone?: 'error') {
    status.textContent = text;
    if (tone) status.dataset.tone = tone;
    else delete status.dataset.tone;
  }
  function revoke() {
    for (const url of urls) URL.revokeObjectURL(url);
    urls.clear();
  }
  function invalidate() {
    revision++;
    report = undefined;
    ranges.clear();
    nodes.clear();
    treeButtons.clear();
    rendering.abort();
    rendering = new AbortController();
    detailEvents.abort();
    detailEvents = new AbortController();
    revoke();
    output.hidden = true;
    get('browse').hidden = true;
    download.disabled = true;
    error.hidden = true;
    for (const id of ['outcome', 'mode', 'diagnostics', 'tree', 'node', 'selection-status'])
      get(id).replaceChildren();
    delete get('node').dataset.nodeId;
    setStatus(`輸入已變更，按「${runLabel}」重新檢視。`);
  }
  function source(pointer: string, signal = detailEvents.signal) {
    let target = pointer;
    while (!ranges.has(target) && target) target = target.slice(0, target.lastIndexOf('/'));
    const range = ranges.get(target),
      button = el(
        'button',
        `${pointer || '/'}${!range ? ' · 來源定位不可用' : target !== pointer ? ` · 回到父層 ${target || '/'}` : ''}`,
        'ui-button ui-button--ghost ui-button--sm explain-source',
      );
    button.disabled = !range;
    button.addEventListener(
      'click',
      () => {
        if (!range) return;
        input.focus();
        input.setSelectionRange(range.start, range.end);
      },
      { signal },
    );
    return button;
  }
  function metric(
    host: HTMLElement,
    label: string,
    value: ExplainMetric | null,
    unit: string,
    key: string,
    signal = detailEvents.signal,
  ) {
    const card = el('div', '', 'explain-metric');
    card.dataset.metric = key;
    card.append(
      el('dt', label),
      el('dd', value ? `${value.value}${unit ? ` ${unit}` : ''}` : '未知（未提供或無效）'),
    );
    if (value) card.append(source(value.pointer, signal));
    host.append(card);
  }
  function selectNode(node: ExplainNode) {
    detailEvents.abort();
    detailEvents = new AbortController();
    for (const [id, button] of treeButtons)
      button.setAttribute('aria-pressed', String(id === node.id));
    const host = get('node');
    host.replaceChildren();
    host.dataset.nodeId = node.id;
    get('selection-status').textContent = `已選取 ${node.nodeType}（${node.pointer}）`;
    host.append(el('h3', node.nodeType), source(node.pointer));
    const identity = el('dl', '', 'explain-identity');
    for (const [label, text] of [
      ['Relation Name', node.relation],
      ['Schema', node.schema],
      ['Alias', node.alias],
      ['Parent Relationship', node.parentRelationship],
    ] as const)
      if (text !== null) identity.append(el('dt', label), el('dd', text));
    host.append(identity);
    const comparison = el('div', '', 'explain-comparison');
    comparison.dataset.estimateState = node.estimate.state;
    comparison.append(
      el('span', '估計差距（每 loop rows）'),
      el('strong', gap(node)),
      el('p', '以每個 loop 的 Actual Rows 和 Plan Rows 比較，不乘 loops。'),
    );
    host.append(comparison);
    if (node.estimate.state === 'actual-zero')
      comparison.append(
        el(
          'p',
          '顯示為 0：PostgreSQL 17 以前會四捨五入，每個 loop 的實際平均可能小於 0.5，不代表真的沒有資料列；本頁不偵測版本。',
        ),
      );
    if (node.execution === 'never-executed')
      host.append(
        el(
          'p',
          '沒有執行（loops = 0）：下方保留原始的 0，不判讀為估計失準。',
          'ui-notice ui-notice--warning',
        ),
      );
    if (node.omittedFieldCount)
      host.append(
        el(
          'p',
          `這個節點有 ${node.omittedFieldCount} 個不支援的欄位沒有列出，請到原始 JSON 查看。`,
          'explain-meta',
        ),
      );
    const costs = el('dl', '', 'explain-metrics');
    metric(costs, 'Startup Cost', node.startupCost, '', 'startup-cost');
    metric(costs, 'Total Cost', node.totalCost, '', 'total-cost');
    metric(costs, 'Plan Rows（每 loop）', node.planRows, 'rows', 'plan-rows');
    host.append(el('h4', 'Planner 估計'), costs);
    const actual = el('dl', '', 'explain-metrics');
    metric(actual, 'Actual Rows（每 loop 平均）', node.actualRows, 'rows / loop', 'actual-rows');
    metric(actual, 'Actual Loops', node.actualLoops, 'loops', 'actual-loops');
    metric(
      actual,
      'Actual Startup Time（每 loop）',
      node.actualStartupTime,
      'ms / loop',
      'actual-startup-time',
    );
    metric(
      actual,
      'Actual Total Time（每 loop，含子節點）',
      node.actualTotalTime,
      'ms / loop',
      'actual-total-time',
    );
    host.append(el('h4', '實際值'), actual);
    const derived = el('dl', '', 'explain-derived');
    for (const [name, value, unit] of [
      ['Rows × loops（近似）', node.approximateRowsAcrossLoops, 'rows'],
      ['Total Time × loops（近似，含子節點）', node.approximateInclusiveMsAcrossLoops, 'ms'],
    ] as const) {
      const label = el('dt', name);
      const loops = node.actualLoops?.value;
      if (loops !== undefined && loops > 1) {
        if (
          unit === 'rows' &&
          node.actualRows !== null &&
          Number.isInteger(node.actualRows.value)
        ) {
          const note = el(
            'p',
            `條件式上限：若為 PG ≤17 的整數四捨五入，rows 乘積與真實總 rows 的誤差最多 ${0.5 * loops} rows（0.5 × ${loops} loops）。顯示為 0 仍可能隱藏每 loop <0.5 rows；這不是精確總數，也不代表已偵測版本。`,
            'explain-meta',
          );
          note.dataset.rounding = 'rows';
          label.append(note);
        }
        if (unit === 'ms' && node.actualTotalTime !== null) {
          const note = el(
            'p',
            `若節點時間依 3 位小數四捨五入，time 乘積誤差最多 ${0.0005 * loops} ms（0.0005 × ${loops} loops）；仍不是 query wall-clock。`,
            'explain-meta',
          );
          note.dataset.rounding = 'time';
          label.append(note);
        }
      }
      derived.append(label, el('dd', value === null ? '未知／不可計算' : `${value} ${unit}`));
    }
    host.append(el('h4', '單一節點的近似值'), derived);
    const buffers = el('dl', '', 'explain-metrics');
    for (const [name, value] of Object.entries(node.buffers))
      metric(buffers, name, value, name.endsWith('Blocks') ? 'blocks' : 'ms', name);
    host.append(el('h4', 'Buffers 與 I/O（不乘 loops）'));
    if (Object.keys(node.buffers).length) host.append(buffers);
    else host.append(el('p', '這個節點沒有 Buffers 或 I/O 數值。', 'explain-meta'));
  }
  function renderTree(rootNode: ExplainNode) {
    function branch(host: HTMLElement, children: ExplainNode[], depth: number) {
      const list = el('ul', '', 'explain-branches');
      host.append(list);
      let offset = 0;
      const more = el('button', '顯示更多同層節點', 'ui-button ui-button--ghost ui-button--sm');
      function batch() {
        more.remove();
        for (const node of children.slice(offset, offset + 60)) {
          const item = el('li'),
            choose = el(
              'button',
              `${node.nodeType}${node.relation ? ` · ${node.relation}` : ''}`,
              'explain-node-button',
            );
          choose.dataset.nodeId = node.id;
          choose.setAttribute('aria-pressed', String(get('node').dataset.nodeId === node.id));
          choose.addEventListener('click', () => selectNode(node), { signal: rendering.signal });
          treeButtons.set(node.id, choose);
          item.append(choose, el('span', gap(node), 'explain-tree-gap'));
          if (node.children.length) {
            const details = el('details'),
              summary = el('summary', `子節點（${node.children.length}）`);
            details.append(summary);
            let loaded = false;
            const load = () => {
              if (details.open && !loaded) {
                loaded = true;
                branch(details, node.children, depth + 1);
              }
            };
            details.addEventListener('toggle', load, { signal: rendering.signal });
            if (depth === 0) {
              details.open = true;
              load();
            }
            item.append(details);
          }
          list.append(item);
        }
        offset += 60;
        if (offset < children.length) host.append(more);
      }
      more.addEventListener('click', batch, { signal: rendering.signal });
      batch();
    }
    branch(get('tree'), [rootNode], 0);
  }
  function renderDiagnostics(data: ExplainReport) {
    if (!data.diagnostics.length) {
      return;
    }
    const details = el('details', '', 'ui-disclosure explain-diagnostics');
    details.open = true;
    const summary = el('summary');
    summary.append(el('h3', `問題 ${data.diagnostics.length} 筆`, 'ui-disclosure-title'));
    details.append(summary);
    const rows = el('ul', '', 'explain-diagnostic-list'),
      pages = el('div', '', 'explain-pages');
    details.append(rows, pages);
    get('diagnostics').append(details);
    let pageEvents = new AbortController();
    rendering.signal.addEventListener('abort', () => pageEvents.abort(), { once: true });
    function page(index: number) {
      pageEvents.abort();
      pageEvents = new AbortController();
      rows.replaceChildren();
      pages.replaceChildren();
      for (const diagnostic of data.diagnostics.slice(index * 50, (index + 1) * 50)) {
        const row = el('li', '', 'explain-diagnostic');
        row.dataset.code = diagnostic.code;
        row.append(
          el(
            'span',
            diagnostic.severity === 'error'
              ? '錯誤'
              : diagnostic.severity === 'warning'
                ? '警告'
                : '提示',
          ),
          el('p', messages[diagnostic.code]),
          source(diagnostic.pointer, pageEvents.signal),
        );
        const node = nodes.get(diagnostic.pointer);
        if (node) {
          const show = el('button', '查看節點', 'ui-button ui-button--ghost ui-button--sm');
          show.addEventListener('click', () => selectNode(node), { signal: pageEvents.signal });
          row.append(show);
        }
        rows.append(row);
      }
      if (data.diagnostics.length <= 50) return;
      const previous = el('button', '上一頁', 'ui-button ui-button--ghost ui-button--sm'),
        next = el('button', '下一頁', 'ui-button ui-button--ghost ui-button--sm');
      previous.disabled = index === 0;
      next.disabled = (index + 1) * 50 >= data.diagnostics.length;
      previous.addEventListener('click', () => page(index - 1), { signal: pageEvents.signal });
      next.addEventListener('click', () => page(index + 1), { signal: pageEvents.signal });
      pages.append(
        previous,
        el('span', `${index + 1} / ${Math.ceil(data.diagnostics.length / 50)} 頁`),
        next,
      );
    }
    page(0);
  }
  function render(data: ExplainReport) {
    const outcome = get('outcome');
    const [tone, text] = !data.valid
      ? ['danger', '計畫有錯誤，未通過檢查；下方只保留可辨識的結構供對照。']
      : !data.complete
        ? ['warning', '結果不完整：有缺少或略過的欄位，或有無法計算的數值。']
        : ['success', '支援的欄位都檢查完成，沒有發現錯誤。'];
    outcome.className = `ui-notice ui-notice--${tone}`;
    outcome.textContent = text;
    const readout = get('mode'),
      stats = el('div', '', 'ui-readout-stats');
    const nodesStat = el('p', '', 'ui-readout-stat');
    nodesStat.append(
      el('span', String(data.nodeCount), 'ui-readout-value'),
      ' ',
      el('span', '個節點', 'ui-readout-unit'),
    );
    stats.append(nodesStat);
    for (const [label, value, key] of [
      ['Planning Time', data.planningTime, 'statement-planning-time'],
      ['Execution Time', data.executionTime, 'statement-execution-time'],
    ] as const) {
      const stat = el('dl', '', 'ui-readout-stat explain-readout-metric');
      stat.dataset.metric = key;
      stat.append(
        el('dt', label, 'ui-readout-unit'),
        el('dd', value ? `${value.value} ms` : '未知', 'ui-readout-value'),
      );
      stats.append(stat);
    }
    const conditions = el('ul', '', 'ui-readout-conditions');
    conditions.setAttribute('aria-label', '計畫條件');
    for (const condition of [modes[data.mode], 'rows 以每 loop 比較', 'Cost 是 planner 單位'])
      conditions.append(el('li', condition));
    readout.append(stats, conditions);
    if (data.root) {
      const wanted = new Set<string>(['', '/0']);
      const stack = [data.root];
      while (stack.length) {
        const node = stack.pop()!;
        nodes.set(node.id, node);
        wanted.add(node.pointer);
        for (const value of [
          node.startupCost,
          node.totalCost,
          node.planRows,
          node.actualRows,
          node.actualLoops,
          node.actualStartupTime,
          node.actualTotalTime,
          ...Object.values(node.buffers),
        ])
          if (value) wanted.add(value.pointer);
        stack.push(...node.children);
      }
      for (const diagnostic of data.diagnostics) wanted.add(diagnostic.pointer);
      for (const value of [data.planningTime, data.executionTime])
        if (value) wanted.add(value.pointer);
      ranges = locateExplainSources(input.value, wanted);
      get('browse').hidden = false;
      selectNode(data.root);
      renderTree(data.root);
    }
    renderDiagnostics(data);
    output.hidden = false;
    download.disabled = false;
    setStatus(
      `列出 ${data.nodeCount} 個節點。${data.valid ? (data.complete ? '' : '結果不完整。') : '計畫有錯誤。'}`,
    );
    get('output-title').focus();
  }
  input.addEventListener('input', invalidate, { signal: events.signal });
  for (const [id, text] of [
    ['demo', explainDemos.analyze],
    ['demo-estimate', explainDemos.estimate],
    ['demo-partial', explainDemos.partial],
  ] as const)
    get(id).addEventListener(
      'click',
      () => {
        invalidate();
        input.value = text;
        setStatus(`已載入範例，按「${runLabel}」查看結果。`);
      },
      { signal: events.signal },
    );
  get('clear').addEventListener(
    'click',
    () => {
      invalidate();
      input.value = '';
      setStatus('已清除內容和結果。');
      input.focus();
    },
    { signal: events.signal },
  );
  get('run').addEventListener(
    'click',
    () => {
      invalidate();
      const token = revision;
      setStatus('處理中…');
      void import('@sid-tools/core/explain')
        .then((module) => {
          if (token !== revision) return;
          report = module.parseExplain(input.value);
          render(report);
        })
        .catch(() => {
          if (token !== revision) return;
          error.textContent = '無法載入檢視工具。請重新整理頁面再試；目前輸入會清除。';
          error.hidden = false;
          setStatus('無法完成檢視。', 'error');
        });
    },
    { signal: events.signal },
  );
  download.addEventListener(
    'click',
    () => {
      if (!report) return;
      revoke();
      const data = {
        format: 'sid-tools/explain-static/v1',
        notice:
          'Static supported-field inspection only. No SQL execution, database connection or measured optimization. Names can be sensitive. Node timing is per-loop and inclusive; never sum parent and child metrics. No server version is detected. Before PostgreSQL 18, Actual Rows per-loop averages are rounded to whole numbers; PostgreSQL 18 can emit fractional rows. Conditional on PostgreSQL <=17 whole-number rounding, rows × loops error is up to 0.5 × loops rows; displayed zero may hide a true per-loop average <0.5, not true zero rows. Node times rounded to 3 decimals have time-product error up to 0.0005 × loops ms. For 100000 loops these conditional bounds are 50000 rows and 50 ms. Products are approximate, not exact true totals or query wall-clock.',
        report,
      };
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      urls.add(url);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'explain-static-report.json';
      link.click();
      setStatus('已下載報告。');
    },
    { signal: events.signal },
  );
  return () => {
    events.abort();
    invalidate();
    rendering.abort();
    detailEvents.abort();
    input.value = '';
  };
}
