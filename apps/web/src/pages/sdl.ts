import html from './sdl.html?raw';
import { sdlDemos } from './sdl-demos';
import type {
  SdlComparison,
  SdlSide,
  SdlCategory,
  SdlCoordinate,
  SdlLocation,
  SdlChange,
} from '@sid-tools/core/sdl';
export { html };
const categories: Record<SdlCategory, string> = {
  breaking: '不相容',
  dangerous: '有風險',
  'non-breaking': '相容',
  unknown: '無法判斷',
};
const statuses: Record<SdlComparison['status'], string> = {
  complete: '比較完成',
  unknown: '部分無法判斷',
  invalid: '格式錯誤',
  limit: '超過上限',
};
const sideStatuses: Record<SdlComparison['before']['status'], string> = {
  valid: '格式正確',
  invalid: '格式錯誤',
  limit: '超過上限',
};
const kinds: Record<SdlCoordinate['kind'], string> = {
  type: '型別',
  field: '欄位',
  argument: 'Argument',
  'enum-value': 'Enum 值',
  directive: 'Directive',
  root: '根型別',
};
const sides: Record<SdlSide, string> = { before: '目前版本', after: '新版本' };
export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const before = get<HTMLTextAreaElement>('before'),
    after = get<HTMLTextAreaElement>('after'),
    events = new AbortController();
  let resultEvents = new AbortController(),
    detailEvents = new AbortController(),
    coordinateEvents = new AbortController();
  let revision = 0,
    report: SdlComparison | undefined,
    serializer: ((report: SdlComparison) => string) | undefined;
  const urls = new Map<string, ReturnType<typeof setTimeout>>();
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  };
  const side = () => get<HTMLSelectElement>('side').value as SdlSide;
  const release = () => {
    for (const [url, timer] of urls) {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
    }
    urls.clear();
  };
  const enableExport = () => {
    get<HTMLButtonElement>('export').disabled =
      !report || !get<HTMLInputElement>('export-confirm').checked;
  };
  function reset() {
    revision++;
    listEvents.abort();
    navigationEvents.abort();
    resultEvents.abort();
    resultEvents = new AbortController();
    detailEvents.abort();
    detailEvents = new AbortController();
    coordinateEvents.abort();
    coordinateEvents = new AbortController();
    report = undefined;
    serializer = undefined;
    release();
    get('output').hidden = true;
    get('error').hidden = true;
    get<HTMLInputElement>('export-confirm').checked = false;
    enableExport();
    get<HTMLSelectElement>('category').value = 'all';
    get<HTMLSelectElement>('side').value = 'before';
    get<HTMLInputElement>('coordinate-search').value = '';
    get('type-filter').replaceChildren(el('option', '全部型別'));
    get('type-filter').firstElementChild!.setAttribute('value', 'all');
    for (const id of [
      'summary',
      'counts',
      'issues',
      'changes',
      'change-detail',
      'coordinates',
      'coordinate-detail',
      'selection-status',
      'report-state',
      'export-status',
    ])
      get(id).replaceChildren();
    get('status').textContent = '輸入已變更，請重新比較。';
  }
  function source(which: SdlSide, location: SdlLocation | null, signal: AbortSignal) {
    const button = el(
      'button',
      location
        ? `${sides[which]} · 第 ${location.line} 行第 ${location.column} 欄`
        : `${sides[which]} · 沒有來源位置`,
      'api-source',
    );
    button.type = 'button';
    button.dataset.item = 'source';
    button.disabled = !location;
    button.addEventListener(
      'click',
      () => {
        if (!location) return;
        const input = which === 'before' ? before : after;
        input.focus();
        input.setSelectionRange(location.start, location.end);
      },
      { signal },
    );
    return button;
  }
  // Each paged list owns and drops its button listeners when repaged, reset or disposed.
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
  function navigate(which: SdlSide, coordinate: SdlCoordinate) {
    get<HTMLSelectElement>('side').value = which;
    refreshTypes();
    get<HTMLSelectElement>('type-filter').value = 'all';
    get<HTMLInputElement>('coordinate-search').value = '';
    renderCoordinates();
    showCoordinate(which, coordinate);
  }
  function coordinateLink(
    which: SdlSide,
    coordinate: SdlCoordinate,
    label: string,
    signal: AbortSignal,
  ) {
    const button = el('button', `${label} · ${sides[which]} ${coordinate.path}`, 'api-source');
    button.type = 'button';
    button.addEventListener('click', () => navigate(which, coordinate), { signal });
    return button;
  }
  function showCoordinate(which: SdlSide, coordinate: SdlCoordinate) {
    if (!report) return;
    coordinateEvents.abort();
    coordinateEvents = new AbortController();
    const signal = coordinateEvents.signal,
      host = get('coordinate-detail');
    get('selection-status').textContent =
      `已選取${sides[which]}的${kinds[coordinate.kind]} ${coordinate.path}`;
    host.replaceChildren(
      el('h4', coordinate.path, 'api-detail-title'),
      el('pre', coordinate.signature, 'api-pre api-signature'),
      source(which, coordinate.location, signal),
    );
    host.dataset.path = coordinate.path;
    host.dataset.side = which;
    const type = coordinate.kind === 'type' ? coordinate.path : coordinate.type,
      refs = type
        ? report[which].references.filter(
            (ref) =>
              ref.to === type ||
              ref.from === coordinate.path ||
              ref.from === type ||
              ref.from.startsWith(`${type}.`),
          )
        : [];
    host.append(el('h4', type ? `與 ${type} 有關的直接引用` : '沒有型別引用'));
    const referenceHost = el('div');
    host.append(referenceHost);
    paged(
      referenceHost,
      refs,
      (ref, rowSignal) => {
        const row = el('div', '', 'api-row');
        row.dataset.item = 'reference';
        row.append(
          el('code', `${ref.from} → ${ref.to}`, 'api-code'),
          source(which, ref.location, rowSignal),
        );
        for (const path of [ref.from, ref.to]) {
          const target = report?.[which].coordinates.find((item) => item.path === path);
          if (target) row.append(coordinateLink(which, target, '查看定義', rowSignal));
        }
        return row;
      },
      '沒有直接引用；內建 scalar 沒有 SDL 定義。',
      signal,
    );
  }
  function showChange(change: SdlChange) {
    if (!report) return;
    detailEvents.abort();
    detailEvents = new AbortController();
    const signal = detailEvents.signal,
      host = get('change-detail');
    const meta = el('p', '', 'api-row-meta');
    meta.append(el('span', categories[change.category], 'api-tag'));
    host.replaceChildren(
      meta,
      el('h4', change.code, 'api-detail-title'),
      el('p', change.reason, 'api-row-text'),
    );
    host.dataset.mapping = change.mapping;
    host.dataset.category = change.category;
    host.append(
      el(
        'p',
        change.mapping === 'exact'
          ? `對應位置：${change.path}`
          : change.mapping === 'candidates'
            ? `無法確定位置：有 ${change.candidateCount} 個可能的位置，最多列出 20 個，不是確定的變更目標。`
            : '沒有對應的位置；不從原因說明推測型別或欄位。',
        'api-row-text',
      ),
    );
    if (change.mapping === 'exact' && change.path) {
      for (const which of ['before', 'after'] as const)
        for (const target of report[which].coordinates.filter(
          (item) => item.path === change.path,
        )) {
          host.append(
            coordinateLink(which, target, '對應位置', signal),
            source(which, target.location, signal),
          );
        }
    } else if (change.mapping === 'candidates') {
      host.append(el('p', '以下只是可能的位置，不代表變更確定發生在這裡。', 'api-row-text'));
      for (const path of change.candidatePaths) {
        const row = el('div', '', 'api-use');
        row.dataset.item = 'candidate';
        row.append(el('code', path, 'api-code'));
        for (const which of ['before', 'after'] as const)
          for (const target of report[which].coordinates.filter((item) => item.path === path))
            row.append(coordinateLink(which, target, '可能位置', signal));
        host.append(row);
      }
    }
    if (change.category === 'unknown')
      host.append(
        el(
          'p',
          '影響無法判斷，請人工確認；自訂 directive 即使兩份相同也不能視為安全。',
          'api-row-text',
        ),
      );
  }
  let listEvents = new AbortController(),
    navigationEvents = new AbortController();
  function renderChanges() {
    listEvents.abort();
    listEvents = new AbortController();
    if (!report) return;
    const filter = get<HTMLSelectElement>('category').value;
    const changes = report.changes.filter(
      (change) => filter === 'all' || change.category === filter,
    );
    paged(
      get('changes'),
      changes,
      (change, signal) => {
        const button = el('button', '', 'api-row api-row--button');
        button.type = 'button';
        button.dataset.item = 'change';
        button.dataset.code = change.code;
        button.dataset.category = change.category;
        const meta = el('span', '', 'api-row-meta');
        meta.append(
          el('span', categories[change.category], 'api-tag'),
          el('span', change.code, 'api-code'),
        );
        button.append(
          meta,
          el(
            'code',
            change.path ??
              (change.mapping === 'candidates'
                ? `${change.candidateCount} 個可能的位置`
                : '沒有對應的位置'),
            'api-code api-row-main',
          ),
        );
        button.addEventListener(
          'click',
          () => {
            for (const node of get('changes').querySelectorAll('button[data-item=change]'))
              node.setAttribute('aria-pressed', String(node === button));
            showChange(change);
          },
          { signal },
        );
        return button;
      },
      report.status === 'invalid' || report.status === 'limit'
        ? '沒有比較結果，不能當成沒有變更。'
        : report.changes.length
          ? '這個分類沒有變更。'
          : '沒有找到變更；這不代表執行時一定安全。',
      listEvents.signal,
    );
    get('change-detail').replaceChildren(
      el(
        'p',
        report.status === 'invalid' || report.status === 'limit'
          ? '沒有變更清單，請看上方的文件檢查。'
          : '選一筆變更，查看原因和位置。',
        'api-empty',
      ),
    );
    detailEvents.abort();
    detailEvents = new AbortController();
    if (changes[0]) {
      showChange(changes[0]);
      get('changes')
        .querySelector('button[data-item=change]')
        ?.setAttribute('aria-pressed', 'true');
    }
  }
  function refreshTypes() {
    const select = get<HTMLSelectElement>('type-filter');
    select.replaceChildren();
    const all = el('option', '全部型別');
    all.value = 'all';
    select.append(all);
    for (const type of [
      ...new Set(
        report?.[side()].coordinates.flatMap((coordinate) =>
          coordinate.type ? [coordinate.type] : [],
        ) ?? [],
      ),
    ].sort()) {
      const option = el('option', type);
      option.value = type;
      select.append(option);
    }
  }
  function renderCoordinates() {
    navigationEvents.abort();
    navigationEvents = new AbortController();
    if (!report) return;
    const which = side(),
      type = get<HTMLSelectElement>('type-filter').value,
      search = get<HTMLInputElement>('coordinate-search').value.toLowerCase();
    const coordinates = report[which].coordinates.filter(
      (item) => (type === 'all' || item.type === type) && item.path.toLowerCase().includes(search),
    );
    paged(
      get('coordinates'),
      coordinates,
      (coordinate, signal) => {
        const button = el('button', '', 'api-row api-row--button');
        button.type = 'button';
        button.dataset.item = 'coordinate';
        button.dataset.path = coordinate.path;
        button.append(
          el('code', coordinate.path, 'api-code api-row-main'),
          el(
            'span',
            `${kinds[coordinate.kind]} · ${coordinate.location ? `第 ${coordinate.location.line} 行` : '沒有來源位置'}`,
            'api-row-meta',
          ),
        );
        button.addEventListener('click', () => showCoordinate(which, coordinate), { signal });
        return button;
      },
      '這個版本沒有符合的型別或欄位。',
      navigationEvents.signal,
    );
  }
  function render() {
    if (!report) return;
    const current = report;
    get('report-state').textContent = statuses[current.status];
    get('report-state').dataset.state = current.status;
    const summary = get('summary');
    summary.className =
      current.status === 'complete' ? 'ui-notice' : 'ui-notice ui-notice--warning';
    summary.textContent =
      current.status === 'invalid'
        ? '至少一份 SDL 有錯誤，或 extension 無法解析，所以沒有比較結果。不能視為沒有變更或安全。'
        : current.status === 'limit'
          ? '超過處理上限，沒有比較結果。沒有列出變更不代表沒有變更。'
          : current.status === 'unknown'
            ? '結果不完整：有無法判斷的影響，或變更無法對應到確切位置。「無法判斷」計數為 0 時也可能如此。'
            : current.changes.length
              ? '支援的項目都比較過了。這不代表 client 查詢一定不受影響。'
              : '沒有找到變更。這不代表 resolver、directive、資料或 client 查詢不受影響。';
    for (const category of Object.keys(categories) as SdlCategory[]) {
      const stat = el('p', '', 'ui-readout-stat');
      stat.dataset.item = 'count';
      stat.dataset.category = category;
      stat.append(
        el('strong', String(current.counts[category]), 'ui-readout-value'),
        el('span', categories[category], 'ui-readout-unit'),
      );
      get('counts').append(stat);
    }
    const issues = get('issues');
    for (const which of ['before', 'after'] as const) {
      const container = el('section', '', 'api-side');
      container.append(
        el('h4', `${sides[which]}：${sideStatuses[current[which].status]}`, 'api-side-title'),
      );
      const list = el('div');
      container.append(list);
      paged(
        list,
        [...current[which].errors, ...current[which].warnings],
        (issue, signal) => {
          const row = el('div', '', 'api-row');
          row.dataset.item = 'issue';
          row.dataset.code = issue.code;
          const meta = el('p', '', 'api-row-meta');
          meta.append(el('code', issue.code, 'api-code'));
          row.append(
            meta,
            el('p', issue.message, 'api-row-text'),
            source(which, issue.location, signal),
          );
          return row;
        },
        '沒有錯誤或警告。',
        resultEvents.signal,
      );
      issues.append(container);
    }
    get('output').hidden = false;
    renderChanges();
    refreshTypes();
    renderCoordinates();
    get('selection-status').textContent = '選一個型別或欄位，查看定義和直接引用。';
    get('status').textContent =
      current.status === 'complete'
        ? `比較完成，找到 ${current.changes.length} 筆變更。`
        : `比較結束：${statuses[current.status]}。`;
    get('output-title').focus();
  }
  for (const input of [before, after])
    input.addEventListener(
      'input',
      () => {
        reset();
        listEvents.abort();
        navigationEvents.abort();
        get('demo-note').hidden = true;
      },
      { signal: events.signal },
    );
  for (const [id, demo] of [
    ['demo', sdlDemos.review],
    ['demo-variance', sdlDemos.variance],
    ['demo-defaults', sdlDemos.defaults],
    ['demo-unknown', sdlDemos.unknown],
    ['demo-ambiguous', sdlDemos.ambiguous],
    ['demo-invalid', sdlDemos.invalid],
  ] as const)
    get(id).addEventListener(
      'click',
      () => {
        reset();
        listEvents.abort();
        navigationEvents.abort();
        before.value = demo.before;
        after.value = demo.after;
        get('demo-note').textContent = demo.note;
        get('demo-note').hidden = false;
        get('status').textContent = '已載入範例，按「比較 Schema」查看結果。';
      },
      { signal: events.signal },
    );
  get('run').addEventListener(
    'click',
    () => {
      reset();
      listEvents.abort();
      navigationEvents.abort();
      const token = revision;
      get('status').textContent = '正在載入比較功能…';
      void import('@sid-tools/core/sdl')
        .then((core) => {
          if (token !== revision) return;
          report = core.compareSdl(before.value, after.value);
          serializer = core.exportSdlComparison;
          render();
        })
        .catch(() => {
          if (token !== revision) return;
          reset();
          get('error').textContent = '無法完成比較。請重新整理頁面再試。';
          get('error').hidden = false;
          get('status').textContent = '比較沒有完成，請看錯誤訊息。';
        });
    },
    { signal: events.signal },
  );
  get('category').addEventListener('change', renderChanges, { signal: events.signal });
  get('side').addEventListener(
    'change',
    () => {
      refreshTypes();
      renderCoordinates();
      coordinateEvents.abort();
      get('coordinate-detail').replaceChildren();
      get('selection-status').textContent = '已切換版本，請選擇型別或欄位。';
    },
    { signal: events.signal },
  );
  for (const [id, event] of [
    ['type-filter', 'change'],
    ['coordinate-search', 'input'],
  ] as const)
    get(id).addEventListener(event, renderCoordinates, { signal: events.signal });
  get('export-confirm').addEventListener('change', enableExport, { signal: events.signal });
  get('export').addEventListener(
    'click',
    () => {
      if (!report || !serializer || !get<HTMLInputElement>('export-confirm').checked) return;
      release();
      try {
        const text = serializer(report),
          url = URL.createObjectURL(new Blob([text], { type: 'application/json' })),
          link = el('a');
        const timer = setTimeout(() => {
          URL.revokeObjectURL(url);
          urls.delete(url);
        }, 1000);
        urls.set(url, timer);
        link.href = url;
        link.download = 'sdl-static-comparison.json';
        link.click();
        get('export-status').textContent = '已下載摘要，分享前請檢查名稱。';
      } catch {
        release();
        get('export-status').textContent = '無法建立下載，沒有匯出任何內容。';
      }
    },
    { signal: events.signal },
  );
  get('clear').addEventListener(
    'click',
    () => {
      reset();
      listEvents.abort();
      navigationEvents.abort();
      before.value = '';
      after.value = '';
      get('demo-note').hidden = true;
      get('status').textContent = '已清除兩份 Schema 和結果。';
      before.focus();
    },
    { signal: events.signal },
  );
  return () => {
    events.abort();
    reset();
    resultEvents.abort();
    detailEvents.abort();
    coordinateEvents.abort();
    listEvents.abort();
    navigationEvents.abort();
    before.value = '';
    after.value = '';
  };
}
