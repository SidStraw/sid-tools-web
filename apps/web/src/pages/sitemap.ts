import html from './sitemap.html?raw';
import { sitemapDemos } from './sitemap-demos';
import type { SitemapDiagnosticCode } from '@sid-tools/core/sitemap';
import type { SitemapXmlInspection, SitemapXmlIssueCode, SitemapXmlSource } from './sitemap-xml';
export { html };

const coreMessages: Record<SitemapDiagnosticCode, string> = {
  'invalid-document': '文件資料無效，沒有完成檢查。',
  'unsafe-xml': '不接受 DOCTYPE 或 entity 宣告。',
  'malformed-xml': 'XML 語法錯誤。',
  'structure-unchecked': '沒有檢查 XML 結構。',
  namespace: 'namespace 必須是 Sitemap 0.9 的網址。',
  'unknown-structure': '含有不支援的結構；只列出擷取到的欄位，結果不完整。',
  'protocol-count-limit': '超過協定上限 50,000 個條目。',
  'local-count-limit': '超過本頁上限 10,000 個條目，沒有逐條檢查。',
  'protocol-size-limit': '超過協定上限 52,428,800 bytes。',
  'local-size-limit': '超過本頁上限 2,000,000 bytes（UTF-8）。',
  'normalized-size-limit': '擷取的欄位總長超過 2,000,000 個字元，沒有逐條檢查。',
  'size-unmeasured': '沒有量測原始大小。',
  'empty-document': '文件沒有任何條目。',
  'source-mismatch': '條目順序和來源位置對不上。',
  'invalid-field': '欄位無效，或超過 4,096 個字元。',
  'missing-loc': '缺少 loc，或內容是空白。',
  'invalid-loc': 'loc 不是完整的 http(s) 網址；請檢查空白、帳號密碼、# 片段、跳脫字元和長度。',
  'duplicate-loc': '網址重複；不會自動刪除。',
  'mixed-host': '主機或連接埠和第一個有效網址不同。',
  'invalid-lastmod': 'lastmod 不是有效日期，或時間沒有帶時區。',
  'invalid-changefreq': 'changefreq 不是支援的七種值之一。',
  'invalid-priority': 'priority 必須是 0 到 1 的數字。',
  'unsupported-index-field': 'Sitemap index 不支援 changefreq 和 priority。',
  'unchecked-children': 'index 裡的子 Sitemap 沒有載入，也沒有檢查。',
};
const xmlMessages: Record<SitemapXmlIssueCode, string> = {
  'unsafe-xml': '解析前已拒絕 DOCTYPE 或 entity 宣告（含註解和 CDATA 裡的宣告）。',
  'malformed-xml': 'XML 語法錯誤，沒有產生條目結果；位置只能指到文件層級。',
  'local-size-limit': '超過本頁上限 2,000,000 bytes（UTF-8），沒有解析。',
  'xml-node-limit': '超過本頁上限 100,000 個 XML 元素，沒有解析。',
  'xml-depth-limit': 'XML 超過 128 層，沒有解析。',
  'unsupported-declaration': '只支援 XML 1.0 和 UTF-8 宣告。',
  'unsupported-root': '根元素必須是 urlset 或 sitemapindex。',
  namespace: '元素的 namespace 不是 Sitemap 0.9，不算支援的欄位。',
  'unsupported-tag': '不支援延伸或未知的標籤；保留條目，結果標為不完整。',
  'unsupported-attribute': '除了 namespace 宣告，不支援其他屬性。',
  'mixed-text': '結構元素裡有文字，不支援這種內容。',
  'processing-instruction': '不支援 processing instruction，也不載入外部樣式。',
  'duplicate-field': '欄位重複，只取第一個值；結果不完整。',
  'nested-markup': '欄位裡有巢狀標記，不算支援的結構。',
  'source-map': '無法對應到原始 XML 的標籤位置，沒有產生結果。',
};
interface TreeNode {
  label: string;
  origin: string;
  prefix: string;
  children: Map<string, TreeNode>;
  count: number;
}

