import html from './dependency-graph.html?raw';
import {
  dependencyPaths,
  dependencyVariants,
  type DependencyGraph,
} from '@sid-tools/core/dependency-graph';
export { html };
export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const file = get<HTMLInputElement>('report-file'),
    query = get<HTMLInputElement>('query'),
    select = get<HTMLSelectElement>('node');
  const events = new AbortController();
  let graph: DependencyGraph | undefined,
    worker: Worker | undefined,
    revision = 0;
  function node(tag: string, text: string, className = '') {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function paged<T>(container: HTMLElement, items: T[], renderItem: (item: T) => HTMLElement) {
    let offset = 0;
    const more = node('button', '', 'ui-button ui-button--secondary ui-button--sm report-more');
    more.setAttribute('type', 'button');
    function next() {
      more.remove();
      for (const item of items.slice(offset, offset + 100)) container.append(renderItem(item));
      offset += 100;
      if (offset < items.length) {
        more.textContent = `顯示更多（還有 ${items.length - offset} 筆）`;
        container.append(more);
      }
    }
    more.onclick = next;
    next();
  }
  function reset() {
    revision++;
    worker?.terminate();
    worker = undefined;
    graph = undefined;
    query.value = '';
    for (const id of ['detail', 'variants', 'diagnostics', 'node']) get(id).replaceChildren();
    get('output').hidden = true;
    get('error').hidden = true;
    delete get('status').dataset.tone;
  }
  function clear() {
    reset();
    // Clearing a file input fires no event; FilePicker re-renders its file list on change.
    file.value = '';
    file.dispatchEvent(new Event('change', { bubbles: true }));
    get('status').textContent = '資料已清除。';
  }
  function showError(message: string) {
    get('error').hidden = false;
    get('error').textContent = message;
    get('status').dataset.tone = 'error';
    get('status').textContent = '請修正輸入後重試。';
  }
  function detail() {
    const output = get('detail');
    output.replaceChildren();
    if (!graph) return;
    const data = graph,
      selected = data.nodes.find((n) => n.id === select.value);
    if (!selected) return;
    const names = new Map(
      data.nodes.map((n) => [n.id, `${n.name}${n.version ? `@${n.version}${n.peers}` : ''}`]),
    );
    output.append(node('h3', names.get(selected.id)!, 'report-heading'));
    const paths = dependencyPaths(data, selected.id);
    output.append(node('h4', `引入的 workspace（${paths.length}）`, 'report-heading'));
    const pathList = node('div', '', 'report-list');
    if (!paths.length)
      output.append(
        node(
          'p',
          '沒有可解析的 workspace 路徑；可能是孤立的 snapshot，或資料不完整。',
          'report-meta',
        ),
      );
    for (const path of paths) {
      const article = document.createElement('details');
      article.append(
        node(
          'summary',
          `${path.workspace.name} · ${path.edges.length <= 1 ? '直接／本身' : '間接'} · ${path.edges.length} 步`,
        ),
      );
      let loaded = false;
      article.ontoggle = () => {
        if (!article.open || loaded) return;
        loaded = true;
        const list = node('ol', '', 'report-edges');
        article.append(list);
        paged(list, path.edges, (edge) =>
          node(
            'li',
            `${names.get(edge.from)} → ${names.get(edge.to!)} · ${edge.kind} · ${edge.source}${edge.manifest ? ` · ${edge.manifest}` : ''}`,
          ),
        );
      };
      pathList.append(article);
    }
    if (paths.length) output.append(pathList);
    const edges = data.edges.filter((e) => e.from === selected.id);
    output.append(node('h4', `直接相依（${edges.length}）`, 'report-heading'));
    const list = node('ul', '', 'report-edges');
    paged(list, edges, (edge) =>
      node(
        'li',
        `${edge.name} → ${edge.to ? names.get(edge.to) : '未解析'} · ${edge.kind} · ${edge.source}${edge.manifest ? ` · ${edge.manifest}` : ''}`,
      ),
    );
    output.append(list);
  }
  function options() {
    select.replaceChildren();
    if (!graph) return;
    for (const n of graph.nodes
      .filter((n) =>
        `${n.name}@${n.version}${n.peers}`.toLowerCase().includes(query.value.toLowerCase()),
      )
      .slice(0, 200)) {
      const option = document.createElement('option');
      option.value = n.id;
      option.textContent = `${n.name}${n.version ? `@${n.version}${n.peers}` : ''}`;
      select.append(option);
    }
    detail();
  }
  function render(data: DependencyGraph, demo = false) {
    graph = data;
    get('output').hidden = false;
    const stats = node('div', '', 'ui-readout-stats');
    for (const [value, unit] of [
      [data.nodes.length, '個節點'],
      [data.edges.length, '條相依'],
      [data.diagnostics.length, '則診斷'],
    ] as const) {
      const stat = node('p', '', 'ui-readout-stat');
      stat.append(node('span', value.toLocaleString('en-US'), 'ui-readout-value'));
      stat.append(node('span', unit, 'ui-readout-unit'));
      stats.append(stat);
    }
    const conditions = node('ul', '', 'ui-readout-conditions');
    conditions.setAttribute('aria-label', '報告條件');
    conditions.append(
      node('li', data.paths === 'redacted' ? '路徑已隱藏' : '包含相對路徑'),
      node('li', `依 ${data.engine}`),
    );
    get('summary').replaceChildren(stats, conditions);
    const diagnostics = node('div', '', `ui-notice${demo ? '' : ' ui-notice--warning'}`);
    diagnostics.append(node('ul', ''));
    diagnostics.firstElementChild!.append(...data.diagnostics.map((d) => node('li', d)));
    get('diagnostics').replaceChildren(...(data.diagnostics.length ? [diagnostics] : []));
    const variants = dependencyVariants(data);
    get('variants').replaceChildren(
      ...variants.map((v) =>
        node(
          'p',
          `${v.name} · ${v.versions.length > 1 ? `多版本 ${v.versions.join(', ')}` : `單一版本 ${v.versions[0]}`} · ${v.nodes.length} 個解析組合：${v.nodes.map((n) => `${n.version}${n.peers}`).join(' / ')}`,
        ),
      ),
    );
    if (!variants.length) get('variants').append(node('p', '報告裡沒有同名套件的多個解析組合。'));
    options();
    get('status').textContent =
      `載入 ${data.nodes.length} 個節點，${data.diagnostics.length} 則診斷。`;
    get('output-title').focus();
  }
  file.addEventListener(
    'change',
    () => {
      const selected = file.files?.[0];
      reset();
      if (!selected) {
        get('status').textContent = '選擇 JSON 報告，或載入範例。';
        return;
      }
      if (selected.size > 8_000_000) {
        showError('檔案超過 8 MB。請選擇較小的報告。');
        return;
      }
      const token = revision;
      get('status').textContent = '處理中…';
      void selected
        .text()
        .then((text) => {
          if (token !== revision) return;
          worker = new Worker(new URL('./dependency-graph.worker.ts', import.meta.url), {
            type: 'module',
          });
          const fail = () => {
            if (token !== revision) return;
            worker?.terminate();
            worker = undefined;
            showError('無法載入報告。請確認是 CLI 產生的 JSON，且沒有超過限制。');
          };
          worker.onerror = fail;
          worker.onmessage = (event: MessageEvent<{ ok: boolean; graph: DependencyGraph }>) => {
            if (token !== revision) return;
            if (event.data.ok) {
              render(event.data.graph);
              worker?.terminate();
              worker = undefined;
            } else fail();
          };
          worker.postMessage(text);
        })
        .catch(() => {
          if (token === revision) showError('無法讀取檔案。請重新選擇。');
        });
    },
    { signal: events.signal },
  );
  get('demo').addEventListener(
    'click',
    () => {
      clear();
      render(
        {
          format: 'sid-tools-dependencies-v1',
          engine: 'pnpm-lock-9',
          paths: 'redacted',
          nodes: [
            { id: 'w0', kind: 'workspace', name: 'workspace-0', version: '', peers: '' },
            { id: 'p0', kind: 'package', name: 'parser', version: '1.0.0', peers: '(host@2.0.0)' },
            { id: 'p1', kind: 'package', name: 'parser', version: '1.0.0', peers: '(host@3.0.0)' },
            { id: 'p2', kind: 'package', name: 'utility', version: '1.0.0', peers: '' },
            { id: 'p3', kind: 'package', name: 'utility', version: '2.0.0', peers: '' },
          ],
          edges: [
            {
              from: 'w0',
              to: 'p0',
              name: 'parser',
              kind: 'dependencies',
              source: 'pnpm-lock.yaml:document-1:line-6',
              manifest: 'w0/package.json#/dependencies/parser',
            },
            {
              from: 'w0',
              to: 'p1',
              name: 'parser-next',
              kind: 'devDependencies',
              source: 'pnpm-lock.yaml:document-1:line-9',
              manifest: 'w0/package.json#/devDependencies/parser-next',
            },
            {
              from: 'p0',
              to: 'p2',
              name: 'utility',
              kind: 'dependencies',
              source: 'pnpm-lock.yaml:document-1:line-20',
              manifest: null,
            },
            {
              from: 'p1',
              to: 'p3',
              name: 'utility',
              kind: 'dependencies',
              source: 'pnpm-lock.yaml:document-1:line-24',
              manifest: null,
            },
          ],
          diagnostics: ['這是範例資料；請載入 CLI 產生的報告查看你的專案。'],
        },
        true,
      );
      get('status').textContent = '已載入範例。';
    },
    { signal: events.signal },
  );
  get('clear').addEventListener('click', clear, { signal: events.signal });
  query.addEventListener('input', options, { signal: events.signal });
  select.addEventListener('change', detail, { signal: events.signal });
  return () => {
    events.abort();
    clear();
  };
}
