import { ecomToolCount, renderEcomCatalog } from '../ecom-catalog';

export const html = renderEcomCatalog();

export function mount(root: HTMLElement) {
  const filters = root.querySelector<HTMLElement>('#ecom-filters')!;
  const search = root.querySelector<HTMLInputElement>('#ecom-search')!;
  const count = root.querySelector<HTMLElement>('#ecom-count')!;
  const empty = root.querySelector<HTMLElement>('#ecom-empty')!;
  const chips = [...root.querySelectorAll<HTMLButtonElement>('[data-ecom-filter]')];
  const groups = [...root.querySelectorAll<HTMLElement>('[data-ecom-group]')];
  let active = 'all';
  function apply() {
    const query = search.value.trim().toLowerCase();
    let shown = 0;
    for (const group of groups) {
      let visible = 0;
      const inGroup = active === 'all' || group.dataset.ecomGroup === active;
      for (const item of group.querySelectorAll<HTMLElement>('li')) {
        const match = inGroup && (!query || item.dataset.ecomText!.includes(query));
        item.hidden = !match;
        if (match) visible++;
      }
      group.hidden = visible === 0;
      shown += visible;
    }
    count.textContent =
      shown === ecomToolCount
        ? `共 ${ecomToolCount} 個工具`
        : `顯示 ${shown} / ${ecomToolCount} 個工具`;
    empty.hidden = shown > 0;
  }
  const onClick = (event: Event) => {
    const chip = (event.target as Element).closest<HTMLButtonElement>('[data-ecom-filter]');
    if (!chip) return;
    active = chip.dataset.ecomFilter!;
    for (const c of chips) c.setAttribute('aria-pressed', String(c === chip));
    apply();
  };
  filters.hidden = false;
  filters.addEventListener('click', onClick);
  search.addEventListener('input', apply);
  return () => {
    filters.removeEventListener('click', onClick);
    search.removeEventListener('input', apply);
  };
}
