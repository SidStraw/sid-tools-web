import html from './og-preview.html?raw';
import {
  checkOg,
  displayWidth,
  ogTags,
  previewHost,
  previewLimits,
  truncateWidth,
  type OgInput,
} from '@sid-tools/biz/utility';
import { copyText, debounce, Disposer, el } from './lib/ui';

export { html };

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const field = (id: string) => el<HTMLInputElement | HTMLTextAreaElement>(root, `#og-${id}`);
  const status = el(root, '#og-status');
  const tags = el<HTMLTextAreaElement>(root, '#og-tags');

  const read = (): OgInput => ({
    title: field('title').value,
    description: field('description').value,
    image: field('image').value,
    url: field('url').value,
    siteName: field('site').value,
  });

  const render = () => {
    status.textContent = '';
    const input = read();
    const title = input.title.trim();
    const desc = input.description.trim();
    const host = previewHost(input.url);
    el(root, '#og-title-count').textContent =
      `寬度 ${displayWidth(title)}（Google 約 ${previewLimits.googleTitle} 會截斷）`;
    el(root, '#og-description-count').textContent =
      `寬度 ${displayWidth(desc)}（Google 約 ${previewLimits.googleDescription} 會截斷）`;
    for (const node of root.querySelectorAll<HTMLElement>('[data-og-title]')) {
      const limit = previewLimits[node.dataset.ogTitle as keyof typeof previewLimits];
      node.textContent = truncateWidth(title || '（沒有標題）', limit);
    }
    for (const node of root.querySelectorAll<HTMLElement>('[data-og-desc]'))
      node.textContent = truncateWidth(desc, 110);
    for (const node of root.querySelectorAll<HTMLElement>('[data-og-gdesc]'))
      node.textContent = truncateWidth(desc, previewLimits.googleDescription);
    for (const node of root.querySelectorAll<HTMLElement>('[data-og-host]'))
      node.textContent = host;
    for (const node of root.querySelectorAll<HTMLElement>('[data-og-site]'))
      node.textContent = [input.siteName.trim(), host].filter(Boolean).join(' · ');
    const hasImage = /^https:\/\//.test(input.image.trim());
    for (const node of root.querySelectorAll<HTMLElement>('[data-og-image]')) {
      node.textContent = hasImage
        ? '分享圖'
        : node.closest('.bc-card-line')
          ? '無圖'
          : '沒有分享圖';
    }
    const issues = checkOg(input);
    el(root, '#og-issues-count').textContent = issues.length ? `${issues.length} 項` : '沒有問題';
    el(root, '#og-issues-metric').dataset.tone = issues.length ? 'warn' : 'good';
    el(root, '#og-issues').replaceChildren(
      ...issues.map((i) => {
        const li = document.createElement('li');
        li.textContent = i.message;
        return li;
      }),
    );
    tags.value = ogTags(input);
  };
  const schedule = debounce(render, 150);
  d.add(schedule.cancel);
  d.on(el(root, '#og-form'), 'input', schedule);
  d.on(el(root, '#og-form'), 'submit', (e) => e.preventDefault());
  d.on(el(root, '#og-copy'), 'click', () => void copyText(tags.value, status));
  render();
  return d.dispose;
}
