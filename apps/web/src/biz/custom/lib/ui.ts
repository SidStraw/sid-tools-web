/** Small DOM helpers shared by the custom business tool pages. */
import './custom.css';

export function el<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const node = root.querySelector<T>(selector);
  if (!node) throw new Error(`Missing ${selector}`);
  return node;
}

export const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

/** Collects event listeners and cleanup callbacks for a page's dispose function. */
export class Disposer {
  private cleanups: (() => void)[] = [];

  on<K extends keyof HTMLElementEventMap>(
    target: EventTarget,
    type: K | (string & {}),
    handler: (event: HTMLElementEventMap[K]) => void,
  ) {
    const listener = handler as EventListener;
    target.addEventListener(type, listener);
    this.cleanups.push(() => target.removeEventListener(type, listener));
  }

  add(cleanup: () => void) {
    this.cleanups.push(cleanup);
  }

  dispose = () => {
    for (const cleanup of this.cleanups.splice(0).reverse()) cleanup();
  };
}

/** Saves a Blob or text as a file. */
export function download(name: string, data: Blob | string, type = 'text/plain;charset=utf-8') {
  const blob = typeof data === 'string' ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Copies text and reports the outcome in a live region. */
export async function copyText(text: string, status: HTMLElement) {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = '已複製';
  } catch {
    status.textContent = '無法複製，請手動選取文字。';
  }
}

export function canvasBlob(canvas: HTMLCanvasElement, type = 'image/png', quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('無法輸出圖片。'))),
      type,
      quality,
    ),
  );
}

/** Shows or hides the page error message. */
export function showError(node: HTMLElement, message?: string) {
  node.textContent = message ?? '';
  node.hidden = !message;
}

/** Runs fn after the user pauses typing. */
export function debounce(fn: () => void, ms = 150) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  };
  run.cancel = () => clearTimeout(timer);
  return run;
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('圖片無法讀取。'));
    img.src = src;
  });
}

export const formatBytes = (bytes: number) =>
  bytes < 1000
    ? `${bytes} B`
    : bytes < 1_000_000
      ? `${(bytes / 1000).toFixed(1)} KB`
      : `${(bytes / 1_000_000).toFixed(2)} MB`;

/** Per-viewer storage that never throws (private mode, blocked storage). */
export const storage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage unavailable: the page still works for this visit.
    }
  },
};

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
