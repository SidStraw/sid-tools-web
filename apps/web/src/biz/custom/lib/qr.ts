/** QR Code rendering to canvas and SVG on top of uqr's module matrix. */
import { encode } from 'uqr';

export type Ecc = 'L' | 'M' | 'Q' | 'H';

export interface QrStyle {
  foreground: string;
  background: string;
  /** Quiet zone in modules. */
  margin: number;
}

export interface QrMatrix {
  size: number;
  version: number;
  data: boolean[][];
}

/** Throws when the text does not fit in a version-40 code at this level. */
export function makeQr(text: string, ecc: Ecc): QrMatrix {
  const result = encode(text, { ecc, border: 0 });
  return { size: result.size, version: result.version, data: result.data };
}

const safeColor = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#000000');

/** Relative luminance contrast ratio between two hex colors. */
export function contrastRatio(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(safeColor(a)), lum(safeColor(b))].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
}

export function qrSvg(qr: QrMatrix, style: QrStyle, logo?: string): string {
  const total = qr.size + style.margin * 2;
  let path = '';
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.data[y]![x]) path += `M${x + style.margin} ${y + style.margin}h1v1h-1z`;
    }
  }
  const logoMarkup = logo
    ? (() => {
        const box = qr.size * 0.22;
        const at = (total - box) / 2;
        const pad = box * 0.1;
        return `<rect x="${at - pad}" y="${at - pad}" width="${box + pad * 2}" height="${box + pad * 2}" fill="${safeColor(style.background)}"/><image href="${logo}" x="${at}" y="${at}" width="${box}" height="${box}" preserveAspectRatio="xMidYMid meet"/>`;
      })()
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${total * 10}" height="${total * 10}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${safeColor(style.background)}"/><path d="${path}" fill="${safeColor(style.foreground)}"/>${logoMarkup}</svg>`;
}

/** Draws the code at the given pixel size, with an optional centered logo image. */
export function drawQr(
  canvas: HTMLCanvasElement,
  qr: QrMatrix,
  style: QrStyle,
  pixels: number,
  logo?: HTMLImageElement,
) {
  const total = qr.size + style.margin * 2;
  const scale = Math.max(1, Math.floor(pixels / total));
  canvas.width = canvas.height = total * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = safeColor(style.background);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = safeColor(style.foreground);
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.data[y]![x])
        ctx.fillRect((x + style.margin) * scale, (y + style.margin) * scale, scale, scale);
    }
  }
  if (logo) {
    const box = qr.size * 0.22 * scale;
    const at = (canvas.width - box) / 2;
    const pad = box * 0.1;
    ctx.fillStyle = safeColor(style.background);
    ctx.fillRect(at - pad, at - pad, box + pad * 2, box + pad * 2);
    const ratio = Math.min(box / logo.naturalWidth, box / logo.naturalHeight);
    const w = logo.naturalWidth * ratio;
    const h = logo.naturalHeight * ratio;
    ctx.drawImage(logo, at + (box - w) / 2, at + (box - h) / 2, w, h);
  }
}

/** Data URL of the code as PNG, for an <img> preview. */
export function qrDataUrl(qr: QrMatrix, style: QrStyle, pixels: number) {
  const canvas = document.createElement('canvas');
  drawQr(canvas, qr, style, pixels);
  return canvas.toDataURL('image/png');
}
