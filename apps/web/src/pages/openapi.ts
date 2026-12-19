import html from './openapi.html?raw';
import { openapiDemos } from './openapi-demos';
import type {
  OpenApiComparison,
  OasFinding,
  OasCategory,
  OasLocation,
} from '@sid-tools/core/openapi';
export { html };
const categoryLabels: Record<OasCategory, string> = {
  breaking: '不相容',
  'non-breaking': '相容',
  review: '需確認',
  unknown: '無法判斷',
};
const statusLabels: Record<OpenApiComparison['status'], string> = {
  complete: '比較完成',
  unknown: '部分無法判斷',
  invalid: '格式錯誤',
  unsupported: '版本不支援',
  limit: '超過上限',
};
const sideStatusLabels: Record<OpenApiComparison['before']['status'], string> = {
  valid: '格式正確',
  invalid: '格式錯誤',
  'unsupported-version': '版本不支援',
  limit: '超過上限',
};
const directionLabels: Record<OasFinding['direction'], string> = {
  request: 'Request',
  response: 'Response',
  contract: '合約層級',
};
const sideLabels = { before: '目前版本', after: '新版本' } as const;
const reason = (finding: OasFinding) => {
  const request = finding.direction === 'request';
  const reasons: Record<string, string> = {
    'operation-removed': '移除 operation，既有的呼叫無法再使用。',
    'operation-added': '新增 operation，不影響既有的呼叫。',
    'parameter-added': '新增參數；必填時會拒絕原本可以的 request，選填則不影響。',
    'parameter-removed': '移除參數可能改變 server 處理既有 request 的方式，需人工確認。',
    'parameter-required-changed': '參數改成必填屬於不相容，改成選填屬於相容。',
    'request-body-added': '新增 request body；必填時不相容，選填則不影響。',
    'request-body-removed': '不再接受 request body，需確認既有內容的處理方式。',
    'request-body-required-changed': 'Request body 改成必填屬於不相容，改成選填屬於相容。',
    'schema-type-changed': request
      ? 'Request 型別變動：number 改 integer 這類縮小接受範圍屬於不相容，反向相容；改成無關的型別屬於不相容。'
      : 'Response 型別變動：integer 改 number 這類減少回傳保證屬於不相容，反向相容；改成無關的型別屬於不相容。',
    'nullable-changed': request
      ? 'Request 不再接受 null 屬於不相容，開始接受 null 屬於相容。'
      : 'Response 從不會回傳 null 改成可能回傳 null 屬於不相容，反向相容。',
    'nullable-enum-interaction': 'nullable 和 enum 一起變動，無法判斷影響。',
    'enum-values-added': request
      ? 'Request 的 enum 新增值，可接受的範圍變大，屬於相容。'
      : 'Response 的 enum 新增值，窮舉處理每個值的 client 可能要更新，需確認。',
    'enum-values-removed': request
      ? 'Request 的 enum 移除值，可接受的範圍變小，屬於不相容。'
      : 'Response 的 enum 移除值，回傳的值變少，屬於相容。',
    'enum-introduced': request
      ? 'Request 新增 enum 限制，可接受的範圍變小，屬於不相容。'
      : 'Response 新增 enum 限制，回傳的保證變多，屬於相容。',
    'enum-removed': request
      ? 'Request 取消 enum 限制，可接受的範圍變大，屬於相容。'
      : 'Response 取消 enum 限制，可能回傳新的值，需確認。',
    'required-property-added': request
      ? 'Request 新增必填欄位，可接受的範圍變小，屬於不相容。'
      : 'Response 新增必填欄位，回傳的保證變多，屬於相容。',
    'required-property-removed': request
      ? 'Request 欄位改成選填，可接受的範圍變大，屬於相容。'
      : 'Response 欄位改成選填，回傳的保證變少，屬於不相容。',
    'property-added': request
      ? '新增 request 欄位；必填時不相容，選填則不影響。'
      : '新增 response 欄位，依規則屬於相容；不代表每個 client 都能處理。',
    'property-removed': request
      ? '移除 request 欄位，需人工確認 server 的處理方式。'
      : '移除 response 欄位，回傳的內容變少，屬於不相容。',
    'response-status-added': '新增回應狀態碼，需確認 client 是否能處理。',
    'response-status-removed':
      '移除 2XX 成功回應（沒有 2XX 時為 default）屬於不相容；移除其他狀態碼需確認。',
    'media-added': request
      ? '新增可接受的 request media type，屬於相容。'
      : '新增 response media type，需人工確認。',
    'media-removed': '移除 media type，屬於不相容。',
    'additional-properties-changed': request
      ? 'Request 不再接受額外欄位屬於不相容，反向相容。'
      : 'Response 開始允許額外欄位需確認，不再允許則屬於相容。',
    'direction-flag-changed':
      'readOnly 或 writeOnly 變動需人工確認；request 的必填不含 readOnly，response 的必填不含 writeOnly。',
    'deprecated-added': '標示為 deprecated，結構沒有改變，屬於相容。',
    'path-variable-renamed': '路徑變數只改名稱、位置相同，屬於相容。',
    'schema-ref-unresolved': '引用無法在文件內解析；外部引用不會載入，無法判斷。',
    'recursive-schema-unknown': '循環的 schema 無法完整比較，無法判斷。',
    'unassessed-component-change': '這個 component 的變動沒有完整比較；沒有被引用也不代表安全。',
    'extension-changed': 'extension 的效果無法從文件判斷，無法判斷。',
    'schema-constraint-unsupported': '這個 schema 限制不在比較範圍，需人工判讀。',
  };
  return (
    reasons[finding.rule] ??
    (finding.category === 'unknown'
      ? '這項變更無法從文件判斷，請看文件檢查的問題。'
      : finding.category === 'review'
        ? '這項變更需要人工確認 client 和 server 的實際行為。'
        : '依上方的方向套用分類規則；不代表 client 的實際執行結果。')
  );
};
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
function location(value: unknown): value is OasLocation | null {
  return (
    value === null ||
    (object(value) &&
      typeof value.pointer === 'string' &&
      Number.isSafeInteger(value.start) &&
      Number.isSafeInteger(value.end) &&
      Number.isSafeInteger(value.line) &&
      Number.isSafeInteger(value.column))
  );
}
// Reject unrelated or malformed replies; the report itself comes from our public core in the worker.
function reportMessage(value: unknown): value is OpenApiComparison {
  if (
    !object(value) ||
    !['complete', 'unknown', 'invalid', 'unsupported', 'limit'].includes(String(value.status)) ||
    !object(value.counts) ||
    !object(value.limits) ||
    !Array.isArray(value.rules) ||
    !value.rules.every((item) => typeof item === 'string') ||
    !Array.isArray(value.findings)
  )
    return false;
  if (
    !['breaking', 'non-breaking', 'review', 'unknown'].every((key) =>
      Number.isSafeInteger((value.counts as Record<string, unknown>)[key]),
    )
  )
    return false;
  for (const key of ['before', 'after']) {
    const side = value[key];
    if (
      !object(side) ||
      !['valid', 'invalid', 'unsupported-version', 'limit'].includes(String(side.status)) ||
      !(side.version === null || typeof side.version === 'string') ||
      !Number.isSafeInteger(side.refs) ||
      !Array.isArray(side.issues) ||
      !side.issues.every(
        (issue) =>
          object(issue) &&
          typeof issue.code === 'string' &&
          typeof issue.severity === 'string' &&
          location(issue.location),
      )
    )
      return false;
  }
  return value.findings.every(
    (finding) =>
      object(finding) &&
      typeof finding.id === 'string' &&
      typeof finding.rule === 'string' &&
      ['breaking', 'non-breaking', 'review', 'unknown'].includes(String(finding.category)) &&
      ['request', 'response', 'contract'].includes(String(finding.direction)) &&
      (finding.operation === null || typeof finding.operation === 'string') &&
      ['before', 'after', 'definitionBefore', 'definitionAfter'].every((key) =>
        location(finding[key]),
      ) &&
      Number.isSafeInteger(finding.affectedCount) &&
      Array.isArray(finding.affectedOperations) &&
      finding.affectedOperations.every((item) => typeof item === 'string') &&
      Array.isArray(finding.uses) &&
      finding.uses.every(
        (use) =>
          object(use) &&
          typeof use.operation === 'string' &&
          location(use.before) &&
          location(use.after),
      ) &&
      (finding.detail === null ||
        (object(finding.detail) &&
          Number.isSafeInteger(finding.detail.beforeCount) &&
          Number.isSafeInteger(finding.detail.afterCount))),
  );
}
export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const before = get<HTMLTextAreaElement>('before'),
    after = get<HTMLTextAreaElement>('after'),
    events = new AbortController();
  let resultEvents = new AbortController(),
    listEvents = new AbortController(),
    detailEvents = new AbortController();
  let revision = 0,
    worker: Worker | undefined,
    timer: ReturnType<typeof setTimeout> | undefined,
    report: OpenApiComparison | undefined;
  const urls = new Map<string, ReturnType<typeof setTimeout>>();
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  };
  function stop() {
    if (worker) {
      worker.onmessage = null;
      worker.onerror = null;
      worker.onmessageerror = null;
      worker.terminate();
      worker = undefined;
    }
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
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
  function exportEnabled() {
    get<HTMLButtonElement>('export').disabled =
      !report || !get<HTMLInputElement>('export-confirm').checked;
  }
  function reset() {
    revision++;
    stop();
    release();
    report = undefined;
    resultEvents.abort();
    resultEvents = new AbortController();
    listEvents.abort();
    listEvents = new AbortController();
    detailEvents.abort();
    detailEvents = new AbortController();
    get('output').hidden = true;
    get('error').hidden = true;
    get<HTMLInputElement>('export-confirm').checked = false;
    exportEnabled();
    get<HTMLSelectElement>('category').value = 'all';
    get<HTMLSelectElement>('direction').value = 'all';
    get<HTMLInputElement>('operation-search').value = '';
    for (const id of [
      'report-state',
      'summary',
      'counts',
      'issues',
      'findings',
      'finding-detail',
      'selection-status',
      'export-status',
    ])
      get(id).replaceChildren();
    get('status').textContent = '輸入已變更，請重新比較。';
  }
  function failure(message: string) {
    stop();
    report = undefined;
    get('output').hidden = true;
    get('error').textContent = message;
    get('error').hidden = false;
    get('status').textContent = '比較沒有完成，請看錯誤訊息。';
  }
  function source(
    side: 'before' | 'after',
    value: OasLocation | null,
    label: string,
    signal: AbortSignal,
  ) {
    const button = el(
      'button',
      value
        ? `${label} · ${sideLabels[side]} ${value.pointer || '(root)'} · 第 ${value.line} 行第 ${value.column} 欄`
        : `${label} · ${sideLabels[side]}沒有來源位置`,
      'api-source',
    );
    button.type = 'button';
    button.disabled = !value;
    button.addEventListener(
      'click',
      () => {
        if (!value) return;
        const input = side === 'before' ? before : after;
        input.focus();
        input.setSelectionRange(value.start, value.end);
      },
      { signal },
    );
    return button;
  }
  function paged<T>(
    host: HTMLElement,
    items: readonly T[],
    render: (item: T, signal: AbortSignal) => HTMLElement,
    empty: string,
    parentSignal: AbortSignal,
  ) {
    host.replaceChildren();
    if (!items.length) {
      host.append(el('p', empty, 'api-empty'));
      return;
    }
    let page = 0,
      controller = new AbortController();
    parentSignal.addEventListener('abort', () => controller.abort(), { once: true });
    const rows = el('div', '', 'api-list'),
      pages = el('div', '', 'api-pages');
    host.append(rows, pages);
    const show = () => {
      controller.abort();
      controller = new AbortController();
      rows.replaceChildren(
        ...items.slice(page * 50, (page + 1) * 50).map((item) => render(item, controller.signal)),
      );
      pages.replaceChildren();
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
          { signal: controller.signal },
        );
        next.addEventListener(
          'click',
          () => {
            page++;
            show();
          },
          { signal: controller.signal },
        );
        pages.append(
          previous,
          el('span', `第 ${page + 1}/${Math.ceil(items.length / 50)} 頁，共 ${items.length} 筆`),
          next,
        );
      }
    };
    show();
  }
  function select(finding: OasFinding) {
    detailEvents.abort();
    detailEvents = new AbortController();
    const signal = detailEvents.signal,
      host = get('finding-detail');
    const meta = el('p', '', 'api-row-meta');
    meta.append(
      el('span', categoryLabels[finding.category], 'api-tag'),
      el('span', directionLabels[finding.direction]),
    );
    host.replaceChildren(
      meta,
      el('h4', finding.rule, 'api-detail-title'),
      el('p', reason(finding)),
    );
    host.dataset.id = finding.id;
    host.dataset.rule = finding.rule;
    host.dataset.direction = finding.direction;
    get('selection-status').textContent =
      `已選取 ${finding.rule}（${finding.operation ?? '合約層級'}）`;
    if (finding.detail)
      host.append(
        el(
          'p',
          `值的數量：目前版本 ${finding.detail.beforeCount} 個 → 新版本 ${finding.detail.afterCount} 個（不顯示實際值）。`,
          'api-row-text',
        ),
      );
    host.append(
      el('h4', '引用位置'),
      source('before', finding.before, '引用處', signal),
      source('after', finding.after, '引用處', signal),
      el('h4', '定義位置'),
      source('before', finding.definitionBefore, '定義', signal),
      source('after', finding.definitionAfter, '定義', signal),
      el('h4', `受影響的操作：${finding.affectedCount} 個（最多列出前 20 個）`),
    );
    if (!finding.uses.length)
      host.append(el('p', finding.operation ?? '這筆變更沒有對應的操作。', 'api-row-text'));
    for (const use of finding.uses) {
      const row = el('div', '', 'api-use');
      row.dataset.item = 'use';
      row.append(
        el('code', use.operation, 'api-code'),
        source('before', use.before, '操作引用處', signal),
        source('after', use.after, '操作引用處', signal),
      );
      host.append(row);
    }
    for (const button of get('findings').querySelectorAll<HTMLButtonElement>(
      'button[data-finding]',
    ))
      button.setAttribute('aria-pressed', String(button.dataset.finding === finding.id));
  }
  function findings() {
    listEvents.abort();
    listEvents = new AbortController();
    detailEvents.abort();
    get('finding-detail').replaceChildren();
    get('selection-status').textContent = '選一筆變更，查看原因和位置。';
    if (!report) return;
    const category = get<HTMLSelectElement>('category').value,
      direction = get<HTMLSelectElement>('direction').value,
      search = get<HTMLInputElement>('operation-search').value.toLowerCase();
    const filtered = report.findings.filter(
      (item) =>
        (category === 'all' || category === item.category) &&
        (direction === 'all' || direction === item.direction) &&
        [
          item.operation,
          item.rule,
          item.before?.pointer,
          item.after?.pointer,
          item.definitionBefore?.pointer,
          item.definitionAfter?.pointer,
          ...item.affectedOperations,
        ].some((value) => value?.toLowerCase().includes(search)),
    );
    paged(
      get('findings'),
      filtered,
      (finding, signal) => {
        const row = el('article', '', 'api-row');
        row.dataset.item = 'finding';
        row.dataset.direction = finding.direction;
        row.dataset.category = finding.category;
        row.dataset.rule = finding.rule;
        const header = el('p', '', 'api-row-meta');
        header.append(
          el('span', categoryLabels[finding.category], 'api-tag'),
          el('span', directionLabels[finding.direction]),
        );
        const button = el('button', finding.rule, 'api-row-button');
        button.type = 'button';
        button.dataset.finding = finding.id;
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => select(finding), { signal });
        row.append(
          header,
          button,
          el('p', reason(finding), 'api-row-text'),
          el(
            'code',
            finding.operation ?? `${finding.affectedCount} 個操作（共用定義）`,
            'api-code api-row-text',
          ),
        );
        return row;
      },
      ['invalid', 'unsupported', 'limit'].includes(report.status)
        ? '沒有比較結果，不能當成沒有變更。'
        : report.findings.length
          ? '沒有符合篩選條件的變更。'
          : '沒有找到變更；這不代表 client 一定不受影響。',
      listEvents.signal,
    );
    if (filtered[0]) select(filtered[0]);
  }
  function render() {
    if (!report) return;
    const current = report;
    get('report-state').textContent = statusLabels[current.status];
    get('report-state').dataset.state = current.status;
    const summary = get('summary');
    summary.className =
      current.status === 'complete' ? 'ui-notice' : 'ui-notice ui-notice--warning';
    summary.textContent =
      current.status === 'unknown'
        ? '結果不完整：有項目無法判斷。「無法判斷」的計數即使為 0，文件問題或引用仍可能讓結果不完整。'
        : current.status === 'complete'
          ? '支援的項目都比較過了。這不代表相容：仍可能有不相容或需確認的變更。'
          : `沒有比較結果（${statusLabels[current.status]}）。沒有列出變更不等於沒有變更。`;
    for (const category of Object.keys(categoryLabels) as OasCategory[]) {
      const stat = el('p', '', 'ui-readout-stat');
      stat.dataset.item = 'count';
      stat.dataset.category = category;
      stat.append(
        el('strong', String(current.counts[category]), 'ui-readout-value'),
        el('span', categoryLabels[category], 'ui-readout-unit'),
      );
      get('counts').append(stat);
    }
    for (const side of ['before', 'after'] as const) {
      const box = el('section', '', 'api-side');
      box.append(
        el(
          'h4',
          `${sideLabels[side]}：${sideStatusLabels[current[side].status]} · ${current[side].version ?? '無法判斷版本'} · ${current[side].refs} 個 $ref`,
          'api-side-title',
        ),
      );
      if (current[side].status === 'valid')
        box.append(el('p', '格式檢查通過，不代表文件完全符合 OpenAPI 規格。', 'api-row-text'));
      const list = el('div');
      box.append(list);
      paged(
        list,
        current[side].issues,
        (issue, signal) => {
          const row = el('div', '', 'api-row');
          row.dataset.item = 'issue';
          row.dataset.code = issue.code;
          row.dataset.severity = issue.severity;
          const meta = el('p', '', 'api-row-meta');
          meta.append(
            el('span', issue.severity === 'error' ? '錯誤' : '警告', 'api-tag'),
            el('code', issue.code, 'api-code'),
          );
          row.append(meta, source(side, issue.location, '問題位置', signal));
          return row;
        },
        '沒有發現問題。',
        resultEvents.signal,
      );
      get('issues').append(box);
    }
    get('output').hidden = false;
    findings();
    get('status').textContent =
      current.status === 'complete'
        ? `比較完成，找到 ${current.findings.length} 筆變更。`
        : `比較結束：${statusLabels[current.status]}。`;
    get('output-title').focus();
  }
  for (const input of [before, after])
    input.addEventListener(
      'input',
      () => {
        reset();
        get('demo-note').hidden = true;
      },
      { signal: events.signal },
    );
  for (const [id, demo] of [
    ['demo', openapiDemos.directional],
    ['demo-shared', openapiDemos.shared],
    ['demo-unknown', openapiDemos.unknown],
    ['demo-equivalent', openapiDemos.equivalent],
    ['demo-unsupported', openapiDemos.unsupported],
    ['demo-invalid', openapiDemos.invalid],
    ['demo-deep', openapiDemos.deep],
  ] as const)
    get(id).addEventListener(
      'click',
      () => {
        reset();
        before.value = demo.before;
        after.value = demo.after;
        get('demo-note').textContent = demo.note;
        get('demo-note').hidden = false;
        get('status').textContent = '已載入範例，按「比較合約」查看結果。';
      },
      { signal: events.signal },
    );
  get('run').addEventListener(
    'click',
    () => {
      reset();
      const token = revision;
      get('status').textContent = '比較中…';
      try {
        const current = new Worker(new URL('../openapi.worker.ts', import.meta.url), {
          type: 'module',
        });
        worker = current;
        get<HTMLButtonElement>('cancel').disabled = false;
        get('cancel').hidden = false;
        timer = setTimeout(() => {
          if (token !== revision || worker !== current) return;
          failure('比較超過 20 秒仍未完成，已停止。請縮小文件後再試。');
        }, 20000);
        current.onerror = () => {
          if (token !== revision || worker !== current) return;
          failure('背景處理載入或執行失敗。請重新整理頁面再試。');
        };
        current.onmessageerror = () => {
          if (token !== revision || worker !== current) return;
          failure('無法讀取比較結果。請再試一次。');
        };
        current.onmessage = (event: MessageEvent<unknown>) => {
          if (
            token !== revision ||
            worker !== current ||
            !object(event.data) ||
            event.data.id !== token
          )
            return;
          if (event.data.kind === 'failure') {
            failure('無法完成比較。請檢查文件後再試。');
            return;
          }
          if (event.data.kind !== 'result' || !reportMessage(event.data.report)) return;
          stop();
          report = event.data.report;
          try {
            render();
          } catch {
            reset();
            failure('無法顯示比較結果。請再試一次。');
          }
        };
        current.postMessage({
          kind: 'compare',
          id: token,
          before: before.value,
          after: after.value,
        });
      } catch {
        failure('無法啟動比較。請重新整理頁面再試。');
      }
    },
    { signal: events.signal },
  );
  get('cancel').addEventListener(
    'click',
    () => {
      reset();
      get('status').textContent = '已取消比較，輸入保留。';
    },
    { signal: events.signal },
  );
  get('clear').addEventListener(
    'click',
    () => {
      reset();
      before.value = '';
      after.value = '';
      get('demo-note').hidden = true;
      get('status').textContent = '已清除兩份合約和結果。';
      before.focus();
    },
    { signal: events.signal },
  );
  for (const [id, event] of [
    ['direction', 'change'],
    ['category', 'change'],
    ['operation-search', 'input'],
  ] as const)
    get(id).addEventListener(event, findings, { signal: events.signal });
  get('export-confirm').addEventListener('change', exportEnabled, { signal: events.signal });
  get('export').addEventListener(
    'click',
    () => {
      if (!report || !get<HTMLInputElement>('export-confirm').checked) return;
      const current = report,
        token = revision;
      get('export-status').textContent = '正在準備摘要…';
      void import('@sid-tools/core/openapi')
        .then((core) => {
          if (
            token !== revision ||
            report !== current ||
            !get<HTMLInputElement>('export-confirm').checked
          )
            return;
          release();
          try {
            const text = core.exportOpenApiSummary(current),
              url = URL.createObjectURL(new Blob([text], { type: 'application/json' })),
              link = el('a');
            urls.set(
              url,
              setTimeout(() => {
                URL.revokeObjectURL(url);
                urls.delete(url);
              }, 1000),
            );
            link.href = url;
            link.download = 'openapi-static-summary.json';
            link.click();
            get('export-status').textContent = '已下載摘要，分享前請檢查名稱和路徑。';
          } catch {
            release();
            get('export-status').textContent = '無法建立摘要，沒有匯出任何內容。';
          }
        })
        .catch(() => {
          if (token === revision)
            get('export-status').textContent = '無法載入下載功能，沒有匯出任何內容。';
        });
    },
    { signal: events.signal },
  );
  return () => {
    events.abort();
    reset();
    resultEvents.abort();
    listEvents.abort();
    detailEvents.abort();
    before.value = '';
    after.value = '';
  };
}
