import html from './heic-convert.html?raw';
import type { HeicRequest, HeicResponse } from './lib/heic.worker';
import { Disposer, download, el, escapeHtml, formatBytes, showError } from './lib/ui';

export { html };

const maxFiles = 50;
const maxBytes = 60_000_000;

interface Converted {
  name: string;
  blob: Blob;
}

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const input = el<HTMLInputElement>(root, '#heic-files');
  const drop = el(root, '#heic-drop');
  const type = el<HTMLSelectElement>(root, '#heic-type');
  const quality = el<HTMLInputElement>(root, '#heic-quality');
  const list = el(root, '#heic-list');
  const status = el(root, '#heic-status');
  const error = el(root, '#heic-error');
  const all = el<HTMLButtonElement>(root, '#heic-download-all');
  let worker: Worker | undefined;
  let nextId = 0;
  let converted: Converted[] = [];
  let failed = 0;
  const pending = new Map<number, (r: HeicResponse) => void>();
  const urls: string[] = [];

  const getWorker = () => {
    if (!worker) {
      worker = new Worker(new URL('./lib/heic.worker.ts', import.meta.url), { type: 'module' });
      worker.addEventListener('message', (e: MessageEvent<HeicResponse>) => {
        pending.get(e.data.id)?.(e.data);
        pending.delete(e.data.id);
      });
    }
    return worker;
  };
  d.add(() => {
    worker?.terminate();
    for (const url of urls) URL.revokeObjectURL(url);
  });

  const updateCounts = () => {
    el(root, '#heic-count').textContent = `${converted.length} 張`;
    el(root, '#heic-failed').textContent = `${failed} 張`;
    all.disabled = converted.length === 0;
  };

  const run = async (files: File[]) => {
    const q = Number(quality.value);
    if (!Number.isFinite(q) || q < 50 || q > 100) {
      showError(error, '「JPG 品質」要填 50 到 100。');
      return;
    }
    showError(
      error,
      files.length > maxFiles ? `一次最多 ${maxFiles} 張，只會轉換前 ${maxFiles} 張。` : undefined,
    );
    converted = [];
    failed = 0;
    list.replaceChildren();
    updateCounts();
    const ext = type.value === 'image/png' ? 'png' : 'jpg';
    const batch = files.slice(0, maxFiles);
    for (const [index, file] of batch.entries()) {
      status.textContent = `正在轉換第 ${index + 1} / ${batch.length} 張…`;
      const item = document.createElement('li');
      list.append(item);
      const name = `${file.name.replace(/\.(heic|heif)$/i, '')}.${ext}`;
      if (file.size > maxBytes) {
        failed++;
        item.innerHTML = `<span>${escapeHtml(file.name)}</span><span class="bc-tag" data-tone="bad">超過 60 MB</span>`;
        continue;
      }
      const id = nextId++;
      const response = await new Promise<HeicResponse>((resolve) => {
        pending.set(id, resolve);
        void file.arrayBuffer().then((buffer) => {
          const request: HeicRequest = {
            id,
            buffer,
            type: type.value as HeicRequest['type'],
            quality: q / 100,
          };
          getWorker().postMessage(request, [buffer]);
        });
      });
      if (!response.ok) {
        failed++;
        item.innerHTML = `<span>${escapeHtml(file.name)}</span><span class="bc-tag" data-tone="bad">${escapeHtml(response.error)}</span>`;
      } else {
        converted.push({ name, blob: response.blob });
        const url = URL.createObjectURL(response.blob);
        urls.push(url);
        item.innerHTML = `<span>${escapeHtml(name)}</span><span class="bc-tag">${response.width} × ${response.height}</span><span class="bc-tag">${formatBytes(response.blob.size)}</span><a class="text-button" href="${url}" download="${escapeHtml(name)}">下載</a>`;
      }
      updateCounts();
    }
    status.textContent = `完成：${converted.length} 張成功${failed ? `，${failed} 張失敗` : ''}`;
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
  d.on(el(root, '#heic-form'), 'submit', (e) => e.preventDefault());
  d.on(all, 'click', async () => {
    const { zipSync } = await import('fflate');
    const used = new Map<string, number>();
    const entries: Record<string, Uint8Array> = {};
    for (const file of converted) {
      // Same-named photos from different folders must not overwrite each other.
      const n = used.get(file.name) ?? 0;
      used.set(file.name, n + 1);
      const name = n ? file.name.replace(/(\.\w+)$/, `-${n + 1}$1`) : file.name;
      entries[name] = new Uint8Array(await file.blob.arrayBuffer());
    }
    const data = zipSync(entries, { level: 0 });
    download('heic-converted.zip', new Blob([new Uint8Array(data)], { type: 'application/zip' }));
  });
  return d.dispose;
}
