import { bizCatalog, type BizGroup, type BizModule } from '@sid-tools/biz/catalog';
import { defaultValues, tableCsv, type ToolSpec } from '@sid-tools/biz/format';
import {
  evaluate,
  renderAiTool,
  renderIndex,
  renderResult,
  renderTool,
  resultConditions,
  resultText,
  type Href,
} from './render';

type ToolModule = { html: string; mount: (root: HTMLElement) => () => void };

/** One loader per group module keeps each group's compute code in its own chunk. */
const specModules: Record<
  Exclude<BizModule, 'ai'>,
  () => Promise<{ tools: readonly ToolSpec[] }>
> = {
  finance: () => import('@sid-tools/biz/finance'),
  utility: () => import('@sid-tools/biz/utility'),
  analytics: () => import('@sid-tools/biz/analytics'),
  taiwan: () => import('@sid-tools/biz/taiwan'),
  rules: () => import('@sid-tools/biz/rules'),
};

/** Tools with their own UI: apps/web/src/biz/custom/<id>.ts exports html and mount. */
const customPages = import.meta.glob('./custom/*.ts');

export async function loadSpec(module: Exclude<BizModule, 'ai'>, id: string) {
  const { tools } = await specModules[module]();
  const spec = tools.find((t) => t.id === id);
  if (!spec) throw new Error(`Missing biz tool ${id}`);
  return spec;
}

function mountIndex(root: HTMLElement) {
  const wrap = root.querySelector<HTMLElement>('#biz-search-wrap');
  const input = root.querySelector<HTMLInputElement>('#biz-search');
  const empty = root.querySelector<HTMLElement>('#biz-empty');
  if (!wrap || !input || !empty) return () => {};
  const groups = [...root.querySelectorAll<HTMLElement>('[data-biz-group]')];
  const apply = () => {
    const query = input.value.trim().toLowerCase();
    let shown = 0;
    for (const group of groups) {
      let visible = 0;
      for (const item of group.querySelectorAll<HTMLElement>('li')) {
        const match = !query || (item.dataset.bizText ?? '').includes(query);
        item.hidden = !match;
        if (match) visible++;
      }
      group.hidden = visible === 0;
      shown += visible;
    }
    empty.hidden = shown > 0;
  };
  wrap.hidden = false;
  input.addEventListener('input', apply);
  return () => input.removeEventListener('input', apply);
}

function mountTool(root: HTMLElement, title: string, spec: ToolSpec) {
  const form = root.querySelector<HTMLFormElement>('#biz-form')!;
  const result = root.querySelector<HTMLElement>('#biz-result')!;
  const error = root.querySelector<HTMLElement>('#biz-error')!;
  const status = root.querySelector<HTMLElement>('#biz-status')!;
  const say = (text: string, tone?: 'success' | 'error') => {
    status.textContent = text;
    if (tone) status.dataset.tone = tone;
    else delete status.dataset.tone;
  };
  const conditions = resultConditions(spec);
  let latest = evaluate(spec, defaultValues(spec.fields));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const read = () =>
    Object.fromEntries(
      spec.fields.map((f) => {
        const el = form.elements.namedItem(f.key) as HTMLInputElement | null;
        return [f.key, f.kind === 'toggle' ? String(el?.checked ?? false) : (el?.value ?? '')];
      }),
    );
  const update = () => {
    latest = evaluate(spec, read());
    say('');
    if (latest.error !== undefined) {
      error.textContent = latest.error;
      error.hidden = false;
      result.classList.add('biz-stale');
      return;
    }
    error.hidden = true;
    result.classList.remove('biz-stale');
    result.innerHTML = renderResult(latest.result, conditions);
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(update, 120);
  };
  const reset = () => {
    for (const f of spec.fields) {
      const el = form.elements.namedItem(f.key) as HTMLInputElement | null;
      if (!el) continue;
      if (f.kind === 'toggle') el.checked = f.default === 'true';
      else el.value = f.default;
    }
    update();
  };
  const save = (filename: string, text: string, type: string) => {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const onResultClick = async (event: Event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    const current = latest.result;
    if (!button || !current) return;
    const { bizCsv, bizDownload, bizCopyCode } = button.dataset;
    if (bizCsv !== undefined) {
      const table = current.tables?.[Number(bizCsv)];
      if (table?.csv) save(table.csv, tableCsv(table), 'text/csv;charset=utf-8');
    } else if (bizDownload !== undefined) {
      const block = current.code?.[Number(bizDownload)];
      if (block?.filename) {
        // A BOM lets Excel open UTF-8 CSV correctly; other files are saved as-is.
        const csv = block.filename.endsWith('.csv');
        save(
          block.filename,
          csv ? `\uFEFF${block.text}` : block.text,
          csv ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8',
        );
      }
    } else if (bizCopyCode !== undefined) {
      const block = current.code?.[Number(bizCopyCode)];
      if (!block) return;
      try {
        await navigator.clipboard.writeText(block.text);
        say('已複製', 'success');
      } catch {
        say('無法複製，請手動選取內容。', 'error');
      }
    }
  };
  const onResult = (event: Event) => void onResultClick(event);
  const copy = async () => {
    if (!latest.result) return;
    try {
      await navigator.clipboard.writeText(resultText(title, latest.result));
      say('已複製', 'success');
    } catch {
      say('無法複製，請手動選取結果。', 'error');
    }
  };
  const resetButton = root.querySelector<HTMLButtonElement>('#biz-reset')!;
  const copyButton = root.querySelector<HTMLButtonElement>('#biz-copy')!;
  const onSubmit = (event: Event) => event.preventDefault();
  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('submit', onSubmit);
  resetButton.addEventListener('click', reset);
  copyButton.addEventListener('click', copy);
  result.addEventListener('click', onResult);
  // The SSG markup holds default values; inputs restored by the browser need a recompute.
  update();
  return () => {
    clearTimeout(timer);
    form.removeEventListener('input', schedule);
    form.removeEventListener('change', schedule);
    form.removeEventListener('submit', onSubmit);
    resetButton.removeEventListener('click', reset);
    copyButton.removeEventListener('click', copy);
    result.removeEventListener('click', onResult);
  };
}

export async function loadBizRoute(
  route: { kind: 'biz-index' | 'biz-group' | 'biz-tool'; id: string; group?: BizGroup | undefined },
  base: string,
): Promise<ToolModule> {
  const href: Href = (path) => base + path;
  if (route.kind !== 'biz-tool') {
    return { html: renderIndex(href, route.group), mount: mountIndex };
  }
  const entry = bizCatalog.find((t) => `biz-tool-${t.id}` === route.id)!;
  if (entry.custom) {
    const load = customPages[`./custom/${entry.id}.ts`];
    if (!load) throw new Error(`Missing custom page for ${entry.id}`);
    return (await load()) as ToolModule;
  }
  if (entry.module === 'ai') {
    const [{ tools }, { mountAiTool }] = await Promise.all([
      import('@sid-tools/biz/ai'),
      import('./ai-page'),
    ]);
    const spec = tools.find((t) => t.id === entry.id);
    if (!spec) throw new Error(`Missing AI tool ${entry.id}`);
    return {
      html: renderAiTool(entry, spec, href),
      mount: (root) => mountAiTool(root, entry.title, spec),
    };
  }
  const spec = await loadSpec(entry.module, entry.id);
  return {
    html: renderTool(entry, spec, href),
    mount: (root) => mountTool(root, entry.title, spec),
  };
}
