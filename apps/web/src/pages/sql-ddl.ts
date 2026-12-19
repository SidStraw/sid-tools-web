import html from './sql-ddl.html?raw';
import { sqlDdlDemos } from './sql-ddl-demos';
import {
  renderSqlDdlSvg,
  serializeSqlDdlSvg,
  identifierText,
  tableText,
  relationshipText,
} from './sql-ddl-svg';
import type { SqlDdlReport, SqlLocation, SqlForeignKey } from '@sid-tools/core/sql-ddl';
export { html };
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string';
const strings = (value: unknown) => Array.isArray(value) && value.every(text);
const nullableString = (value: unknown) => value === null || text(value);
function location(value: unknown): value is SqlLocation {
  return (
    object(value) &&
    ['start', 'end', 'line', 'column'].every(
      (key) => typeof value[key] === 'number' && Number.isSafeInteger(value[key]),
    ) &&
    Number(value.start) >= 0 &&
    Number(value.end) >= Number(value.start) &&
    Number(value.line) >= 1 &&
    Number(value.column) >= 1
  );
}
const identifier = (value: unknown) =>
  object(value) &&
  text(value.name) &&
  typeof value.quoted === 'boolean' &&
  location(value.location);
const identifiers = (value: unknown) => Array.isArray(value) && value.every(identifier);
const tableName = (value: unknown) =>
  object(value) &&
  (value.schema === null || identifier(value.schema)) &&
  identifier(value.name) &&
  location(value.location);
