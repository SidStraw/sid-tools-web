import html from './unused-review.html?raw';
import type { UnusedReport, UnusedRow, reviewUnused } from '@sid-tools/core/unused-review';
export { html };
type Review = ReturnType<typeof reviewUnused>;
const labels: Record<UnusedRow['status'], string> = {
  new: '新增',
  existing: '既有待處理',
  changed: '來源已改變',
  accepted: '已接受',
  resolved: '已消失',
  'review-needed': '條件不同，待重新審查',
};
export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const reportFile = get<HTMLInputElement>('report-file'),
    baselineFile = get<HTMLInputElement>('baseline-file'),
    search = get<HTMLInputElement>('search'),
    filter = get<HTMLSelectElement>('filter');
  const events = new AbortController(),
    accepted = new Map<string, string>(),
    urls = new Set<string>();
  let worker: Worker | undefined,
    revision = 0,
    report: UnusedReport | undefined,
    review: Review | undefined,
    offset = 0;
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
  function invalidate() {
    revision++;
    worker?.terminate();
    worker = undefined;
    busy(false);
    report = undefined;
    review = undefined;
    accepted.clear();
    for (const url of urls) URL.revokeObjectURL(url);
    urls.clear();
    for (const id of [
      'context',
      'stats',
      'compatibility',
      'warnings',
      'settings',
      'counts',
      'items',
    ])
      get(id).replaceChildren();
    get('output').hidden = true;
    get('error').hidden = true;
    delete get('status').dataset.tone;
    get('status').textContent = '按「載入報告」查看候選。';
  }
  function display(row: UnusedRow): UnusedRow {
    return accepted.has(row.finding.id)
      ? { ...row, status: 'accepted', reason: accepted.get(row.finding.id)! }
      : { ...row, status: row.status === 'accepted' ? 'existing' : row.status, reason: null };
  }
  function item(row: UnusedRow) {
    const f = row.finding,
      box = document.createElement('details');
    box.append(node('summary', `${labels[row.status]} · ${f.type} · ${f.name}`));
    let loaded = false;
    box.ontoggle = () => {
      if (!box.open || loaded) return;
      loaded = true;
      box.append(
        node(
          'p',
          `來源：${f.file}${f.line === null ? '（行號不明）' : `:${f.line}:${f.col ?? '?'}`}`,
        ),
        node('p', f.reason),
        node(
          'p',
          `檔案 SHA256：${f.sourceHash ?? '無法取得，所以不能把這個項目接受為已確認的舊問題。'}`,
        ),
      );
      if (f.namespace) box.append(node('p', `Namespace：${f.namespace}`));
      if (row.status === 'resolved') return;
      const label = node('label', '', 'ui-field'),
        reason = node('textarea', '', 'ui-textarea') as HTMLTextAreaElement;
      reason.maxLength = 1000;
      reason.rows = 3;
      reason.value = accepted.get(f.id) ?? '';
      reason.addEventListener('input', () => reason.removeAttribute('aria-invalid'));
      label.append(node('span', '接受理由（必填，最多 1,000 字）', 'ui-field-label'), reason);
      box.append(label);
      const save = node(
        'button',
        '接受並保留理由',
        'ui-button ui-button--secondary ui-button--sm',
      ) as HTMLButtonElement;
      save.type = 'button';
      save.disabled = !f.sourceHash;
      save.onclick = () => {
        if (!reason.value.trim()) {
          get('error').textContent = '請填寫接受理由，不能只標記忽略。';
          get('error').hidden = false;
          reason.setAttribute('aria-invalid', 'true');
          reason.focus();
          return;
        }
        accepted.set(f.id, reason.value.trim());
        get('error').hidden = true;
        rows();
        get('status').textContent = '已記錄接受理由。下載新基準，下次才能沿用。';
      };
      const undo = node(
        'button',
        '撤銷接受',
        'ui-button ui-button--ghost ui-button--sm',
      ) as HTMLButtonElement;
      undo.type = 'button';
      undo.disabled = !accepted.has(f.id);
      undo.onclick = () => {
        accepted.delete(f.id);
        rows();
        get('status').textContent = '已撤銷接受。';
      };
      const actions = node('div', '', 'report-item-actions');
      actions.append(save, undo);
      box.append(actions);
    };
    return box;
  }
  function rows(reset = true) {
    if (!review) return;
    if (reset) {
      offset = 0;
      get('items').replaceChildren();
    }
    const all = review.rows.map(display),
      query = search.value.toLowerCase();
    const found = all.filter(
      (r) =>
        (filter.value === 'all' || r.status === filter.value) &&
        `${r.finding.file} ${r.finding.name} ${r.finding.namespace} ${r.reason ?? ''}`
          .toLowerCase()
          .includes(query),
    );
    for (const row of found.slice(offset, offset + 50)) get('items').append(item(row));
    offset += 50;
    get('counts').textContent =
      `${all.length} 個項目 · ${all.filter((r) => r.status === 'accepted').length} 個已接受 · 符合 ${found.length} 個，顯示 ${Math.min(offset, found.length)} 個。`;
    get('more').hidden = offset >= found.length;
    get('stats').replaceChildren(
      ...(
        [
          [report?.findings.length ?? 0, '個本次候選'],
          [all.filter((r) => r.status === 'new').length, '個新增'],
          [all.filter((r) => r.status === 'accepted').length, '個已接受'],
        ] as const
      ).map(([value, unit]) => {
        const stat = node('p', '', 'ui-readout-stat');
        stat.append(node('span', String(value), 'ui-readout-value'));
        stat.append(node('span', unit, 'ui-readout-unit'));
        return stat;
      }),
    );
  }
  function render(data: UnusedReport, comparison: Review) {
    report = data;
    review = comparison;
    for (const row of comparison.rows)
      if (row.status === 'accepted' && row.reason) accepted.set(row.finding.id, row.reason);
    get('output').hidden = false;
    busy(false);
    get('context').replaceChildren(
      ...[`scope ${data.scope}`, `Knip ${data.engine.version}`, '未刪除任何檔案'].map((text) =>
        node('li', text),
      ),
    );
    get('compatibility').className = `ui-notice${
      !comparison.hasBaseline
        ? ''
        : comparison.comparable
          ? ' ui-notice--success'
          : ' ui-notice--warning'
    }`;
    get('compatibility').textContent = !comparison.hasBaseline
      ? '沒有載入基準，本次候選都列為新增。'
      : comparison.comparable
        ? '基準條件一致；來源摘要改變的項目仍要重新審查。'
        : `基準不相容：${comparison.reasons.join(' ')} ${comparison.unverifiedBaselineCount} 個舊項目沒有判定為已消失。`;
    get('warnings').replaceChildren(...data.warnings.map((w) => node('li', w)));
    get('settings').textContent = JSON.stringify(data.settings, null, 2);
    rows();
    get('status').textContent = `列出 ${data.findings.length} 個候選。`;
    get('output-title').focus();
  }
  function fail() {
    worker?.terminate();
    worker = undefined;
    busy(false);
    get('error').hidden = false;
    get('error').textContent = '無法載入。請確認報告和基準是有效的 JSON，且每份不超過 8 MB。';
    get('status').dataset.tone = 'error';
    get('status').textContent = '請修正輸入後重試。';
  }
  get('inspect').addEventListener(
    'click',
    () => {
      invalidate();
      const a = reportFile.files?.[0],
        b = baselineFile.files?.[0];
      if (!a || a.size > 8_000_000 || (b && b.size > 8_000_000)) {
        fail();
        return;
      }
      const token = revision;
      get('status').textContent = '處理中…';
      busy(true);
      void Promise.all([a.text(), b ? b.text() : Promise.resolve(null)])
        .then(([text, base]) => {
          if (token !== revision) return;
          worker = new Worker(new URL('./unused-review.worker.ts', import.meta.url), {
            type: 'module',
          });
          worker.onerror = () => {
            if (token === revision) fail();
          };
          worker.onmessage = (
            event: MessageEvent<{ ok: boolean; report: UnusedReport; review: Review }>,
          ) => {
            if (token !== revision) return;
            worker?.terminate();
            worker = undefined;
            if (event.data.ok) render(event.data.report, event.data.review);
            else fail();
          };
          worker.postMessage({ report: text, baseline: base });
        })
        .catch(() => {
          if (token === revision) fail();
        });
    },
    { signal: events.signal },
  );
  for (const field of [reportFile, baselineFile])
    field.addEventListener('change', invalidate, { signal: events.signal });
  search.addEventListener('input', () => rows(), { signal: events.signal });
  filter.addEventListener('change', () => rows(), { signal: events.signal });
  get('more').addEventListener('click', () => rows(false), { signal: events.signal });
  function download(value: unknown, name: string) {
    const text = JSON.stringify(value, null, 2);
    if (new TextEncoder().encode(text).length > 8_000_000) throw new Error('limit');
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    urls.add(url);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      urls.delete(url);
    }, 1000);
  }
  get('baseline-download').addEventListener(
    'click',
    () => {
      if (!report) return;
      const data = report,
        token = revision,
        decisions = [...accepted].map(([id, reason]) => ({ id, reason }));
      void import('@sid-tools/core/unused-review')
        .then(({ createUnusedBaseline }) => {
          if (token !== revision) return;
          download(createUnusedBaseline(data, decisions), 'unused-baseline.json');
        })
        .catch(() => {
          if (token === revision) {
            get('error').textContent = '無法下載基準。請確認理由和來源摘要，且檔案不超過 8 MB。';
            get('error').hidden = false;
          }
        });
    },
    { signal: events.signal },
  );
  get('review-download').addEventListener(
    'click',
    () => {
      if (!report || !review) return;
      try {
        download(
          {
            format: 'sid-tools-unused-review-v1',
            engine: report.engine,
            scope: report.scope,
            settings: report.settings,
            warnings: report.warnings,
            ...review,
            rows: review.rows.map(display),
          },
          'unused-review.json',
        );
      } catch {
        get('error').textContent = '審查結果超過 8 MB，無法下載。';
        get('error').hidden = false;
      }
    },
    { signal: events.signal },
  );
  get('clear').addEventListener(
    'click',
    () => {
      invalidate();
      resetFile(reportFile);
      resetFile(baselineFile);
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
