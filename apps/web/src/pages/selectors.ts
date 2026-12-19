import html from './selectors.html?raw';
import { selectorDemos } from './selectors-demos';
import type {
  SelectorListAnalysis,
  SelectorContribution,
  SelectorSpan,
  Specificity,
} from '@sid-tools/core/selectors';
import type { StructureReport, MatchingReport, StructureRow, MatchState } from './selectors-html';
export { html };
const tuple = (value: Specificity | null) => (value ? `(${value.join(', ')})` : '未知 · 不排名');
const states: Record<MatchState, string> = {
  matched: '有命中',
  empty: '有效，沒有命中',
  invalid: '無效的 selector',
  'parser-unsupported': '無法解析，不排名',
  'not-evaluated': '動態狀態，未比對',
  'not-matchable': '偽元素或 namespace，不比對',
  'browser-unsupported': '瀏覽器不支援',
  'native-error': '比對失敗，不等於沒有命中',
  'budget-not-evaluated': '超過時間上限，未比對',
};
const contributionLabels: Record<SelectorContribution['rule'], string> = {
  id: 'ID（第一欄 +1）',
  class: 'class（第二欄 +1）',
  attribute: '屬性（第二欄 +1）',
  type: '元素（第三欄 +1）',
  'pseudo-class': '偽類（第二欄 +1）',
  'pseudo-element': '偽元素（第三欄 +1）',
  maximum: '取參數最高值（不代表該分支命中）',
  where: ':where() 為 0（下方列出參數）',
  nth: 'nth 偽類 +1，再加 of 清單最高值',
  branch: '參數分支',
};
export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const htmlInput = get<HTMLTextAreaElement>('html-source'),
    cssInput = get<HTMLTextAreaElement>('css-source'),
    events = new AbortController();
  const runLabel = get('run').textContent?.trim() ?? '';
  let rendering = new AbortController(),
    detailsEvents = new AbortController(),
    treeEvents = new AbortController();
  let revision = 0,
    structure: StructureReport | undefined,
    analysis: SelectorListAnalysis | undefined,
    matches: MatchingReport | undefined,
    selected = 0,
    treePage = 0,
    copyText = '';
  const output = get('output'),
    status = get('status'),
    error = get('error');
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  };
  function setStatus(text: string, tone?: 'error') {
    status.textContent = text;
    if (tone) status.dataset.tone = tone;
    else delete status.dataset.tone;
  }
  function invalidate() {
    revision++;
    rendering.abort();
    rendering = new AbortController();
    detailsEvents.abort();
    detailsEvents = new AbortController();
    treeEvents.abort();
    treeEvents = new AbortController();
    structure = undefined;
    analysis = undefined;
    matches = undefined;
    copyText = '';
    selected = 0;
    treePage = 0;
    output.hidden = true;
    error.hidden = true;
    get('copy-fallback').hidden = true;
    get<HTMLTextAreaElement>('copy-text').value = '';
    get<HTMLSelectElement>('tree-filter').value = 'all';
    for (const id of [
      'selector-cards',
      'diagnostics',
      'structure-list',
      'tree-pages',
      'selector-detail',
      'contributions',
      'node-detail',
      'selection-status',
      'summary',
      'copy-status',
    ])
      get(id).replaceChildren();
    get('diagnostics-panel').toggleAttribute('open', false);
    setStatus(`輸入已變更，按「${runLabel}」重新比較。`);
  }
  function sourceButton(kind: 'html' | 'css', range: SelectorSpan | null, signal: AbortSignal) {
    const button = el(
      'button',
      range
        ? `回到 ${kind.toUpperCase()} 第 ${range.start}–${range.end} 字元`
        : '自動補上的元素（implied），沒有原始位置',
      'ui-button ui-button--ghost ui-button--sm selectors-source',
    );
    button.disabled = !range;
    button.addEventListener(
      'click',
      () => {
        if (!range) return;
        const input = kind === 'html' ? htmlInput : cssInput;
        input.focus();
        input.setSelectionRange(range.start, range.end);
      },
      { signal },
    );
    return button;
  }
  function showNode(row: StructureRow) {
    const host = get('node-detail');
    host.replaceChildren(
      el('h4', `${row.id} · ${row.kind === 'text' ? '文字' : '元素'}`),
      el('pre', row.label, 'selectors-node-label'),
      sourceButton('html', row.span, treeEvents.signal),
    );
    const match = matches?.perElement.get(row.id);
    host.append(
      el(
        'p',
        match
          ? `命中的 selector：${match.branches.map((index) => `S${index + 1}`).join('、')}。其中最高的特異性是 ${tuple(match.highest)}，不代表最後生效的規則。`
          : '沒有比對過的 selector 命中這個元素；不含未比對或被省略的內容。',
        'selectors-meta',
      ),
    );
  }
  function renderTree() {
    if (!structure || !matches) return;
    treeEvents.abort();
    treeEvents = new AbortController();
    get('node-detail').replaceChildren();
    const hit = new Set(matches.branches[selected]?.ids ?? []),
      filtered = get<HTMLSelectElement>('tree-filter').value === 'matched',
      rows = structure.rows.filter((row) => !filtered || hit.has(row.id));
    treePage = Math.min(treePage, Math.max(0, Math.ceil(rows.length / 100) - 1));
    const host = get('structure-list');
    host.replaceChildren();
    for (const row of rows.slice(treePage * 100, (treePage + 1) * 100)) {
      const record = matches.perElement.get(row.id),
        button = el('button', '', 'selectors-row');
      button.dataset.sourceNode = row.id;
      button.dataset.hit = String(hit.has(row.id));
      button.style.setProperty('--row-indent', `${Math.min(row.depth, 12) * 10}px`);
      button.append(
        el('span', hit.has(row.id) ? '命中' : '', 'selectors-hit'),
        el('code', row.label),
        el(
          'span',
          `${row.id}${row.placeholder ? ' · 已省略內容' : ''}${row.implied ? ' · implied' : ''}${record ? ` · ${record.branches.map((i) => `S${i + 1}`).join('/')}` : ''}`,
          'selectors-row-meta',
        ),
      );
      button.addEventListener('click', () => showNode(row), { signal: treeEvents.signal });
      host.append(button);
    }
    if (!rows.length) host.append(el('p', '目前的篩選沒有命中的元素。', 'selectors-meta'));
    const pages = get('tree-pages');
    pages.replaceChildren();
    if (rows.length > 100) {
      const previous = el('button', '上一頁', 'ui-button ui-button--ghost ui-button--sm'),
        next = el('button', '下一頁', 'ui-button ui-button--ghost ui-button--sm');
      previous.disabled = treePage === 0;
      next.disabled = (treePage + 1) * 100 >= rows.length;
      previous.addEventListener(
        'click',
        () => {
          treePage--;
          renderTree();
        },
        { signal: treeEvents.signal },
      );
      next.addEventListener(
        'click',
        () => {
          treePage++;
          renderTree();
        },
        { signal: treeEvents.signal },
      );
      pages.append(
        previous,
        el('span', `${treePage + 1} / ${Math.ceil(rows.length / 100)} 頁，共 ${rows.length} 列`),
        next,
      );
    }
  }
  function selectBranch(index: number) {
    selected = index;
    treePage = 0;
    detailsEvents.abort();
    detailsEvents = new AbortController();
    const branch = matches?.branches[index];
    if (!branch) {
      get('selector-detail').replaceChildren(
        el('p', '沒有可以拆解的 selector；請修正整份清單。', 'selectors-meta'),
      );
      return;
    }
    for (const button of get('selector-cards').querySelectorAll<HTMLButtonElement>('button'))
      button.setAttribute('aria-pressed', String(button.dataset.branch === String(index)));
    get('selection-status').textContent = `選取 S${index + 1} · ${states[branch.state]}`;
    const host = get('selector-detail');
    host.replaceChildren(
      el('h4', `S${index + 1} · ${tuple(branch.analysis.specificity)}`),
      el('pre', branch.analysis.text, 'selectors-node-label'),
      sourceButton('css', branch.analysis.span, detailsEvents.signal),
      el(
        'p',
        `${states[branch.state]}${branch.state === 'matched' ? `：${branch.ids.length} 個元素` : ''}`,
        'selectors-state',
      ),
    );
    if (branch.analysis.reason)
      host.append(el('p', `原因：${branch.analysis.reason}`, 'selectors-meta'));
    for (const warning of branch.warnings)
      host.append(el('p', warning, 'ui-notice ui-notice--warning selectors-warning'));
    if (branch.analysis.dynamicPseudos.length)
      host.append(
        el(
          'p',
          `動態狀態：${branch.analysis.dynamicPseudos.join(', ')}；不模擬互動。`,
          'selectors-meta',
        ),
      );
    const flat: { item: SelectorContribution; depth: number }[] = [],
      stack = branch.analysis.contributions
        .slice()
        .reverse()
        .map((item) => ({ item, depth: 0 }));
    while (stack.length) {
      const current = stack.pop()!;
      flat.push(current);
      for (const item of current.item.children.slice().reverse())
        stack.push({ item, depth: current.depth + 1 });
    }
    const contributions = get('contributions');
    contributions.replaceChildren(el('h4', '特異性來源'));
    let page = 0,
      pageEvents = new AbortController();
    detailsEvents.signal.addEventListener('abort', () => pageEvents.abort(), { once: true });
    const rows = el('div'),
      pages = el('div', '', 'selectors-pages');
    contributions.append(rows, pages);
    const render = () => {
      pageEvents.abort();
      pageEvents = new AbortController();
      rows.replaceChildren();
      pages.replaceChildren();
      for (const { item, depth } of flat.slice(page * 50, (page + 1) * 50)) {
        const row = el('div', '', 'selectors-contribution');
        row.style.setProperty('--row-indent', `${Math.min(depth, 10) * 10}px`);
        row.append(
          el('strong', `${tuple(item.specificity)} · ${contributionLabels[item.rule]}`),
          el('code', cssInput.value.slice(item.span.start, item.span.end)),
          sourceButton('css', item.span, pageEvents.signal),
        );
        rows.append(row);
      }
      if (!flat.length)
        rows.append(el('p', '無法確認這個 selector 的特異性來源。', 'selectors-meta'));
      if (flat.length > 50) {
        const next = el(
          'button',
          page === Math.ceil(flat.length / 50) - 1 ? '回到第一頁' : '下一頁',
          'ui-button ui-button--ghost ui-button--sm',
        );
        next.addEventListener(
          'click',
          () => {
            page = (page + 1) % Math.ceil(flat.length / 50);
            render();
          },
          { signal: pageEvents.signal },
        );
        pages.append(el('span', `${page + 1} / ${Math.ceil(flat.length / 50)} 頁`), next);
      }
    };
    render();
    renderTree();
  }
  function renderDiagnostics() {
    const host = get('diagnostics');
    host.replaceChildren();
    if (!structure?.notices.length) {
      host.append(
        el('p', '沒有偵測到省略或解析錯誤；瀏覽器自動修復結構時不一定會提示。', 'selectors-meta'),
      );
      return;
    }
    const notices = structure.notices;
    let page = 0,
      pageEvents = new AbortController();
    rendering.signal.addEventListener('abort', () => pageEvents.abort(), { once: true });
    const list = el('div'),
      pages = el('div', '', 'selectors-pages');
    host.append(list, pages);
    const render = () => {
      pageEvents.abort();
      pageEvents = new AbortController();
      list.replaceChildren();
      pages.replaceChildren();
      for (const notice of notices.slice(page * 50, (page + 1) * 50)) {
        const row = el('div', '', 'selectors-diagnostic');
        row.dataset.code = notice.code;
        row.append(
          el('code', notice.code),
          el('p', notice.message),
          sourceButton('html', notice.span, pageEvents.signal),
        );
        list.append(row);
      }
      if (notices.length > 50) {
        const prev = el('button', '上一頁', 'ui-button ui-button--ghost ui-button--sm'),
          next = el('button', '下一頁', 'ui-button ui-button--ghost ui-button--sm');
        prev.disabled = page === 0;
        next.disabled = (page + 1) * 50 >= notices.length;
        prev.addEventListener(
          'click',
          () => {
            page--;
            render();
          },
          { signal: pageEvents.signal },
        );
        next.addEventListener(
          'click',
          () => {
            page++;
            render();
          },
          { signal: pageEvents.signal },
        );
        pages.append(
          prev,
          el('span', `${page + 1} / ${Math.ceil(notices.length / 50)} 頁，共 ${notices.length} 則`),
          next,
        );
      }
    };
    render();
  }
  function render(compare: (a: Specificity, b: Specificity) => number) {
    if (!structure || !analysis || !matches) return;
    const known = matches.branches
      .filter((branch) => branch.analysis.specificity !== null)
      .map((branch) => branch.analysis.specificity!)
      .sort((a, b) => compare(b, a));
    const retained = structure.rows.filter((row) => row.kind === 'element').length;
    const partial = structure.notices.length > 0;
    const summaryText = `${structure.elementCount} 個解析元素，保留 ${retained} 個，命中 ${matches.perElement.size} 個，${structure.notices.length} 則省略或解析通知。${partial ? '部分結果，不保證和原始網頁的命中相同。' : '只代表這段片段和初始狀態。'}${matches.slow ? '慢速比對：有 selector 超過時間上限；未比對不等於沒有命中。' : ''}${analysis.status !== 'ok' ? `Selector 清單 ${analysis.status}：${analysis.reason ?? 'unknown'}；不認得的項目不排名。` : ''}`;
    const summary = get('summary'),
      readout = el('div', '', 'ui-readout'),
      stats = el('div', '', 'ui-readout-stats');
    for (const [value, unit] of [
      [structure.elementCount, '個解析元素'],
      [retained, '個保留元素'],
      [matches.perElement.size, '個命中元素'],
      [structure.notices.length, '則通知'],
    ] as const) {
      const stat = el('p', '', 'ui-readout-stat');
      stat.append(
        el('span', String(value), 'ui-readout-value'),
        el('span', unit, 'ui-readout-unit'),
      );
      stats.append(stat);
    }
    const conditions = el('ul', '', 'ui-readout-conditions');
    conditions.setAttribute('aria-label', '比較條件');
    for (const text of ['body 片段', '表單初始狀態', partial ? '部分結果' : '未省略內容'])
      conditions.append(el('li', text));
    readout.append(stats, conditions);
    summary.append(readout);
    if (partial)
      summary.append(
        el(
          'p',
          '部分結果：有內容被省略或修復，命中可能和原始網頁不同。',
          'ui-notice ui-notice--warning',
        ),
      );
    if (matches.slow)
      summary.append(
        el(
          'p',
          '慢速比對：有 selector 超過時間上限，未比對的不等於沒有命中。',
          'ui-notice ui-notice--warning',
        ),
      );
    if (analysis.status !== 'ok')
      summary.append(
        el(
          'p',
          `Selector 清單 ${analysis.status}：${analysis.reason ?? 'unknown'}；不認得的項目不排名。`,
          'ui-notice ui-notice--warning',
        ),
      );
    const cards = get('selector-cards');
    for (const [index, branch] of matches.branches.entries()) {
      const button = el('button', '', 'selectors-card');
      button.dataset.branch = String(index);
      button.dataset.state = branch.state;
      const rank = branch.analysis.specificity
        ? 1 + known.filter((value) => compare(value, branch.analysis.specificity!) > 0).length
        : null;
      button.append(
        el(
          'span',
          `S${index + 1} · ${rank ? `第 ${rank} 高` : '未知 · 不排名'}`,
          'selectors-card-rank',
        ),
        el('strong', tuple(branch.analysis.specificity)),
        el('code', branch.analysis.text),
        el(
          'span',
          `${states[branch.state]}${branch.state === 'matched' ? ` · ${branch.ids.length}` : ''}${branch.warnings.length ? ' · partial' : ''}`,
          'selectors-card-state',
        ),
      );
      button.addEventListener('click', () => selectBranch(index), { signal: rendering.signal });
      cards.append(button);
    }
    renderDiagnostics();
    get('diagnostics-panel').toggleAttribute('open', partial);
    output.hidden = false;
    selectBranch(0);
    renderTree();
    const lines = [
      'Sid Tools / selector static inspection',
      'Text-only isolated body fragment, not rendered HTML or full cascade. Initial form states only. Names/attributes may be sensitive.',
      summaryText,
    ];
    for (const [index, branch] of matches.branches.entries()) {
      lines.push(
        `S${index + 1} ${branch.analysis.text}`,
        `specificity ${tuple(branch.analysis.specificity)} / ${states[branch.state]} / matches ${branch.ids.join(', ') || 'none or not evaluated'}`,
        ...branch.warnings,
      );
      const stack = [...branch.analysis.contributions].reverse();
      while (stack.length) {
        const item = stack.pop()!;
        lines.push(
          `${item.rule} ${tuple(item.specificity)} @${item.span.start}-${item.span.end}: ${cssInput.value.slice(item.span.start, item.span.end)}`,
        );
        stack.push(...item.children.slice().reverse());
      }
    }
    for (const row of structure.rows)
      lines.push(
        `${row.id} ${row.label}${row.placeholder ? ' [placeholder]' : ''}${row.implied ? ' [implied/unlocated]' : ''}${
          matches.perElement.has(row.id)
            ? ` [matched ${matches.perElement
                .get(row.id)!
                .branches.map((i) => `S${i + 1}`)
                .join(
                  ',',
                )}, highest ${tuple(matches.perElement.get(row.id)!.highest)}; not cascade winner]`
            : ''
        }`,
      );
    for (const notice of structure.notices)
      lines.push(
        `${notice.code}: ${notice.message} ${notice.span ? `@${notice.span.start}-${notice.span.end}` : '[unlocated]'}`,
      );
    copyText = lines.join('\n');
    setStatus(`比較 ${matches.branches.length} 個 selector。`);
    get('output-title').focus();
  }
  for (const input of [htmlInput, cssInput])
    input.addEventListener('input', invalidate, { signal: events.signal });
  for (const [id, demo] of [
    ['demo', selectorDemos.logical],
    ['demo-partial', selectorDemos.partial],
    ['demo-repair', selectorDemos.repair],
  ] as const)
    get(id).addEventListener(
      'click',
      () => {
        invalidate();
        htmlInput.value = demo.html;
        cssInput.value = demo.selectors;
        setStatus(`已載入範例，按「${runLabel}」查看結果。`);
      },
      { signal: events.signal },
    );
  get('run').addEventListener(
    'click',
    () => {
      invalidate();
      const token = revision;
      setStatus('處理中…');
      void Promise.all([import('@sid-tools/core/selectors'), import('./selectors-html')])
        .then(([core, adapter]) => {
          if (token !== revision) return;
          analysis = core.analyzeSelectors(cssInput.value);
          if (analysis.status === 'limit')
            throw new Error('Selector 超過整份上限，沒有比較任何項目。');
          structure = adapter.buildSelectorStructure(htmlInput.value);
          matches = adapter.matchSelectorBranches(structure, analysis);
          render(adapter.compareSpecificity);
        })
        .catch((issue) => {
          if (token !== revision) return;
          structure = undefined;
          analysis = undefined;
          matches = undefined;
          output.hidden = true;
          error.textContent =
            issue instanceof Error && /^(HTML|Selector|無法建立)/.test(issue.message)
              ? issue.message
              : '無法完成比較，請檢查輸入後再試一次。';
          error.hidden = false;
          setStatus('請修正輸入後重試。', 'error');
        });
    },
    { signal: events.signal },
  );
  get('tree-filter').addEventListener(
    'change',
    () => {
      treePage = 0;
      renderTree();
    },
    { signal: events.signal },
  );
  get('copy').addEventListener(
    'click',
    () => {
      if (!copyText) return;
      const token = revision,
        text = copyText;
      void (async () => {
        try {
          if (!navigator.clipboard?.writeText) throw new Error('Unavailable');
          await navigator.clipboard.writeText(text);
          if (token === revision) get('copy-status').textContent = '已複製結果。';
        } catch {
          if (token !== revision) return;
          get('copy-fallback').hidden = false;
          const fallback = get<HTMLTextAreaElement>('copy-text');
          fallback.value = text;
          fallback.focus();
          fallback.select();
          get('copy-status').textContent = '瀏覽器不允許自動複製，請從下方欄位手動複製。';
        }
      })();
    },
    { signal: events.signal },
  );
  get('clear').addEventListener(
    'click',
    () => {
      invalidate();
      htmlInput.value = '';
      cssInput.value = '';
      setStatus('已清除內容和結果。');
      htmlInput.focus();
    },
    { signal: events.signal },
  );
  return () => {
    events.abort();
    invalidate();
    rendering.abort();
    detailsEvents.abort();
    treeEvents.abort();
    htmlInput.value = '';
    cssInput.value = '';
  };
}
