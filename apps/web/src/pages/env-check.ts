import html from './env-check.html?raw';
import type { EnvComparison, EnvDiagnosticCode, EnvDiagnostic } from '@sid-tools/core/env-check';
export { html };

const messages: Record<EnvDiagnosticCode, string> = {
  'size-limit': '超過每份 200,000 個字元的上限，這份沒有解析。',
  'line-limit': '超過每份 5,000 行的上限，這份沒有解析。',
  'line-length-limit': '有一行超過 10,000 個字元，這份沒有解析。',
  'invalid-assignment': '無法辨識這行。請寫成 KEY=value，鍵名只用英文字母、數字和底線。',
  'invalid-control': '含有不支援的控制字元。請改用 LF 或 CRLF 換行。',
  'unterminated-quote': '引號或金鑰區塊沒有結束，後面的行都算進這個值。',
  'trailing-content': '結束引號後只能接空白、tab 或 # 註解。',
  'unsupported-syntax': '不支援這種寫法或跳脫字元。多行 PEM／PGP／OpenSSH 必須加引號。',
  'unsupported-interpolation': '不支援變數替換、命令替換和反引號；這些內容不會執行。',
  duplicate: '這個鍵在同一份檔案出現多次；不判斷哪一筆生效。',
  empty: '鍵存在，但值是空的。',
  missing: '範本有這個鍵，.env 沒有；位置指向範本。',
  extra: '.env 有這個鍵，範本沒有。',
};
const labels: Record<EnvDiagnosticCode, string> = {
  'size-limit': '大小超限',
  'line-limit': '行數超限',
  'line-length-limit': '單行過長',
  'invalid-assignment': '格式錯誤',
  'invalid-control': '控制字元',
  'unterminated-quote': '引號未結束',
  'trailing-content': '引號後有內容',
  'unsupported-syntax': '不支援的寫法',
  'unsupported-interpolation': '不支援變數',
  duplicate: '重複',
  empty: '空白值',
  missing: '缺少',
  extra: '多餘',
};
const sampleTemplate =
  '# 範例資料，不是真實憑證\nAPP_NAME=demo\nAPI_URL="https://example.invalid/api?a=b#fragment"\nAPI_TOKEN=replace-me\nNOTES="first line\nsecond line"';
const demos = {
  demo: sampleTemplate.replace('APP_NAME=demo', 'APP_NAME=production-demo'),
  'demo-missing':
    '# 缺少 API_TOKEN；API_URL 存在但是空白\nAPP_NAME=demo\nAPI_URL=""\nNOTES="ready"\nEXTRA_FLAG=yes',
  'demo-duplicate': sampleTemplate + '\nAPP_NAME=another-demo',
  'demo-malformed':
    'APP_NAME=demo\nAPI_URL=${HOST}/api\nAPI_TOKEN="demo" trailing\nNOTES="not closed\nstill part of NOTES',
} as const;
const PAGE = 100;

