import html from './signature-pad.html?raw';
import { signatureSvg, strokeBounds, strokePath, type Stroke } from '@sid-tools/biz/utility';
import { canvasBlob, Disposer, download, el } from './lib/ui';

export { html };

const exportScale = 3;

function drawStrokes(ctx: CanvasRenderingContext2D, strokes: readonly Stroke[], dx = 0, dy = 0) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width;
    ctx.stroke(new Path2D(strokePath(s.points, dx, dy)));
  }
}

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const canvas = el<HTMLCanvasElement>(root, '#sig-canvas');
  const width = el<HTMLSelectElement>(root, '#sig-width');
  const color = el<HTMLSelectElement>(root, '#sig-color');
  const preview = el(root, '#sig-preview');
  const status = el(root, '#sig-status');
  const png = el<HTMLButtonElement>(root, '#sig-png');
  const svg = el<HTMLButtonElement>(root, '#sig-svg');
  const strokes: Stroke[] = [];
  let active: { points: { x: number; y: number }[]; width: number; color: string } | undefined;
  const ctx = canvas.getContext('2d')!;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    redraw();
  };

  const exportCanvas = () => {
    const box = strokeBounds(strokes);
    if (!box) return undefined;
    const out = document.createElement('canvas');
    out.width = Math.ceil(box.width * exportScale);
    out.height = Math.ceil(box.height * exportScale);
    const octx = out.getContext('2d')!;
    octx.scale(exportScale, exportScale);
    drawStrokes(octx, strokes, box.x, box.y);
    return out;
  };

  const redraw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawStrokes(ctx, active ? [...strokes, active] : strokes);
  };

  const updateOutput = () => {
    el(root, '#sig-strokes').textContent = `${strokes.length} 筆`;
    const out = exportCanvas();
    png.disabled = svg.disabled = !out;
    el(root, '#sig-size').textContent = out ? `${out.width} × ${out.height}` : '—';
    preview.replaceChildren(...(out ? [out] : []));
    status.textContent = '';
  };

  const point = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  d.on(canvas, 'pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    active = { points: [point(e)], width: Number(width.value), color: color.value };
    redraw();
  });
  d.on(canvas, 'pointermove', (e) => {
    if (!active) return;
    for (const ev of e.getCoalescedEvents?.() ?? [e]) active.points.push(point(ev));
    redraw();
  });
  const end = () => {
    if (!active) return;
    strokes.push(active);
    active = undefined;
    redraw();
    updateOutput();
  };
  d.on(canvas, 'pointerup', end);
  d.on(canvas, 'pointercancel', end);
  d.on(el(root, '#sig-undo'), 'click', () => {
    strokes.pop();
    redraw();
    updateOutput();
  });
  d.on(el(root, '#sig-clear'), 'click', () => {
    strokes.length = 0;
    redraw();
    updateOutput();
  });
  d.on(el(root, '#sig-form'), 'submit', (e) => e.preventDefault());
  d.on(png, 'click', async () => {
    const out = exportCanvas();
    if (!out) return;
    download('signature.png', await canvasBlob(out));
    status.textContent = '已下載 PNG';
  });
  d.on(svg, 'click', () => {
    const markup = signatureSvg(strokes);
    if (!markup) return;
    download('signature.svg', markup, 'image/svg+xml');
    status.textContent = '已下載 SVG';
  });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  d.add(() => observer.disconnect());
  updateOutput();
  return d.dispose;
}
