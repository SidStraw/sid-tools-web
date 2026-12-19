import html from './image-metadata.html?raw';
import { cleanImage, type CleanResult } from '@sid-tools/biz/utility';
import { Disposer, download, el, escapeHtml, formatBytes, showError } from './lib/ui';

export { html };

const maxBytes = 25_000_000;
const mime = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;

interface Cleaned {
  name: string;
  result: CleanResult;
}

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const input = el<HTMLInputElement>(root, '#meta-files');
  const drop = el(root, '#meta-drop');
  const results = el(root, '#meta-results');
  const status = el(root, '#meta-status');
  const error = el(root, '#meta-error');
  const button = el<HTMLButtonElement>(root, '#meta-download');
  let cleaned: Cleaned[] = [];

  const run = async (files: File[]) => {
    cleaned = [];
    const problems: string[] = [];
    for (const file of files) {
      if (file.size > maxBytes) {
        problems.push(`${file.name} 超過 25 MB。`);
        continue;
      }
      try {
        cleaned.push({
          name: file.name,
          result: cleanImage(new Uint8Array(await file.arrayBuffer())),
        });
      } catch (e) {
        problems.push(`${file.name}：${e instanceof Error ? e.message : '無法解析。'}`);
      }
    }
    showError(error, problems.length ? problems.join(' ') : undefined);
    const findings = cleaned.flatMap((c) => c.result.findings);
    el(root, '#meta-count').textContent = `${findings.length} 項`;
    el(root, '#meta-provenance').textContent = `${findings.filter((f) => f.provenance).length} 項`;
    el(root, '#meta-saved').textContent = formatBytes(
      cleaned.reduce((n, c) => n + c.result.removedBytes, 0),
    );
    results.innerHTML = cleaned
      .map(
        (c) =>
          `<h3 class="bc-section-title">${escapeHtml(c.name)}</h3>${
            c.result.findings.length
              ? `<ul class="bc-list">${c.result.findings
                  .map(
                    (f) =>
                      `<li><span>${escapeHtml(f.label)}：${escapeHtml(f.detail)}</span>${f.provenance ? '<span class="bc-tag" data-tone="warn">來源標記</span>' : ''}<span class="bc-tag">已移除</span></li>`,
                  )
                  .join('')}</ul>`
              : '<p class="biz-empty">沒有找到中繼資料。</p>'
          }`,
      )
      .join('');
    button.disabled = cleaned.length === 0;
    button.textContent =
      cleaned.length > 1 ? `下載清除後的圖片（${cleaned.length} 張）` : '下載清除後的圖片';
    status.textContent = cleaned.length ? '掃描完成' : '';
  };

  d.on(input, 'change', () => {
    if (input.files?.length) void run([...input.files]);
  });
  d.on(drop, 'dragover', (e) => {
    e.preventDefault();
    drop.classList.add('bc-dragging');
  });
  d.on(drop, 'dragleave', () => drop.classList.remove('bc-dragging'));
  d.on(drop, 'drop', (e) => {
    e.preventDefault();
    drop.classList.remove('bc-dragging');
    const files = [...(e.dataTransfer?.files ?? [])];
    if (files.length) void run(files);
  });
  d.on(button, 'click', async () => {
    const outName = (name: string) => name.replace(/(\.\w+)?$/, (ext) => `-clean${ext || ''}`);
    const blob = (c: Cleaned) =>
      new Blob([new Uint8Array(c.result.cleaned)], { type: mime[c.result.format] });
    if (cleaned.length === 1) {
      download(outName(cleaned[0]!.name), blob(cleaned[0]!));
      return;
    }
    const { zipSync } = await import('fflate');
    const entries: Record<string, Uint8Array> = {};
    cleaned.forEach((c, i) => (entries[`${i + 1}-${outName(c.name)}`] = c.result.cleaned));
    download(
      'images-clean.zip',
      new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], { type: 'application/zip' }),
    );
  });
  return d.dispose;
}
