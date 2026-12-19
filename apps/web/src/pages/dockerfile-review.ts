import html from './dockerfile-review.html?raw';
import type { DockerReport, compareDockerReports } from '@sid-tools/core/dockerfile-review';
export { html };
type Comparison = ReturnType<typeof compareDockerReports>;
export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const file = get<HTMLInputElement>('report-file'),
    baseline = get<HTMLInputElement>('baseline-file'),
    filter = get<HTMLSelectElement>('filter');
  const events = new AbortController(),
    reasons = new Map<string, string>(),
    urls = new Set<string>();
  let revision = 0,
    worker: Worker | undefined,
    report: DockerReport | undefined,
    comparison: Comparison | undefined,
    offset = 0,
    timer: ReturnType<typeof setTimeout> | undefined;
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
    clearTimeout(timer);
    worker?.terminate();
    worker = undefined;
    busy(false);
    report = undefined;
    comparison = undefined;
    reasons.clear();
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls.clear();
    get('items').replaceChildren();
    for (const id of ['removed', 'context', 'stats', 'comparison', 'counts'])
      get(id).textContent = '';
    get('output').hidden = true;
    get('error').hidden = true;
    delete get('status').dataset.tone;
    get('status').textContent = '按「載入報告」查看結果。';
  }
  function fail() {
    clearTimeout(timer);
    worker?.terminate();
    worker = undefined;
    busy(false);
    get('error').hidden = false;
    get('error').textContent =
      '無法載入。請確認報告格式、Hadolint 版本和來源摘要正確，且每份不超過 2 MB。';
    get('status').dataset.tone = 'error';
    get('status').textContent = '請修正輸入後重試。';
  }
  function render(reset = true) {
    if (!report || !comparison) return;
    if (reset) {
      offset = 0;
      get('items').replaceChildren();
    }
    const rows = comparison.rows.filter(
      (row) => filter.value === 'all' || row.finding.level === filter.value,
    );
    const lines = report.source.text.split('\n');
    for (const { finding: f, change } of rows.slice(offset, offset + 50)) {
      const box = document.createElement('details');
      box.append(
        node(
          'summary',
          `${f.code} · ${f.level} · 第 ${f.line} 行${reasons.has(f.id) ? ' · 已註記' : ''}`,
        ),
      );
      let loaded = false;
      box.ontoggle = () => {
        if (!box.open || loaded) return;
        loaded = true;
        box.append(
          node(
            'p',
            `${report!.source.name}:${f.line}:${f.column} · ${change === 'added' ? '新增' : change === 'unchanged' ? '前次也有' : '本次結果'}`,
          ),
          node('p', f.message),
          node(
            'pre',
            lines
              .slice(Math.max(0, f.line - 2), f.line + 1)
              .map((line, i) => `${Math.max(1, f.line - 1) + i}: ${line}`)
              .join('\n'),
          ),
        );
        const label = node('label', '', 'ui-field'),
          reason = node('textarea', '', 'ui-textarea') as HTMLTextAreaElement;
        reason.maxLength = 1000;
        reason.rows = 3;
        reason.value = reasons.get(f.id) ?? '';
        reason.addEventListener('input', () => reason.removeAttribute('aria-invalid'));
        label.append(node('span', '誤判或保留理由（最多 1,000 字）', 'ui-field-label'), reason);
        box.append(label);
        const save = node(
          'button',
          '保存理由',
          'ui-button ui-button--secondary ui-button--sm',
        ) as HTMLButtonElement;
        save.type = 'button';
        save.onclick = () => {
          if (!reason.value.trim()) {
            get('error').hidden = false;
            get('error').textContent = '請填寫理由後再保存。';
            reason.setAttribute('aria-invalid', 'true');
            reason.focus();
            return;
          }
          reasons.set(f.id, reason.value.trim());
          get('error').hidden = true;
          render();
          get('status').textContent = '已記錄理由。下載報告才會保留。';
        };
        const undo = node(
          'button',
          '撤銷理由',
          'ui-button ui-button--ghost ui-button--sm',
        ) as HTMLButtonElement;
        undo.type = 'button';
        undo.disabled = !reasons.has(f.id);
        undo.onclick = () => {
          reasons.delete(f.id);
          render();
          get('status').textContent = '已撤銷理由。';
        };
        const actions = node('div', '', 'report-item-actions');
        actions.append(save, undo);
        box.append(actions);
      };
      get('items').append(box);
    }
    offset += 50;
    get('more').hidden = offset >= rows.length;
    get('counts').textContent =
      `${report.findings.length} 項規則結果 · ${reasons.size} 項註記 · 篩選 ${rows.length} 項，顯示 ${Math.min(offset, rows.length)} 項。`;
    const added = comparison.hasBaseline
      ? comparison.rows.filter((row) => row.change === 'added').length
      : null;
    get('stats').replaceChildren(
      ...(
        [
          [report.findings.length, '項規則結果'],
          ...(added === null ? [] : [[added, '項新增'] as const]),
          [reasons.size, '項註記'],
        ] as const
      ).map(([value, unit]) => {
        const stat = node('p', '', 'ui-readout-stat');
        stat.append(node('span', String(value), 'ui-readout-value'));
        stat.append(node('span', unit, 'ui-readout-unit'));
        return stat;
      }),
    );
  }
  get('inspect').addEventListener(
    'click',
    () => {
      invalidate();
      const a = file.files?.[0],
        b = baseline.files?.[0],
        token = revision;
      if (!a || a.size > 2_000_000 || (b && b.size > 2_000_000)) {
        fail();
        return;
      }
      get('status').textContent = '處理中…';
      busy(true);
      timer = setTimeout(() => {
        if (token === revision) {
          revision++;
          fail();
        }
      }, 20_000);
      void Promise.all([a.text(), b ? b.text() : null])
        .then(([current, previous]) => {
          if (token !== revision) return;
          worker = new Worker(new URL('./dockerfile-review.worker.ts', import.meta.url), {
            type: 'module',
          });
          worker.onmessageerror = () => {
            if (token === revision) fail();
          };
          worker.onerror = () => {
            if (token === revision) fail();
          };
          worker.onmessage = (
            event: MessageEvent<{ ok: boolean; report: DockerReport; comparison: Comparison }>,
          ) => {
            if (token !== revision) return;
            clearTimeout(timer);
            worker?.terminate();
            worker = undefined;
            busy(false);
            if (!event.data.ok) {
              fail();
              return;
            }
            report = event.data.report;
            comparison = event.data.comparison;
            for (const row of comparison.rows)
              if (row.reason) reasons.set(row.finding.id, row.reason);
            get('context').replaceChildren(
              ...[
                report.source.name,
                `Hadolint ${report.engine.version}`,
                `SHA256 ${report.source.sha256}`,
                '未建置映像',
                '未掃描漏洞',
              ].map((text) => node('li', text)),
            );
            get('comparison').className = `ui-notice${
              !comparison.hasBaseline
                ? ''
                : comparison.sameSource
                  ? ' ui-notice--success'
                  : ' ui-notice--warning'
            }`;
            get('comparison').textContent = !comparison.hasBaseline
              ? '沒有載入前次報告。'
              : comparison.sameSource
                ? '來源相同，沿用前次的理由。'
                : `Dockerfile 已改變，${comparison.invalidatedAnnotations} 項前次註記失效，要重新審查。`;
            get('removed').textContent =
              comparison.removed
                .map((f) => `${f.code}:${f.line}:${f.column} ${f.message}`)
                .join('\n') || '前次的項目都還在。';
            get('output').hidden = false;
            get('status').textContent = `列出 ${report.findings.length} 項規則結果。`;
            render();
            get('output-title').focus();
          };
          worker.postMessage({ current, previous });
        })
        .catch(() => {
          if (token === revision) fail();
        });
    },
    { signal: events.signal },
  );
  for (const input of [file, baseline])
    input.addEventListener('change', invalidate, { signal: events.signal });
  filter.addEventListener('change', () => render(), { signal: events.signal });
  get('more').addEventListener('click', () => render(false), { signal: events.signal });
  get('download').addEventListener(
    'click',
    () => {
      if (!report) return;
      const text = JSON.stringify(
        { ...report, annotations: [...reasons].map(([id, reason]) => ({ id, reason })) },
        null,
        2,
      );
      if (new TextEncoder().encode(text).length > 2_000_000) {
        get('error').textContent = '含理由的報告超過 2 MB，無法下載。請縮短理由後再試。';
        get('error').hidden = false;
        return;
      }
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      urls.add(url);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'dockerfile-review.json';
      link.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        urls.delete(url);
      }, 1000);
    },
    { signal: events.signal },
  );
  get('clear').addEventListener(
    'click',
    () => {
      invalidate();
      resetFile(file);
      resetFile(baseline);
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
