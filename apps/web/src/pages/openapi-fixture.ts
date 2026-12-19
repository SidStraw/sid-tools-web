import html from './openapi-fixture.html?raw';
import { fixtureDemos } from './openapi-fixture-demos';
import type {
  FixtureInspection,
  FixtureSelection,
  FixtureIssue,
  FixtureLocation,
  OpenApiFixtureOptions,
  OpenApiFixtureReport,
} from '@sid-tools/core/openapi-fixture';
export { html };
const reportLabels: Record<OpenApiFixtureReport['status'], string> = {
  ready: '已產生',
  'confirmation-required': '需要確認',
  invalid: '文件格式錯誤',
  unsupported: '不支援',
  limit: '超過上限',
  'no-valid-fixture': '找不到有效的值',
};
const inspectionLabels: Record<FixtureInspection['status'], string> = {
  ready: '可以選擇回應',
  invalid: '文件格式錯誤',
  unsupported: '不支援',
  limit: '超過上限',
};
const validationLabels: Record<OpenApiFixtureReport['validation']['status'], string> = {
  passed: '驗證通過',
  failed: '驗證失敗',
  'not-run': '未驗證',
};
const kindLabels: Record<OpenApiFixtureReport['provenance'][number]['kind'], string> = {
  'media-example': 'Media example',
  'named-example': '具名 example',
  'schema-example': 'Schema example',
  generated: '用 seed 產生',
  enum: 'Enum',
};
const outcomeLabels: Record<OpenApiFixtureReport['provenance'][number]['outcome'], string> = {
  used: '已使用',
  rejected: '未通過驗證',
  attempted: '已嘗試',
};
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const location = (value: unknown): value is FixtureLocation =>
  object(value) &&
  typeof value.pointer === 'string' &&
  typeof value.start === 'number' &&
  Number.isSafeInteger(value.start) &&
  value.start >= 0 &&
  typeof value.end === 'number' &&
  Number.isSafeInteger(value.end) &&
  value.end >= value.start &&
  typeof value.line === 'number' &&
  Number.isSafeInteger(value.line) &&
  value.line >= 1 &&
  typeof value.column === 'number' &&
  Number.isSafeInteger(value.column) &&
  value.column >= 1;
const nullableLocation = (value: unknown) => value === null || location(value);
const issues = (value: unknown): value is FixtureIssue[] =>
  Array.isArray(value) &&
  value.every(
    (issue) =>
      object(issue) &&
      typeof issue.code === 'string' &&
      ['error', 'warning'].includes(String(issue.severity)) &&
      nullableLocation(issue.location) &&
      (issue.instancePointer === null || typeof issue.instancePointer === 'string'),
  );
const selection = (value: unknown): value is FixtureSelection =>
  object(value) &&
  ['id', 'method', 'path', 'status', 'mediaType'].every((key) => typeof value[key] === 'string') &&
  ['location', 'responseUse', 'responseDefinition'].every((key) => location(value[key])) &&
  Array.isArray(value.examples) &&
  value.examples.every(
    (example) => object(example) && typeof example.name === 'string' && location(example.location),
  );
const base = (value: Record<string, unknown>) =>
  issues(value.issues) &&
  object(value.limits) &&
  Array.isArray(value.supportedScope) &&
  value.supportedScope.every((rule) => typeof rule === 'string');
const inspectionReply = (value: unknown): value is FixtureInspection =>
  object(value) &&
  base(value) &&
  ['ready', 'invalid', 'unsupported', 'limit'].includes(String(value.status)) &&
  Array.isArray(value.selections) &&
  value.selections.length <= 2000 &&
  value.selections.every(selection);