export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const template = get<HTMLTextAreaElement>('template'),
    candidate = get<HTMLTextAreaElement>('candidate');
  const output = get('output'),
    result = get('result'),
    status = get('status'),
    error = get('error'),
    reveal = get<HTMLButtonElement>('reveal');
  const runLabel = get('run').textContent?.trim() ?? '';
  const events = new AbortController();
  let revision = 0,
    report: EnvComparison | undefined,
    downloadUrl: string | undefined;
  function mask(visible: boolean) {
    for (const input of [template, candidate]) input.classList.toggle('env-masked', !visible);
    reveal.setAttribute('aria-pressed', String(visible));
    reveal.textContent = visible ? '隱藏內容' : '顯示內容';
    get('mask-help').textContent = visible
      ? '內容目前可見；螢幕分享前請先隱藏。'
      : '內容已遮蔽，仍可貼上和編輯。';
  }
  function setStatus(text: string, tone?: 'error') {
    status.textContent = text;
    if (tone) status.dataset.tone = tone;
    else delete status.dataset.tone;
  }
  function invalidate() {
    revision++;
    report = undefined;
    output.hidden = true;
    result.replaceChildren();
    error.hidden = true;
    setStatus(`輸入已變更，按「${runLabel}」重新檢查。`);
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = undefined;
  }
  function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }
  function lines(values: number[]) {
    return values.length
      ? values.slice(0, 10).join('、') +
          (values.length > 10 ? `（另有 ${values.length - 10} 處，完整位置見下載）` : '')
      : '—';
  }
  function locationButton(issue: EnvDiagnostic) {
    const source = issue.code === 'missing' ? 'template' : issue.source;
    const label = source === 'template' ? '範本' : '待檢查檔';
    const button = el(
      'button',
      `${label} 第 ${issue.line}${issue.endLine !== issue.line ? `–${issue.endLine}` : ''} 行`,
      'ui-button ui-button--ghost ui-button--sm',
    );
    button.type = 'button';
    button.addEventListener(
      'click',
      () => {
        const input = source === 'template' ? template : candidate;
        const text = input.value.split('\n');
        const start = text
          .slice(0, issue.line - 1)
          .reduce((length, line) => length + line.length + 1, 0);
        const end =
          text.slice(0, issue.endLine).reduce((length, line) => length + line.length + 1, 0) - 1;
        input.focus();
        input.setSelectionRange(
          Math.min(start, input.value.length),
          Math.min(end, input.value.length),
        );
      },
      { signal: events.signal },
    );
    return button;
  }
  /** A ResultTable with 100-row pages; the section is a named region for the pager. */
  function paginated<T>(
    items: T[],
    name: string,
    headers: string[],
    render: (item: T) => HTMLTableRowElement,
    heading?: string,
  ) {
    const section = el('section', '', 'env-findings');
    section.setAttribute('aria-label', name);
    if (heading) section.append(el('h3', heading, 'env-subtitle'));
    const scroll = el('div', '', 'ui-table-scroll'),
      table = el('table', '', 'ui-table'),
      head = el('tr'),
      body = el('tbody');
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', `${name}表格`);
    for (const text of headers) {
      const th = el('th', text);
      th.scope = 'col';
      head.append(th);
    }
    table.append(el('thead'), body);
    table.tHead!.append(head);
    scroll.append(table);
    const controls = el('div', '', 'env-pagination');
    const previous = el('button', '上一頁', 'ui-button ui-button--ghost ui-button--sm'),
      next = el('button', '下一頁', 'ui-button ui-button--ghost ui-button--sm'),
      page = el('span');
    previous.type = 'button';
    next.type = 'button';
    page.setAttribute('aria-live', 'polite');
    let index = 0;
    function update() {
      body.replaceChildren(...items.slice(index, index + PAGE).map(render));
      page.textContent = `${index + 1}–${Math.min(index + PAGE, items.length)} / ${items.length} 筆`;
      previous.disabled = index === 0;
      next.disabled = index + PAGE >= items.length;
    }
    previous.addEventListener(
      'click',
      () => {
        index -= PAGE;
        update();
      },
      { signal: events.signal },
    );
    next.addEventListener(
      'click',
      () => {
        index += PAGE;
        update();
      },
      { signal: events.signal },
    );
    controls.append(previous, page, next);
    section.append(scroll);
    if (items.length > PAGE) section.append(controls);
    update();
    return section;
  }
  function render(data: EnvComparison) {
    const s = data.summary;
    const total = s.missing + s.extra + s.duplicate + s.empty + s.errors;
    const readout = el('div', '', 'ui-readout'),
      stats = el('div', '', 'ui-readout-stats');
    for (const [title, value] of [
      ['缺少', s.comparisonPerformed ? s.missing : '—'],
      ['多餘', s.comparisonPerformed ? s.extra : '—'],
      ['重複', s.duplicate],
      ['空白值', s.empty],
      ['格式問題', s.errors],
    ] as const) {
      const stat = el('p', '', 'ui-readout-stat');
      stat.append(
        el('span', String(value), 'ui-readout-value'),
        el('span', title, 'ui-readout-unit'),
      );
      stats.append(stat);
    }
    const conditions = el('ul', '', 'ui-readout-conditions');
    conditions.setAttribute('aria-label', '檢查條件');
    for (const text of [`範本 ${s.templateKeys} 個鍵`, `.env ${s.candidateKeys} 個鍵`, '只列鍵名'])
      conditions.append(el('li', text));
    readout.append(stats, conditions);
    result.append(readout);
    const outcome = !s.comparisonPerformed
      ? ['warning', '超過上限，沒有比對缺少和多餘的鍵。請縮小輸入後再試。']
      : !s.complete
        ? ['warning', '暫定結果：有格式錯誤或不支援的寫法，修正後再檢查一次。']
        : !s.templateKeys
          ? ['warning', '範本沒有可辨識的鍵，無法確認哪些設定必填。請先貼上專案範本。']
          : total
            ? undefined
            : ['success', '沒有發現問題：鍵都齊全，寫法也都支援。'];
    if (outcome) result.append(el('p', outcome[1], `ui-notice ui-notice--${outcome[0]}`));
    if (data.diagnostics.length)
      result.append(
        paginated(
          data.diagnostics,
          '問題與原始位置',
          ['類型', '鍵', '位置', '說明'],
          (issue) => {
            const row = el('tr', '', 'env-finding');
            row.dataset.code = issue.code;
            const where = el('td'),
              detail = el('td', messages[issue.code]);
            where.append(locationButton(issue));
            if (issue.relatedLines.length)
              detail.append(
                el(
                  'span',
                  `${issue.code === 'missing' ? '範本出現行' : '首次出現行'}：${lines(issue.relatedLines)}`,
                  'env-related',
                ),
              );
            row.append(
              el('td', labels[issue.code]),
              el('td', issue.key ?? '（無法辨識鍵名）', 'is-code'),
              where,
              detail,
            );
            return row;
          },
          `問題 ${data.diagnostics.length} 筆`,
        ),
      );
    const inventory = el('details', '', 'ui-disclosure env-key-inventory');
    const summary = el('summary');
    summary.append(
      el(
        'h3',
        `鍵名清單（範本 ${s.templateKeys}、.env ${s.candidateKeys}）`,
        'ui-disclosure-title',
      ),
    );
    inventory.append(
      summary,
      paginated(data.keys, '鍵名與出現行號', ['鍵', '範本行號', '.env 行號'], (key) => {
        const row = el('tr', '', 'env-key-row');
        row.append(
          el('td', key.key, 'is-code'),
          el('td', lines(key.templateLines)),
          el('td', lines(key.candidateLines)),
        );
        return row;
      }),
    );
    result.append(inventory);
    output.hidden = false;
    get('output-title').focus();
  }
  for (const input of [template, candidate])
    input.addEventListener('input', invalidate, { signal: events.signal });
  reveal.addEventListener('click', () => mask(reveal.getAttribute('aria-pressed') !== 'true'), {
    signal: events.signal,
  });
  for (const [id, sample] of Object.entries(demos))
    get(id).addEventListener(
      'click',
      () => {
        invalidate();
        mask(false);
        template.value = sampleTemplate;
        candidate.value = sample;
        setStatus(`已載入範例，按「${runLabel}」查看結果。`);
      },
      { signal: events.signal },
    );
  get('clear').addEventListener(
    'click',
    () => {
      invalidate();
      template.value = '';
      candidate.value = '';
      mask(false);
      setStatus('已清除，內容恢復遮蔽。');
      template.focus();
    },
    { signal: events.signal },
  );
  get('run').addEventListener(
    'click',
    () => {
      invalidate();
      const token = revision;
      // Read input only after the engine arrives, so a cancelled load retains no input snapshot.
      setStatus('處理中…');
      void import('@sid-tools/core/env-check')
        .then(({ compareEnv }) => {
          if (token !== revision) return;
          const data = compareEnv(template.value, candidate.value);
          report = data;
          render(data);
          setStatus(
            data.diagnostics.length
              ? `找到 ${data.diagnostics.length} 個問題。${data.summary.complete ? '' : '結果不完整，請先修正格式。'}`
              : '沒有發現問題。',
          );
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
  get('export').addEventListener(
    'click',
    () => {
      if (!report) return;
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      const data = {
        format: 'sid-tools/env-check/v1',
        summary: report.summary,
        keys: report.keys,
        // Full occurrence lists live once in keys, avoiding quadratic JSON for repeated duplicates.
        diagnostics: report.diagnostics.map(({ source, code, key, line, endLine }) => ({
          source,
          code,
          key,
          line,
          endLine,
        })),
        supportRules: report.supportRules,
        limits: report.limits,
        diagnosticDescriptions: messages,
        locationRule:
          'Missing diagnostics have source=candidate but refer to template lines; all other locations refer to source.',
      };
      downloadUrl = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = 'env-check-report.json';
      link.click();
      setStatus('已下載鍵名報告。');
    },
    { signal: events.signal },
  );
  return () => {
    events.abort();
    invalidate();
    template.value = '';
    candidate.value = '';
    mask(false);
  };
}
