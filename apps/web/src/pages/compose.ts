import html from './compose.html?raw';
import { composeDemos } from './compose-demos';
import type {
  ComposeReport,
  ComposeLocation,
  ComposeService,
  ComposeResource,
  ComposeDependency,
  ComposeAttachment,
} from '@sid-tools/core/compose';
export { html };
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string';
const nullableText = (value: unknown) => value === null || text(value);
const strings = (value: unknown) => Array.isArray(value) && value.every(text);
const nullableBoolean = (value: unknown) => value === null || typeof value === 'boolean';
function location(value: unknown): value is ComposeLocation {
  return (
    object(value) &&
    text(value.path) &&
    ['start', 'end', 'line', 'column'].every(
      (key) => typeof value[key] === 'number' && Number.isSafeInteger(value[key]),
    ) &&
    Number(value.start) >= 0 &&
    Number(value.end) >= Number(value.start) &&
    Number(value.line) >= 1 &&
    Number(value.column) >= 1
  );
}
const service = (value: unknown) =>
  object(value) &&
  text(value.id) &&
  text(value.name) &&
  location(value.location) &&
  strings(value.profiles) &&
  typeof value.conditional === 'boolean' &&
  ['declared', 'unresolved', 'absent'].includes(String(value.image)) &&
  typeof value.networkModeUnsupported === 'boolean';
const resource = (value: unknown) =>
  object(value) &&
  text(value.id) &&
  text(value.name) &&
  ['network', 'volume'].includes(String(value.kind)) &&
  (value.location === null || location(value.location)) &&
  typeof value.implicit === 'boolean' &&
  nullableBoolean(value.external) &&
  value.existence === 'not-checked' &&
  ['declared', 'unresolved'].includes(String(value.identity));
const reference = (value: unknown) =>
  object(value) &&
  text(value.id) &&
  text(value.sourceId) &&
  nullableText(value.targetName) &&
  nullableText(value.targetId) &&
  ['declared', 'missing', 'unresolved'].includes(String(value.status)) &&
  location(value.location);
function reportReply(value: unknown): value is ComposeReport {
  if (
    !object(value) ||
    !['complete', 'partial', 'invalid', 'limit'].includes(String(value.status)) ||
    !object(value.spec) ||
    !text(value.spec.snapshot) ||
    !text(value.spec.url) ||
    !strings(value.coverage) ||
    !object(value.limits) ||
    !Array.isArray(value.services) ||
    value.services.length > 128 ||
    !value.services.every(service) ||
    !Array.isArray(value.networks) ||
    value.networks.length > 128 ||
    !value.networks.every(resource) ||
    !Array.isArray(value.volumes) ||
    value.volumes.length > 128 ||
    !value.volumes.every(resource) ||
    !Array.isArray(value.dependencies) ||
    !value.dependencies.every(
      (row) =>
        reference(row) &&
        object(row) &&
        ['service_started', 'service_healthy', 'service_completed_successfully', null].includes(
          row.condition as string | null,
        ) &&
        nullableBoolean(row.required) &&
        nullableBoolean(row.restart) &&
        typeof row.conditional === 'boolean' &&
        typeof row.supported === 'boolean',
    ) ||
    !Array.isArray(value.attachments) ||
    !value.attachments.every(
      (row) =>
        reference(row) &&
        object(row) &&
        ['network', 'volume', 'bind', 'anonymous'].includes(String(row.kind)) &&
        typeof row.implicit === 'boolean',
    ) ||
    value.dependencies.length + value.attachments.length > 4000 ||
    !Array.isArray(value.cycles) ||
    !value.cycles.every(
      (row) =>
        object(row) &&
        text(row.id) &&
        strings(row.serviceIds) &&
        strings(row.dependencyIds) &&
        typeof row.conditional === 'boolean' &&
        typeof row.containsUnconditionalCycle === 'boolean',
    ) ||
    !Array.isArray(value.diagnostics) ||
    value.diagnostics.length > 500 ||
    !value.diagnostics.every(
      (row) =>
        object(row) &&
        text(row.code) &&
        ['info', 'warning', 'error'].includes(String(row.severity)) &&
        ['structure', 'reference', 'cycle', 'unresolved', 'coverage', 'limit'].includes(
          String(row.category),
        ) &&
        location(row.location),
    )
  )
    return false;
  return (
    value.status !== 'limit' ||
    ['services', 'networks', 'volumes', 'dependencies', 'attachments', 'cycles'].every(
      (key) => Array.isArray(value[key]) && value[key].length === 0,
    )
  );
}
type Reference =
  | { kind: 'dependency'; record: ComposeDependency }
  | { kind: 'network' | 'volume' | 'bind' | 'anonymous'; record: ComposeAttachment };
