import html from './ean13-barcode.html?raw';
import { ean13Svg, gs1Prefix, parseEan13 } from '@sid-tools/biz/utility';
import { copyText, debounce, Disposer, download, el, showError } from './lib/ui';

export { html };

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const input = el<HTMLInputElement>(root, '#ean-code');
  const scale = el<HTMLSelectElement>(root, '#ean-scale');
  const preview = el(root, '#ean-preview');
  const error = el(root, '#ean-error');
  const status = el(root, '#ean-status');
  const svgButton = el<HTMLButtonElement>(root, '#ean-svg');
  const copyButton = el<HTMLButtonElement>(root, '#ean-copy');
  const metric = el(root, '#ean-main-metric');
  let code = '';
  let svg = '';

  const render = () => {
    status.textContent = '';
    const parsed = parseEan13(input.value);
    if (!parsed.ok) {
      showError(error, parsed.error);
      metric.dataset.tone = 'bad';
      el(root, '#ean-full').textContent = '不正確';
      el(root, '#ean-check').textContent =
        parsed.expected === undefined ? '—' : String(parsed.expected);
      preview.replaceChildren();
      svgButton.disabled = copyButton.disabled = true;
      code = '';
      return;
    }
    showError(error);
    code = parsed.code;
    metric.dataset.tone = 'good';
    const full = el(root, '#ean-full');
    full.textContent = code;
    const note = document.createElement('small');
    note.textContent = parsed.completed ? `已補上檢查碼 ${code[12]}` : '檢查碼正確';
    full.append(note);
    el(root, '#ean-check').textContent = code[12]!;
    el(root, '#ean-prefix').textContent = gs1Prefix(code);
    svg = ean13Svg(code, Number(scale.value));
    preview.innerHTML = svg;
    svgButton.disabled = copyButton.disabled = false;
  };
  const schedule = debounce(render, 100);
  d.add(schedule.cancel);
  d.on(el(root, '#ean-form'), 'input', schedule);
  d.on(el(root, '#ean-form'), 'submit', (e) => e.preventDefault());
  d.on(svgButton, 'click', () => {
    if (!code) return;
    download(`ean13-${code}.svg`, svg, 'image/svg+xml');
    status.textContent = '已下載 SVG';
  });
  d.on(copyButton, 'click', () => void copyText(code, status));
  render();
  return d.dispose;
}
