/**
 * Document-level behavior for shared components in components.css.
 * Delegated listeners keep working when a route swaps #app-view.
 */
function menuOf(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLDetailsElement>('details.ui-menu') : null;
}
function closeMenu(menu: HTMLDetailsElement, restoreFocus: boolean) {
  menu.open = false;
  if (restoreFocus) menu.querySelector<HTMLElement>(':scope > summary')?.focus();
}
function pickerOf(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLElement>('.ui-filepicker') : null;
}
function renderFiles(picker: HTMLElement) {
  const input = picker.querySelector<HTMLInputElement>('.ui-filepicker-input');
  const list = picker.querySelector<HTMLElement>('[data-file-list]');
  if (!input || !list) return;
  list.replaceChildren(
    ...[...(input.files ?? [])].map((file, index) => {
      const item = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = file.name;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'ui-button ui-button--ghost ui-button--sm';
      remove.textContent = '移除';
      remove.setAttribute('aria-label', `移除 ${file.name}`);
      remove.addEventListener('click', () => {
        const kept = new DataTransfer();
        [...(input.files ?? [])].forEach((f, i) => i !== index && kept.items.add(f));
        input.files = kept.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        input.focus();
      });
      item.append(name, remove);
      return item;
    }),
  );
}

export function setupComponents() {
  // SampleMenu: Escape closes and returns focus; choosing an item or clicking elsewhere closes.
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const menu =
      menuOf(event.target) ?? document.querySelector<HTMLDetailsElement>('.ui-menu[open]');
    if (!menu?.open) return;
    event.preventDefault();
    event.stopPropagation();
    closeMenu(menu, true);
  });
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const item = target?.closest('.ui-menu-item');
    const current = menuOf(target);
    if (item && current) closeMenu(current, true);
    for (const menu of document.querySelectorAll<HTMLDetailsElement>('.ui-menu[open]'))
      if (menu !== current) closeMenu(menu, false);
  });

  // FilePicker: drop files onto the box and list the selection.
  document.addEventListener('dragover', (event) => {
    const picker = pickerOf(event.target);
    if (!picker || picker.querySelector('.ui-filepicker-input:disabled')) return;
    event.preventDefault();
    picker.dataset.dragging = '';
  });
  for (const type of ['dragleave', 'dragend'] as const)
    document.addEventListener(type, (event) => {
      const picker = pickerOf(event.target);
      if (picker && !(event.relatedTarget instanceof Node && picker.contains(event.relatedTarget)))
        delete picker.dataset.dragging;
    });
  document.addEventListener('drop', (event) => {
    const picker = pickerOf(event.target);
    if (!picker) return;
    event.preventDefault();
    delete picker.dataset.dragging;
    const input = picker.querySelector<HTMLInputElement>('.ui-filepicker-input');
    const files = event.dataTransfer?.files;
    if (!input || input.disabled || !files?.length) return;
    const accepted = new DataTransfer();
    for (const file of input.multiple ? [...files] : [...files].slice(0, 1))
      accepted.items.add(file);
    input.files = accepted.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  document.addEventListener('change', (event) => {
    const picker = pickerOf(event.target);
    if (picker && event.target instanceof HTMLInputElement && event.target.type === 'file')
      renderFiles(picker);
  });
}