const kindLabels = {
  dependency: 'depends_on',
  network: 'network',
  volume: 'named volume',
  bind: 'bind mount',
  anonymous: '匿名 volume',
};
const referenceStatus = { declared: '已宣告', missing: '找不到對象', unresolved: '未解析' };
const reportStatus = { complete: '完整', partial: '部分', invalid: '有錯誤', limit: '超過上限' };
const severityLabels = { error: '錯誤', warning: '警告', info: '提示' };
const idleNote = '一次檢查一份檔案。';
const flag = (value: boolean | null) => (value === null ? '未解析' : String(value));
export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const source = get<HTMLTextAreaElement>('source'),
    status = get('status'),
    events = new AbortController();
  let resultEvents = new AbortController(),
    graphEvents = new AbortController(),
    referenceEvents = new AbortController(),
    diagnosticEvents = new AbortController();
  let report: ComposeReport | undefined,
    worker: Worker | undefined,
    timer: ReturnType<typeof setTimeout> | undefined,
    revision = 0;
  const urls = new Map<string, ReturnType<typeof setTimeout>>();
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, value = '', className = '') => {
    const node = document.createElement(tag);
    node.textContent = value;
    node.className = className;
    return node;
  };
  function say(text: string, tone?: 'error' | 'success') {
    status.textContent = text;
    if (tone) status.dataset.tone = tone;
    else delete status.dataset.tone;
  }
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
  }
  function release() {
    for (const [url, timeout] of urls) {
      clearTimeout(timeout);
      URL.revokeObjectURL(url);
    }
    urls.clear();
  }
  function enabled() {
    get<HTMLButtonElement>('export-summary').disabled =
      !report || report.status === 'limit' || !get<HTMLInputElement>('export-confirm').checked;
  }
  function reset() {
    revision++;
    stop();
    release();
    report = undefined;
    for (const controller of [resultEvents, graphEvents, referenceEvents, diagnosticEvents])
      controller.abort();
    resultEvents = new AbortController();
    graphEvents = new AbortController();
    referenceEvents = new AbortController();
    diagnosticEvents = new AbortController();
    get('output').hidden = true;
    get('error').hidden = true;
    get<HTMLInputElement>('export-confirm').checked = false;
    get<HTMLSelectElement>('reference-filter').value = 'all';
    get<HTMLSelectElement>('reference-status').value = 'all';
    get<HTMLSelectElement>('diagnostic-filter').value = 'all';
    for (const id of [
      'report-state',
      'summary',
      'counts',
      'spec',
      'service',
      'graph',
      'services',
      'networks',
      'volumes',
      'references',
      'cycles',
      'diagnostics',
      'source-status',
      'export-status',
    ])
      get(id).replaceChildren();
    enabled();
    say('內容已變更，按「檢查設定」重新檢查。');
  }
  function go(value: ComposeLocation, label: string) {
    if (value.end > source.value.length) return;
    source.focus();
    source.setSelectionRange(value.start, value.end);
    get('source-status').textContent =
      `已選取${label}：${value.path || '(root)'}，第 ${value.line} 行第 ${value.column} 欄。`;
  }
  function sourceButton(value: ComposeLocation | null, label: string, signal: AbortSignal) {
    const button = el(
      'button',
      value
        ? `${label} · ${value.path || '(root)'} · 第 ${value.line} 行`
        : `${label} · 沒有明確的宣告位置`,
      'cmp-source',
    );
    button.type = 'button';
    button.disabled = !value || value.end > source.value.length;
    button.addEventListener(
      'click',
      () => {
        if (value) go(value, label);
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
      host.append(el('p', empty, 'cmp-empty'));
      return;
    }
    let page = 0,
      rowEvents = new AbortController();
    signal.addEventListener('abort', () => rowEvents.abort(), { once: true });
    const rows = el('div', '', 'cmp-rows'),
      nav = el('div', '', 'cmp-pages');
    host.append(rows, nav);
    function show() {
      rowEvents.abort();
      rowEvents = new AbortController();
      rows.replaceChildren(
        ...items.slice(page * 50, (page + 1) * 50).map((item) => render(item, rowEvents.signal)),
      );
      nav.replaceChildren();
      if (items.length > 50) {
        const prev = el('button', '上一頁', 'ui-button ui-button--ghost ui-button--sm'),
          next = el('button', '下一頁', 'ui-button ui-button--ghost ui-button--sm');
        prev.type = next.type = 'button';
        prev.disabled = page === 0;
        next.disabled = (page + 1) * 50 >= items.length;
        prev.addEventListener(
          'click',
          () => {
            page--;
            show();
          },
          { signal: rowEvents.signal },
        );
        next.addEventListener(
          'click',
          () => {
            page++;
            show();
          },
          { signal: rowEvents.signal },
        );
        nav.append(
          prev,
          el('span', `第 ${page + 1}／${Math.ceil(items.length / 50)} 頁，共 ${items.length} 筆`),
          next,
        );
      }
    }
    show();
  }
  function serviceCard(item: ComposeService, signal: AbortSignal) {
    const card = el('article', '', 'cmp-row cmp-service-card');
    card.dataset.service = item.name;
    card.dataset.conditional = String(item.conditional);
    card.append(
      el('p', item.name, 'cmp-row-title'),
      el(
        'p',
        `${item.conditional ? '需要 profile' : '無 profile 條件'} · image ${item.image}`,
        'cmp-row-detail',
      ),
      el(
        'p',
        `Profiles：${item.profiles.length ? item.profiles.join(', ') : '無'}${item.networkModeUnsupported ? '；未處理 network_mode，不推測 network 連線' : ''}`,
        'cmp-row-detail',
      ),
      sourceButton(item.location, '服務定義', signal),
    );
    return card;
  }
  function resourceCard(item: ComposeResource, signal: AbortSignal) {
    const card = el('article', '', 'cmp-row cmp-resource-card');
    card.dataset.resource = item.name;
    card.dataset.kind = item.kind;
    card.dataset.implicit = String(item.implicit);
    card.append(
      el('p', item.name, 'cmp-row-title'),
      el(
        'p',
        `${item.implicit ? '預設 network（未明確宣告）' : '明確宣告'} · ${item.identity === 'declared' ? '名稱已確定' : '名稱未解析'}`,
        'cmp-row-detail',
      ),
      el('p', `external ${flag(item.external)} · 未檢查是否存在`, 'cmp-row-detail'),
      sourceButton(item.location, '資源定義', signal),
    );
    return card;
  }
  function allReferences(): Reference[] {
    return report
      ? [
          ...report.dependencies.map((record) => ({ kind: 'dependency' as const, record })),
          ...report.attachments.map((record) => ({ kind: record.kind, record })),
        ]
      : [];
  }
  function referenceCard(item: Reference, signal: AbortSignal) {
    const { record, kind } = item,
      card = el('article', '', 'cmp-row cmp-reference');
    card.dataset.kind = kind;
    card.dataset.status = record.status;
    const from = report?.services.find((service) => service.id === record.sourceId);
    const fallback =
      kind === 'bind'
        ? '本機路徑（不顯示）'
        : kind === 'anonymous'
          ? '匿名 volume'
          : '未解析的對象';
    card.append(
      el('p', `${kindLabels[kind]} · ${referenceStatus[record.status]}`, 'cmp-row-meta'),
      el(
        'p',
        `${from?.name ?? '來源不明'} ${record.status === 'declared' ? '→' : '·'} ${record.targetName ?? fallback}`,
        'cmp-row-title',
      ),
    );
    if (kind === 'dependency') {
      card.dataset.conditional = String(record.conditional);
      card.dataset.supported = String(record.supported);
      card.append(
        el(
          'p',
          `condition ${record.condition ?? '未解析'} · required ${flag(record.required)} · restart ${flag(record.restart)}`,
          'cmp-row-detail',
        ),
      );
      const notes = [
        record.conditional ? '需要 profile 才會啟用。' : '',
        record.supported ? '' : '有不支援的選項，綁定未確認。',
      ].join('');
      if (notes) card.append(el('p', notes, 'cmp-row-detail'));
    } else if (record.implicit)
      card.append(el('p', '預設 network（未明確宣告）', 'cmp-row-detail'));
    const target = record.targetId
      ? kind === 'dependency'
        ? report?.services.find((service) => service.id === record.targetId)
        : [...(report?.networks ?? []), ...(report?.volumes ?? [])].find(
            (resource) => resource.id === record.targetId,
          )
      : undefined;
    if (target && record.status === 'declared') {
      const line = el('p', '', 'cmp-target');
      line.append(sourceButton(target.location, '目標定義', signal));
      card.append(line);
    } else if (record.status !== 'declared')
      card.append(el('p', '找不到可確認的宣告對象。', 'cmp-uncertain'));
    card.append(
      sourceButton(record.location, kind === 'dependency' ? '相依定義' : '引用定義', signal),
    );
    return card;
  }
  function graph() {
    graphEvents.abort();
    graphEvents = new AbortController();
    const signal = graphEvents.signal,
      host = get('graph');
    host.replaceChildren();
    const selected = report?.services.find(
      (item) => item.id === get<HTMLSelectElement>('service').value,
    );
    if (!selected) {
      host.append(el('p', '沒有可列出的服務。請查看診斷。', 'cmp-empty'));
      return;
    }
    const outgoing = allReferences().filter((item) => item.record.sourceId === selected.id);
    for (const [title, kinds] of [
      ['服務相依', ['dependency']],
      ['Network', ['network']],
      ['掛載', ['volume', 'bind', 'anonymous']],
    ] as const) {
      const track = el('section', '', 'cmp-track'),
        list = el('div');
      track.append(el('h4', title, 'cmp-group-title'), list);
      host.append(track);
      paged(
        list,
        outgoing.filter((item) => kinds.some((kind) => kind === item.kind)),
        referenceCard,
        signal,
        '沒有這類引用。',
      );
    }
    host.dataset.service = selected.name;
  }
  function references() {
    referenceEvents.abort();
    referenceEvents = new AbortController();
    const kind = get<HTMLSelectElement>('reference-filter').value,
      state = get<HTMLSelectElement>('reference-status').value;
    paged(
      get('references'),
      allReferences().filter(
        (item) =>
          (kind === 'all' || item.kind === kind) &&
          (state === 'all' || item.record.status === state),
      ),
      referenceCard,
      referenceEvents.signal,
      '沒有符合篩選的引用。',
    );
  }
  function diagnostics() {
    diagnosticEvents.abort();
    diagnosticEvents = new AbortController();
    const severity = get<HTMLSelectElement>('diagnostic-filter').value;
    paged(
      get('diagnostics'),
      (report?.diagnostics ?? []).filter(
        (issue) => severity === 'all' || issue.severity === severity,
      ),
      (issue, signal) => {
        const card = el('article', '', 'cmp-row cmp-diagnostic');
        card.dataset.code = issue.code;
        card.dataset.severity = issue.severity;
        card.dataset.category = issue.category;
        card.append(
          el('p', `${severityLabels[issue.severity]} · ${issue.category}`, 'cmp-row-meta'),
          el('code', issue.code, 'cmp-row-title'),
          sourceButton(issue.location, '診斷位置', signal),
        );
        return card;
      },
      diagnosticEvents.signal,
      '沒有這類診斷。',
    );
  }
  function render() {
    if (!report) return;
    const current = report;
    get('output').hidden = false;
    get('report-state').textContent = `狀態：${reportStatus[current.status]}`;
    get('report-state').dataset.state = current.status;
    const summary = get('summary');
    summary.className = `ui-notice${current.status === 'complete' ? '' : ' ui-notice--warning'}`;
    summary.textContent =
      current.status === 'complete'
        ? '在支援範圍內沒有發現問題。這不代表服務一定能啟動。'
        : current.status === 'limit'
          ? '輸入超過上限，沒有產生結果。請縮小檔案後重試。'
          : current.status === 'invalid'
            ? '發現結構、引用或循環錯誤。下方只列出宣告，不是可用的設定。'
            : '有未解析、不支援或需要 profile 的設定，結果不完整。';
    get('spec').textContent = `依 compose-spec ${current.spec.snapshot.slice(0, 7)}`;
    for (const [count, unit] of [
      [current.services.length, '個服務'],
      [current.networks.length, '個 network'],
      [current.volumes.length, '個 volume'],
      [current.dependencies.length + current.attachments.length, '筆引用'],
      [current.diagnostics.length, '則診斷'],
    ] as const) {
      const stat = el('div', '', 'ui-readout-stat');
      stat.append(
        el('span', String(count), 'ui-readout-value'),
        el('span', unit, 'ui-readout-unit'),
      );
      get('counts').append(stat);
    }
    get<HTMLSelectElement>('service').replaceChildren(
      ...current.services.map((item) => new Option(item.name, item.id)),
    );
    get<HTMLSelectElement>('service').disabled = !current.services.length;
    graph();
    paged(get('services'), current.services, serviceCard, resultEvents.signal, '沒有服務。');
    paged(get('networks'), current.networks, resourceCard, resultEvents.signal, '沒有 network。');
    paged(
      get('volumes'),
      current.volumes,
      resourceCard,
      resultEvents.signal,
      '沒有 named volume。',
    );
    references();
    diagnostics();
    paged(
      get('cycles'),
      current.cycles,
      (cycle, signal) => {
        const card = el('article', '', 'cmp-row cmp-cycle');
        card.dataset.conditional = String(cycle.conditional);
        card.dataset.unconditional = String(cycle.containsUnconditionalCycle);
        card.append(
          el(
            'p',
            `${cycle.conditional ? '條件循環' : '無條件循環'} · ${cycle.serviceIds.length} 個服務`,
            'cmp-row-title',
          ),
          el(
            'p',
            cycle.serviceIds
              .map((id) => current.services.find((item) => item.id === id)?.name ?? '來源不明')
              .join(', '),
            'cmp-row-detail cmp-cycle-members',
          ),
          el(
            'p',
            `${cycle.conditional && cycle.containsUnconditionalCycle ? '其中含無條件循環。' : ''}列出的是循環中的服務，不是啟動順序。`,
            'cmp-row-detail',
          ),
        );
        const list = el('div', '', 'cmp-nested');
        card.append(list);
        paged(
          list,
          current.dependencies.filter((dep) => cycle.dependencyIds.includes(dep.id)),
          (record, rowSignal) => referenceCard({ kind: 'dependency', record }, rowSignal),
          signal,
          '沒有可列出的相依。',
        );
        return card;
      },
      resultEvents.signal,
      '沒有相依循環。',
    );
    enabled();
    say(
      `找到 ${current.services.length} 個服務、${current.diagnostics.length} 則診斷。`,
      current.status === 'complete' ? 'success' : undefined,
    );
    get('output-title').focus();
  }
  function fail(message: string) {
    stop();
    get('error').textContent = message;
    get('error').hidden = false;
    say('無法完成檢查。', 'error');
  }
  get('run').addEventListener(
    'click',
    () => {
      reset();
      const id = revision;
      say('檢查中…');
      try {
        const active = new Worker(new URL('../compose.worker.ts', import.meta.url), {
          type: 'module',
        });
        worker = active;
        get<HTMLButtonElement>('cancel').disabled = false;
        timer = setTimeout(() => {
          if (id === revision && worker === active)
            fail('檢查超過 20 秒，已停止。請縮小檔案後重試。');
        }, 20000);
        active.onerror = () => {
          if (id === revision && worker === active)
            fail('檢查程式載入或執行失敗。請重新整理頁面再試。');
        };
        active.onmessageerror = () => {
          if (id === revision && worker === active) fail('無法讀取檢查結果。請再試一次。');
        };
        active.onmessage = (event: MessageEvent<unknown>) => {
          const data = event.data;
          if (id !== revision || worker !== active || !object(data) || data.id !== id) return;
          if (data.kind === 'failure') {
            fail('無法完成預檢。請檢查 YAML 後再試。');
            return;
          }
          if (data.kind !== 'report' || !reportReply(data.report)) return;
          stop();
          report = data.report;
          try {
            render();
          } catch {
            reset();
            fail('無法顯示檢查結果。請再試一次。');
          }
        };
        active.postMessage({ kind: 'analyze', id, source: source.value });
      } catch {
        fail('無法啟動檢查。請重新整理頁面再試。');
      }
    },
    { signal: events.signal },
  );
  source.addEventListener(
    'input',
    () => {
      reset();
      get('demo-note').textContent = idleNote;
    },
    { signal: events.signal },
  );
  for (const [id, demo] of [
    ['demo', composeDemos.declared],
    ['demo-conditional', composeDemos.conditional],
    ['demo-missing', composeDemos.missing],
    ['demo-cycles', composeDemos.cycles],
    ['demo-unresolved', composeDemos.unresolved],
    ['demo-unsupported', composeDemos.unsupported],
    ['demo-invalid', composeDemos.invalid],
    ['demo-alias', composeDemos.alias],
    ['demo-limit', composeDemos.limit],
  ] as const)
    get(id).addEventListener(
      'click',
      () => {
        reset();
        source.value = demo.source;
        get('demo-note').textContent = demo.note;
        say('已載入範例，按「檢查設定」查看結果。');
      },
      { signal: events.signal },
    );
  get('cancel').addEventListener(
    'click',
    () => {
      reset();
      say('已取消，輸入保留。');
    },
    { signal: events.signal },
  );
  get('clear').addEventListener(
    'click',
    () => {
      reset();
      source.value = '';
      get('demo-note').textContent = idleNote;
      say('貼上 Compose YAML，或載入範例。');
      source.focus();
    },
    { signal: events.signal },
  );
  get('service').addEventListener('change', graph, { signal: events.signal });
  for (const id of ['reference-filter', 'reference-status'])
    get(id).addEventListener('change', references, { signal: events.signal });
  get('diagnostic-filter').addEventListener('change', diagnostics, { signal: events.signal });
  get('export-confirm').addEventListener(
    'change',
    () => {
      release();
      enabled();
    },
    { signal: events.signal },
  );
  get('export-summary').addEventListener(
    'click',
    () => {
      const current = report,
        id = revision;
      if (
        !current ||
        current.status === 'limit' ||
        !get<HTMLInputElement>('export-confirm').checked
      )
        return;
      get('export-status').textContent = '準備下載…';
      void import('@sid-tools/core/compose')
        .then((core) => {
          if (
            id !== revision ||
            report !== current ||
            !get<HTMLInputElement>('export-confirm').checked
          )
            return;
          release();
          try {
            const value = core.exportComposeSummary(current),
              url = URL.createObjectURL(new Blob([value], { type: 'application/json' }));
            urls.set(
              url,
              setTimeout(() => {
                URL.revokeObjectURL(url);
                urls.delete(url);
              }, 1000),
            );
            const link = el('a');
            link.href = url;
            link.download = 'compose-static-summary.json';
            link.click();
            get('export-status').textContent = '已下載摘要。名稱和路徑仍可能含敏感資訊。';
          } catch {
            release();
            get('export-status').textContent = '無法建立下載，請再試一次。';
          }
        })
        .catch(() => {
          if (id === revision)
            get('export-status').textContent = '無法載入下載功能。請重新整理頁面再試。';
        });
    },
    { signal: events.signal },
  );
  return () => {
    events.abort();
    reset();
    resultEvents.abort();
    graphEvents.abort();
    referenceEvents.abort();
    diagnosticEvents.abort();
    source.value = '';
  };
}