function generationReply(value: unknown): value is OpenApiFixtureReport {
  if (
    !object(value) ||
    !base(value) ||
    ![
      'ready',
      'confirmation-required',
      'invalid',
      'unsupported',
      'limit',
      'no-valid-fixture',
    ].includes(String(value.status)) ||
    !object(value.validation) ||
    !['passed', 'failed', 'not-run'].includes(String(value.validation.status)) ||
    !issues(value.validation.issues) ||
    !(value.selection === null || selection(value.selection)) ||
    !(value.options === null || object(value.options)) ||
    !Array.isArray(value.provenance) ||
    !value.provenance.every(
      (row) =>
        object(row) &&
        ['media-example', 'named-example', 'schema-example', 'generated', 'enum'].includes(
          String(row.kind),
        ) &&
        ['used', 'rejected', 'attempted'].includes(String(row.outcome)) &&
        typeof row.instancePointer === 'string' &&
        nullableLocation(row.use) &&
        nullableLocation(row.definition),
    )
  )
    return false;
  return value.status === 'ready'
    ? typeof value.fixtureJson === 'string' &&
        value.fixtureJson.length <= 100000 &&
        value.validation.status === 'passed' &&
        object(value.options) &&
        value.options.sourceConfirmedSynthetic === true
    : value.fixtureJson === null;
}
export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const source = get<HTMLTextAreaElement>('source'),
    events = new AbortController();
  let inspectionEvents = new AbortController(),
    choiceEvents = new AbortController(),
    reportEvents = new AbortController();
  let revision = 0,
    worker: Worker | undefined,
    timer: ReturnType<typeof setTimeout> | undefined,
    inspection: FixtureInspection | undefined,
    report: OpenApiFixtureReport | undefined;
  const pages = new Map<string, number>(),
    urls = new Map<string, ReturnType<typeof setTimeout>>();
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  };
  const select = (id: string) => get<HTMLSelectElement>(id);
  const selected = () =>
    inspection?.selections.find(
      (item) =>
        item.method === select('method').value &&
        item.path === select('path').value &&
        item.status === select('response-status').value &&
        item.mediaType === select('media').value,
    );
  function stop() {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    if (worker) {
      worker.onmessage = null;
      worker.onerror = null;
      worker.onmessageerror = null;
      worker.terminate();
      worker = undefined;
    }
    get<HTMLButtonElement>('cancel').disabled = true;
    get('cancel').hidden = true;
  }
  function release() {
    for (const [url, timeout] of urls) {
      clearTimeout(timeout);
      URL.revokeObjectURL(url);
    }
    urls.clear();
  }
  function downloads() {
    const allowed =
      report?.status === 'ready' &&
      report.validation.status === 'passed' &&
      report.fixtureJson !== null &&
      get<HTMLInputElement>('source-confirm').checked &&
      get<HTMLInputElement>('download-confirm').checked;
    for (const id of ['export-fixture', 'export-summary'])
      get<HTMLButtonElement>(id).disabled = !allowed;
  }
  function invalidate() {
    revision++;
    stop();
    release();
    report = undefined;
    reportEvents.abort();
    reportEvents = new AbortController();
    get('output').hidden = true;
    get('error').hidden = true;
    get<HTMLInputElement>('download-confirm').checked = false;
    downloads();
    for (const id of [
      'report-state',
      'fixture',
      'fixture-size',
      'validation-state',
      'validation-issues',
      'report-issues',
      'provenance',
      'source-status',
      'export-status',
      'result-note',
    ])
      get(id).replaceChildren();
    for (const id of ['fixture-size', 'provenance-count']) get(id).textContent = '0';
    get('status').textContent = '選項已變更，請重新產生 fixture。';
  }
  function resetSource() {
    invalidate();
    inspection = undefined;
    inspectionEvents.abort();
    inspectionEvents = new AbortController();
    choiceEvents.abort();
    choiceEvents = new AbortController();
    pages.clear();
    get('inspection').hidden = true;
    get('choices').hidden = true;
    get<HTMLInputElement>('source-confirm').checked = false;
    get<HTMLButtonElement>('run').disabled = true;
    for (const id of ['method', 'path', 'response-status', 'media', 'example'])
      select(id).replaceChildren();
    for (const id of [
      'inspection-state',
      'inspection-issues',
      'selection-detail',
      'selection-pages',
    ])
      get(id).replaceChildren();
    get('selection-count').textContent = '';
    get('status').textContent = '文件已變更，請重新檢查。';
  }
  function sourceButton(value: FixtureLocation | null, label: string, signal: AbortSignal) {
    const button = el(
      'button',
      value
        ? `${label} · ${value.pointer || '(root)'} · 第 ${value.line} 行第 ${value.column} 欄`
        : `${label} · 沒有來源位置`,
      'api-source',
    );
    button.type = 'button';
    button.disabled = !value || value.end > source.value.length;
    button.addEventListener(
      'click',
      () => {
        if (!value) return;
        source.focus();
        source.setSelectionRange(value.start, value.end);
        get('source-status').textContent = `已在文件中選取 ${value.pointer || '(root)'}。`;
      },
      { signal },
    );
    return button;
  }
  function paged<T>(
    host: HTMLElement,
    items: readonly T[],
    render: (item: T, signal: AbortSignal) => HTMLElement,
    signal: AbortSignal,
    empty: string,
  ) {
    host.replaceChildren();
    if (!items.length) {
      if (empty) host.append(el('p', empty, 'api-empty'));
      return;
    }
    let page = 0,
      rowsEvents = new AbortController();
    signal.addEventListener('abort', () => rowsEvents.abort(), { once: true });
    const rows = el('div', '', 'api-list'),
      nav = el('div', '', 'api-pages');
    host.append(rows, nav);
    function show() {
      rowsEvents.abort();
      rowsEvents = new AbortController();
      rows.replaceChildren(
        ...items.slice(page * 50, (page + 1) * 50).map((item) => render(item, rowsEvents.signal)),
      );
      nav.replaceChildren();
      if (items.length > 50) {
        const previous = el('button', '上一頁', 'ui-button ui-button--ghost ui-button--sm'),
          next = el('button', '下一頁', 'ui-button ui-button--ghost ui-button--sm');
        previous.type = next.type = 'button';
        previous.disabled = page === 0;
        next.disabled = (page + 1) * 50 >= items.length;
        previous.addEventListener(
          'click',
          () => {
            page--;
            show();
          },
          { signal: rowsEvents.signal },
        );
        next.addEventListener(
          'click',
          () => {
            page++;
            show();
          },
          { signal: rowsEvents.signal },
        );
        nav.append(
          previous,
          el('span', `第 ${page + 1}/${Math.ceil(items.length / 50)} 頁，共 ${items.length} 筆`),
          next,
        );
      }
    }
    show();
  }
  function showIssues(
    id: string,
    items: FixtureIssue[],
    signal: AbortSignal,
    empty = '沒有問題。',
  ) {
    paged(
      get(id),
      items,
      (issue, rowSignal) => {
        const row = el('article', '', 'api-row');
        row.dataset.item = 'issue';
        row.dataset.code = issue.code;
        row.dataset.severity = issue.severity;
        const meta = el('p', '', 'api-row-meta');
        meta.append(
          el('span', issue.severity === 'error' ? '錯誤' : '警告', 'api-tag'),
          el('code', issue.code, 'api-code'),
        );
        row.append(meta);
        if (issue.instancePointer !== null)
          row.append(el('p', `資料位置 ${issue.instancePointer || '(root)'}`, 'api-row-text'));
        row.append(sourceButton(issue.location, '文件位置', rowSignal));
        return row;
      },
      signal,
      empty,
    );
  }
  function options(): OpenApiFixtureOptions | undefined {
    const current = selected();
    if (!current) return;
    const length = get<HTMLInputElement>('array-length').value;
    return {
      method: current.method,
      path: current.path,
      status: current.status,
      mediaType: current.mediaType,
      seed: get<HTMLInputElement>('seed').value,
      sourceConfirmedSynthetic: get<HTMLInputElement>('source-confirm').checked,
      ...(select('example').value ? { exampleName: select('example').value } : {}),
      ...(length !== '' ? { arrayLength: Number(length) } : {}),
    };
  }
  function fill(
    id: string,
    values: string[],
    label: string,
    remember: string,
    signal: AbortSignal,
  ) {
    const input = select(id),
      page = Math.min(pages.get(id) ?? 0, Math.max(0, Math.ceil(values.length / 50) - 1));
    pages.set(id, page);
    input.replaceChildren(
      new Option(id === 'example' ? '預設（名稱排序第一個）' : '請選擇', '', true, true),
      ...values.slice(page * 50, (page + 1) * 50).map((value) => new Option(value, value)),
    );
    input.disabled = !values.length;
    input.value = values.slice(page * 50, (page + 1) * 50).includes(remember) ? remember : '';
    if (values.length > 50) {
      const nav = el('div', '', 'api-page-group'),
        prev = el('button', `${label}：上一批`, 'ui-button ui-button--ghost ui-button--sm'),
        next = el('button', `${label}：下一批`, 'ui-button ui-button--ghost ui-button--sm');
      prev.type = next.type = 'button';
      prev.disabled = page === 0;
      next.disabled = (page + 1) * 50 >= values.length;
      for (const [button, delta] of [
        [prev, -1],
        [next, 1],
      ] as const)
        button.addEventListener(
          'click',
          () => {
            invalidate();
            pages.set(id, page + delta);
            input.value = '';
            clearAfter(id);
            choices();
          },
          { signal },
        );
      nav.append(
        prev,
        el(
          'span',
          `${label}：第 ${page + 1}/${Math.ceil(values.length / 50)} 批，共 ${values.length} 個`,
        ),
        next,
      );
      get('selection-pages').append(nav);
    }
  }
  function clearAfter(id: string) {
    const ids = ['method', 'path', 'response-status', 'media', 'example'],
      index = ids.indexOf(id);
    for (const following of ids.slice(index + 1)) {
      select(following).value = '';
      pages.delete(following);
    }
  }
  function choices() {
    choiceEvents.abort();
    choiceEvents = new AbortController();
    const signal = choiceEvents.signal;
    get('selection-pages').replaceChildren();
    const all = inspection?.selections ?? [];
    const unique = (items: string[]) => [...new Set(items)];
    fill(
      'method',
      unique(all.map((item) => item.method)),
      'Method',
      select('method').value,
      signal,
    );
    const byMethod = all.filter((item) => item.method === select('method').value);
    fill('path', unique(byMethod.map((item) => item.path)), '路徑', select('path').value, signal);
    const byPath = byMethod.filter((item) => item.path === select('path').value);
    fill(
      'response-status',
      unique(byPath.map((item) => item.status)),
      '狀態碼',
      select('response-status').value,
      signal,
    );
    const byStatus = byPath.filter((item) => item.status === select('response-status').value);
    fill(
      'media',
      unique(byStatus.map((item) => item.mediaType)),
      'Media type',
      select('media').value,
      signal,
    );
    const current = selected();
    fill(
      'example',
      current?.examples.map((item) => item.name) ?? [],
      'Example',
      select('example').value,
      signal,
    );
    get<HTMLButtonElement>('run').disabled = !current;
    const detail = get('selection-detail');
    detail.replaceChildren();
    if (current)
      detail.append(
        el('h3', `${current.method} ${current.path} → ${current.status} · ${current.mediaType}`),
        sourceButton(current.location, 'Media 位置', signal),
        sourceButton(current.responseUse, '回應引用處', signal),
        sourceButton(current.responseDefinition, '回應定義', signal),
      );
    else detail.append(el('p', '依序選擇 method、路徑、狀態碼和 media type。', 'api-empty'));
  }
  function showInspection() {
    if (!inspection) return;
    get('inspection').hidden = false;
    const state = get('inspection-state');
    state.dataset.state = inspection.status;
    state.className = inspection.status === 'ready' ? 'ui-notice' : 'ui-notice ui-notice--warning';
    state.textContent =
      inspection.status === 'ready'
        ? `${inspectionLabels.ready}：找到 ${inspection.selections.length} 個 JSON 回應。`
        : `${inspectionLabels[inspection.status]}：沒有可以選擇的回應，請看下方的問題。`;
    showIssues('inspection-issues', inspection.issues, inspectionEvents.signal, '');
    get('choices').hidden = inspection.status !== 'ready' || !inspection.selections.length;
    get('selection-count').textContent = `${inspection.selections.length} 個回應`;
    choices();
    get('status').textContent =
      inspection.status === 'ready' && inspection.selections.length
        ? '檢查完成，請選擇回應。'
        : '檢查完成，請看問題清單。';
  }
  function showReport() {
    if (!report) return;
    const current = report;
    get('output').hidden = false;
    get('report-state').dataset.state = current.status;
    get('report-state').textContent = reportLabels[current.status];
    get('validation-state').dataset.state = current.validation.status;
    get('validation-state').textContent = validationLabels[current.validation.status];
    get('seed-state').textContent = current.options ? `Seed ${current.options.seed}` : 'Seed —';
    get('provenance-count').textContent = String(current.provenance.length);
    const ready =
      current.status === 'ready' &&
      current.validation.status === 'passed' &&
      current.fixtureJson !== null;
    get('fixture').textContent = ready ? current.fixtureJson : '沒有產生 fixture。';
    get('fixture-size').textContent = ready ? String(current.fixtureJson!.length) : '0';
    const note = get('result-note');
    note.className = ready ? 'ui-notice ui-notice--success' : 'ui-notice ui-notice--warning';
    note.textContent = ready
      ? '通過驗證：fixture 符合支援的 schema 規則，但不代表實際 API 的行為。'
      : current.status === 'confirmation-required'
        ? '請先勾選「文件裡的 example、default 和 enum 都是測試資料」，才會產生 fixture。'
        : current.status === 'no-valid-fixture'
          ? '找不到符合 schema 的值，沒有產生 fixture。這不代表 schema 沒有解。'
          : `沒有產生 fixture（${reportLabels[current.status]}）。請看下方的問題和值的來源。`;
    showIssues('validation-issues', current.validation.issues, reportEvents.signal);
    showIssues('report-issues', current.issues, reportEvents.signal);
    paged(
      get('provenance'),
      current.provenance,
      (row, signal) => {
        const card = el('article', '', 'api-row');
        card.dataset.item = 'provenance';
        card.dataset.kind = row.kind;
        card.dataset.outcome = row.outcome;
        const meta = el('p', '', 'api-row-meta');
        meta.append(
          el('span', kindLabels[row.kind], 'api-tag'),
          el('span', outcomeLabels[row.outcome]),
          el('code', row.instancePointer || '(root)', 'api-code'),
        );
        card.append(
          meta,
          el(
            'p',
            row.kind === 'generated'
              ? '用 seed 產生；「已嘗試」不代表通過驗證。'
              : '沿用文件裡的值，沒有匿名化。',
            'api-row-text',
          ),
          sourceButton(row.use, '引用處', signal),
          sourceButton(row.definition, '定義', signal),
        );
        return card;
      },
      reportEvents.signal,
      '沒有值的來源紀錄。',
    );
    downloads();
    get('status').textContent = ready
      ? '已產生 fixture，並通過驗證。'
      : `沒有產生 fixture：${reportLabels[current.status]}。`;
    get('output-title').focus();
  }
  function fail(message: string) {
    stop();
    get('error').textContent = message;
    get('error').hidden = false;
    get('status').textContent = '沒有完成，請看錯誤訊息。';
  }
  function request(kind: 'inspect' | 'generate') {
    if (kind === 'inspect') resetSource();
    else invalidate();
    const requestedOptions = kind === 'generate' ? options() : undefined;
    if (kind === 'generate' && !requestedOptions) return;
    const id = revision;
    get('status').textContent = kind === 'inspect' ? '檢查中…' : '產生中…';
    try {
      const active = new Worker(new URL('../openapi-fixture.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker = active;
      get<HTMLButtonElement>('cancel').disabled = false;
      get('cancel').hidden = false;
      timer = setTimeout(() => {
        if (id !== revision || worker !== active) return;
        fail('超過 20 秒仍未完成，已停止。請縮小文件後再試。');
      }, 20000);
      active.onerror = () => {
        if (id === revision && worker === active)
          fail('背景處理載入或執行失敗。請重新整理頁面再試。');
      };
      active.onmessageerror = () => {
        if (id === revision && worker === active) fail('無法讀取處理結果。請再試一次。');
      };
      active.onmessage = (event: MessageEvent<unknown>) => {
        const data = event.data;
        if (id !== revision || worker !== active || !object(data) || data.id !== id) return;
        if (data.kind === 'failure' && data.request === kind) {
          fail('無法完成處理。請檢查文件後再試。');
          return;
        }
        if (kind === 'inspect' && data.kind === 'inspection' && inspectionReply(data.result)) {
          stop();
          inspection = data.result;
          showInspection();
        } else if (
          kind === 'generate' &&
          data.kind === 'generation' &&
          generationReply(data.result) &&
          (data.result.status !== 'ready' ||
            (requestedOptions?.sourceConfirmedSynthetic === true &&
              data.result.options?.seed === requestedOptions.seed &&
              data.result.options.arrayLength === requestedOptions.arrayLength &&
              data.result.options.exampleName === requestedOptions.exampleName &&
              data.result.selection?.method === requestedOptions.method &&
              data.result.selection.path === requestedOptions.path &&
              data.result.selection.status === requestedOptions.status &&
              data.result.selection.mediaType === requestedOptions.mediaType))
        ) {
          stop();
          report = data.result;
          showReport();
        }
      };
      active.postMessage(
        kind === 'inspect'
          ? { kind, id, source: source.value }
          : { kind, id, source: source.value, options: requestedOptions },
      );
    } catch {
      fail('無法啟動背景處理。請重新整理頁面再試。');
    }
  }
  source.addEventListener(
    'input',
    () => {
      resetSource();
      get('demo-note').hidden = true;
    },
    { signal: events.signal },
  );
  for (const [id, demo] of [
    ['demo', fixtureDemos.basic],
    ['demo-inline', fixtureDemos.inline],
    ['demo-fallback', fixtureDemos.fallback],
    ['demo-schema', fixtureDemos.schema],
    ['demo-named', fixtureDemos.named],
    ['demo-unsupported', fixtureDemos.unsupported],
    ['demo-invalid', fixtureDemos.invalid],
    ['demo-version', fixtureDemos.version],
  ] as const)
    get(id).addEventListener(
      'click',
      () => {
        resetSource();
        source.value = demo.source;
        get('demo-note').textContent = demo.note;
        get('demo-note').hidden = false;
        get('status').textContent = '已載入範例，按「檢查文件」繼續。';
      },
      { signal: events.signal },
    );
  for (const id of ['method', 'path', 'response-status', 'media', 'example'])
    select(id).addEventListener(
      'change',
      () => {
        invalidate();
        clearAfter(id);
        choices();
      },
      { signal: events.signal },
    );
  for (const id of ['seed', 'array-length', 'source-confirm'])
    get(id).addEventListener(id === 'source-confirm' ? 'change' : 'input', invalidate, {
      signal: events.signal,
    });
  get('inspect').addEventListener('click', () => request('inspect'), { signal: events.signal });
  get('run').addEventListener('click', () => request('generate'), { signal: events.signal });
  get('cancel').addEventListener(
    'click',
    () => {
      invalidate();
      get('status').textContent = '已取消，輸入和檢查結果都保留。';
    },
    { signal: events.signal },
  );
  get('clear').addEventListener(
    'click',
    () => {
      resetSource();
      source.value = '';
      get<HTMLInputElement>('seed').value = 'fixture-study';
      get<HTMLInputElement>('array-length').value = '';
      get('demo-note').hidden = true;
      get('status').textContent = '已清除文件、選項和結果。';
      source.focus();
    },
    { signal: events.signal },
  );
  get('download-confirm').addEventListener(
    'change',
    () => {
      release();
      downloads();
    },
    { signal: events.signal },
  );
  for (const type of ['fixture', 'summary'] as const)
    get(`export-${type}`).addEventListener(
      'click',
      () => {
        const current = report,
          id = revision;
        if (
          !current ||
          current.status !== 'ready' ||
          current.validation.status !== 'passed' ||
          !get<HTMLInputElement>('download-confirm').checked ||
          !get<HTMLInputElement>('source-confirm').checked
        )
          return;
        get('export-status').textContent = '正在準備下載…';
        void import('@sid-tools/core/openapi-fixture')
          .then((core) => {
            if (
              id !== revision ||
              report !== current ||
              !get<HTMLInputElement>('download-confirm').checked ||
              !get<HTMLInputElement>('source-confirm').checked
            )
              return;
            release();
            try {
              const text =
                type === 'fixture'
                  ? core.exportOpenApiFixture(current)
                  : core.exportOpenApiFixtureSummary(current);
              if (text === null) throw new Error('Export unavailable');
              const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
              urls.set(
                url,
                setTimeout(() => {
                  URL.revokeObjectURL(url);
                  urls.delete(url);
                }, 1000),
              );
              const link = el('a');
              link.href = url;
              link.download =
                type === 'fixture' ? 'openapi-fixture.json' : 'openapi-fixture-summary.json';
              link.click();
              get('export-status').textContent =
                type === 'fixture'
                  ? '已下載 fixture，分享前請檢查敏感內容。'
                  : '已下載摘要，seed、名稱和位置仍可能含敏感資訊。';
            } catch {
              release();
              get('export-status').textContent = '無法建立下載，沒有匯出任何內容。';
            }
          })
          .catch(() => {
            if (id === revision)
              get('export-status').textContent = '無法載入下載功能，沒有匯出任何內容。';
          });
      },
      { signal: events.signal },
    );
  return () => {
    events.abort();
    resetSource();
    inspectionEvents.abort();
    choiceEvents.abort();
    reportEvents.abort();
    source.value = '';
    get<HTMLInputElement>('seed').value = '';
    get<HTMLInputElement>('array-length').value = '';
  };
}
