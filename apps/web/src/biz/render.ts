import { bizCatalog, bizGroups, type BizGroup, type CatalogEntry } from '@sid-tools/biz/catalog';
import type { AiToolSpec } from '@sid-tools/biz/ai';
import {
  defaultValues,
  InputError,
  type FieldSpec,
  type ResultTable,
  type ToolResult,
  type ToolSpec,
  type Values,
} from '@sid-tools/biz/format';

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

/** Relative link from one biz page to another, so SSG output works under any base. */
export type Href = (path: string) => string;

/** `data` textareas hold pasted rows and use the code font; prose fields do not. */
function field(spec: FieldSpec, data = true) {
  const id = `f-${spec.key}`;
  const hint = spec.hint
    ? `<span id="${id}-hint" class="ui-field-help">${escape(spec.hint)}</span>`
    : '';
  const unit = spec.unit
    ? `<span id="${id}-unit" class="biz-unit">${escape(spec.unit)}</span>`
    : '';
  const ids = [spec.hint && `${id}-hint`, spec.unit && `${id}-unit`].filter(Boolean).join(' ');
  const describedBy = ids ? ` aria-describedby="${ids}"` : '';
  const wide = spec.wide || spec.kind === 'textarea' ? ' ui-field--wide' : '';
  if (spec.kind === 'toggle') {
    return `<div class="ui-field${wide}"><label class="biz-check"><input type="checkbox" id="${id}" name="${spec.key}"${spec.default === 'true' ? ' checked' : ''}${describedBy}> ${escape(spec.label)}</label>${hint}</div>`;
  }
  let control: string;
  if (spec.kind === 'select') {
    control = `<span class="ui-select"><select id="${id}" name="${spec.key}"${describedBy}>${(
      spec.options ?? []
    )
      .map(
        (o) =>
          `<option value="${escape(o.value)}"${o.value === spec.default ? ' selected' : ''}>${escape(o.label)}</option>`,
      )
      .join('')}</select></span>`;
  } else if (spec.kind === 'textarea') {
    control = `<textarea class="ui-textarea${data ? ' ui-textarea--code' : ''}" id="${id}" name="${spec.key}" rows="${spec.rows ?? 6}" spellcheck="false"${spec.placeholder ? ` placeholder="${escape(spec.placeholder)}"` : ''}${describedBy}>${escape(spec.default)}</textarea>`;
  } else {
    const numeric = ['number', 'money', 'percent', 'integer'].includes(spec.kind);
    const type = spec.kind === 'date' ? 'date' : 'text';
    const mode = numeric
      ? ` inputmode="${spec.kind === 'integer' ? 'numeric' : 'decimal'}" autocomplete="off"`
      : '';
    control = `<input class="ui-input" type="${type}" id="${id}" name="${spec.key}" value="${escape(spec.default)}"${mode}${spec.placeholder ? ` placeholder="${escape(spec.placeholder)}"` : ''}${describedBy}>`;
  }
  if (unit) control = `<span class="biz-affix">${control}${unit}</span>`;
  return `<div class="ui-field${wide}"><label class="ui-field-label" for="${id}">${escape(spec.label)}</label>${control}${hint}</div>`;
}

/** Only http(s) links render as anchors; anything else is shown as text. */
function link(l: { text: string; href: string }) {
  return /^https?:\/\//.test(l.href)
    ? `<a href="${escape(l.href)}" target="_blank" rel="noopener noreferrer">${escape(l.text)}</a>`
    : escape(l.text);
}

/** Numbers, money, percentages and counts align right in result tables. */
const numericCell =
  /^[-−+]?(?:NT\$|US\$|\$)?\s?\d[\d,]*(?:\.\d+)?\s?(?:%|倍|元|天|件|筆|人|次|個|張|分|秒|小時|週|月|年|kg|g|cm)?$/;

