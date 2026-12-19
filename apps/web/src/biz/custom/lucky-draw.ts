import html from './lucky-draw.html?raw';
import { buildPool, drawWinners, type DrawMode, type Entrant } from '@sid-tools/biz/utility';
import {
  canvasBlob,
  copyText,
  debounce,
  Disposer,
  download,
  el,
  prefersReducedMotion,
  showError,
} from './lib/ui';

export { html };

const maxLines = 20000;

function resultImage(title: string, winners: readonly Entrant[], total: number) {
  const width = 1080;
  const lineHeight = 64;
  const height = Math.max(640, 300 + winners.length * lineHeight);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8f8f3';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#214f43';
  ctx.fillRect(0, 0, width, 12);
  const font = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.fillStyle = '#1f2d28';
  ctx.font = `700 52px ${font}`;
  ctx.fillText(title || '抽獎結果', 72, 120);
  ctx.fillStyle = '#718078';
  ctx.font = `400 28px ${font}`;
  const time = new Date().toLocaleString('zh-TW', { hour12: false });
  ctx.fillText(`${time}・共 ${total} 位參加・抽出 ${winners.length} 位`, 72, 172);
  ctx.fillStyle = '#1f2d28';
  ctx.font = `600 40px ${font}`;
  winners.forEach((w, i) => ctx.fillText(`${i + 1}. ${w.name}`, 72, 260 + i * lineHeight));
  return canvas;
}

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const list = el<HTMLTextAreaElement>(root, '#draw-list');
  const mode = el<HTMLSelectElement>(root, '#draw-mode');
  const count = el<HTMLInputElement>(root, '#draw-count');
  const title = el<HTMLInputElement>(root, '#draw-title');
  const run = el<HTMLButtonElement>(root, '#draw-run');
  const reel = el(root, '#draw-reel');
  const winnersList = el(root, '#draw-winners');
  const status = el(root, '#draw-status');
  const error = el(root, '#draw-error');
  const copy = el<HTMLButtonElement>(root, '#draw-copy');
  const image = el<HTMLButtonElement>(root, '#draw-image');
  let pool: Entrant[] = [];
  let winners: Entrant[] = [];
  let timer: ReturnType<typeof setInterval> | undefined;
  d.add(() => clearInterval(timer));

  const lineCount = () => list.value.split(/\r?\n/).filter((l) => l.trim()).length;

  const summarize = () => {
    const lines = lineCount();
    pool = buildPool(list.value, mode.value as DrawMode);
    const tickets = pool.reduce((n, e) => n + e.tickets, 0);
    el(root, '#draw-entrants').textContent = `${pool.length} 位`;
    el(root, '#draw-tickets').textContent = `${tickets} 張`;
    el(root, '#draw-merged').textContent = `${lines - pool.length} 行`;
    showError(
      error,
      lines > maxLines
        ? `名單超過 ${maxLines.toLocaleString('en-US')} 行，請分批抽獎。`
        : undefined,
    );
    run.disabled = lines > maxLines || pool.length === 0;
  };
  const schedule = debounce(summarize, 200);
  d.add(schedule.cancel);

  const show = () => {
    winnersList.replaceChildren(
      ...winners.map((w) => {
        const li = document.createElement('li');
        li.textContent = w.tickets > 1 ? `${w.name}（${w.tickets} 張籤）` : w.name;
        return li;
      }),
    );
    reel.textContent = winners.length === 1 ? winners[0]!.name : `抽出 ${winners.length} 位`;
    status.textContent = `已抽出 ${winners.length} 位得獎者`;
    copy.disabled = image.disabled = winners.length === 0;
    run.disabled = false;
  };

  d.on(el(root, '#draw-form'), 'input', schedule);
  d.on(el(root, '#draw-form'), 'submit', (e) => e.preventDefault());
  d.on(run, 'click', () => {
    summarize();
    const n = Number(count.value.trim());
    if (!Number.isInteger(n) || n < 1) {
      showError(error, '「抽出人數」要填 1 以上的整數。');
      return;
    }
    if (n > pool.length) {
      showError(error, `參加人數只有 ${pool.length} 位，「抽出人數」不能超過。`);
      return;
    }
    showError(error);
    // The result is fixed now; the animation below only reveals it.
    winners = drawWinners(pool, n);
    winnersList.replaceChildren();
    clearInterval(timer);
    if (prefersReducedMotion() || pool.length < 2) {
      show();
      return;
    }
    run.disabled = true;
    status.textContent = '抽獎中…';
    let ticks = 0;
    timer = setInterval(() => {
      reel.textContent = pool[Math.floor(Math.random() * pool.length)]!.name;
      if (++ticks >= 18) {
        clearInterval(timer);
        show();
      }
    }, 70);
  });
  d.on(copy, 'click', () => {
    const text = [
      `${title.value.trim() || '抽獎結果'}`,
      ...winners.map((w, i) => `${i + 1}. ${w.name}`),
    ].join('\n');
    void copyText(text, status);
  });
  d.on(image, 'click', async () => {
    download(
      'lucky-draw.png',
      await canvasBlob(resultImage(title.value.trim(), winners, pool.length)),
    );
    status.textContent = '已下載結果圖';
  });
  summarize();
  return d.dispose;
}
