/** One SSG menu, enhanced to a modal drawer only on narrow screens. */
export function setupNavigation() {
  const menu = document.querySelector<HTMLDetailsElement>('#tool-menu')!;
  const toggle = document.querySelector<HTMLElement>('#menu-toggle')!;
  const panel = document.querySelector<HTMLElement>('#tool-menu-panel')!;
  const close = document.querySelector<HTMLButtonElement>('#menu-close')!;
  const content = document.querySelector<HTMLElement>('#site-content')!;
  const brand = document.querySelector<HTMLElement>('.site-header .wordmark')!;
  const skip = document.querySelector<HTMLElement>('.skip-link')!;
  const mobile = matchMedia('(max-width: 1100px)');
  let modal = false;
  let layoutMobile: boolean | undefined;
  let focusInNavigation = false;
  // CSS can hide a focused link before the media change callback runs.
  document.addEventListener('focusin', (event) => {
    if (event.target instanceof Element && event.target !== document.body) {
      focusInNavigation = menu.contains(event.target);
    }
  });
  document.addEventListener('pointerdown', (event) => {
    if (event.target instanceof Node && !menu.contains(event.target)) focusInNavigation = false;
  });
  const focusables = () =>
    [...panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')].filter(
      (el) => el.getClientRects().length > 0,
    );
  function sync() {
    const wasModal = modal;
    modal = mobile.matches && menu.open;
    document.documentElement.classList.toggle('nav-open', modal);
    for (const el of [content, brand, toggle, skip]) el.inert = modal;
    toggle.setAttribute('aria-expanded', String(menu.open));
    if (modal) {
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-labelledby', 'tool-menu-title');
      if (!wasModal) (panel.querySelector<HTMLElement>('[aria-current="page"]') ?? close).focus();
    } else {
      panel.removeAttribute('role');
      panel.removeAttribute('aria-modal');
      panel.removeAttribute('aria-labelledby');
    }
  }
  function dismiss() {
    if (!mobile.matches || !menu.open) return;
    menu.open = false;
    sync();
    toggle.focus({ preventScroll: true });
  }
  toggle.addEventListener('click', (event) => {
    event.preventDefault();
    resize();
    if (modal) dismiss();
    else {
      menu.open = true;
      sync();
    }
  });
  close.addEventListener('click', dismiss);
  document.querySelector('.nav-backdrop')!.addEventListener('click', dismiss);
  menu.addEventListener('toggle', sync);
  document.addEventListener('keydown', (event) => {
    if (!modal) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss();
    }
    if (event.key === 'Tab') {
      const items = focusables(),
        first = items[0]!,
        last = items.at(-1)!;
      if (
        event.shiftKey &&
        (document.activeElement === first || !panel.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || !panel.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  function resize() {
    if (layoutMobile === mobile.matches) return;
    layoutMobile = mobile.matches;
    const focusInMenu = focusInNavigation || menu.contains(document.activeElement);
    menu.open = !mobile.matches;
    sync();
    if (focusInMenu) {
      (mobile.matches ? toggle : panel.querySelector<HTMLElement>('[aria-current="page"]'))?.focus({
        preventScroll: true,
      });
    }
  }
  close.hidden = false;
  document.documentElement.classList.add('navigation-ready');
  resize();
  mobile.addEventListener('change', resize);
  return dismiss;
}
