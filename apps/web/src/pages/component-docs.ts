import html from './component-docs.html?raw';
import type {
  PropsReport,
  PropsDocument,
  PropsChange,
  PropSpan,
  reviewProps,
} from '@sid-tools/core/component-docs';
export { html };
type Review = ReturnType<typeof reviewProps>;
const labels: Record<PropsChange['status'], string> = {
  added: '新增',
  removed: '刪除',
  changed: '變更',
  same: '相同',
  unverified: '未確認',
};
export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const reportFile = get<HTMLInputElement>('report-file'),
    documentFile = get<HTMLInputElement>('document-file'),
    search = get<HTMLInputElement>('search'),
    filter = get<HTMLSelectElement>('filter');
  const events = new AbortController(),
    urls = new Map<string, ReturnType<typeof setTimeout>>();
  let worker: Worker | undefined,
    timer: ReturnType<typeof setTimeout> | undefined,
    revision = 0,
    offset = 0,
    exampleOffset = 0;
  let report: PropsReport | undefined,
    review: Review | undefined,
    proposal: PropsDocument | null = null;
  const node = (tag: string, text: string, className = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const inspect = get<HTMLButtonElement>('inspect');
  const busy = (on: boolean) =>
    on ? inspect.setAttribute('aria-busy', 'true') : inspect.removeAttribute('aria-busy');
  // Clearing a file input fires no event; dispatch one so FilePicker drops the file name.
  const resetFile = (input: HTMLInputElement) => {
    input.value = '';
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  function stop() {
    worker?.terminate();
    worker = undefined;
    busy(false);
    clearTimeout(timer);
    timer = undefined;
  }
  function invalidate() {
    revision++;
    stop();
    report = undefined;
    review = undefined;
    proposal = null;
    for (const [url, t] of urls) {
      clearTimeout(t);
      URL.revokeObjectURL(url);
    }
    urls.clear();
    for (const id of [
      'context',
      'stats',
      'notices',
      'coverage',
      'warnings',
      'items',
      'counts',
      'examples',
      'example-summary',
      'source-position',
      'source-text',
    ])
      get(id).replaceChildren();
    get('output').hidden = true;
    get('source-panel').hidden = true;
    get('source-heading').textContent = '原始定義';
    get('error').hidden = true;
    delete get('status').dataset.tone;
    get('status').textContent = '按「檢查 Props」比較報告和文件。';
  }
  function fail() {
    revision++;
    stop();
    get('error').hidden = false;
    get('error').textContent =
      '無法比較。請確認 JSON 格式正確、元件和 scope 相符，且每份不超過 2 MB。';
    get('status').dataset.tone = 'error';
    get('status').textContent = '請修正輸入後重試。';
  }
  function showSource(name: string, span: PropSpan) {
    if (!report) return;
    get('source-panel').hidden = false;
    get('source-heading').textContent = `${name} 的原始定義`;
    get('source-position').textContent =
      `${report.source.file}:${span.line}:${span.column} · SHA256 ${report.source.sha256}`;
    get('source-text').textContent = span.text;
    get('source-panel').focus();
  }
  function item(row: PropsChange) {
    const box = document.createElement('details');
    box.append(node('summary', `${labels[row.status]} · ${row.name}`));
    let loaded = false;
    box.ontoggle = () => {
      if (!box.open || loaded) return;
      loaded = true;
      if (row.fields.length)
        box.append(
          node(
            'p',
            `差異欄位：${row.fields.join('、')}。值是 unknown 時表示無法確認，不是新的預設值。`,
          ),
        );
      if (row.before) {
        box.append(node('h4', '現有文件'), node('pre', JSON.stringify(row.before, null, 2)));
      }
      if (row.after) {
        const p = row.after;
        box.append(
          node('h4', '目前宣告'),
          node('p', `${p.required ? '必填' : '選填'} · ${p.type}`),
          node(
            'p',
            p.default.state === 'known'
              ? `參數預設：${JSON.stringify(p.default.value)}`
              : p.default.state === 'unknown'
                ? '參數預設：未知'
                : '沒有參數預設',
          ),
          node('p', p.description),
        );
        const actions = node('div', '', 'report-item-actions');
        const source = node(
          'button',
          '查看 Props 定義',
          'ui-button ui-button--secondary ui-button--sm',
        ) as HTMLButtonElement;
        source.type = 'button';
        source.onclick = () => showSource(p.name, p.definition);
        actions.append(source);
        if (p.defaultSource) {
          const def = node(
            'button',
            '查看預設值來源',
            'ui-button ui-button--secondary ui-button--sm',
          ) as HTMLButtonElement;
          def.type = 'button';
          def.onclick = () => showSource(p.name, p.defaultSource!);
          actions.append(def);
        }
        box.append(actions);
        if (p.check.kind === 'unknown')
          box.append(node('p', '範例值型別：無法檢查，這個型別超出支援範圍。'));
      }
      return;
    };
    return box;
  }
  function rows(reset = true) {
    if (!review) return;
    if (reset) {
      offset = 0;
      get('items').replaceChildren();
    }
    const found = review.rows.filter(
      (r) =>
        (filter.value === 'all' || r.status === filter.value) &&
        r.name.toLowerCase().includes(search.value.toLowerCase()),
    );
    for (const row of found.slice(offset, offset + 50)) get('items').append(item(row));
    offset += 50;
    get('counts').textContent =
      `${review.rows.length} 個 Props · 符合 ${found.length} 個，顯示 ${Math.min(offset, found.length)} 個。`;
    get('more').hidden = offset >= found.length;
  }
  function exampleRows() {
    if (!review) return;
    for (const e of review.examples.slice(exampleOffset, exampleOffset + 50))
      get('examples').append(
        node(
          'p',
          `${e.state === 'invalid' ? '問題' : '未知'} · ${e.example} / ${e.prop}：${e.message}`,
        ),
      );
    exampleOffset += 50;
    get('examples-more').hidden = exampleOffset >= review.examples.length;
  }
  function render(data: { report: PropsReport; review: Review; proposal: PropsDocument | null }) {
    report = data.report;
    review = data.review;
    proposal = data.proposal;
    get('output').hidden = false;
    busy(false);
    get('stats').replaceChildren(
      ...(['added', 'removed', 'changed', 'unverified'] as const).map((status) => {
        const stat = node('p', '', 'ui-readout-stat');
        stat.append(
          node(
            'span',
            String(data.review.rows.filter((r) => r.status === status).length),
            'ui-readout-value',
          ),
          node('span', labels[status], 'ui-readout-unit'),
        );
        return stat;
      }),
    );
    get('context').replaceChildren(
      ...[
        `元件 ${report.component}`,
        `scope ${report.scope}`,
        report.source.file,
        `依 @babel/parser ${report.engine.version}`,
      ].map((text) => node('li', text)),
    );
    get('coverage').className = `ui-notice ${report.complete ? '' : 'ui-notice--warning'}`;
    get('coverage').textContent = report.complete
      ? '支援範圍內的 Props 清單完整；未知的值和型別仍要自行確認。'
      : '分析不完整：找不到的舊 Props 不會當成刪除，也不能下載建議文件。';
    // Analysis issues can make the result incomplete, so they stay visible; fixed notices fold away.
    const notice = node('div', '', 'ui-notice ui-notice--warning');
    notice.append(node('ul', ''));
    notice.firstElementChild!.append(...report.issues.map((w) => node('li', w)));
    get('warnings').replaceChildren(...(report.issues.length ? [notice] : []));
    get('notices').replaceChildren(...review.notices.map((w) => node('li', w)));
    rows();
    get('example-summary').textContent = review.exampleCount
      ? `${review.exampleCount} 個範例：${review.examples.filter((e) => e.state === 'invalid').length} 個問題、${review.examples.filter((e) => e.state === 'unknown').length} 個未知。`
      : '文件沒有使用範例，未檢查範例。';
    get('examples').replaceChildren();
    exampleOffset = 0;
    exampleRows();
    get<HTMLButtonElement>('document-download').disabled = !proposal;
    get('status').textContent =
      `列出 ${review.rows.length} 個 Props，${review.rows.filter((r) => r.status !== 'same').length} 個有差異。`;
    get('output-title').focus();
  }
  get('examples-more').addEventListener('click', exampleRows, { signal: events.signal });
  get('inspect').addEventListener(
    'click',
    () => {
      invalidate();
      const a = reportFile.files?.[0],
        b = documentFile.files?.[0];
      if (!a || a.size > 2_000_000 || (b && b.size > 2_000_000)) {
        fail();
        return;
      }
      const token = revision;
      get('status').textContent = '處理中…';
      busy(true);
      void Promise.all([a.text(), b ? b.text() : Promise.resolve(null)])
        .then(([text, doc]) => {
          if (token !== revision) return;
          worker = new Worker(new URL('./component-docs.worker.ts', import.meta.url), {
            type: 'module',
          });
          const error = () => {
            if (token === revision) fail();
          };
          worker.onerror = error;
          worker.onmessageerror = error;
          timer = setTimeout(error, 15_000);
          worker.onmessage = (
            e: MessageEvent<{
              ok: boolean;
              report: PropsReport;
              review: Review;
              proposal: PropsDocument | null;
            }>,
          ) => {
            if (token !== revision) return;
            stop();
            if (e.data.ok) render(e.data);
            else fail();
          };
          worker.postMessage({ report: text, document: doc });
        })
        .catch(() => {
          if (token === revision) fail();
        });
    },
    { signal: events.signal },
  );
  for (const input of [reportFile, documentFile])
    input.addEventListener('change', invalidate, { signal: events.signal });
  search.addEventListener('input', () => rows(), { signal: events.signal });
  filter.addEventListener('change', () => rows(), { signal: events.signal });
  get('more').addEventListener('click', () => rows(false), { signal: events.signal });
  function download(data: unknown, filename: string) {
    let created: string | undefined;
    try {
      const text = JSON.stringify(data, null, 2);
      if (new TextEncoder().encode(text).length > 2_000_000) throw Error('limit');
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      created = url;
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      urls.set(
        url,
        setTimeout(() => {
          URL.revokeObjectURL(url);
          urls.delete(url);
        }, 1000),
      );
      a.click();
    } catch {
      if (created) {
        clearTimeout(urls.get(created));
        urls.delete(created);
        URL.revokeObjectURL(created);
      }
      get('error').hidden = false;
      get('error').textContent = '無法下載檔案。結果可能超過 2 MB，或瀏覽器擋下了下載。';
    }
  }
  get('document-download').addEventListener(
    'click',
    () => {
      if (proposal) download(proposal, 'props-document-proposed.json');
    },
    { signal: events.signal },
  );
  get('review-download').addEventListener(
    'click',
    () => {
      if (report && review) download({ report, ...review }, 'props-review.json');
    },
    { signal: events.signal },
  );
  get('clear').addEventListener(
    'click',
    () => {
      invalidate();
      resetFile(reportFile);
      resetFile(documentFile);
      search.value = '';
      filter.value = 'all';
      get('status').textContent = '資料已清除。';
    },
    { signal: events.signal },
  );
  return () => {
    events.abort();
    invalidate();
  };
}
