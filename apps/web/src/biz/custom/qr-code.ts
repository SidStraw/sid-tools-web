import html from './qr-code.html?raw';
import { canvasBlob, debounce, Disposer, download, el, loadImage, showError } from './lib/ui';
import { contrastRatio, drawQr, makeQr, qrSvg, type Ecc, type QrMatrix } from './lib/qr';

export { html };

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const text = el<HTMLTextAreaElement>(root, '#qr-text');
  const eccSelect = el<HTMLSelectElement>(root, '#qr-ecc');
  const size = el<HTMLSelectElement>(root, '#qr-size');
  const fg = el<HTMLInputElement>(root, '#qr-fg');
  const bg = el<HTMLInputElement>(root, '#qr-bg');
  const logoInput = el<HTMLInputElement>(root, '#qr-logo');
  const logoClear = el<HTMLButtonElement>(root, '#qr-logo-clear');
  const preview = el(root, '#qr-preview');
  const error = el(root, '#qr-error');
  const status = el(root, '#qr-status');
  const pngButton = el<HTMLButtonElement>(root, '#qr-png');
  const svgButton = el<HTMLButtonElement>(root, '#qr-svg');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  preview.replaceChildren(canvas);
  let logo: { image: HTMLImageElement; dataUrl: string } | undefined;
  let current: { qr: QrMatrix; ecc: Ecc } | undefined;

  const style = () => ({ foreground: fg.value, background: bg.value, margin: 4 });

  const render = () => {
    status.textContent = '';
    const value = text.value;
    const ecc: Ecc = logo ? 'H' : (eccSelect.value as Ecc);
    if (!value.trim()) {
      current = undefined;
      showError(error, '請輸入要放進 QR Code 的網址或文字。');
    } else {
      try {
        current = { qr: makeQr(value, ecc), ecc };
        showError(
          error,
          contrastRatio(fg.value, bg.value) < 3
            ? '圖案和底色對比太低，手機可能掃不到。'
            : undefined,
        );
      } catch {
        current = undefined;
        showError(error, '內容太長，放不進 QR Code。請縮短內容或降低容錯等級。');
      }
    }
    pngButton.disabled = svgButton.disabled = !current;
    if (!current) return;
    drawQr(canvas, current.qr, style(), 480, logo?.image);
    canvas.setAttribute('aria-label', `QR Code：${value.slice(0, 80)}`);
    el(root, '#qr-version').innerHTML =
      `第 ${current.qr.version} 版<small class="ui-readout-unit">${current.qr.size} × ${current.qr.size} 格</small>`;
    el(root, '#qr-level').textContent = logo ? 'H（因為有 Logo）' : ecc;
    el(root, '#qr-length').textContent = `${Array.from(value).length} 字元`;
  };
  const schedule = debounce(render, 120);
  d.add(schedule.cancel);

  d.on(el(root, '#qr-form'), 'input', schedule);
  d.on(el(root, '#qr-form'), 'submit', (e) => e.preventDefault());
  d.on(logoInput, 'change', async () => {
    const file = logoInput.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      showError(error, 'Logo 圖片要在 2 MB 以內。');
      logoInput.value = '';
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    try {
      logo = { image: await loadImage(dataUrl), dataUrl };
      logoClear.hidden = false;
    } catch {
      showError(error, 'Logo 圖片無法讀取，請換一張 PNG 或 JPG。');
      return;
    }
    render();
  });
  d.on(logoClear, 'click', () => {
    logo = undefined;
    logoInput.value = '';
    logoClear.hidden = true;
    render();
  });
  d.on(pngButton, 'click', async () => {
    if (!current) return;
    const out = document.createElement('canvas');
    drawQr(out, current.qr, style(), Number(size.value), logo?.image);
    download('qr-code.png', await canvasBlob(out));
    status.textContent = '已下載 PNG';
  });
  d.on(svgButton, 'click', () => {
    if (!current) return;
    download('qr-code.svg', qrSvg(current.qr, style(), logo?.dataUrl), 'image/svg+xml');
    status.textContent = '已下載 SVG';
  });
  render();
  return d.dispose;
}
