/** Canvas text layout for share images, covers and avatars. */

export interface Theme {
  label: string;
  background: [string, string];
  text: string;
  accent: string;
}

export const themes: Record<string, Theme> = {
  forest: {
    label: '森林綠',
    background: ['#214f43', '#2f6b5a'],
    text: '#ffffff',
    accent: '#dfeacb',
  },
  paper: { label: '米白', background: ['#f8f5ec', '#efe9da'], text: '#1f2d28', accent: '#a3362a' },
  night: { label: '夜藍', background: ['#172036', '#2a3a62'], text: '#ffffff', accent: '#ffd166' },
  coral: {
    label: '珊瑚紅',
    background: ['#e4572e', '#f08a5d'],
    text: '#ffffff',
    accent: '#fff3e3',
  },
  mono: { label: '黑白', background: ['#111111', '#2b2b2b'], text: '#ffffff', accent: '#bdbdbd' },
  sky: { label: '天空藍', background: ['#dbeafe', '#bfdbfe'], text: '#0f2a5f', accent: '#1d4ed8' },
};

export const fontStack =
  '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", "Heiti TC", sans-serif';

/** Characters that should not start a line in CJK text. */
const noLineStart = /[，。、；：！？）」』》〉】,.;:!?)\]}%]/;

/** Wraps text to lines no wider than maxWidth, keeping Latin words together. */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    // Tokens: runs of Latin letters/digits stay whole; everything else is one character.
    const tokens = paragraph.match(/[A-Za-z0-9'’\-.]+|\s+|./gu) ?? [];
    let line = '';
    for (const token of tokens) {
      const candidate = line + token;
      if (ctx.measureText(candidate).width <= maxWidth || !line.trim()) {
        line = candidate;
        continue;
      }
      if (noLineStart.test(token)) {
        // Pull the previous character down with the punctuation.
        const chars = Array.from(line);
        const last = chars.pop() ?? '';
        lines.push(chars.join('').trimEnd());
        line = last + token;
      } else {
        lines.push(line.trimEnd());
        line = token.trimStart();
      }
    }
    lines.push(line.trimEnd());
  }
  return lines.filter((l, i, all) => l || all.length === 1);
}

/** Largest font size (stepping down) whose wrapped text fits the box. */
export function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  box: { width: number; maxLines: number; maxSize: number; minSize: number },
  weight = 700,
): { size: number; lines: string[] } {
  let size = box.maxSize;
  for (; size > box.minSize; size -= 2) {
    ctx.font = `${weight} ${size}px ${fontStack}`;
    const lines = wrapText(ctx, text, box.width);
    if (lines.length <= box.maxLines) return { size, lines };
  }
  ctx.font = `${weight} ${box.minSize}px ${fontStack}`;
  return { size: box.minSize, lines: wrapText(ctx, text, box.width).slice(0, box.maxLines) };
}

/** Fills the canvas with the theme gradient or a cover-fitted image. */
export function paintBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  colors: readonly [string, string],
  image?: HTMLImageElement,
  dim = 0,
) {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  if (image) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    if (dim > 0) {
      ctx.fillStyle = `rgba(0,0,0,${dim})`;
      ctx.fillRect(0, 0, width, height);
    }
  }
}

/** Dashed rectangle marking the safe area; preview only. */
export function drawGuide(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  scale: number,
) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 64, 64, 0.9)';
  ctx.lineWidth = 3 * scale;
  ctx.setLineDash([12 * scale, 8 * scale]);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

export function readImageFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('圖片無法讀取。'));
    };
    img.src = url;
  });
}
