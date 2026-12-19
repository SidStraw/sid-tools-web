/** Handwritten strokes → cropped bounds and SVG paths. */

export interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  points: readonly Point[];
  width: number;
  color: string;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Tight box around all strokes, padded by half the widest pen plus a margin. */
export function strokeBounds(strokes: readonly Stroke[], margin = 8): Bounds | undefined {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let pen = 0;
  for (const stroke of strokes) {
    pen = Math.max(pen, stroke.width);
    for (const p of stroke.points) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  }
  if (!Number.isFinite(minX)) return undefined;
  const pad = pen / 2 + margin;
  return {
    x: minX - pad,
    y: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  };
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Smooth path through the points using quadratic curves between midpoints. */
export function strokePath(points: readonly Point[], dx = 0, dy = 0): string {
  const p = points.map((pt) => ({ x: round(pt.x - dx), y: round(pt.y - dy) }));
  if (!p.length) return '';
  const first = p[0]!;
  // A single tap draws a dot.
  if (p.length === 1) return `M${first.x} ${first.y}l0.1 0`;
  let d = `M${first.x} ${first.y}`;
  for (let i = 1; i < p.length - 1; i++) {
    const c = p[i]!;
    const n = p[i + 1]!;
    d += `Q${c.x} ${c.y} ${round((c.x + n.x) / 2)} ${round((c.y + n.y) / 2)}`;
  }
  const last = p[p.length - 1]!;
  return `${d}L${last.x} ${last.y}`;
}

const attr = (s: string) => s.replace(/[^#0-9a-zA-Z(),. %-]/g, '');

export function signatureSvg(strokes: readonly Stroke[]): string | undefined {
  const box = strokeBounds(strokes);
  if (!box) return undefined;
  const paths = strokes
    .map(
      (s) =>
        `<path d="${strokePath(s.points, box.x, box.y)}" stroke="${attr(s.color)}" stroke-width="${s.width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    )
    .join('');
  const w = round(box.width);
  const h = round(box.height);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${paths}</svg>`;
}