function foreignKey(value: unknown) {
  if (
    !object(value) ||
    !text(value.id) ||
    !text(value.sourceTableId) ||
    !(value.name === null || identifier(value.name)) ||
    !identifiers(value.sourceColumns) ||
    !tableName(value.target) ||
    !(value.targetColumns === null || identifiers(value.targetColumns)) ||
    !location(value.location) ||
    typeof value.supported !== 'boolean' ||
    !object(value.options) ||
    !object(value.binding)
  )
    return false;
  const binding = value.binding,
    options = value.options;
  return (
    ['resolved-local', 'local-candidate', 'unresolved', 'invalid'].includes(
      String(binding.status),
    ) &&
    nullableString(binding.targetTableId) &&
    ['candidateTableIds', 'sourceColumnIds', 'targetColumnIds'].every((key) =>
      strings(binding[key]),
    ) &&
    ['explicit', 'target-primary-key', 'unknown'].includes(String(binding.targetColumnsOrigin)) &&
    (binding.targetPrimaryKeyLocation === null || location(binding.targetPrimaryKeyLocation)) &&
    ['match', 'onDelete', 'onUpdate', 'initially'].every((key) => nullableString(options[key])) &&
    (options.deferrable === null || typeof options.deferrable === 'boolean')
  );
}
function reportReply(value: unknown): value is SqlDdlReport {
  if (
    !object(value) ||
    !['complete', 'partial', 'invalid', 'limit'].includes(String(value.status)) ||
    !object(value.limits) ||
    !strings(value.scope) ||
    !Array.isArray(value.tables) ||
    value.tables.length > 100 ||
    !Array.isArray(value.edges) ||
    value.edges.length > 1000 ||
    !value.edges.every(foreignKey) ||
    !Array.isArray(value.statements) ||
    value.statements.length > 500 ||
    !value.statements.every(
      (row) =>
        object(row) &&
        text(row.id) &&
        ['create-table', 'unsupported', 'invalid'].includes(String(row.kind)) &&
        ['complete', 'partial', 'invalid'].includes(String(row.status)) &&
        location(row.location) &&
        nullableString(row.tableId),
    ) ||
    !Array.isArray(value.diagnostics) ||
    !value.diagnostics.every(
      (row) =>
        object(row) &&
        text(row.code) &&
        ['unsupported', 'invalid', 'limit'].includes(String(row.severity)) &&
        location(row.location) &&
        nullableString(row.statementId) &&
        nullableString(row.tableId),
    )
  )
    return false;
  let columns = 0;
  for (const table of value.tables) {
    if (
      !object(table) ||
      !text(table.id) ||
      !text(table.statementId) ||
      !tableName(table.name) ||
      !location(table.location) ||
      !['complete', 'partial', 'invalid'].includes(String(table.status)) ||
      !Array.isArray(table.columns) ||
      table.columns.length > 200 ||
      !Array.isArray(table.foreignKeys) ||
      !table.foreignKeys.every(foreignKey) ||
      !(
        table.primaryKey === null ||
        (object(table.primaryKey) &&
          text(table.primaryKey.id) &&
          (table.primaryKey.name === null || identifier(table.primaryKey.name)) &&
          identifiers(table.primaryKey.columns) &&
          location(table.primaryKey.location))
      )
    )
      return false;
    columns += table.columns.length;
    if (columns > 2000) return false;
    for (const column of table.columns) {
      if (
        !object(column) ||
        !text(column.id) ||
        !identifier(column.name) ||
        !text(column.dataType) ||
        !location(column.typeLocation) ||
        !location(column.location) ||
        typeof column.nullable !== 'boolean' ||
        typeof column.primaryKey !== 'boolean' ||
        !Array.isArray(column.nullabilityConstraints) ||
        !column.nullabilityConstraints.every(
          (item) =>
            object(item) &&
            (item.name === null || identifier(item.name)) &&
            typeof item.nullable === 'boolean' &&
            location(item.location),
        )
      )
        return false;
    }
  }
  return (
    value.status !== 'limit' ||
    (!value.tables.length && !value.edges.length && !value.statements.length)
  );
}
const reportStatus = { complete: '完整', partial: '部分', invalid: '無效', limit: '超過上限' };
const bindingLabels = {
  'resolved-local': '已確認',
  'local-candidate': '候選',
  unresolved: '未解析',
  invalid: '無效',
};
const originLabels = {
  explicit: '明確寫出',
  'target-primary-key': '依目標主鍵推導',
  unknown: '不明',
};
const severityLabels = { unsupported: '不支援', invalid: '無效', limit: '超過上限' };
const statementKinds = { 'create-table': 'CREATE TABLE', unsupported: '不支援', invalid: '無效' };
const idleNote = '只讀 CREATE TABLE；其他陳述式會列為不支援。';
export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const source = get<HTMLTextAreaElement>('source'),
    status = get('status'),
    events = new AbortController();
  let resultEvents = new AbortController(),
    tableEvents = new AbortController(),
    relationEvents = new AbortController(),
    detailEvents = new AbortController();
  let report: SqlDdlReport | undefined,
    svg: SVGSVGElement | undefined,
    worker: Worker | undefined,
    timer: ReturnType<typeof setTimeout> | undefined,
    revision = 0,
    scale = 1;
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
    const allowed =
      !!report && report.status !== 'limit' && get<HTMLInputElement>('export-confirm').checked;
    get<HTMLButtonElement>('export-summary').disabled = !allowed;
    get<HTMLButtonElement>('export-svg').disabled = !allowed || !svg;
  }
  function reset() {
    revision++;
    stop();
    release();
    report = undefined;
    svg = undefined;
    scale = 1;
    for (const controller of [resultEvents, tableEvents, relationEvents, detailEvents])
      controller.abort();
    resultEvents = new AbortController();
    tableEvents = new AbortController();
    relationEvents = new AbortController();
    detailEvents = new AbortController();
    get('output').hidden = true;
    get('error').hidden = true;
    get<HTMLInputElement>('export-confirm').checked = false;
    get<HTMLInputElement>('table-filter').value = '';
    get<HTMLSelectElement>('binding-filter').value = 'all';
    for (const id of [
      'report-state',
      'summary',
      'counts',
      'graph',
      'graph-size',
      'tables',
      'relationships',
      'relation-detail',
      'diagnostics',
      'statements',
      'source-status',
      'export-status',
    ])
      get(id).replaceChildren();
    enabled();
    say('內容已變更，按「繪製關聯圖」重新解析。');
  }
  function go(value: SqlLocation, label: string) {
    if (value.end > source.value.length) return;
    source.focus();
    source.setSelectionRange(value.start, value.end);
    get('source-status').textContent = `已選取${label}：第 ${value.line} 行第 ${value.column} 欄。`;
  }
  function sourceButton(value: SqlLocation | null, label: string, signal: AbortSignal) {
    const button = el(
      'button',
      value ? `${label} · 第 ${value.line} 行` : `${label} · 沒有原始位置`,
      'ddl-source',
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
      host.append(el('p', empty, 'ddl-empty'));
      return;
    }
    let page = 0,
      rowEvents = new AbortController();
    signal.addEventListener('abort', () => rowEvents.abort(), { once: true });
    const rows = el('div', '', 'ddl-rows'),
      nav = el('div', '', 'ddl-pages');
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
  function relationDetail(edge: SqlForeignKey) {
    detailEvents.abort();
    detailEvents = new AbortController();
    const signal = detailEvents.signal,
      host = get('relation-detail'),
      from = report?.tables.find((table) => table.id === edge.sourceTableId);
    host.replaceChildren(
      el('p', bindingLabels[edge.binding.status], 'ddl-binding'),
      el(
        'h4',
        `${from ? tableText(from.name) : '來源不明'} · ${edge.name ? identifierText(edge.name) : '未命名外鍵'}`,
        'ddl-detail-title',
      ),
      el('p', relationshipText(edge), 'ddl-relation-text'),
      el(
        'p',
        edge.binding.status === 'resolved-local'
          ? '目標表和欄位都在這份輸入裡；不保證型別相容或目標唯一。'
          : edge.binding.status === 'local-candidate'
            ? '沒寫 schema，search_path 未知，只是候選。'
            : '找不到可確認的目標，不畫連線。',
        'ddl-detail-text',
      ),
      sourceButton(edge.location, '外鍵定義', signal),
      sourceButton(edge.target.location, '目標表名稱', signal),
      el('h5', '來源欄位（依序）', 'ddl-detail-label'),
    );
    for (const name of edge.sourceColumns)
      host.append(sourceButton(name.location, identifierText(name), signal));
    host.append(
      el('h5', `目標欄位 · ${originLabels[edge.binding.targetColumnsOrigin]}`, 'ddl-detail-label'),
    );
    if (edge.targetColumns)
      for (const name of edge.targetColumns)
        host.append(sourceButton(name.location, identifierText(name), signal));
    else host.append(el('p', '沒有寫目標欄位。', 'ddl-detail-text'));
    if (edge.binding.targetColumnsOrigin === 'target-primary-key') {
      const target = report?.tables.find((table) => table.id === edge.binding.targetTableId);
      host.append(
        el(
          'p',
          `依目標主鍵推導：${edge.binding.targetColumnIds.map((id) => target?.columns.find((column) => column.id === id)?.name.name ?? '不明').join(', ')}`,
          'ddl-detail-text',
        ),
        sourceButton(edge.binding.targetPrimaryKeyLocation, '目標主鍵', signal),
      );
    }
    host.append(
      el(
        'p',
        `候選表 ${edge.binding.candidateTableIds.length} 張${edge.supported ? '' : ' · 有不支援的外鍵選項'}`,
        'ddl-detail-text',
      ),
      el(
        'p',
        `MATCH ${edge.options.match ?? '未指定'} · ON DELETE ${edge.options.onDelete ?? '未指定'} · ON UPDATE ${edge.options.onUpdate ?? '未指定'} · DEFERRABLE ${edge.options.deferrable ?? '未指定'} · INITIALLY ${edge.options.initially ?? '未指定'}`,
        'ddl-detail-text ddl-mono',
      ),
    );
    host.dataset.binding = edge.binding.status;
    get('source-status').textContent =
      `已選取外鍵（${bindingLabels[edge.binding.status]}）：${relationshipText(edge)}`;
  }
  function relationships() {
    relationEvents.abort();
    relationEvents = new AbortController();
    detailEvents.abort();
    get('relation-detail').replaceChildren(
      el('p', '選擇外鍵或圖中的連線，查看定義。', 'ddl-detail-text'),
    );
    if (!report) return;
    const binding = get<HTMLSelectElement>('binding-filter').value,
      filtered = report.edges.filter(
        (edge) => binding === 'all' || edge.binding.status === binding,
      );
    paged(
      get('relationships'),
      filtered,
      (edge, signal) => {
        const row = el('article', '', 'ddl-row ddl-relationship');
        row.dataset.binding = edge.binding.status;
        const button = el(
          'button',
          `${report!.edges.indexOf(edge) + 1}. ${bindingLabels[edge.binding.status]} · ${edge.name ? identifierText(edge.name) : '外鍵'}`,
          'ddl-source ddl-relationship-button',
        );
        button.type = 'button';
        button.addEventListener('click', () => relationDetail(edge), { signal });
        row.append(button, el('p', relationshipText(edge), 'ddl-relation-text'));
        return row;
      },
      relationEvents.signal,
      '沒有符合的外鍵。名稱相似的欄位不推論為關聯。',
    );
    if (filtered[0]) relationDetail(filtered[0]);
  }
  function tables() {
    tableEvents.abort();
    tableEvents = new AbortController();
    if (!report) return;
    const search = get<HTMLInputElement>('table-filter').value.toLowerCase();
    paged(
      get('tables'),
      report.tables.filter((table) => tableText(table.name).toLowerCase().includes(search)),
      (table, signal) => {
        const box = el('article', '', 'ddl-row ddl-table-doc');
        box.dataset.tableId = table.id;
        box.append(
          el('h4', tableText(table.name), 'ddl-table-name'),
          el(
            'p',
            `${reportStatus[table.status]} · ${table.columns.length} 欄 · ${table.foreignKeys.length} 個外鍵`,
            'ddl-row-meta',
          ),
          sourceButton(table.location, '資料表定義', signal),
        );
        if (table.primaryKey) {
          const key = el('div', '', 'ddl-key');
          key.append(
            el('p', `PK (${table.primaryKey.columns.map(identifierText).join(', ')})`, 'ddl-mono'),
            sourceButton(table.primaryKey.location, '主鍵定義', signal),
          );
          for (const name of table.primaryKey.columns)
            key.append(sourceButton(name.location, `主鍵欄位 ${identifierText(name)}`, signal));
          box.append(key);
        }
        const columns = el('div', '', 'ddl-columns');
        box.append(columns);
        paged(
          columns,
          table.columns,
          (column, columnSignal) => {
            const row = el('div', '', 'ddl-column');
            row.dataset.columnId = column.id;
            const links = el('div', '', 'ddl-column-links');
            links.append(
              sourceButton(column.location, '欄位定義', columnSignal),
              sourceButton(column.typeLocation, '型別定義', columnSignal),
            );
            for (const constraint of column.nullabilityConstraints)
              links.append(
                sourceButton(
                  constraint.location,
                  `${constraint.name ? `${identifierText(constraint.name)} · ` : ''}${constraint.nullable ? 'NULL' : 'NOT NULL'} 宣告`,
                  columnSignal,
                ),
              );
            row.append(
              el('strong', identifierText(column.name)),
              el('code', column.dataType),
              el(
                'span',
                `${column.primaryKey ? 'PK · ' : ''}${table.foreignKeys.some((edge) => edge.sourceColumns.some((name) => name.name === column.name.name)) ? 'FK · ' : ''}${column.nullable ? '可為 NULL' : 'NOT NULL'}`,
                'ddl-column-flags',
              ),
              links,
            );
            return row;
          },
          signal,
          '沒有欄位。',
        );
        return box;
      },
      tableEvents.signal,
      '沒有符合的資料表。',
    );
  }
  function zoom(value: number) {
    if (!svg) return;
    scale = Math.min(2, Math.max(0.25, value));
    const box = svg.viewBox.baseVal;
    svg.setAttribute('width', String(box.width * scale));
    svg.setAttribute('height', String(box.height * scale));
    get('zoom-reset').textContent = `${Math.round(scale * 100)}%`;
  }
  function render() {
    if (!report) return;
    const current = report;
    get('output').hidden = false;
    get('report-state').dataset.state = current.status;
    get('report-state').textContent = `狀態：${reportStatus[current.status]}`;
    const summary = get('summary');
    summary.className = `ui-notice${current.status === 'complete' ? '' : ' ui-notice--warning'}`;
    summary.textContent =
      current.status === 'complete'
        ? current.tables.length
          ? '在支援範圍內讀取完成。這不是資料庫驗證。'
          : '沒有讀到 CREATE TABLE。這不是資料庫 schema 證明。'
        : current.status === 'limit'
          ? '輸入超過上限，沒有產生結果。請縮小輸入後重試。'
          : '結果不完整：不支援的陳述式沒有執行，無法解析的內容之後不再讀取。圖只含已讀取的宣告。';
    for (const [count, unit] of [
      [current.tables.length, '張表'],
      [current.tables.reduce((sum, table) => sum + table.columns.length, 0), '個欄位'],
      [current.edges.length, '個外鍵'],
      [current.diagnostics.length, '則診斷'],
    ] as const) {
      const stat = el('div', '', 'ui-readout-stat');
      stat.append(
        el('span', String(count), 'ui-readout-value'),
        el('span', unit, 'ui-readout-unit'),
      );
      get('counts').append(stat);
    }
    if (current.status !== 'limit') {
      try {
        svg = renderSqlDdlSvg(current, { source: go, relationship: relationDetail });
        get('graph').append(svg);
        get('graph').scrollTop = 0;
        get('graph').scrollLeft = 0;
        get('graph-size').textContent =
          `原始尺寸 ${svg.getAttribute('width')} × ${svg.getAttribute('height')}`;
        zoom(1);
      } catch {
        svg = undefined;
        get('graph').append(
          el('p', '圖太大，無法繪製。仍可查看下方資料表文件或下載摘要。', 'ddl-empty'),
        );
      }
    } else get('graph').append(el('p', '超過上限，沒有可繪製的內容。', 'ddl-empty'));
    tables();
    relationships();
    paged(
      get('diagnostics'),
      current.diagnostics,
      (issue, signal) => {
        const row = el('article', '', 'ddl-row ddl-diagnostic');
        row.dataset.code = issue.code;
        row.dataset.severity = issue.severity;
        row.append(
          el('p', severityLabels[issue.severity], 'ddl-row-meta'),
          el('code', issue.code, 'ddl-row-title'),
          sourceButton(issue.location, '診斷位置', signal),
        );
        return row;
      },
      resultEvents.signal,
      '沒有診斷。',
    );
    paged(
      get('statements'),
      current.statements,
      (statement, signal) => {
        const row = el('article', '', 'ddl-row ddl-statement');
        row.append(
          el(
            'p',
            `陳述式 ${current.statements.indexOf(statement) + 1} · ${statementKinds[statement.kind]} · ${reportStatus[statement.status]}`,
            'ddl-row-title',
          ),
          sourceButton(statement.location, '陳述式範圍', signal),
        );
        return row;
      },
      resultEvents.signal,
      '沒有陳述式。',
    );
    enabled();
    say(
      `畫出 ${current.tables.length} 張表、${current.edges.length} 個外鍵。`,
      current.status === 'complete' ? 'success' : undefined,
    );
    get('output-title').focus();
  }
  function fail(message: string) {
    stop();
    get('error').textContent = message;
    get('error').hidden = false;
    say('無法完成解析。', 'error');
  }
  get('run').addEventListener(
    'click',
    () => {
      reset();
      const id = revision;
      say('解析中…');
      try {
        const active = new Worker(new URL('../sql-ddl.worker.ts', import.meta.url), {
          type: 'module',
        });
        worker = active;
        get<HTMLButtonElement>('cancel').disabled = false;
        timer = setTimeout(() => {
          if (id === revision && worker === active)
            fail('解析超過 20 秒，已停止。請縮小輸入後重試。');
        }, 20000);
        active.onerror = () => {
          if (id === revision && worker === active)
            fail('解析程式載入或執行失敗。請重新整理頁面再試。');
        };
        active.onmessageerror = () => {
          if (id === revision && worker === active) fail('無法讀取解析結果。請再試一次。');
        };
        active.onmessage = (event: MessageEvent<unknown>) => {
          const data = event.data;
          if (id !== revision || worker !== active || !object(data) || data.id !== id) return;
          if (data.kind === 'failure') {
            fail('無法完成解析。請檢查 SQL 後再試。');
            return;
          }
          if (data.kind !== 'report' || !reportReply(data.report)) return;
          stop();
          report = data.report;
          try {
            render();
          } catch {
            reset();
            fail('無法顯示解析結果。請再試一次。');
          }
        };
        active.postMessage({ kind: 'parse', id, source: source.value });
      } catch {
        fail('無法啟動解析。請重新整理頁面再試。');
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
    ['demo', sqlDdlDemos.resolved],
    ['demo-candidate', sqlDdlDemos.candidate],
    ['demo-unsupported', sqlDdlDemos.unsupported],
    ['demo-lexical', sqlDdlDemos.lexical],
    ['demo-invalid', sqlDdlDemos.invalid],
    ['demo-limit', sqlDdlDemos.limit],
    ['demo-hostile', sqlDdlDemos.hostile],
  ] as const)
    get(id).addEventListener(
      'click',
      () => {
        reset();
        source.value = demo.source;
        get('demo-note').textContent = demo.note;
        say('已載入範例，按「繪製關聯圖」查看結果。');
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
      say('貼上 CREATE TABLE，或載入範例。');
      source.focus();
    },
    { signal: events.signal },
  );
  get('table-filter').addEventListener('input', tables, { signal: events.signal });
  get('binding-filter').addEventListener('change', relationships, { signal: events.signal });
  get('export-confirm').addEventListener(
    'change',
    () => {
      release();
      enabled();
    },
    { signal: events.signal },
  );
  get('zoom-out').addEventListener('click', () => zoom(scale - 0.25), { signal: events.signal });
  get('zoom-in').addEventListener('click', () => zoom(scale + 0.25), { signal: events.signal });
  get('zoom-reset').addEventListener('click', () => zoom(1), { signal: events.signal });
  get('fit').addEventListener(
    'click',
    () => {
      if (svg) zoom((get('graph').clientWidth - 24) / svg.viewBox.baseVal.width);
    },
    { signal: events.signal },
  );
  for (const type of ['svg', 'summary'] as const)
    get(`export-${type}`).addEventListener(
      'click',
      () => {
        const current = report,
          currentSvg = svg,
          id = revision;
        if (
          !current ||
          current.status === 'limit' ||
          !get<HTMLInputElement>('export-confirm').checked
        )
          return;
        get('export-status').textContent = '準備下載…';
        const content =
          type === 'svg'
            ? Promise.resolve().then(() => {
                if (!currentSvg) throw new Error('SVG unavailable');
                const clone = currentSvg.cloneNode(true) as SVGSVGElement;
                clone.setAttribute('width', String(currentSvg.viewBox.baseVal.width));
                clone.setAttribute('height', String(currentSvg.viewBox.baseVal.height));
                return serializeSqlDdlSvg(clone);
              })
            : import('@sid-tools/core/sql-ddl').then((core) => core.exportSqlDdlSummary(current));
        void content
          .then((value) => {
            if (
              id !== revision ||
              report !== current ||
              !get<HTMLInputElement>('export-confirm').checked
            )
              return;
            release();
            try {
              const url = URL.createObjectURL(
                new Blob([value], { type: type === 'svg' ? 'image/svg+xml' : 'application/json' }),
              );
              urls.set(
                url,
                setTimeout(() => {
                  URL.revokeObjectURL(url);
                  urls.delete(url);
                }, 1000),
              );
              const link = el('a');
              link.href = url;
              link.download = type === 'svg' ? 'sql-declarations.svg' : 'sql-table-summary.json';
              link.click();
              get('export-status').textContent =
                `已下載${type === 'svg' ? ' SVG' : '摘要'}。名稱仍可能含敏感資訊。`;
            } catch {
              release();
              get('export-status').textContent = '無法建立下載，請再試一次。';
            }
          })
          .catch(() => {
            if (id === revision)
              get('export-status').textContent = '無法建立下載。請重新整理頁面再試。';
          });
      },
      { signal: events.signal },
    );
  return () => {
    events.abort();
    reset();
    resultEvents.abort();
    tableEvents.abort();
    relationEvents.abort();
    detailEvents.abort();
    source.value = '';
  };
}