export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const input = get<HTMLTextAreaElement>('xml'),
    output = get('output'),
    status = get('status'),
    error = get('error'),
    download = get<HTMLButtonElement>('export');
  const search = get<HTMLInputElement>('search'),
    filter = get<HTMLSelectElement>('entry-filter');
  const runLabel = get('run').textContent?.trim() ?? '';
  const events = new AbortController();
  let rendering = new AbortController(),
    listing = new AbortController();
  let revision = 0,
    inspection: SitemapXmlInspection | undefined,
    treeSelection: { origin: string; prefix: string } | undefined,
    entryPage = 0;
  const sourcePointers = new Map<string, SitemapXmlSource>(),
    sourceOrdinals = new Map<number, SitemapXmlSource>();
  let issueOrdinals = new Set<number | null>();
  const xmlErrorOrdinals = new Set<number | null>();
  const urls = new Set<string>();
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
    inspection = undefined;
    treeSelection = undefined;
    entryPage = 0;
    sourcePointers.clear();
    sourceOrdinals.clear();
    issueOrdinals.clear();
    xmlErrorOrdinals.clear();
    rendering.abort();
    rendering = new AbortController();
    listing.abort();
    listing = new AbortController();
    revoke();
    output.hidden = true;
    download.disabled = true;
    error.hidden = true;
    search.value = '';
    filter.value = 'all';
    for (const id of ['counts', 'diagnostics', 'tree', 'entries', 'entry-pages'])
      get(id).replaceChildren();
    for (const id of ['outcome', 'tree-status', 'list-status']) get(id).textContent = '';
    get('browse').hidden = true;
    setStatus(`輸入已變更，按「${runLabel}」重新檢查。`);
  }
  function sourceButton(
    at: SitemapXmlSource | undefined,
    pointer: string,
    signal = rendering.signal,
  ) {
    const button = el(
      'button',
      at ? `${pointer} · 第 ${at.line} 行／${at.column} 欄` : `${pointer} · 文件位置`,
      'ui-button ui-button--ghost ui-button--sm sitemap-source',
    );
    button.addEventListener(
      'click',
      () => {
        input.focus();
        input.setSelectionRange(at?.start ?? 0, at?.end ?? 0);
      },
      { signal },
    );
    return button;
  }
  function location(pointer: string, ordinal: number | null) {
    return (
      sourcePointers.get(pointer) ??
      (ordinal !== null ? sourceOrdinals.get(ordinal) : undefined) ??
      inspection?.sources[0]
    );
  }
  function pagination(
    host: HTMLElement,
    index: number,
    count: number,
    size: number,
    render: (index: number) => void,
    signal: AbortSignal,
  ) {
    host.replaceChildren();
    if (count <= size) return;
    const previous = el('button', '上一頁', 'ui-button ui-button--ghost ui-button--sm'),
      next = el('button', '下一頁', 'ui-button ui-button--ghost ui-button--sm');
    previous.disabled = index === 0;
    next.disabled = (index + 1) * size >= count;
    previous.addEventListener('click', () => render(index - 1), { signal });
    next.addEventListener('click', () => render(index + 1), { signal });
    host.append(previous, el('span', `${index + 1} / ${Math.ceil(count / size)} 頁`), next);
  }
  function renderDiagnostics(data: SitemapXmlInspection) {
    const all = [
      ...data.xmlIssues.map((issue) => ({ ...issue, text: xmlMessages[issue.code] })),
      ...(data.report?.diagnostics ?? []).map((issue) => ({
        code: issue.code,
        severity: issue.severity,
        source: location(issue.pointer, issue.ordinal),
        pointer: issue.pointer,
        text: `${coreMessages[issue.code]}${issue.relatedOrdinal !== null ? ` 參照原始第 ${issue.relatedOrdinal} 條。` : ''}`,
      })),
    ];
    const host = get('diagnostics');
    if (!all.length) {
      return;
    }
    const details = el('details', '', 'ui-disclosure sitemap-diagnostics');
    details.open = true;
    const summary = el('summary');
    summary.append(el('h3', `問題 ${all.length} 筆`, 'ui-disclosure-title'));
    details.append(summary);
    const rows = el('ul', '', 'sitemap-diagnostic-list'),
      pages = el('div', '', 'sitemap-pages');
    details.append(rows, pages);
    host.append(details);
    let pageEvents = new AbortController();
    rendering.signal.addEventListener('abort', () => pageEvents.abort(), { once: true });
    function render(page: number) {
      pageEvents.abort();
      pageEvents = new AbortController();
      rows.replaceChildren();
      for (const issue of all.slice(page * 50, (page + 1) * 50)) {
        const row = el('li', '', 'sitemap-diagnostic');
        row.dataset.code = issue.code;
        row.append(
          el(
            'span',
            issue.severity === 'error' ? '錯誤' : issue.severity === 'warning' ? '警告' : '提示',
            `sitemap-severity sitemap-${issue.severity}`,
          ),
          el('p', issue.text),
        );
        const pointer = 'pointer' in issue ? issue.pointer : issue.source.pointer;
        row.append(sourceButton(issue.source, pointer || '/', pageEvents.signal));
        rows.append(row);
      }
      pagination(pages, page, all.length, 50, render, pageEvents.signal);
    }
    render(0);
  }
  function renderEntries() {
    listing.abort();
    listing = new AbortController();
    const report = inspection?.report;
    if (!report) return;
    const query = search.value.toLowerCase();
    const matches = report.entries.filter((entry) => {
      if (
        treeSelection &&
        (!entry.url ||
          entry.url.origin !== treeSelection.origin ||
          !(
            entry.url.pathname === treeSelection.prefix ||
            entry.url.pathname.startsWith(
              treeSelection.prefix.endsWith('/')
                ? treeSelection.prefix
                : `${treeSelection.prefix}/`,
            )
          ))
      )
        return false;
      if (query && !`${entry.loc ?? ''} ${entry.lastmod ?? ''}`.toLowerCase().includes(query))
        return false;
      return (
        filter.value === 'all' ||
        (filter.value === 'issues' && issueOrdinals.has(entry.ordinal)) ||
        (filter.value === 'duplicates' && entry.duplicateOf !== null) ||
        (filter.value === 'invalid' && (!entry.valid || xmlErrorOrdinals.has(entry.ordinal))) ||
        (filter.value === 'unchecked' && entry.childStatus === 'unchecked')
      );
    });
    const host = get('entries');
    host.replaceChildren();
    entryPage = Math.min(entryPage, Math.max(0, Math.ceil(matches.length / 50) - 1));
    get('list-status').textContent =
      `符合 ${matches.length} / ${report.entries.length} 筆${matches.length ? `，顯示第 ${entryPage * 50 + 1}–${Math.min((entryPage + 1) * 50, matches.length)} 筆` : ''}`;
    get('tree-status').textContent = treeSelection
      ? `篩選中：${treeSelection.origin}${treeSelection.prefix}`
      : '選一個路徑篩選條目。';
    if (!matches.length) host.append(el('p', '沒有符合篩選條件的條目。', 'sitemap-meta'));
    for (const entry of matches.slice(entryPage * 50, (entryPage + 1) * 50)) {
      const card = el('article', '', 'sitemap-entry');
      card.dataset.ordinal = String(entry.ordinal);
      card.append(
        el(
          'p',
          `#${entry.ordinal} · ${entry.childStatus === 'unchecked' ? '子 Sitemap 未檢查' : entry.valid ? '欄位無錯誤' : '有欄位錯誤'}`,
          'sitemap-entry-head',
        ),
        el('p', entry.loc ?? '（缺少 loc）', 'sitemap-loc'),
      );
      if (entry.duplicateOf !== null)
        card.append(
          el('p', `重複網址，首次出現於原始第 ${entry.duplicateOf} 條`, 'sitemap-entry-note'),
        );
      const fields = el('dl', '', 'sitemap-fields');
      for (const [name, value] of [
        ['lastmod', entry.lastmod],
        ['changefreq', entry.changefreq],
        ['priority', entry.priority],
      ] as const)
        if (value !== null) fields.append(el('dt', name), el('dd', value));
      card.append(fields);
      if (issueOrdinals.has(entry.ordinal))
        card.append(el('p', '這個條目有問題，詳見上方問題清單。', 'sitemap-entry-note'));
      const at = location(entry.pointer, entry.ordinal);
      // List listeners follow list lifetime instead of retaining every prior filter result.
      const jump = el(
        'button',
        `${entry.pointer} · 第 ${at?.line ?? 1} 行`,
        'ui-button ui-button--ghost ui-button--sm sitemap-source',
      );
      jump.addEventListener(
        'click',
        () => {
          input.focus();
          input.setSelectionRange(at?.start ?? 0, at?.end ?? 0);
        },
        { signal: listing.signal },
      );
      card.append(jump);
      host.append(card);
    }
    pagination(
      get('entry-pages'),
      entryPage,
      matches.length,
      50,
      (page) => {
        entryPage = page;
        renderEntries();
      },
      listing.signal,
    );
  }
  function renderTree() {
    const roots = new Map<string, TreeNode>();
    for (const group of inspection?.report?.pathGroups ?? []) {
      let node = roots.get(group.origin);
      if (!node) {
        node = {
          label: group.origin,
          origin: group.origin,
          prefix: '/',
          children: new Map(),
          count: 0,
        };
        roots.set(group.origin, node);
      }
      node.count += group.entryOrdinals.length;
      const parts = group.pathname.slice(1).split('/');
      const segments =
        parts.length > 12 ? [...parts.slice(0, 11), parts.slice(11).join('/')] : parts;
      let prefix = '';
      for (const segment of segments) {
        prefix += `/${segment}`;
        let child: TreeNode | undefined = node.children.get(segment);
        if (!child) {
          child = {
            label: segment ? `/${segment}` : '/',
            origin: group.origin,
            prefix,
            children: new Map(),
            count: 0,
          };
          node.children.set(segment, child);
        }
        child.count += group.entryOrdinals.length;
        node = child;
      }
    }
    const host = get('tree');
    if (!roots.size)
      host.append(el('p', '沒有可以分組的有效網址；條目仍列在清單裡。', 'sitemap-meta'));
    function branch(parent: HTMLElement, nodes: TreeNode[]) {
      const list = el('ul', '', 'sitemap-branches');
      parent.append(list);
      let offset = 0;
      const more = el('button', '顯示更多節點', 'ui-button ui-button--ghost ui-button--sm');
      function batch() {
        more.remove();
        for (const node of nodes.slice(offset, offset + 60)) {
          const item = el('li'),
            choose = el('button', `${node.label} · ${node.count}`, 'sitemap-node');
          choose.title = `${node.origin}${node.prefix}`;
          choose.addEventListener(
            'click',
            () => {
              treeSelection = { origin: node.origin, prefix: node.prefix };
              entryPage = 0;
              renderEntries();
            },
            { signal: rendering.signal },
          );
          if (node.children.size) {
            const details = el('details'),
              summary = el('summary', `${node.label} · ${node.count}`),
              chooseAll = el('button', '篩選這個路徑', 'ui-button ui-button--ghost ui-button--sm');
            let loaded = false;
            chooseAll.addEventListener('click', () => choose.click(), { signal: rendering.signal });
            details.append(summary, chooseAll);
            details.addEventListener(
              'toggle',
              () => {
                if (details.open && !loaded) {
                  loaded = true;
                  branch(details, [...node.children.values()]);
                }
              },
              { signal: rendering.signal },
            );
            item.append(details);
          } else item.append(choose);
          list.append(item);
        }
        offset += 60;
        if (offset < nodes.length) parent.append(more);
      }
      more.addEventListener('click', batch, { signal: rendering.signal });
      batch();
    }
    branch(host, [...roots.values()]);
  }
  function render(data: SitemapXmlInspection) {
    const report = data.report;
    for (const issue of data.xmlIssues)
      if (issue.severity === 'error') xmlErrorOrdinals.add(issue.source.ordinal);
    for (const at of data.sources) {
      sourcePointers.set(at.pointer, at);
      if (at.ordinal !== null && !sourceOrdinals.has(at.ordinal))
        sourceOrdinals.set(at.ordinal, at);
    }
    issueOrdinals = new Set([
      ...(report?.diagnostics ?? []).map((issue) => issue.ordinal),
      ...data.xmlIssues.map((issue) => issue.source.ordinal),
    ]);
    const outcome = get('outcome');
    const [tone, text] = !data.valid
      ? ['danger', '發現錯誤，未通過檢查。請依來源位置修正。']
      : !data.complete
        ? ['warning', '結果不完整：有些項目不支援或沒有檢查。']
        : ['success', '靜態檢查完成，沒有發現錯誤。'];
    outcome.className = `ui-notice ui-notice--${tone}`;
    outcome.textContent = text;
    const stats = el('div', '', 'ui-readout-stats');
    for (const [name, value] of [
      ['個條目', report?.sourceEntryCount ?? '—'],
      ['已檢查', report?.checkedEntryCount ?? 0],
      ['個未檢查的子 Sitemap', report?.uncheckedChildCount ?? 0],
    ] as const) {
      const stat = el('p', '', 'ui-readout-stat');
      stat.append(
        el('span', String(value), 'ui-readout-value'),
        el('span', name, 'ui-readout-unit'),
      );
      stats.append(stat);
    }
    const conditions = el('ul', '', 'ui-readout-conditions');
    conditions.setAttribute('aria-label', '檢查條件');
    for (const condition of [
      data.rawUtf8Bytes === null
        ? '大小未量測'
        : `${data.rawUtf8Bytes.toLocaleString('en-US')} bytes`,
      '只檢查 XML 內容',
      '未抓取網址',
    ])
      conditions.append(el('li', condition));
    get('counts').append(stats, conditions);
    renderDiagnostics(data);
    if (report?.entries.length) {
      get('browse').hidden = false;
      renderTree();
      renderEntries();
    }
    output.hidden = false;
    download.disabled = false;
    setStatus(
      `檢查 ${report?.sourceEntryCount ?? 0} 個條目。${data.valid ? (data.complete ? '沒有發現錯誤。' : '結果不完整。') : '發現錯誤。'}`,
    );
    get('output-title').focus();
  }
  input.addEventListener('input', invalidate, { signal: events.signal });
  for (const [name, text] of Object.entries(sitemapDemos))
    get(`demo-${name}`).addEventListener(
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
      setStatus('已清除內容和報告。');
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
      void import('./sitemap-xml')
        .then((module) => {
          if (token !== revision) return;
          inspection = module.inspectSitemapXml(input.value);
          render(inspection);
        })
        .catch(() => {
          if (token !== revision) return;
          error.textContent = '無法載入檢查工具。請重新整理頁面再試；目前輸入會清除。';
          error.hidden = false;
          setStatus('無法完成檢查。', 'error');
        });
    },
    { signal: events.signal },
  );
  for (const control of [search, filter])
    control.addEventListener(
      control === search ? 'input' : 'change',
      () => {
        entryPage = 0;
        renderEntries();
      },
      { signal: events.signal },
    );
  get('reset-tree').addEventListener(
    'click',
    () => {
      treeSelection = undefined;
      entryPage = 0;
      renderEntries();
    },
    { signal: events.signal },
  );
  download.addEventListener(
    'click',
    () => {
      if (!inspection) return;
      revoke();
      const data = {
        format: 'sid-tools/sitemap-static/v1',
        notice:
          'Static local XML inspection only. No URL or child sitemap was fetched. HTTP status and Google indexing were not checked. Extracted URLs may contain sensitive data.',
        ...inspection,
      };
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      urls.add(url);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'sitemap-static-report.json';
      link.click();
      setStatus('已下載報告。');
    },
    { signal: events.signal },
  );
  return () => {
    events.abort();
    invalidate();
    rendering.abort();
    listing.abort();
    input.value = '';
  };
}
