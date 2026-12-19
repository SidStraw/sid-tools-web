import html from './git-diff.html?raw';
import { selectionDemo, incompleteDemo } from './git-diff-demos';
import type {
  GitDiffReport,
  GitDiffExport,
  GitDiffDiagnosticCode,
  GitDiffHunk,
} from '@sid-tools/core/git-diff';
export { html };

const diagnosticText: Record<GitDiffDiagnosticCode, string> = {
  'size-limit': '超過 1,000,000 個字元，沒有解析。',
  'line-limit': '超過 20,000 行，沒有解析。',
  'line-length-limit': '有一行超過 20,000 個字元，沒有解析。',
  'unsupported-format': '不支援的 diff 格式或前言；每個檔案要以 diff --git 開頭。',
  'malformed-path': '路徑格式或 Git 引號寫法有誤。',
  'path-mismatch': '標頭裡的路徑前後不一致。',
  'unknown-header': '不支援的標頭。',
  'invalid-metadata': '檔案資訊缺漏、重複、前後不一致或順序錯誤。',
  'binary-unsupported': '二進位內容不支援，這個檔案的結果不完整。',
  'invalid-hunk': 'Hunk 格式、內容或範圍有誤。',
  'hunk-count-mismatch': 'Hunk 宣告的行數和實際行數不同，可能被截斷。',
  'invalid-no-newline': '「No newline at end of file」標記的位置不對。',
  truncated: '內容被截斷或缺少必要的部分。',
  'overlapping-hunks': 'Hunk 範圍重疊或順序錯誤。',
};
const kinds = {
  added: '新增',
  deleted: '刪除',
  modified: '修改',
  renamed: '重新命名',
  unknown: '未知',
} as const;
const LINES_PER_PAGE = 200;

