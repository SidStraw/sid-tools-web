import html from './semver.html?raw';
import type { SemverComparison } from '@sid-tools/core/semver';
export { html };

export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const versions = get<HTMLTextAreaElement>('versions'),
    a = get<HTMLInputElement>('range-a'),
    b = get<HTMLInputElement>('range-b');
  const output = get('output'),
    result = get('result'),
    error = get('error'),
    status = get('status');
  const runLabel = get('run').textContent?.trim() ?? '';
  const events = new AbortController();
  let revision = 0,
    comparison: SemverComparison | undefined,
    downloadUrl: string | undefined;
  function invalidate() {
    revision++;
    comparison = undefined;
    output.hidden = true;
    result.replaceChildren();
    error.hidden = true;
    setStatus(`輸入已變更，按「${runLabel}」重新比較。`);
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = undefined;
  }
  function setStatus(text: string, tone?: 'error') {
    status.textContent = text;
    if (tone) status.dataset.tone = tone;
    else delete status.dataset.tone;
  }
  function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }
  function render(data: SemverComparison) {
    const unchanged = data.rows.length - data.added.length - data.removed.length;
    const readout = element('div', '', 'ui-readout'),
      stats = element('div', '', 'ui-readout-stats');
    for (const [title, count] of [
      ['新增匹配', data.added.length],
      ['移除匹配', data.removed.length],
      ['維持不變', unchanged],
    ] as const) {
      const stat = element('p', '', 'ui-readout-stat');
      stat.append(
        element('span', String(count), 'ui-readout-value'),
        element('span', title, 'ui-readout-unit'),
      );
      stats.append(stat);
    }
    const conditions = element('ul', '', 'ui-readout-conditions');
    conditions.setAttribute('aria-label', '比較條件');
    for (const text of [
      `A ${data.ranges.normalizedBefore}`,
      `B ${data.ranges.normalizedAfter}`,
      `依 ${data.engine}`,
      '排除 prerelease',
    ])
      conditions.append(element('li', text));
    readout.append(stats, conditions);
    const scroll = element('div', '', 'ui-table-scroll'),
      table = element('table', '', 'ui-table'),
      head = element('tr'),
      body = element('tbody');
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', '逐筆比較表');
    for (const text of ['版本', '變化', '範圍 A', '範圍 B']) {
      const th = element('th', text);
      th.scope = 'col';
      head.append(th);
    }
    table.append(element('thead'), body);
    table.tHead!.append(head);
    const labels = { added: '新增匹配', removed: '移除匹配', unchanged: '維持不變' };
    for (const row of data.rows) {
      const tr = element('tr', '', `semver-row semver-row--${row.change}`);
      tr.append(element('td', row.version, 'is-code'), element('td', labels[row.change]));
      for (const decision of [row.before, row.after]) {
        const cell = element('td');
        cell.append(
          element('span', decision.matches ? '匹配' : '不匹配', 'semver-verdict'),
          element('span', decision.reason, 'semver-reason'),
        );
        tr.append(cell);
      }
      body.append(tr);
    }
    scroll.append(table);
    result.append(readout, scroll);
    output.hidden = false;
    get('output-title').focus();
  }
  root.addEventListener('input', invalidate, { signal: events.signal });
  get('demo').addEventListener(
    'click',
    () => {
      invalidate();
      versions.value =
        '0.0.3\n0.2.3\n0.2.9\n0.3.0-alpha.1\n0.3.0-beta.1\n0.3.0-beta.2\n0.3.0\n0.3.5\n0.4.0-beta.1\n1.0.0';
      a.value = '^0.2.3';
      b.value = '^0.3.0-beta.1';
      setStatus(`已載入範例，按「${runLabel}」查看結果。`);
    },
    { signal: events.signal },
  );
  get('clear').addEventListener(
    'click',
    () => {
      invalidate();
      versions.value = '';
      a.value = '';
      b.value = '';
      setStatus('已清除。');
      versions.focus();
    },
    { signal: events.signal },
  );
  get('run').addEventListener(
    'click',
    () => {
      invalidate();
      const token = revision;
      const input = [versions.value, a.value, b.value] as const;
      setStatus('處理中…');
      void import('@sid-tools/core/semver')
        .then(({ compareSemver }) => {
          if (token !== revision) return;
          const data = compareSemver(...input);
          comparison = data;
          render(data);
          setStatus(
            `比較 ${data.rows.length} 筆：新增 ${data.added.length}、移除 ${data.removed.length}。`,
          );
        })
        .catch((cause: unknown) => {
          if (token !== revision) return;
          error.textContent =
            cause instanceof Error ? cause.message : '無法完成比較。請檢查輸入，再試一次。';
          error.hidden = false;
          setStatus('請修正輸入後重試。', 'error');
        });
    },
    { signal: events.signal },
  );
  get('export').addEventListener(
    'click',
    () => {
      if (!comparison) return;
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      downloadUrl = URL.createObjectURL(
        new Blob([JSON.stringify(comparison, null, 2)], { type: 'application/json' }),
      );
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = 'semver-comparison.json';
      link.click();
      setStatus('已下載比較 JSON。');
    },
    { signal: events.signal },
  );
  return () => {
    events.abort();
    invalidate();
    versions.value = '';
    a.value = '';
    b.value = '';
  };
}
