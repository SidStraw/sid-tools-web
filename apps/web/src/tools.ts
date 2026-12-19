export function mountTools(root: HTMLElement) {
  const asText = (v: unknown): string => (typeof v === 'string' ? v : (JSON.stringify(v) ?? ''));
  function el<T extends HTMLElement>(id: string): T {
    const node = root.querySelector<T>(`#${id}`);
    if (!node) throw new Error(`Missing ${id}`);
    return node as T;
  }
  const tool = document.body.dataset.tool ?? '';
  let disposed = false;
  const value = (id: string) => el<HTMLInputElement | HTMLTextAreaElement>(id).value;
  const set = (id: string, v: string) => {
    el<HTMLInputElement | HTMLTextAreaElement>(id).value = v;
  };
  let worker: Worker | undefined,
    timer: ReturnType<typeof setTimeout> | undefined,
    exported = '';
  const run = el<HTMLButtonElement>('run');
  const runLabel = run.textContent?.trim() ?? '';
  function invalidate() {
    worker?.terminate();
    worker = undefined;
    clearTimeout(timer);
    run.disabled = false;
    exported = '';
    el('output').hidden = true;
    el('result').replaceChildren();
    el('error').hidden = true;
    delete el('status').dataset.tone;
    el('status').textContent = `輸入已變更，按「${runLabel}」重新計算。`;
  }
  function error(message: string) {
    el('error').textContent = message;
    el('error').hidden = false;
    el('status').dataset.tone = 'error';
    el('status').textContent = '請修正輸入後重試。';
  }
  function node(tag: string, text: string, parent: HTMLElement = el('result'), className = '') {
    const n = document.createElement(tag);
    n.textContent = text;
    n.className = className;
    parent.append(n);
    return n;
  }
  function table(
    headers: string[],
    rows: unknown[][],
    parent: HTMLElement = el('result'),
    cellClass = '',
  ) {
    const ui = Boolean(cellClass);
    const wrap = node('div', '', parent, ui ? 'ui-table-scroll' : 'table-scroll'),
      t = node('table', '', wrap, ui ? 'ui-table' : 'result-table'),
      head = node('thead', '', t),
      h = node('tr', '', head);
    for (const header of headers) {
      const cell = node('th', header, h);
      cell.setAttribute('scope', 'col');
    }
    const body = node('tbody', '', t);
    for (const row of rows) {
      const tr = node('tr', '', body);
      for (const cell of row)
        node(
          'td',
          cell === null || cell === undefined
            ? '無法取得'
            : typeof cell === 'string'
              ? cell
              : JSON.stringify(cell, null, 2),
          tr,
          cellClass,
        );
    }
    return wrap;
  }
  type Row = Record<string, unknown>;
  // ResultTable for json-diff and lighthouse; `code` marks columns that hold raw values.
  function resultTable(headers: string[], rows: unknown[][], label: string, code: number[] = []) {
    const parent = el('result');
    const scroll = node('div', '', parent, 'ui-table-scroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', label);
    const t = node('table', '', scroll, 'ui-table'),
      h = node('tr', '', node('thead', '', t));
    for (const header of headers) node('th', header, h).setAttribute('scope', 'col');
    const body = node('tbody', '', t);
    for (const row of rows) {
      const tr = node('tr', '', body);
      row.forEach((cell, index) =>
        node(
          'td',
          cell === null || cell === undefined
            ? '無法取得'
            : typeof cell === 'string'
              ? cell
              : JSON.stringify(cell),
          tr,
          code.includes(index) ? 'is-code' : '',
        ),
      );
    }
    return scroll;
  }
  function readoutStat(parent: HTMLElement, value: string, unit: string) {
    const stat = node('p', '', parent, 'ui-readout-stat');
    node('span', value, stat, 'ui-readout-value');
    stat.append(' ');
    node('span', unit, stat, 'ui-readout-unit');
  }
  function conditionList(parent: HTMLElement, label: string, items: string[]) {
    const list = node('ul', '', parent, 'ui-readout-conditions');
    list.setAttribute('aria-label', label);
    for (const text of items) node('li', text, list);
  }
  function notice(tone: string, lead: string, items: string[] = []) {
    const box = node('div', '', el('result'), `ui-notice${tone ? ` ui-notice--${tone}` : ''}`);
    node('p', lead, box);
    if (items.length) {
      const list = node('ul', '', box, 'result-notice-list');
      for (const text of items) node('li', text, list);
    }
  }
  function render(json: string) {
    const data = JSON.parse(json) as Record<string, unknown>;
    el('result').replaceChildren();
    let done = '';
    if (tool === 'lighthouse') {
      const result = el('result');
      const score = (v: unknown) =>
        typeof v === 'number' ? String(Math.round(v * 100) / 100) : '無法取得';
      const signed = (v: unknown) =>
        typeof v !== 'number' ? '無法比較' : v > 0 ? `+${score(v)}` : score(v);
      const categories = data.categories as Row[];
      const conditions = data.conditions as { before: Row; after: Row };
      const [caveat = '', ...mismatches] = data.warnings as string[];
      const readout = node('div', '', result, 'ui-readout');
      const stats = node('div', '', readout, 'ui-readout-stats');
      for (const r of categories)
        readoutStat(stats, score(r.after), `${asText(r.title)}（${signed(r.delta)}）`);
      const version = (side: Row) => asText(side.version);
      conditionList(readout, '比較條件', [
        mismatches.length ? `條件不一致 ${mismatches.length} 項` : '測試條件一致',
        version(conditions.before) === version(conditions.after)
          ? `Lighthouse ${version(conditions.before)}`
          : `Lighthouse ${version(conditions.before)} → ${version(conditions.after)}`,
        '差值＝後 − 前',
      ]);
      if (mismatches.length)
        notice('warning', '兩份報告的測試條件不同，分數不能直接比較：', mismatches);
      if (caveat) notice('', caveat);
      node('h3', '測試條件', result, 'result-heading');
      resultTable(
        ['條件', '比較前', '比較後'],
        Object.keys(conditions.before).map((key) => [
          key,
          conditions.before[key],
          conditions.after[key],
        ]),
        '測試條件',
        [0, 1, 2],
      );
      node('h3', '分類分數（0–100）', result, 'result-heading');
      resultTable(
        ['分類', '比較前', '比較後', '差值'],
        categories.map((r) => [r.title, score(r.before), score(r.after), signed(r.delta)]),
        '分類分數',
      );
      const auditRows = (rows: Row[]) =>
        rows.map((r) => {
          const a = r.before as Row,
            b = r.after as Row;
          return [
            r.title,
            a.numericValue === null
              ? (a.displayValue ?? (a.score === null ? '無法取得' : `分數 ${asText(a.score)}`))
              : `${asText(a.numericValue)} ${asText(a.numericUnit ?? '')}`,
            b.numericValue === null
              ? (b.displayValue ?? (b.score === null ? '無法取得' : `分數 ${asText(b.score)}`))
              : `${asText(b.numericValue)} ${asText(b.numericUnit ?? '')}`,
            r.delta,
            `${String(a.mode)} → ${String(b.mode)}`,
          ];
        });
      node('h3', '核心指標', result, 'result-heading');
      resultTable(
        ['指標', '比較前', '比較後', '原始數值差', '狀態'],
        auditRows(data.metrics as Row[]),
        '核心指標',
      );
      const audits = data.audits as Row[],
        changed = audits.filter((r) => r.changed);
      const detail = node('details', '', result, 'ui-disclosure');
      node(
        'h3',
        `有變化的稽核：${changed.length} / ${audits.length} 項`,
        node('summary', '', detail),
        'ui-disclosure-title',
      );
      const auditTable = resultTable(
        ['稽核', '比較前', '比較後', '原始數值差', '狀態'],
        auditRows(changed),
        '有變化的稽核',
      );
      detail.append(auditTable);
      done = `${changed.length} 項稽核有變化${mismatches.length ? `，${mismatches.length} 項條件不一致` : ''}。`;
    } else if (tool === 'json-diff') {
      const result = el('result');
      const changes = data.changes as Row[],
        ignored = data.ignoredPaths as string[],
        rules = data.ignoreRules as string[],
        conflicts = data.conflicts as string[],
        arrayKey = typeof data.arrayKey === 'string' ? data.arrayKey : '';
      const readout = node('div', '', result, 'ui-readout');
      readoutStat(readout, String(changes.length), '筆差異');
      conditionList(readout, '比較條件', [
        rules.length ? `忽略規則 ${rules.length} 條` : '沒有忽略規則',
        ...(rules.length ? [`實際忽略 ${ignored.length} 個路徑`] : []),
        arrayKey ? `陣列依 ${arrayKey} 配對` : '陣列依索引比較',
      ]);
      if (conflicts.length) notice('warning', `${String(data.summary)}：`, conflicts);
      else if (rules.length && !ignored.length)
        notice('', '忽略規則沒有符合任何路徑；請檢查路徑寫法。');
      const names: Record<string, string> = {
        added: '新增',
        removed: '刪除',
        type: '型別變更',
        value: '值變更',
      };
      if (changes.length)
        resultTable(
          ['路徑', '類型', '比較前', '比較後'],
          changes.map((r) => [
            r.path || '/',
            names[String(r.type)],
            Object.hasOwn(r, 'before') ? (r.before === null ? 'null' : r.before) : '（不存在）',
            Object.hasOwn(r, 'after') ? (r.after === null ? 'null' : r.after) : '（不存在）',
          ]),
          '差異清單',
          [0, 2, 3],
        );
      else notice('success', `${String(data.summary)}。`);
      if (rules.length) {
        const detail = node('details', '', result, 'ui-disclosure');
        node('h3', '忽略規則與實際忽略的路徑', node('summary', '', detail), 'ui-disclosure-title');
        const body = node('div', '', detail, 'ui-disclosure-body');
        const paths = (title: string, values: string[]) => {
          node('p', title, body);
          const list = node('ul', '', body);
          for (const value of values)
            node('code', value, node('li', '', list)).setAttribute('translate', 'no');
        };
        paths('規則', rules);
        if (ignored.length) paths('實際忽略的路徑', ignored);
        else node('p', '實際忽略的路徑：沒有符合的路徑。', body);
      }
      done = conflicts.length
        ? '配對衝突，結果不完整。'
        : changes.length
          ? `找到 ${changes.length} 筆差異。`
          : `${String(data.summary)}。`;
    } else {
      const result = el('result');
      const times = data.times as Row[];
      const readout = node('div', '', result, 'ui-readout');
      const stat = node('p', '', readout, 'ui-readout-stat');
      node('span', String(times.length), stat, 'ui-readout-value');
      node('span', '次執行', stat, 'ui-readout-unit');
      const conditions = node('ul', '', readout, 'ui-readout-conditions');
      conditions.setAttribute('aria-label', '計算條件');
      const engine = /cron-parser [\d.]+/.exec(String(data.rules))?.[0];
      for (const text of [
        `排程時區 ${String(data.zone)}`,
        `對照時區 ${String(data.displayZone)}`,
        `起算 ${String(data.start)}`,
        ...(engine ? [`依 ${engine}`] : []),
      ])
        node('li', text, conditions);
      const scroll = table(
        [String(data.zone), String(data.displayZone), 'UTC'],
        times.map((r) => [r.schedule, r.local, r.utc]),
        result,
        'is-time',
      );
      scroll.tabIndex = 0;
      scroll.setAttribute('role', 'region');
      scroll.setAttribute('aria-label', '執行時間表');
      const fields = node('details', '', result, 'ui-disclosure');
      const summary = node('summary', '', fields);
      node('h3', '欄位解析', summary, 'ui-disclosure-title');
      const list = node('dl', '', node('div', '', fields, 'ui-disclosure-body'), 'ui-detail-list');
      for (const line of data.describe as string[]) {
        const [name = '', value = ''] = line.split('：');
        node('dt', name, list);
        node('dd', value, list);
      }
      exported = [
        `Cron: ${String(data.expression)}`,
        `排程時區: ${String(data.zone)}`,
        `對照時區: ${String(data.displayZone)}`,
        `起算 UTC: ${String(data.start)}`,
        String(data.rules),
        ...(data.describe as string[]),
        '',
        ...times.map((r) => `${String(r.utc)} | ${String(r.schedule)} | ${String(r.local)}`),
      ].join('\n');
    }
    el('output').hidden = false;
    el('status').textContent =
      tool === 'cron' ? `列出 ${(data.times as Row[]).length} 次執行時間。` : done;
    root.querySelector<HTMLElement>('#output-title')?.focus();
  }
  for (const input of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'input:not([type=file]),textarea',
  ))
    input.addEventListener('input', invalidate);
  for (const side of ['before', 'after']) {
    const fileInput = root.querySelector(`#${side}-file`) as HTMLInputElement | null;
    fileInput?.addEventListener('change', () => {
      invalidate();
      const file = fileInput.files?.[0];
      // The FilePicker list (#before-name / #after-name) is rendered by components.ts.
      set(side, '');
      if (!file) return;
      const limit = tool === 'lighthouse' ? 10 : 2;
      if (file.size > limit * 1_000_000) {
        error(`檔案超過 ${limit} MB，請改用較小的檔案。`);
        fileInput.value = '';
        return;
      }
      void file
        .text()
        .then((text) => {
          if (disposed || fileInput.files?.[0] !== file || value(side)) return;
          invalidate();
          set(side, text);
        })
        .catch(() => {
          if (disposed || fileInput.files?.[0] !== file) return;
          fileInput.value = '';
          el(`${side}-name`).replaceChildren();
          error('無法讀取這個檔案，請重新選擇。');
        });
    });
  }
  run.addEventListener('click', () => {
    invalidate();
    run.disabled = true;
    el('status').textContent = '處理中…';
    const args =
      tool === 'cron'
        ? ['expression', 'zone', 'display-zone', 'start-time'].map(value)
        : [
            value('before'),
            value('after'),
            ...(tool === 'json-diff' ? [value('ignore'), value('array-key').trim()] : []),
          ];
    worker = new Worker(new URL('./tools.worker.ts', import.meta.url), { type: 'module' });
    const done = () => {
      worker?.terminate();
      worker = undefined;
      clearTimeout(timer);
      run.disabled = false;
    };
    worker.onmessage = (
      event: MessageEvent<{ ok: boolean; json?: string; view?: string; error?: string }>,
    ) => {
      done();
      if (!event.data.ok || !event.data.json) {
        error(event.data.error ?? '無法完成計算。請檢查輸入後再試一次。');
        return;
      }
      exported = event.data.json;
      render(event.data.view ?? exported);
    };
    worker.onerror = () => {
      done();
      error('背景計算停止了。請重新整理頁面再試；目前輸入會清除。');
    };
    timer = setTimeout(() => {
      done();
      error(
        tool === 'cron'
          ? '處理超過 20 秒，已停止；請縮小輸入或調整排程。'
          : '處理超過 20 秒，已停止；請縮小輸入後再試。',
      );
    }, 20_000);
    worker.postMessage({ tool, args });
  });
  el('clear').addEventListener('click', () => {
    invalidate();
    for (const input of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'input,textarea',
    ))
      input.value = '';
    for (const side of ['before', 'after']) {
      const n = root.querySelector(`#${side}-name`);
      if (n) n.textContent = '';
    }
    el('status').textContent = '資料已清除。';
  });
  el('export').addEventListener('click', () => {
    if (!exported) return;
    const url = URL.createObjectURL(
      new Blob([exported], {
        type: tool === 'cron' ? 'text/plain;charset=utf-8' : 'application/json',
      }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `sid-tools-${tool}.${tool === 'cron' ? 'txt' : 'json'}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  root.querySelector('#copy')?.addEventListener('click', () => {
    if (!exported) return;
    void navigator.clipboard
      .writeText(exported)
      .then(() => {
        if (!disposed) el('status').textContent = '已複製排程與時區。';
      })
      .catch(() => {
        if (!disposed) el('status').textContent = '瀏覽器不允許複製，請改用「下載 TXT」。';
      });
  });
  el('demo').addEventListener('click', () => {
    invalidate();
    if (tool === 'cron') {
      set('expression', '30 2 * * *');
      set('zone', 'America/New_York');
      set('display-zone', 'Asia/Taipei');
      set('start-time', '2026-03-07T00:00:00Z');
    } else if (tool === 'json-diff') {
      set(
        'before',
        '{\n  "items": [{"id": 9007199254740993, "name": "初版", "updatedAt": "昨天"}],\n  "enabled": true\n}',
      );
      set(
        'after',
        '{\n  "enabled": "true",\n  "items": [{"id": 9007199254740993, "name": "新版", "updatedAt": "今天"}]\n}',
      );
      set('ignore', '/items/*/updatedAt');
      set('array-key', 'id');
    } else {
      const report = {
        lighthouseVersion: '12.6.1',
        requestedUrl: 'https://example.com/',
        finalUrl: 'https://example.com/',
        fetchTime: '2026-01-01T00:00:00Z',
        configSettings: {
          formFactor: 'mobile',
          throttlingMethod: 'simulate',
          throttling: { cpuSlowdownMultiplier: 4 },
          screenEmulation: { mobile: true },
        },
        categories: { performance: { title: 'Performance', score: 0.65 } },
        audits: {
          'largest-contentful-paint': {
            title: 'Largest Contentful Paint',
            score: 0.5,
            numericValue: 3200,
            numericUnit: 'millisecond',
            scoreDisplayMode: 'numeric',
          },
        },
      };
      set('before', JSON.stringify(report, null, 2));
      report.categories.performance.score = 0.8;
      report.audits['largest-contentful-paint'].numericValue = 2400;
      set('after', JSON.stringify(report, null, 2));
    }
    el('status').textContent = `已載入範例，按「${runLabel}」查看結果。`;
  });
  if (tool === 'cron') {
    set('start-time', new Date().toISOString());
    set('display-zone', Intl.DateTimeFormat().resolvedOptions().timeZone);
  }
  return () => {
    disposed = true;
    invalidate();
    for (const input of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'input,textarea',
    ))
      input.value = '';
  };
}