export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const input = get<HTMLTextAreaElement>('patch'),
    output = get('output'),
    result = get('result'),
    status = get('status'),
    error = get('error');
  const preview = get('preview'),
    previewRun = get<HTMLButtonElement>('preview-run'),
    selectionError = get('selection-error');
  const jsonButton = get<HTMLButtonElement>('export'),
    textButton = get<HTMLButtonElement>('export-text');
  const runLabel = get('run').textContent?.trim() ?? '';
  const events = new AbortController();
  let reviewEvents = new AbortController();
  let revision = 0,
    report: GitDiffReport | undefined,
    selectedExport: GitDiffExport | undefined;
  let engine: typeof import('@sid-tools/core/git-diff') | undefined;
  const fileIds = new Set<string>(),
    hunkIds = new Set<string>(),
    urls = new Set<string>();
  function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }
  function setStatus(text: string, tone?: 'error') {
    status.textContent = text;
    if (tone) status.dataset.tone = tone;
    else delete status.dataset.tone;
  }
  function clearPreview() {
    selectedExport = undefined;
    preview.hidden = true;
    get('preview-patch').textContent = '';
    get('preview-json').textContent = '';
    get('preview-scope').textContent = '';
    jsonButton.disabled = true;
    textButton.disabled = true;
    selectionError.hidden = true;
    for (const url of urls) URL.revokeObjectURL(url);
    urls.clear();
  }
  function updateSelection() {
    clearPreview();
    previewRun.disabled = fileIds.size === 0;
    get('selection-status').textContent = fileIds.size
      ? `已勾選 ${fileIds.size} 個檔案、${hunkIds.size} 個 hunk。`
      : '勾選檔案和 hunk 後預覽摘錄。';
  }
  function invalidate() {
    reviewEvents.abort();
    reviewEvents = new AbortController();
    revision++;
    report = undefined;
    fileIds.clear();
    hunkIds.clear();
    result.replaceChildren();
    output.hidden = true;
    error.hidden = true;
    updateSelection();
    setStatus(`輸入已變更，按「${runLabel}」重新檢視。`);
  }
  function sourceButton(line: number) {
    const button = el(
      'button',
      `原始 diff 第 ${line} 行`,
      'ui-button ui-button--ghost ui-button--sm',
    );
    button.type = 'button';
    button.addEventListener(
      'click',
      () => {
        const lines = input.value.split('\n');
        const start = lines.slice(0, line - 1).reduce((n, text) => n + text.length + 1, 0);
        input.focus();
        input.setSelectionRange(
          Math.min(start, input.value.length),
          Math.min(start + (lines[line - 1]?.length ?? 0), input.value.length),
        );
      },
      { signal: reviewEvents.signal },
    );
    return button;
  }
  /** A checkbox inside a 32px label, so the hit area is larger than the box. */
  function checkbox(name: string, disabled: boolean, change: (checked: boolean) => void) {
    const label = el('label', '', 'diff-check'),
      box = el('input');
    box.type = 'checkbox';
    box.disabled = disabled;
    box.setAttribute('aria-label', name);
    box.addEventListener('change', () => change(box.checked), { signal: reviewEvents.signal });
    label.append(box);
    return { label, box };
  }
  function hunkBody(hunk: GitDiffHunk) {
    const wrap = el('div', '', 'diff-hunk-body'),
      scroll = el('div', '', 'ui-table-scroll diff-code-scroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', `diff 第 ${hunk.sourceLine} 行的 hunk 內容`);
    const table = el('table', '', 'ui-table diff-code-table'),
      head = el('thead'),
      header = el('tr');
    for (const text of ['diff 行', '舊行', '新行', '內容（含原始前綴）']) {
      const th = el('th', text);
      th.scope = 'col';
      header.append(th);
    }
    head.append(header);
    const body = el('tbody');
    table.append(head, body);
    scroll.append(table);
    let index = 0;
    const controls = el('div', '', 'diff-code-pagination'),
      previous = el('button', '上一段', 'ui-button ui-button--ghost ui-button--sm'),
      next = el('button', '下一段', 'ui-button ui-button--ghost ui-button--sm'),
      page = el('span');
    previous.type = 'button';
    next.type = 'button';
    page.setAttribute('aria-live', 'polite');
    function renderLines() {
      body.replaceChildren(
        ...hunk.lines.slice(index, index + LINES_PER_PAGE).map((line) => {
          const tr = el('tr', '', `diff-line-${line.kind}`);
          for (const [text, className] of [
            [String(line.sourceLine), 'is-numeric'],
            [line.oldLine === null ? '—' : String(line.oldLine), 'is-numeric'],
            [line.newLine === null ? '—' : String(line.newLine), 'is-numeric'],
            [line.text, 'is-code diff-code-text'],
          ] as const)
            tr.append(el('td', text, className));
          return tr;
        }),
      );
      previous.disabled = index === 0;
      next.disabled = index + LINES_PER_PAGE >= hunk.lines.length;
      page.textContent = `${index + 1}–${Math.min(index + LINES_PER_PAGE, hunk.lines.length)} / ${hunk.lines.length} 行`;
    }
    previous.addEventListener(
      'click',
      () => {
        index -= LINES_PER_PAGE;
        renderLines();
      },
      { signal: reviewEvents.signal },
    );
    next.addEventListener(
      'click',
      () => {
        index += LINES_PER_PAGE;
        renderLines();
      },
      { signal: reviewEvents.signal },
    );
    controls.append(previous, page, next);
    wrap.append(sourceButton(hunk.sourceLine), scroll);
    if (hunk.lines.length > LINES_PER_PAGE) wrap.append(controls);
    renderLines();
    return wrap;
  }
  function readout(data: GitDiffReport) {
    const summary = data.summary;
    const box = el('div', '', 'ui-readout'),
      stats = el('div', '', 'ui-readout-stats');
    for (const [title, count] of [
      ['個檔案', summary.files],
      ['個 hunk', summary.hunks],
      ['新增行', `+${summary.addedLines}`],
      ['刪除行', `−${summary.deletedLines}`],
    ] as const) {
      const stat = el('p', '', 'ui-readout-stat');
      stat.append(
        el('span', String(count), 'ui-readout-value'),
        el('span', title, 'ui-readout-unit'),
      );
      stats.append(stat);
    }
    const conditions = el('ul', '', 'ui-readout-conditions');
    conditions.setAttribute('aria-label', '檢視條件');
    for (const text of [summary.complete ? '已完整解析' : '只含已解析的部分', '預設不勾選'])
      conditions.append(el('li', text));
    box.append(stats, conditions);
    return box;
  }
  function render(data: GitDiffReport) {
    const summary = data.summary;
    result.append(readout(data));
    if (!summary.complete)
      result.append(
        el(
          'p',
          '輸入不完整：統計只包含已解析的部分。不完整的檔案不能匯出，其他完整的檔案仍可勾選。',
          'ui-notice ui-notice--warning',
        ),
      );
    else if (!summary.files)
      result.append(el('p', '沒有檔案變更。請貼上非空白的 Git diff。', 'ui-notice'));
    if (data.diagnostics.length) {
      const diagnostics = el('details', '', 'ui-disclosure diff-diagnostics');
      diagnostics.open = true;
      const title = el('summary');
      title.append(el('h3', `不完整的原因（${data.diagnostics.length}）`, 'ui-disclosure-title'));
      const list = el('ul', '', 'diff-diagnostic-list');
      // Native disclosure keeps all static source-located diagnostics available without echoing input.
      for (const issue of data.diagnostics) {
        const row = el('li', '', 'diff-diagnostic');
        row.dataset.code = issue.code;
        row.append(el('span', diagnosticText[issue.code]), sourceButton(issue.sourceLine));
        list.append(row);
      }
      diagnostics.append(title, list);
      result.append(diagnostics);
    }
    if (!data.files.length) {
      output.hidden = false;
      return;
    }
    const layout = el('div', '', 'diff-review-layout'),
      nav = el('nav', '', 'diff-file-nav'),
      navList = el('ul'),
      files = el('div', '', 'diff-files');
    nav.setAttribute('aria-label', '檔案導覽');
    nav.append(el('h3', '檔案', 'diff-nav-title'), navList);
    for (const [fileIndex, file] of data.files.entries()) {
      const section = el('section', '', 'diff-file');
      section.dataset.fileId = file.id;
      const path =
        file.kind === 'renamed'
          ? `${JSON.stringify(file.oldPath)} → ${JSON.stringify(file.newPath)}`
          : (JSON.stringify(file.newPath ?? file.oldPath) ?? '（無法辨識路徑）');
      const heading = el('h3', path, 'diff-file-path');
      heading.tabIndex = -1;
      heading.setAttribute('translate', 'no');
      const navigate = el('button', '', 'diff-nav-button');
      navigate.type = 'button';
      navigate.append(
        el('span', kinds[file.kind], 'diff-nav-kind'),
        el('span', path, 'diff-nav-path'),
      );
      navigate.addEventListener(
        'click',
        () => {
          heading.scrollIntoView({ block: 'start' });
          heading.focus({ preventScroll: true });
        },
        { signal: reviewEvents.signal },
      );
      const navItem = el('li');
      navItem.append(navigate);
      navList.append(navItem);
      const fileControl = checkbox(`納入檔案 ${path}`, !file.complete, (checked) => {
        if (checked) fileIds.add(file.id);
        else {
          fileIds.delete(file.id);
          for (const hunk of file.hunks) hunkIds.delete(hunk.id);
        }
        for (const control of section.querySelectorAll<HTMLInputElement>('input[data-hunk-id]')) {
          control.disabled = !checked;
          if (!checked) control.checked = false;
        }
        updateSelection();
      });
      fileControl.box.dataset.fileId = file.id;
      const head = el('div', '', 'diff-file-head'),
        title = el('div', '', 'diff-file-title'),
        meta = el('p', '', 'diff-file-meta');
      meta.append(
        el('span', `${kinds[file.kind]}${!file.complete ? ' · 不完整' : ''}`, 'diff-kind'),
        el('span', `${file.hunks.length} 個 hunk · +${file.addedLines}／−${file.deletedLines} 行`),
      );
      title.append(heading, meta);
      head.append(fileControl.label, title, sourceButton(file.sourceLine));
      section.append(head);
      if (!file.complete)
        section.append(
          el(
            'p',
            file.binary
              ? '二進位或不支援的內容，只能檢視，不能匯出。'
              : '這個檔案不完整，修正原始輸入後才能匯出。',
            'diff-file-note',
          ),
        );
      if (!file.hunks.length && file.complete)
        section.append(
          el('p', '只改了名稱或權限：勾選檔案即可納入摘錄，不含原本的權限。', 'diff-file-note'),
        );
      const hunks = el('ul', '', 'diff-hunks');
      for (const [hunkIndex, hunk] of file.hunks.entries()) {
        const item = el('li', '', 'diff-hunk');
        item.dataset.hunkId = hunk.id;
        const hunkControl = checkbox(
          `納入 hunk（diff 第 ${hunk.sourceLine} 行）`,
          true,
          (checked) => {
            if (checked) hunkIds.add(hunk.id);
            else hunkIds.delete(hunk.id);
            updateSelection();
          },
        );
        hunkControl.box.dataset.hunkId = hunk.id;
        const details = el('details', '', 'diff-hunk-details'),
          summaryRow = el('summary');
        summaryRow.append(
          el('span', `第 ${hunk.sourceLine} 行`, 'diff-hunk-line'),
          el(
            'span',
            `舊 ${hunk.oldStart},${hunk.oldCount} → 新 ${hunk.newStart},${hunk.newCount}`,
            'diff-hunk-range',
          ),
          el(
            'span',
            `+${hunk.addedLines}／−${hunk.deletedLines}${hunk.complete ? '' : ' · 不完整'}`,
            'diff-hunk-count',
          ),
        );
        details.append(summaryRow);
        let loaded = false;
        const loadBody = () => {
          if (!loaded && details.open) {
            details.append(hunkBody(hunk));
            loaded = true;
          }
        };
        details.addEventListener('toggle', loadBody, { signal: reviewEvents.signal });
        if (fileIndex === 0 && hunkIndex === 0) {
          details.open = true;
          loadBody();
        }
        item.append(hunkControl.label, details);
        hunks.append(item);
      }
      if (file.hunks.length) section.append(hunks);
      files.append(section);
    }
    if (data.files.length > 1) layout.append(nav);
    layout.append(files);
    result.append(layout);
    output.hidden = false;
  }
  input.addEventListener('input', invalidate, { signal: events.signal });
  for (const [id, sample] of [
    ['demo', selectionDemo],
    ['demo-invalid', incompleteDemo],
  ] as const)
    get(id).addEventListener(
      'click',
      () => {
        invalidate();
        input.value = sample;
        setStatus(`已載入範例，按「${runLabel}」查看結果。`);
      },
      { signal: events.signal },
    );
  get('clear').addEventListener(
    'click',
    () => {
      invalidate();
      input.value = '';
      setStatus('已清除內容、勾選和預覽。');
      input.focus();
    },
    { signal: events.signal },
  );
  get('run').addEventListener(
    'click',
    () => {
      invalidate();
      const token = revision;
      setStatus('處理中…');
      void import('@sid-tools/core/git-diff')
        .then((module) => {
          if (token !== revision) return;
          engine = module;
          const parsed = module.parseGitDiff(input.value);
          report = parsed;
          render(parsed);
          setStatus(
            `列出 ${parsed.summary.files} 個檔案、${parsed.summary.hunks} 個 hunk。${parsed.summary.complete ? '' : '輸入不完整。'}`,
          );
          get('output-title').focus();
        })
        .catch(() => {
          if (token !== revision) return;
          error.textContent = '無法載入檢視工具。請重新整理頁面再試；目前輸入會清除。';
          error.hidden = false;
          setStatus('無法完成檢視。', 'error');
        });
    },
    { signal: events.signal },
  );
  get('deselect').addEventListener(
    'click',
    () => {
      fileIds.clear();
      hunkIds.clear();
      for (const box of result.querySelectorAll<HTMLInputElement>('input[type=checkbox]')) {
        box.checked = false;
        if (box.dataset.hunkId) box.disabled = true;
      }
      updateSelection();
    },
    { signal: events.signal },
  );
  previewRun.addEventListener(
    'click',
    () => {
      clearPreview();
      if (!report || !engine) return;
      try {
        const selection = engine.exportGitDiffSelection(report, {
          fileIds: [...fileIds],
          hunkIds: [...hunkIds],
        });
        if (!selection.files.length) {
          selectionError.textContent =
            '沒有可匯出的內容。內容檔要同時勾選檔案和至少一個 hunk；只改名稱或權限的檔案勾選檔案即可。';
          selectionError.hidden = false;
          return;
        }
        selectedExport = selection;
        get('preview-patch').textContent = selection.patch;
        get('preview-json').textContent = JSON.stringify(selection, null, 2);
        get('preview-scope').textContent =
          `${selection.summary.files} 個檔案、${selection.summary.hunks} 個 hunk，+${selection.summary.addedLines}／−${selection.summary.deletedLines} 行。這是審查摘錄，不能直接套用。${report.summary.complete ? '' : '原始輸入仍不完整，這裡只含勾選的完整檔案。'}`;
        preview.hidden = false;
        jsonButton.disabled = false;
        textButton.disabled = false;
        setStatus('已更新摘錄預覽，確認內容後下載。');
        get('preview-title').focus();
      } catch {
        selectionError.textContent =
          '勾選的內容包含不完整的檔案，無法匯出。請重新檢視後只勾選完整的檔案。';
        selectionError.hidden = false;
      }
    },
    { signal: events.signal },
  );
  for (const [button, json] of [
    [jsonButton, true],
    [textButton, false],
  ] as const)
    button.addEventListener(
      'click',
      () => {
        if (!selectedExport) return;
        for (const previousUrl of urls) URL.revokeObjectURL(previousUrl);
        urls.clear();
        const content = json ? JSON.stringify(selectedExport, null, 2) : selectedExport.patch;
        const url = URL.createObjectURL(
          new Blob([content], { type: json ? 'application/json' : 'text/plain;charset=utf-8' }),
        );
        urls.add(url);
        const link = document.createElement('a');
        link.href = url;
        link.download = json ? 'git-review-selection.json' : 'git-review-extract.txt';
        link.click();
        setStatus(json ? '已下載摘錄 JSON。' : '已下載摘錄 TXT。');
      },
      { signal: events.signal },
    );
  return () => {
    events.abort();
    invalidate();
    input.value = '';
    engine = undefined;
  };
}
