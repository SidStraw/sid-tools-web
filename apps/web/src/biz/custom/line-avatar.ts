import html from './line-avatar.html?raw';
import { fitText, fontStack, paintBackground, readImageFile, themes } from './lib/cover';
import { canvasBlob, debounce, Disposer, download, el, escapeHtml } from './lib/ui';

export { html };

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const text = el<HTMLInputElement>(root, '#avatar-text');
  const emoji = el<HTMLInputElement>(root, '#avatar-emoji');
  const theme = el<HTMLSelectElement>(root, '#avatar-theme');
  const size = el<HTMLSelectElement>(root, '#avatar-size');
  const layout = el<HTMLSelectElement>(root, '#avatar-layout');
  const type = el<HTMLSelectElement>(root, '#avatar-type');
  const photoInput = el<HTMLInputElement>(root, '#avatar-photo');
  const photoClear = el<HTMLButtonElement>(root, '#avatar-photo-clear');
  const guide = el<HTMLInputElement>(root, '#avatar-guide');
  const canvas = el<HTMLCanvasElement>(root, '#avatar-canvas');
  const status = el(root, '#avatar-status');
  theme.innerHTML = Object.entries(themes)
    .map(([key, t]) => `<option value="${key}">${escapeHtml(t.label)}</option>`)
    .join('');
  let photo: HTMLImageElement | undefined;

  const paint = (target: HTMLCanvasElement, px: number, withGuide: boolean) => {
    const t = themes[theme.value]!;
    target.width = target.height = px;
    const ctx = target.getContext('2d')!;
    paintBackground(ctx, px, px, t.background, photo, photo ? 0.4 : 0);
    const color = photo ? '#ffffff' : t.text;
    // Keep content inside the inscribed square of the 80% circle.
    const safe = px * 0.8 * Math.SQRT1_2;
    const mid = px / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    const showEmoji = layout.value !== 'text' && emoji.value.trim();
    const showText = layout.value !== 'emoji' && text.value.trim();
    if (showEmoji && showText) {
      ctx.font = `${Math.round(px * 0.22)}px ${fontStack}`;
      ctx.fillText(emoji.value.trim(), mid, mid - safe * 0.22, safe);
      const fitted = fitText(ctx, text.value.trim(), {
        width: safe,
        maxLines: 2,
        maxSize: Math.round(px * 0.16),
        minSize: Math.round(px * 0.06),
      });
      ctx.font = `700 ${fitted.size}px ${fontStack}`;
      fitted.lines.forEach((line, i) =>
        ctx.fillText(
          line,
          mid,
          mid + safe * 0.2 + (i - (fitted.lines.length - 1) / 2) * fitted.size * 1.15,
          safe,
        ),
      );
    } else if (showEmoji) {
      ctx.font = `${Math.round(px * 0.4)}px ${fontStack}`;
      ctx.fillText(emoji.value.trim(), mid, mid, safe);
    } else if (showText) {
      const fitted = fitText(ctx, text.value.trim(), {
        width: safe,
        maxLines: 3,
        maxSize: Math.round(px * 0.24),
        minSize: Math.round(px * 0.06),
      });
      ctx.font = `700 ${fitted.size}px ${fontStack}`;
      fitted.lines.forEach((line, i) =>
        ctx.fillText(
          line,
          mid,
          mid + (i - (fitted.lines.length - 1) / 2) * fitted.size * 1.15,
          safe,
        ),
      );
    }
    if (withGuide) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 64, 64, 0.9)';
      ctx.lineWidth = px / 200;
      ctx.setLineDash([px / 60, px / 90]);
      ctx.beginPath();
      ctx.arc(mid, mid, px / 2 - ctx.lineWidth, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mid, mid, px * 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };

  const render = () => {
    status.textContent = '';
    paint(canvas, 480, guide.checked);
    el(root, '#avatar-size-label').textContent = `${size.value} × ${size.value}`;
  };
  const schedule = debounce(render, 120);
  d.add(schedule.cancel);
  d.on(el(root, '#avatar-form'), 'input', schedule);
  d.on(el(root, '#avatar-form'), 'submit', (e) => e.preventDefault());
  d.on(photoInput, 'change', async () => {
    const file = photoInput.files?.[0];
    if (!file) return;
    try {
      photo = await readImageFile(file);
      photoClear.hidden = false;
    } catch {
      status.textContent = '背景照片無法讀取，請換一張 JPG 或 PNG。';
    }
    render();
  });
  d.on(photoClear, 'click', () => {
    if (photo) URL.revokeObjectURL(photo.src);
    photo = undefined;
    photoInput.value = '';
    photoClear.hidden = true;
    render();
  });
  d.add(() => {
    if (photo) URL.revokeObjectURL(photo.src);
  });
  d.on(el(root, '#avatar-download'), 'click', async () => {
    const out = document.createElement('canvas');
    paint(out, Number(size.value), false);
    const mime = type.value === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    download(
      `line-avatar.${mime === 'image/png' ? 'png' : 'jpg'}`,
      await canvasBlob(out, mime, 0.92),
    );
    status.textContent = '已下載';
  });
  render();
  return d.dispose;
}
