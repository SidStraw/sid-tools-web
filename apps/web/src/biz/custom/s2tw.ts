import html from './s2tw.html?raw';
import { toCornerQuotes, type Replacement } from '@sid-tools/biz/utility';
import { copyText, debounce, Disposer, el, escapeHtml, showError } from './lib/ui';

export { html };

type Engine = typeof import('./lib/s2tw-engine');

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const input = el<HTMLTextAreaElement>(root, '#s2tw-input');
  const mode = el<HTMLSelectElement>(root, '#s2tw-mode');
  const shop = el<HTMLInputElement>(root, '#s2tw-shop');
  const tai = el<HTMLInputElement>(root, '#s2tw-tai');
  const quotes = el<HTMLInputElement>(root, '#s2tw-quotes');
  const output = el<HTMLTextAreaElement>(root, '#s2tw-output');
  const list = el(root, '#s2tw-list');
  const status = el(root, '#s2tw-status');
  const error = el(root, '#s2tw-error');
  const skip = new Set<string>();
  let engine: Engine | undefined;
  let disposed = false;

  const renderList = (replacements: readonly Replacement[]) => {
    list.innerHTML = replacements
      .map(
        (r, i) =>
          `<li><span><label class="biz-check"><input type="checkbox" data-from="${escapeHtml(r.from)}"${skip.has(r.from) ? '' : ' checked'} id="s2tw-r${i}"> ${escapeHtml(r.from)} → ${escapeHtml(r.to)}</label></span>${r.review ? '<span class="bc-tag" data-tone="warn">請確認</span>' : ''}<span class="bc-tag">${r.count} 次</span></li>`,
      )
      .join('');
  };

  const render = () => {
    if (!engine) return;
    const result = engine.convert(input.value, {
      vocabulary: mode.value === 'vocabulary',
      shopTerms: shop.checked,
      plainTai: tai.checked,
      skip,
    });
    output.value = quotes.checked ? toCornerQuotes(result.text) : result.text;
    const applied = result.replacements.filter((r) => !skip.has(r.from));
    el(root, '#s2tw-count').textContent = `${applied.length} 個`;
    el(root, '#s2tw-review').textContent =
      `${result.replacements.filter((r) => r.review).length} 個`;
    renderList(result.replacements);
    shop.disabled = mode.value !== 'vocabulary';
  };
  const schedule = debounce(render, 200);
  d.add(schedule.cancel);
  d.on(el(root, '#s2tw-form'), 'input', schedule);
  d.on(el(root, '#s2tw-form'), 'submit', (e) => e.preventDefault());
  d.on(list, 'change', (e) => {
    const box = e.target as HTMLInputElement;
    const from = box.dataset.from;
    if (!from) return;
    if (box.checked) skip.delete(from);
    else skip.add(from);
    render();
    root.querySelector<HTMLInputElement>(`#${box.id}`)?.focus();
  });
  d.on(el(root, '#s2tw-copy'), 'click', () => void copyText(output.value, status));
  d.add(() => (disposed = true));
  import('./lib/s2tw-engine')
    .then((loaded) => {
      if (disposed) return;
      engine = loaded;
      status.textContent = '';
      render();
    })
    .catch(() => {
      status.textContent = '';
      showError(error, '字典載入失敗，請檢查網路後重新整理頁面。');
    });
  return d.dispose;
}
