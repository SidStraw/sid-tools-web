import html from './pii-mask.html?raw';
import { findPii, maskPii, piiKinds, restorePii, type MaskResult } from '@sid-tools/biz/utility';
import { copyText, debounce, Disposer, el, escapeHtml } from './lib/ui';

export { html };

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const input = el<HTMLTextAreaElement>(root, '#pii-input');
  const guess = el<HTMLInputElement>(root, '#pii-guess');
  const reply = el<HTMLTextAreaElement>(root, '#pii-reply');
  const restored = el<HTMLTextAreaElement>(root, '#pii-restored');
  const output = el<HTMLTextAreaElement>(root, '#pii-output');
  const marked = el(root, '#pii-marked');
  const status = el(root, '#pii-status');
  let masked: MaskResult = { text: '', mapping: [], matches: [] };

  const restore = () => {
    const result = restorePii(reply.value, masked.mapping);
    restored.value = result.text;
  };

  const render = () => {
    status.textContent = '';
    const text = input.value;
    const matches = findPii(text, { guesses: guess.checked });
    masked = maskPii(text, matches);
    output.value = masked.text;
    let html = '';
    let cursor = 0;
    for (const m of matches) {
      html += escapeHtml(text.slice(cursor, m.start));
      html += `<mark class="bc-hl"${m.guess ? ' data-guess' : ''} title="${piiKinds[m.kind]}${m.guess ? '（需要確認）' : ''}">${escapeHtml(m.text)}</mark>`;
      cursor = m.end;
    }
    marked.innerHTML = html + escapeHtml(text.slice(cursor));
    el(root, '#pii-count').textContent = `${matches.length} 處`;
    el(root, '#pii-guess-count').textContent = `${matches.filter((m) => m.guess).length} 處`;
    el(root, '#pii-unique').textContent = `${masked.mapping.length} 個`;
    el(root, '#pii-map').innerHTML = masked.mapping
      .map(
        (m) =>
          `<tr><td>${escapeHtml(m.placeholder)}</td><td>${escapeHtml(m.original)}</td><td>${piiKinds[m.kind]}${m.guess ? '（需要確認）' : ''}</td></tr>`,
      )
      .join('');
    restore();
  };
  const schedule = debounce(render, 200);
  d.add(schedule.cancel);
  d.on(input, 'input', schedule);
  d.on(guess, 'change', render);
  d.on(reply, 'input', restore);
  d.on(el(root, '#pii-form'), 'submit', (e) => e.preventDefault());
  d.on(el(root, '#pii-copy'), 'click', () => void copyText(output.value, status));
  d.on(el(root, '#pii-copy-restored'), 'click', () => void copyText(restored.value, status));
  d.on(el(root, '#pii-copy-map'), 'click', () => {
    const csv = [
      '代號,原文,種類',
      ...masked.mapping.map(
        (m) => `${m.placeholder},"${m.original.replace(/"/g, '""')}",${piiKinds[m.kind]}`,
      ),
    ];
    void copyText(csv.join('\n'), status);
  });
  render();
  return d.dispose;
}
