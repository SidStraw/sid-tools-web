import html from './social-cover.html?raw';
import { drawGuide, fitText, fontStack, paintBackground, readImageFile, themes } from './lib/cover';
import { canvasBlob, debounce, Disposer, download, el, escapeHtml } from './lib/ui';

export { html };

interface Preset {
  width: number;
  height: number;
  /** Safe area centered on the canvas, and how to describe it. */
  safe: { width: number; height: number; note: string };
  /** Keep text away from the bottom-left, where a profile photo overlaps. */
  avatarCorner?: boolean;
}

const presets: Record<string, Preset> = {
  og: {
    width: 1200,
    height: 630,
    safe: { width: 630, height: 630, note: '正方形裁切時保留中間 630 × 630' },
  },
  facebook: {
    width: 820,
    height: 312,
    safe: { width: 560, height: 312, note: '手機只顯示中間約 560 寬' },
  },
  youtube: {
    width: 2560,
    height: 1440,
    safe: { width: 1546, height: 423, note: '所有裝置都看得到中間 1546 × 423' },
  },
  x: {
    width: 1500,
    height: 500,
    safe: { width: 1200, height: 360, note: '左下角會被大頭貼遮住' },
    avatarCorner: true,
  },
  linkedin: {
    width: 1584,
    height: 396,
    safe: { width: 1000, height: 300, note: '左側會被大頭貼遮住' },
    avatarCorner: true,
  },
  story: {
    width: 1080,
    height: 1920,
    safe: { width: 1080, height: 1420, note: '上下各保留 250 給帳號名稱和回覆框' },
  },
  square: { width: 1080, height: 1080, safe: { width: 1080, height: 1080, note: '整張都會顯示' } },
};

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const preset = el<HTMLSelectElement>(root, '#cover-preset');
  const title = el<HTMLTextAreaElement>(root, '#cover-title');
  const subtitle = el<HTMLInputElement>(root, '#cover-subtitle');
  const brand = el<HTMLInputElement>(root, '#cover-brand');
  const theme = el<HTMLSelectElement>(root, '#cover-theme');
  const imageInput = el<HTMLInputElement>(root, '#cover-image');
  const imageClear = el<HTMLButtonElement>(root, '#cover-image-clear');
  const guide = el<HTMLInputElement>(root, '#cover-guide');
  const canvas = el<HTMLCanvasElement>(root, '#cover-canvas');
  const status = el(root, '#cover-status');
  theme.innerHTML = Object.entries(themes)
    .map(([key, t]) => `<option value="${key}">${escapeHtml(t.label)}</option>`)
    .join('');
  let photo: HTMLImageElement | undefined;

  const paint = (target: HTMLCanvasElement, withGuide: boolean) => {
    const p = presets[preset.value]!;
    const t = themes[theme.value]!;
    target.width = p.width;
    target.height = p.height;
    const ctx = target.getContext('2d')!;
    paintBackground(ctx, p.width, p.height, t.background, photo, photo ? 0.45 : 0);
    const textColor = photo ? '#ffffff' : t.text;
    const accent = photo ? '#ffffff' : t.accent;
    const box = {
      x: (p.width - p.safe.width) / 2,
      y: (p.height - p.safe.height) / 2,
      w: p.safe.width,
      h: p.safe.height,
    };
    const pad = Math.min(box.w, box.h) * 0.08;
    const inner = {
      x: box.x + pad,
      w: box.w - pad * 2,
      top: box.y + pad,
      bottom: box.y + box.h - pad,
    };
    const unit = Math.min(p.width, p.height);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'center';
    const centerX = inner.x + inner.w / 2;
    const fitted = fitText(ctx, title.value.trim() || ' ', {
      width: inner.w,
      maxLines: p.height > p.width ? 5 : 3,
      maxSize: Math.round(unit * (p.height > p.width ? 0.09 : 0.14)),
      minSize: Math.round(unit * 0.04),
    });
    const sub = subtitle.value.trim();
    const brandText = brand.value.trim();
    const brandSize = Math.round(unit * 0.045);
    // The brand sits on the bottom edge of the safe area; the title block is centered above it.
    const textBottom = brandText ? inner.bottom - brandSize * 1.8 : inner.bottom;
    const subSize = Math.round(fitted.size * 0.45);
    const lineHeight = fitted.size * 1.25;
    const subGap = sub ? subSize * 0.8 : 0;
    const blockHeight = fitted.lines.length * lineHeight + (sub ? subGap + subSize * 1.2 : 0);
    const top = inner.top + Math.max(0, (textBottom - inner.top - blockHeight) / 2);
    ctx.fillStyle = textColor;
    ctx.font = `700 ${fitted.size}px ${fontStack}`;
    fitted.lines.forEach((line, i) => {
      ctx.fillText(line, centerX, top + i * lineHeight + fitted.size * 0.95, inner.w);
    });
    if (sub) {
      ctx.font = `500 ${subSize}px ${fontStack}`;
      ctx.fillStyle = accent;
      ctx.fillText(
        sub,
        centerX,
        top + fitted.lines.length * lineHeight + subGap + subSize * 0.95,
        inner.w,
      );
    }
    if (brandText) {
      ctx.font = `700 ${brandSize}px ${fontStack}`;
      ctx.fillStyle = accent;
      ctx.textAlign = p.avatarCorner ? 'right' : 'center';
      ctx.fillText(brandText, p.avatarCorner ? inner.x + inner.w : centerX, inner.bottom, inner.w);
    }
    if (withGuide && (p.safe.width < p.width || p.safe.height < p.height))
      drawGuide(ctx, box.x, box.y, box.w, box.h, unit / 600);
  };

  const render = () => {
    status.textContent = '';
    const p = presets[preset.value]!;
    paint(canvas, guide.checked);
    el(root, '#cover-size').textContent = `${p.width} × ${p.height}`;
    el(root, '#cover-safe').textContent = p.safe.note;
  };
  const schedule = debounce(render, 120);
  d.add(schedule.cancel);
  d.on(el(root, '#cover-form'), 'input', schedule);
  d.on(el(root, '#cover-form'), 'submit', (e) => e.preventDefault());
  d.on(imageInput, 'change', async () => {
    const file = imageInput.files?.[0];
    if (!file) return;
    try {
      photo = await readImageFile(file);
      imageClear.hidden = false;
    } catch {
      status.textContent = '背景照片無法讀取，請換一張 JPG 或 PNG。';
    }
    render();
  });
  d.on(imageClear, 'click', () => {
    if (photo) URL.revokeObjectURL(photo.src);
    photo = undefined;
    imageInput.value = '';
    imageClear.hidden = true;
    render();
  });
  d.add(() => {
    if (photo) URL.revokeObjectURL(photo.src);
  });
  const save = async (type: 'image/png' | 'image/jpeg') => {
    const out = document.createElement('canvas');
    paint(out, false);
    download(
      `cover-${preset.value}.${type === 'image/png' ? 'png' : 'jpg'}`,
      await canvasBlob(out, type, 0.92),
    );
    status.textContent = '已下載';
  };
  d.on(el(root, '#cover-png'), 'click', () => void save('image/png'));
  d.on(el(root, '#cover-jpg'), 'click', () => void save('image/jpeg'));
  render();
  return d.dispose;
}
