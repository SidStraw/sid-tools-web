/// <reference lib="webworker" />
/**
 * Decodes HEIC/HEIF with libheif (LGPL-3.0, loaded as a separate wasm file) and
 * re-encodes the primary image as JPEG or PNG with OffscreenCanvas.
 */
import factory from 'libheif-js/libheif-wasm/libheif.js';
import wasmUrl from 'libheif-js/libheif-wasm/libheif.wasm?url';

interface HeifImage {
  get_width(): number;
  get_height(): number;
  display(
    target: { data: Uint8ClampedArray; width: number; height: number },
    done: (result: { data: Uint8ClampedArray } | null) => void,
  ): void;
  free(): void;
}
interface Libheif {
  HeifDecoder: new () => { decode(data: Uint8Array): HeifImage[] };
}

export interface HeicRequest {
  id: number;
  buffer: ArrayBuffer;
  type: 'image/jpeg' | 'image/png';
  quality: number;
}
export type HeicResponse =
  | { id: number; ok: true; blob: Blob; width: number; height: number; images: number }
  | { id: number; ok: false; error: string };

let lib: Promise<Libheif> | undefined;
const load = () =>
  (lib ??= fetch(wasmUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`wasm ${r.status}`);
      return r.arrayBuffer();
    })
    .then((wasmBinary) => factory({ wasmBinary }) as unknown as Libheif));

async function convert(request: HeicRequest): Promise<HeicResponse> {
  const libheif = await load();
  const images = new libheif.HeifDecoder().decode(new Uint8Array(request.buffer));
  const image = images[0];
  if (!image) return { id: request.id, ok: false, error: '檔案不是 HEIC／HEIF，或檔案已損毀。' };
  const width = image.get_width();
  const height = image.get_height();
  const pixels = await new Promise<Uint8ClampedArray>((resolve, reject) =>
    image.display({ data: new Uint8ClampedArray(width * height * 4), width, height }, (result) =>
      result ? resolve(result.data) : reject(new Error('decode')),
    ),
  );
  for (const img of images) img.free();
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  if (request.type === 'image/jpeg') {
    // JPEG has no alpha: flatten onto white.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    const layer = new OffscreenCanvas(width, height);
    layer
      .getContext('2d')!
      .putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0);
    ctx.drawImage(layer, 0, 0);
  } else {
    ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0);
  }
  const blob = await canvas.convertToBlob({ type: request.type, quality: request.quality });
  return { id: request.id, ok: true, blob, width, height, images: images.length };
}

self.addEventListener('message', (event: MessageEvent<HeicRequest>) => {
  void convert(event.data)
    .catch((): HeicResponse => ({
      id: event.data.id,
      ok: false,
      error: '無法解碼這個檔案，可能不是 HEIC／HEIF 或已損毀。',
    }))
    .then((response) => self.postMessage(response));
});