function table(t: ResultTable, i: number) {
  const numeric = t.headers.map((_, c) => {
    const cells = t.rows.map((r) => r[c]?.trim() ?? '').filter(Boolean);
    return cells.length > 0 && cells.every((cell) => numericCell.test(cell));
  });
  const cls = (c: number) => (numeric[c] ? ' class="is-numeric"' : '');
  const id = `biz-table-${i}`;
  const download = t.csv
    ? `<button type="button" class="ui-button ui-button--ghost ui-button--sm" data-biz-csv="${i}">下載 CSV</button>`
    : '';
  const links = t.links?.length
    ? `<ul class="biz-links">${t.links.map((l) => `<li>${link(l)}</li>`).join('')}</ul>`
    : '';
  return `<section class="biz-block"><div class="biz-block-head"><h3 id="${id}" class="biz-block-title">${escape(t.caption)}</h3>${download}</div><div class="ui-table-scroll" tabindex="0" role="region" aria-labelledby="${id}"><table class="ui-table biz-table" aria-labelledby="${id}"><thead><tr>${t.headers.map((h, c) => `<th scope="col"${cls(c)}>${escape(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((cell, c) => `<td${cls(c)}>${escape(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${links}</section>`;
}

/** Readout conditions for a spec: when its time-sensitive figures were last checked. */
export function resultConditions(spec: Pick<ToolSpec, 'sources'>) {
  const checked = (spec.sources ?? []).map((s) => s.checked).sort();
  return checked.length ? [`資料查核 ${checked.at(-1)!}`] : [];
}

/** Result markup; also used for the SSG default result. */
export function renderResult(result: ToolResult, conditions: readonly string[] = []) {
  const [main, ...rest] = result.metrics;
  const metric = (m: (typeof result.metrics)[number], primary = false) =>
    `<div class="ui-readout-stat biz-metric${primary ? ' biz-metric-main' : ''}"${m.tone ? ` data-tone="${m.tone}"` : ''}><dt>${escape(m.label)}</dt><dd class="ui-readout-value">${escape(m.value)}${m.note ? `<small class="ui-readout-unit">${escape(m.note)}</small>` : ''}</dd></div>`;
  const basis = conditions.length
    ? `<ul class="ui-readout-conditions">${conditions.map((c) => `<li>${escape(c)}</li>`).join('')}</ul>`
    : '';
  const metrics = main
    ? `<div class="ui-readout biz-readout"><dl class="ui-readout-stats">${metric(main, true)}${rest.map((m) => metric(m)).join('')}</dl>${basis}</div>`
    : '';
  const notes = result.notes ?? [];
  const notice = notes.length
    ? `<div class="ui-notice biz-notes">${
        notes.length === 1
          ? `<p>${escape(notes[0]!)}</p>`
          : `<ul>${notes.map((n) => `<li>${escape(n)}</li>`).join('')}</ul>`
      }</div>`
    : '';
  const tables = (result.tables ?? []).map(table).join('');
  const code = (result.code ?? [])
    .map(
      (c, i) =>
        `<section class="biz-block biz-code"><div class="biz-block-head"><h3 class="biz-block-title">${escape(c.label)}</h3><div class="ui-panel-actions"><button type="button" class="ui-button ui-button--ghost ui-button--sm" data-biz-copy-code="${i}">複製</button>${c.filename ? `<button type="button" class="ui-button ui-button--ghost ui-button--sm" data-biz-download="${i}">下載</button>` : ''}</div></div><pre class="biz-pre" tabindex="0">${escape(c.text)}</pre></section>`,
    )
    .join('');
  return metrics + notice + tables + code;
}

/** Plain-text version of a result for the clipboard. */
export function resultText(title: string, result: ToolResult) {
  const lines = [title, ...result.metrics.map((m) => `${m.label}：${m.value}`)];
  for (const n of result.notes ?? []) lines.push(`・${n}`);
  for (const t of result.tables ?? []) {
    lines.push('', t.caption, t.headers.join('\t'), ...t.rows.map((r) => r.join('\t')));
  }
  for (const c of result.code ?? []) lines.push('', c.label, c.text);
  return lines.join('\n');
}

/** Runs a spec, turning InputError into a message; other errors propagate. */
export function evaluate(spec: ToolSpec, values: Values) {
  try {
    return { result: spec.compute(values) };
  } catch (error) {
    if (error instanceof InputError) return { error: error.message };
    throw error;
  }
}

/** Page header: breadcrumb eyebrow, tool name and one-line summary. */
function header(entry: CatalogEntry, href: Href) {
  return `<header class="ui-page-header"><nav class="ui-eyebrow biz-crumbs" aria-label="路徑"><a data-tool-link href="${href('biz/')}">商業工具</a><span aria-hidden="true">/</span><a data-tool-link href="${href(`biz/${entry.group}/`)}">${bizGroups[entry.group]}</a></nav><h1>${escape(entry.title)}</h1><p class="ui-page-lede">${escape(entry.summary)}</p></header>`;
}

/** The shared "支援範圍與限制" disclosure (docs/tool-page-copy.md). */
function limitsDisclosure(body: string) {
  return body
    ? `<details class="ui-disclosure" id="biz-limits"><summary><h3 class="ui-disclosure-title">支援範圍與限制</h3></summary><div class="ui-disclosure-body">${body}</div></details>`
    : '';
}

const list = (items: readonly string[] | undefined) =>
  items?.length ? `<ul>${items.map((l) => `<li>${escape(l)}</li>`).join('')}</ul>` : '';

const inputHeader = (actions = '') =>
  `<div class="ui-panel-header"><h2 id="biz-input-title" class="ui-panel-title">輸入資料</h2>${actions}</div>`;

export function renderTool(entry: CatalogEntry, spec: ToolSpec, href: Href) {
  const initial = evaluate(spec, defaultValues(spec.fields));
  const sources = spec.sources?.length
    ? `<p>資料來源：${spec.sources.map((s) => `<a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${escape(s.label)}</a>（${escape(s.checked)} 查核）`).join('、')}</p>`
    : '';
  const workspace = `<section id="workspace" class="ui-panel" aria-labelledby="biz-input-title">${inputHeader('<button type="button" id="biz-reset" class="ui-button ui-button--ghost ui-button--sm">恢復預設值</button>')}<form class="ui-field-grid" id="biz-form" novalidate>${spec.fields.map((f) => field(f)).join('')}</form>${limitsDisclosure(list(spec.limits) + sources)}</section>`;
  const output = `<section id="output" class="ui-panel biz-output" aria-labelledby="biz-result-title"><div class="ui-panel-header"><h2 id="biz-result-title" class="ui-panel-title">結果</h2><div class="ui-panel-actions"><p id="biz-status" class="ui-status" role="status" aria-live="polite"></p><button type="button" id="biz-copy" class="ui-button ui-button--ghost ui-button--sm">複製結果</button></div></div><p id="biz-error" class="ui-notice ui-notice--danger" role="alert"${initial.error ? '' : ' hidden'}>${escape(initial.error ?? '')}</p><div id="biz-result">${initial.result ? renderResult(initial.result, resultConditions(spec)) : ''}</div></section>`;
  return `<main class="tool-page" data-biz-tool="${entry.id}">${header(entry, href)}<div class="biz-layout">${workspace}${output}</div></main>`;
}

const providerOptions = [
  ['openai', 'OpenAI'],
  ['compatible', 'OpenAI 相容 API'],
  ['anthropic', 'Anthropic Claude'],
  ['gemini', 'Google Gemini'],
] as const;

/** Page for a tool that generates text with the user's own API key. */
export function renderAiTool(entry: CatalogEntry, spec: AiToolSpec, href: Href) {
  const settings = `<details class="ui-panel biz-settings" id="ai-settings"><summary><h2 class="ui-panel-title">AI 設定</h2><span id="ai-summary" class="biz-settings-state">尚未設定金鑰</span></summary><div class="biz-settings-body"><p class="ui-notice">金鑰只存在你的瀏覽器，直接送到你選的服務，不經過本站。費用由你的服務帳號支付。</p><form class="ui-field-grid" id="ai-settings-form" novalidate><div class="ui-field"><label class="ui-field-label" for="ai-provider">服務</label><span class="ui-select"><select id="ai-provider" name="provider">${providerOptions.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></span></div><div class="ui-field"><label class="ui-field-label" for="ai-key">API 金鑰</label><input class="ui-input ui-input--code" type="password" id="ai-key" name="apiKey" autocomplete="off" spellcheck="false"></div><div class="ui-field ui-field--wide" id="ai-base-field" hidden><label class="ui-field-label" for="ai-base">API 網址</label><input class="ui-input ui-input--code" type="url" id="ai-base" name="baseUrl" placeholder="http://localhost:11434/v1" autocomplete="off" spellcheck="false" aria-describedby="ai-base-help"><span id="ai-base-help" class="ui-field-help">填到 /v1 為止，例如 Ollama、LM Studio 或其他相容服務。</span></div><div class="ui-field ui-field--wide"><label class="ui-field-label" for="ai-model">模型</label><span class="biz-affix"><input class="ui-input ui-input--code" id="ai-model" name="model" list="ai-models" autocomplete="off" spellcheck="false"><button type="button" id="ai-load-models" class="ui-button ui-button--secondary">載入模型清單</button></span><datalist id="ai-models"></datalist></div><fieldset class="ui-field ui-field--wide biz-choices"><legend class="ui-field-label">金鑰保存</legend><div class="biz-choice-list"><label class="biz-check"><input type="radio" name="persist" value="session" checked> 只在這個分頁，關閉就清除</label><label class="biz-check"><input type="radio" name="persist" value="local"> 在這個瀏覽器，下次不用再填</label></div></fieldset></form><div class="ui-actions"><button type="button" id="ai-clear" class="ui-button ui-button--secondary">清除金鑰</button><p id="ai-settings-status" class="ui-status" role="status" aria-live="polite"></p></div></div></details>`;
  const preview = `<details class="ui-disclosure" id="ai-preview"><summary><h3 class="ui-disclosure-title">送出的內容</h3></summary><div class="ui-disclosure-body"><pre id="ai-prompt" class="biz-pre" tabindex="0"></pre></div></details>`;
  const workspace = `<section id="workspace" class="ui-panel" aria-labelledby="biz-input-title">${inputHeader()}<form class="ui-field-grid" id="biz-form" novalidate>${spec.fields.map((f) => field(f, false)).join('')}</form>${preview}${limitsDisclosure(list(spec.limits))}<div class="ui-actions"><button type="button" id="ai-run" class="ui-button ui-button--primary">產生內容</button><button type="button" id="ai-stop" class="ui-button ui-button--secondary" hidden>停止</button><p id="biz-status" class="ui-status" role="status" aria-live="polite">填好資料後，按「產生內容」。</p></div><p id="biz-error" class="ui-notice ui-notice--danger" role="alert" hidden></p></section>`;
  const output = `<section id="output" class="ui-panel" aria-labelledby="biz-result-title" hidden><div class="ui-panel-header"><h2 id="biz-result-title" class="ui-panel-title" tabindex="-1">產生結果</h2><div class="ui-panel-actions"><p id="ai-copy-status" class="ui-status" role="status" aria-live="polite"></p><button type="button" id="biz-copy" class="ui-button ui-button--ghost ui-button--sm" disabled>複製結果</button></div></div><div id="ai-output" class="ai-output" aria-live="polite" aria-busy="false"></div></section>`;
  return `<main class="tool-page" data-biz-tool="${entry.id}" data-ai-tool>${header(entry, href)}${settings}${workspace}${output}</main>`;
}

function card(entry: CatalogEntry, href: Href) {
  return `<li data-biz-text="${escape(`${entry.title} ${entry.label} ${entry.summary}`.toLowerCase())}"><a data-tool-link href="${href(`biz/${entry.id}/`)}"><strong>${escape(entry.title)}</strong><span>${escape(entry.summary)}</span></a></li>`;
}

/** One-line summary for a set of tools: what kind of work they do. */
function lede(tools: readonly CatalogEntry[], subject: string) {
  const ai = tools.filter((t) => t.module === 'ai').length;
  const what =
    ai === tools.length
      ? '用你自己的 AI 金鑰產生文案'
      : ai === 0
        ? '填入數字或貼上資料就能得到結果'
        : '試算數字、整理資料，或用你自己的 AI 金鑰產生文案';
  return `${tools.length} 個${subject}，${what}。`;
}

/** Index of all groups, or a single group's tools. */
export function renderIndex(href: Href, group?: BizGroup) {
  const groups = (Object.keys(bizGroups) as BizGroup[]).filter(
    (g) => (!group || g === group) && bizCatalog.some((t) => t.group === g),
  );
  const listed = group ? bizCatalog.filter((t) => t.group === group) : bizCatalog;
  const sections = groups
    .map((g) => {
      const tools = bizCatalog.filter((t) => t.group === g);
      const heading = group
        ? ''
        : `<h2 id="biz-${g}" class="biz-group-title"><a data-tool-link href="${href(`biz/${g}/`)}">${bizGroups[g]}</a><span class="biz-group-count">${tools.length} 個</span></h2>`;
      return `<section class="biz-group" data-biz-group="${g}"${group ? '' : ` aria-labelledby="biz-${g}"`}>${heading}<ul class="biz-cards">${tools.map((t) => card(t, href)).join('')}</ul></section>`;
    })
    .join('');
  const label = group ? bizGroups[group] : '';
  const title = group ? (label.endsWith('工具') ? label : `${label}工具`) : '商業工具';
  const crumbs = group
    ? `<nav class="ui-eyebrow biz-crumbs" aria-label="路徑"><a data-tool-link href="${href('biz/')}">商業工具</a></nav>`
    : '';
  return `<main class="tool-page biz-index"><header class="ui-page-header">${crumbs}<h1>${title}</h1><p class="ui-page-lede">${lede(listed, group ? '工具' : '電商與營運工具')}</p></header><div class="ui-field biz-search" id="biz-search-wrap" hidden><label class="ui-field-label" for="biz-search">搜尋工具</label><input class="ui-input" id="biz-search" type="search" placeholder="例如：ROAS、手續費、RFM" autocomplete="off"></div><p id="biz-empty" class="ui-notice biz-empty" hidden>找不到符合的工具。換個關鍵字再試一次。</p>${sections}</main>`;
}
