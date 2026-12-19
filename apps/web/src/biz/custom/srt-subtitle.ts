import html from './srt-subtitle.html?raw';
import {
  buildCues,
  formatDuration,
  rateForDuration,
  toSrt,
  toVtt,
  type Cue,
} from '@sid-tools/biz/utility';
import { copyText, debounce, Disposer, download, el, showError } from './lib/ui';

export { html };

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const value = (id: string) =>
    el<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(root, `#srt-${id}`).value;
  const output = el<HTMLTextAreaElement>(root, '#srt-output');
  const status = el(root, '#srt-status');
  const error = el(root, '#srt-error');
  const buttons = ['#srt-download', '#srt-download-vtt', '#srt-copy'].map((s) =>
    el<HTMLButtonElement>(root, s),
  );
  let cues: Cue[] = [];

  const number = (id: string, label: string, min: number, max: number) => {
    const n = Number(value(id).trim());
    if (value(id).trim() === '' || !Number.isFinite(n)) throw new Error(`「${label}」要填數字。`);
    if (n < min || n > max) throw new Error(`「${label}」要在 ${min} 到 ${max} 之間。`);
    return n;
  };

  const render = () => {
    status.textContent = '';
    try {
      const script = value('script');
      if (!script.trim()) throw new Error('請貼上口播稿。');
      const base = {
        rate: 300,
        maxChars: number('max', '每行最多字數', 6, 40),
        offset: number('offset', '開頭延遲', 0, 600),
        pause: number('pause', '句尾停頓', 0, 5),
      };
      let rate = Number(value('rate'));
      if (value('rate') === 'video') {
        const seconds = number('video', '影片長度', 1, 7200);
        rate = rateForDuration(script, base, seconds);
        if (!Number.isFinite(rate)) throw new Error('影片長度比開頭延遲和停頓還短，請調整。');
      }
      cues = buildCues(script, { ...base, rate });
      showError(error, rate > 450 ? '語速超過每分鐘 450 字，觀眾可能來不及看完字幕。' : undefined);
      output.value = toSrt(cues);
      const last = cues[cues.length - 1];
      el(root, '#srt-duration').textContent = formatDuration(last ? last.end : 0);
      el(root, '#srt-lines').textContent = `${cues.length} 行`;
      el(root, '#srt-speed').textContent = `每分鐘 ${Math.round(rate)} 字`;
      output.classList.remove('biz-stale');
      for (const b of buttons) b.disabled = cues.length === 0;
    } catch (e) {
      showError(error, e instanceof Error ? e.message : String(e));
      output.classList.add('biz-stale');
      for (const b of buttons) b.disabled = true;
    }
  };
  const schedule = debounce(render, 150);
  d.add(schedule.cancel);
  d.on(el(root, '#srt-form'), 'input', schedule);
  d.on(el(root, '#srt-form'), 'submit', (e) => e.preventDefault());
  d.on(buttons[0]!, 'click', () => {
    download('subtitles.srt', toSrt(cues), 'application/x-subrip;charset=utf-8');
    status.textContent = '已下載 SRT';
  });
  d.on(buttons[1]!, 'click', () => {
    download('subtitles.vtt', toVtt(cues), 'text/vtt;charset=utf-8');
    status.textContent = '已下載 VTT';
  });
  d.on(buttons[2]!, 'click', () => void copyText(output.value, status));
  render();
  return d.dispose;
}
