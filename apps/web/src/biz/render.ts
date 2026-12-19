import { bizCatalog, bizGroups, type BizGroup, type CatalogEntry } from '@sid-tools/biz/catalog';
import type { AiToolSpec } from '@sid-tools/biz/ai';
import {
  defaultValues,
  InputError,
  type FieldSpec,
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

function field(spec: FieldSpec) {
  const id = `f-${spec.key}`;
  const hint = spec.hint ? `<small id="${id}-hint">${escape(spec.hint)}</small>` : '';
  const describedBy = spec.hint ? ` aria-describedby="${id}-hint"` : '';
  const wide = spec.wide || spec.kind === 'textarea' ? ' biz-field-wide' : '';
  if (spec.kind === 'toggle') {
    return `<div class="biz-field biz-toggle${wide}"><label><input type="checkbox" id="${id}" name="${spec.key}"${spec.default === 'true' ? ' checked' : ''}${describedBy}> ${escape(spec.label)}</label>${hint}</div>`;
  }
  let control: string;
  if (spec.kind === 'select') {
    control = `<select id="${id}" name="${spec.key}"${describedBy}>${(spec.options ?? [])
      .map(
        (o) =>
          `<option value="${escape(o.value)}"${o.value === spec.default ? ' selected' : ''}>${escape(o.label)}</option>`,
      )
      .join('')}</select>`;
  } else if (spec.kind === 'textarea') {
    control = `<textarea id="${id}" name="${spec.key}" rows="${spec.rows ?? 6}" spellcheck="false"${spec.placeholder ? ` placeholder="${escape(spec.placeholder)}"` : ''}${describedBy}>${escape(spec.default)}</textarea>`;
  } else {
    const numeric = ['number', 'money', 'percent', 'integer'].includes(spec.kind);
    const type = spec.kind === 'date' ? 'date' : 'text';
    const mode = numeric
      ? ` inputmode="${spec.kind === 'integer' ? 'numeric' : 'decimal'}" autocomplete="off"`
      : '';
    control = `<input type="${type}" id="${id}" name="${spec.key}" value="${escape(spec.default)}"${mode}${spec.placeholder ? ` placeholder="${escape(spec.placeholder)}"` : ''}${describedBy}>`;
  }
  const unit = spec.unit ? `<span class="biz-unit">${escape(spec.unit)}</span>` : '';
  return `<div class="biz-field${wide}"><label for="${id}">${escape(spec.label)}</label><div class="biz-control">${control}${unit}</div>${hint}</div>`;
}

/** Only http(s) links render as anchors; anything else is shown as text. */
function link(l: { text: string; href: string }) {
  return /^https?:\/\//.test(l.href)
    ? `<a href="${escape(l.href)}" target="_blank" rel="noopener noreferrer">${escape(l.text)}</a>`
    : escape(l.text);
}

/** Result markup; also used for the SSG default result. */
export function renderResult(result: ToolResult) {
  const [main, ...rest] = result.metrics;
  const metric = (m: (typeof result.metrics)[number], primary = false) =>
    `<div class="biz-metric${primary ? ' biz-metric-main' : ''}"${m.tone ? ` data-tone="${m.tone}"` : ''}><dt>${escape(m.label)}</dt><dd>${escape(m.value)}${m.note ? `<small>${escape(m.note)}</small>` : ''}</dd></div>`;
  const metrics = main
    ? `<dl class="biz-metrics">${metric(main, true)}${rest.map((m) => metric(m)).join('')}</dl>`
    : '';
  const notes = result.notes?.length
    ? `<ul class="biz-notes">${result.notes.map((n) => `<li>${escape(n)}</li>`).join('')}</ul>`
    : '';
  const tables = (result.tables ?? [])
    .map(
      (t, i) =>
        `<div class="biz-table-wrap">${t.csv ? `<button type="button" class="text-button biz-table-download" data-biz-csv="${i}">下載 CSV</button>` : ''}<div class="table-scroll"><table class="result-table biz-table"><caption>${escape(t.caption)}</caption><thead><tr>${t.headers.map((h) => `<th scope="col">${escape(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${escape(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${t.links?.length ? `<ul class="biz-links">${t.links.map((l) => `<li>${link(l)}</li>`).join('')}</ul>` : ''}</div>`,
    )
    .join('');
  const code = (result.code ?? [])
    .map(
      (c, i) =>
        `<section class="biz-code"><div class="biz-code-head"><h3>${escape(c.label)}</h3><button type="button" class="text-button" data-biz-copy-code="${i}">複製</button>${c.filename ? `<button type="button" class="text-button" data-biz-download="${i}">下載</button>` : ''}</div><pre>${escape(c.text)}</pre></section>`,
    )
    .join('');
  return metrics + notes + tables + code;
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

export function renderTool(entry: CatalogEntry, spec: ToolSpec, href: Href) {
  const initial = evaluate(spec, defaultValues(spec.fields));
  const limits = spec.limits?.length
    ? `<ul>${spec.limits.map((l) => `<li>${escape(l)}</li>`).join('')}</ul>`
    : '';
  const sources = spec.sources?.length
    ? `<p>資料來源：${spec.sources.map((s) => `<a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${escape(s.label)}</a>（${escape(s.checked)} 查核）`).join('、')}</p>`
    : '';
  const details =
    limits || sources
      ? `<details class="biz-limits"><summary>計算方式與限制</summary>${limits}${sources}</details>`
      : '';
  return `<main class="biz-main" data-biz-tool="${entry.id}"><nav class="biz-crumbs" aria-label="路徑"><a data-tool-link href="${href('biz/')}">商業工具</a><span aria-hidden="true">/</span><a data-tool-link href="${href(`biz/${entry.group}/`)}">${bizGroups[entry.group]}</a></nav><header class="biz-head"><h1>${escape(entry.title)}</h1><p>${escape(entry.summary)}</p></header><div class="biz-layout"><section id="workspace" class="biz-panel" aria-label="輸入"><form class="biz-form" id="biz-form" novalidate>${spec.fields.map(field).join('')}</form><div class="biz-actions"><button type="button" id="biz-reset" class="text-button">恢復預設值</button></div></section><section class="biz-panel biz-output" aria-labelledby="biz-result-title"><div class="biz-output-head"><h2 id="biz-result-title">結果</h2><button type="button" id="biz-copy" class="text-button">複製結果</button><span id="biz-status" class="biz-status" role="status" aria-live="polite"></span></div><p id="biz-error" class="biz-error" role="alert"${initial.error ? '' : ' hidden'}>${escape(initial.error ?? '')}</p><div id="biz-result">${initial.result ? renderResult(initial.result) : ''}</div></section></div>${details}</main>`;
}

const providerOptions = [
  ['openai', 'OpenAI'],
  ['compatible', 'OpenAI 相容 API'],
  ['anthropic', 'Anthropic Claude'],
  ['gemini', 'Google Gemini'],
] as const;

/** Page for a tool that generates text with the user's own API key. */
export function renderAiTool(entry: CatalogEntry, spec: AiToolSpec, href: Href) {
  const limits = spec.limits?.length
    ? `<details class="biz-limits"><summary>使用前注意</summary><ul>${spec.limits.map((l) => `<li>${escape(l)}</li>`).join('')}</ul></details>`
    : '';
  const settings = `<details class="biz-panel ai-settings" id="ai-settings"><summary>AI 設定<span id="ai-summary" class="ai-summary">尚未設定金鑰</span></summary><p class="ai-note">金鑰只存在你的瀏覽器，直接送到你選的服務，不經過本站。費用由你的帳號支付。</p><form class="biz-form" id="ai-settings-form" novalidate><div class="biz-field"><label for="ai-provider">服務</label><div class="biz-control"><select id="ai-provider" name="provider">${providerOptions.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div></div><div class="biz-field"><label for="ai-key">API 金鑰</label><div class="biz-control"><input type="password" id="ai-key" name="apiKey" autocomplete="off" spellcheck="false"></div></div><div class="biz-field biz-field-wide" id="ai-base-field" hidden><label for="ai-base">API 網址</label><div class="biz-control"><input type="url" id="ai-base" name="baseUrl" placeholder="http://localhost:11434/v1" autocomplete="off" spellcheck="false"></div><small>填到 /v1 為止，例如 Ollama、LM Studio 或其他相容服務。</small></div><div class="biz-field biz-field-wide"><label for="ai-model">模型</label><div class="biz-control"><input id="ai-model" name="model" list="ai-models" autocomplete="off" spellcheck="false"><button type="button" id="ai-load-models" class="text-button">載入模型清單</button></div><datalist id="ai-models"></datalist></div><fieldset class="biz-field biz-field-wide ai-persist"><legend>金鑰保存</legend><label><input type="radio" name="persist" value="session" checked> 只在這個分頁，關閉就清除</label><label><input type="radio" name="persist" value="local"> 在這個瀏覽器，下次不用再填</label></fieldset></form><div class="biz-actions"><button type="button" id="ai-clear" class="text-button">清除金鑰</button><span id="ai-settings-status" class="biz-status" role="status" aria-live="polite"></span></div></details>`;
  return `<main class="biz-main" data-biz-tool="${entry.id}" data-ai-tool><nav class="biz-crumbs" aria-label="路徑"><a data-tool-link href="${href('biz/')}">商業工具</a><span aria-hidden="true">/</span><a data-tool-link href="${href(`biz/${entry.group}/`)}">${bizGroups[entry.group]}</a></nav><header class="biz-head"><h1>${escape(entry.title)}</h1><p>${escape(entry.summary)}</p></header>${settings}<div class="biz-layout"><section id="workspace" class="biz-panel" aria-label="輸入"><form class="biz-form" id="biz-form" novalidate>${spec.fields.map(field).join('')}</form><details class="ai-preview"><summary>送出的內容</summary><pre id="ai-prompt"></pre></details><div class="biz-actions ai-actions"><button type="button" id="ai-run" class="button primary">產生內容</button><button type="button" id="ai-stop" class="button secondary" hidden>停止</button></div></section><section class="biz-panel biz-output" aria-labelledby="biz-result-title"><div class="biz-output-head"><h2 id="biz-result-title">結果</h2><button type="button" id="biz-copy" class="text-button" disabled>複製結果</button><span id="biz-status" class="biz-status" role="status" aria-live="polite"></span></div><p id="biz-error" class="biz-error" role="alert" hidden></p><div id="ai-output" class="ai-output" aria-live="polite" aria-busy="false"><p class="biz-empty">按「產生內容」後，結果會顯示在這裡。</p></div></section></div>${limits}</main>`;
}

function card(entry: CatalogEntry, href: Href) {
  return `<li data-biz-text="${escape(`${entry.title} ${entry.label} ${entry.summary}`.toLowerCase())}"><a data-tool-link href="${href(`biz/${entry.id}/`)}"><strong>${escape(entry.title)}</strong><span>${escape(entry.summary)}</span></a></li>`;
}

/** Index of all groups, or a single group's tools. */
export function renderIndex(href: Href, group?: BizGroup) {
  const groups = (Object.keys(bizGroups) as BizGroup[]).filter(
    (g) => (!group || g === group) && bizCatalog.some((t) => t.group === g),
  );
  const total = group ? bizCatalog.filter((t) => t.group === group).length : bizCatalog.length;
  const sections = groups
    .map((g) => {
      const tools = bizCatalog.filter((t) => t.group === g);
      const heading = group
        ? ''
        : `<h2 id="biz-${g}"><a data-tool-link href="${href(`biz/${g}/`)}">${bizGroups[g]}</a> <span>${tools.length}</span></h2>`;
      return `<section class="biz-group" data-biz-group="${g}"${group ? '' : ` aria-labelledby="biz-${g}"`}>${heading}<ul class="biz-cards">${tools.map((t) => card(t, href)).join('')}</ul></section>`;
    })
    .join('');
  const title = group ? `${bizGroups[group]}工具` : '商業工具';
  const crumbs = group
    ? `<nav class="biz-crumbs" aria-label="路徑"><a data-tool-link href="${href('biz/')}">商業工具</a></nav>`
    : '';
  return `<main class="biz-main biz-index">${crumbs}<header class="biz-head"><h1>${title}</h1><p>${total} 個工具，填入數字或貼上資料就能算，資料留在你的瀏覽器。</p></header><div class="biz-search" id="biz-search-wrap" hidden><label for="biz-search">搜尋工具</label><input id="biz-search" type="search" placeholder="例如：ROAS、手續費、RFM" autocomplete="off"></div><p id="biz-empty" class="biz-empty" hidden>找不到符合的工具。</p>${sections}</main>`;
}
