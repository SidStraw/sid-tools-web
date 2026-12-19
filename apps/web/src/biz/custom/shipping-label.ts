import html from './shipping-label.html?raw';
import { code128Svg } from '@sid-tools/biz/utility';
import { debounce, Disposer, el, escapeHtml, showError } from './lib/ui';

export { html };

interface Order {
  id: string;
  name: string;
  item: string;
  slot: string;
}

/** Parses comma- or tab-separated rows, skipping a header row. */
function parseOrders(text: string): { orders: Order[]; problems: string[] } {
  const orders: Order[] = [];
  const problems: string[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return;
    const cells = line.split(line.includes('\t') ? '\t' : ',').map((c) => c.trim());
    const [id = '', name = '', item = '', slot = ''] = cells;
    if (index === 0 && /單號|訂單/.test(id)) return;
    if (!id) {
      problems.push(`第 ${index + 1} 行沒有單號。`);
      return;
    }
    if (!/^[\x20-\x7e]+$/.test(id)) {
      problems.push(`第 ${index + 1} 行的單號「${id}」有中文或全形字，條碼無法編碼。`);
      return;
    }
    orders.push({ id, name, item, slot });
  });
  return { orders, problems };
}

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const orders = el<HTMLTextAreaElement>(root, '#label-orders');
  const layout = el<HTMLSelectElement>(root, '#label-layout');
  const shop = el<HTMLInputElement>(root, '#label-shop');
  const list = el(root, '#label-list');
  const error = el(root, '#label-error');
  const print = el<HTMLButtonElement>(root, '#label-print');

  const render = () => {
    const parsed = parseOrders(orders.value);
    showError(
      error,
      parsed.problems.length
        ? parsed.problems.slice(0, 3).join(' ')
        : parsed.orders.length
          ? undefined
          : '請貼上至少一筆訂單。',
    );
    list.dataset.layout = layout.value;
    const from = escapeHtml(shop.value.trim());
    list.innerHTML = parsed.orders
      .map(
        (o) =>
          `<article class="bc-label"><div class="bc-label-row"><strong>${escapeHtml(o.name || '（未填收件人）')}</strong>${o.slot ? `<span class="bc-label-slot">${escapeHtml(o.slot)}</span>` : ''}</div><div>${escapeHtml(o.item)}</div>${code128Svg(o.id, 2, 56)}<div class="bc-label-row"><span>${escapeHtml(o.id)}</span><span>${from}</span></div></article>`,
      )
      .join('');
    const count = parsed.orders.length;
    el(root, '#label-count').textContent = `${count} 張`;
    el(root, '#label-pages').textContent =
      `${layout.value === 'a4' ? Math.ceil(count / 10) : count} 頁`;
    print.disabled = count === 0;
  };
  const schedule = debounce(render, 150);
  d.add(schedule.cancel);
  d.on(el(root, '#label-form'), 'input', schedule);
  d.on(el(root, '#label-form'), 'submit', (e) => e.preventDefault());
  d.on(print, 'click', () => window.print());
  render();
  return d.dispose;
}
