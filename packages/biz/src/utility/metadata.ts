/**
 * Finds and removes image metadata (EXIF, GPS, XMP, IPTC, C2PA manifests,
 * PNG text chunks with generator prompts) without re-encoding pixels.
 */

export type ImageFormat = 'jpeg' | 'png' | 'webp';

export interface Finding {
  /** What kind of information this is. */
  label: string;
  /** Short human-readable detail. */
  detail: string;
  /** Marks content that labels the image as AI-generated or provenance data. */
  provenance?: boolean;
}

export interface CleanResult {
  format: ImageFormat;
  findings: Finding[];
  /** The image without the removed blocks; pixels are untouched. */
  cleaned: Uint8Array;
  removedBytes: number;
}

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

const latin1 = (bytes: Uint8Array) => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192)
    out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return out;
};

export function detectFormat(bytes: Uint8Array): ImageFormat | undefined {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg';
  if (ascii(bytes, 0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp';
  return undefined;
}

/** XMP packets may carry IPTC digital source type, C2PA references and the creator tool. */
function xmpFindings(text: string): Finding[] {
  const findings: Finding[] = [];
  const source =
    /digitalsourcetype[^>]*?(trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|algorithmicMedia)/i.exec(
      text,
    );
  if (source)
    findings.push({
      label: 'AI 生成標記',
      detail: `IPTC 數位來源：${source[1]}`,
      provenance: true,
    });
  const tool = /CreatorTool(?:="|>)([^"<]{1,80})/.exec(text);
  if (tool) findings.push({ label: '軟體署名', detail: tool[1]! });
  if (/c2pa/i.test(text))
    findings.push({ label: '內容憑證參照', detail: 'XMP 內含 C2PA 參照', provenance: true });
  findings.push({
    label: 'XMP',
    detail: `${text.length.toLocaleString('en-US')} 位元組的編輯紀錄`,
  });
  return findings;
}

interface ExifInfo {
  findings: Finding[];
  orientation: number;
}

/** Reads IFD0 of a TIFF/EXIF block for maker, software, date, orientation and GPS. */
export function readExif(tiff: Uint8Array): ExifInfo {
  const findings: Finding[] = [];
  let orientation = 1;
  if (tiff.length < 8) return { findings, orientation };
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const little = ascii(tiff, 0, 2) === 'II';
  const u16 = (o: number) => view.getUint16(o, little);
  const u32 = (o: number) => view.getUint32(o, little);
  const str = (count: number, valueOffset: number) => {
    const at = count > 4 ? u32(valueOffset) : valueOffset;
    if (at + count > tiff.length) return '';
    return ascii(tiff, at, count).replace(/\0+$/, '').trim();
  };
  try {
    const ifd = u32(4);
    const entries = u16(ifd);
    const device: string[] = [];
    for (let i = 0; i < entries; i++) {
      const e = ifd + 2 + i * 12;
      const tag = u16(e);
      const count = u32(e + 4);
      if (tag === 0x010f || tag === 0x0110) device.push(str(count, e + 8));
      else if (tag === 0x0131) findings.push({ label: '軟體署名', detail: str(count, e + 8) });
      else if (tag === 0x0132)
        findings.push({ label: '拍攝或修改時間', detail: str(count, e + 8) });
      else if (tag === 0x0112) orientation = u16(e + 8);
      else if (tag === 0x8825) findings.push({ label: 'GPS 位置', detail: '含拍攝地點座標' });
    }
    if (device.some(Boolean))
      findings.unshift({ label: '相機型號', detail: device.filter(Boolean).join(' ') });
  } catch {
    // Truncated EXIF: report what was read.
  }
  findings.unshift({ label: 'EXIF', detail: '拍攝參數與裝置資訊' });
  return { findings, orientation };
}

/** Minimal EXIF APP1 segment that keeps only the orientation tag. */
function orientationSegment(orientation: number): Uint8Array {
  const out = new Uint8Array(4 + 6 + 8 + 2 + 12 + 4);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0xffe1);
  view.setUint16(2, out.length - 2);
  out.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4);
  const t = 10;
  out.set([0x4d, 0x4d, 0, 0x2a], t);
  view.setUint32(t + 4, 8);
  view.setUint16(t + 8, 1);
  view.setUint16(t + 10, 0x0112);
  view.setUint16(t + 12, 3);
  view.setUint32(t + 14, 1);
  view.setUint16(t + 18, orientation);
  view.setUint32(t + 22, 0);
  return out;
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function cleanJpeg(bytes: Uint8Array): Omit<CleanResult, 'format' | 'removedBytes'> {
  const findings: Finding[] = [];
  const keep: Uint8Array[] = [bytes.subarray(0, 2)];
  let orientation = 1;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) throw new Error('JPEG 結構損毀，無法解析。');
    const marker = bytes[offset + 1]!;
    if (marker === 0xff) {
      offset++;
      continue;
    }
    // Start of scan: the rest is entropy-coded image data.
    if (marker === 0xda || marker === 0xd9) {
      keep.push(bytes.subarray(offset));
      break;
    }
    const length = (bytes[offset + 2]! << 8) | bytes[offset + 3]!;
    const end = offset + 2 + length;
    const segment = bytes.subarray(offset, end);
    const payload = bytes.subarray(offset + 4, end);
    let remove = false;
    if (marker === 0xe1 && ascii(payload, 0, 6) === 'Exif\0\0') {
      const exif = readExif(payload.subarray(6));
      findings.push(...exif.findings);
      orientation = exif.orientation;
      remove = true;
    } else if (
      marker === 0xe1 &&
      ascii(payload, 0, 28).startsWith('http://ns.adobe.com/xap/1.0/')
    ) {
      findings.push(...xmpFindings(latin1(payload)));
      remove = true;
    } else if (marker === 0xe1) {
      findings.push({ label: 'XMP 延伸資料', detail: `${payload.length} 位元組` });
      remove = true;
    } else if (marker === 0xeb) {
      findings.push({
        label: '內容憑證（C2PA）',
        detail: '記錄圖片的產生工具與編輯歷程',
        provenance: true,
      });
      remove = true;
    } else if (marker === 0xed) {
      findings.push({ label: 'IPTC', detail: '作者、版權或說明文字' });
      remove = true;
    } else if (marker === 0xfe) {
      findings.push({ label: '註解', detail: latin1(payload).slice(0, 80) });
      remove = true;
    }
    if (!remove) keep.push(segment);
    offset = end;
  }
  // Keep the display rotation so photos do not turn sideways.
  // JFIF requires APP0 right after SOI, so the EXIF block goes after it.
  if (orientation > 1 && orientation <= 8) {
    const afterApp0 = keep[1]?.[1] === 0xe0 ? 2 : 1;
    keep.splice(afterApp0, 0, orientationSegment(orientation));
  }
  return { findings, cleaned: concat(keep) };
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function cleanPng(bytes: Uint8Array): Omit<CleanResult, 'format' | 'removedBytes'> {
  const findings: Finding[] = [];
  const keep: Uint8Array[] = [bytes.subarray(0, 8)];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = ascii(bytes, offset + 4, 4);
    const end = offset + 12 + length;
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    let remove = true;
    if (type === 'tEXt' || type === 'zTXt' || type === 'iTXt') {
      const keyword = ascii(data, 0, Math.max(0, data.indexOf(0)));
      if (keyword === 'XML:com.adobe.xmp') findings.push(...xmpFindings(latin1(data)));
      else if (/^(parameters|prompt|workflow|Dream|sd-metadata|invokeai_metadata)$/i.test(keyword))
        findings.push({
          label: '生成提示詞',
          detail: `${keyword}：AI 繪圖工具寫入的提示詞與參數`,
          provenance: true,
        });
      else findings.push({ label: '文字資料', detail: keyword || type });
    } else if (type === 'eXIf') {
      findings.push(...readExif(data).findings);
    } else if (type === 'caBX') {
      findings.push({
        label: '內容憑證（C2PA）',
        detail: '記錄圖片的產生工具與編輯歷程',
        provenance: true,
      });
    } else if (type === 'tIME') {
      findings.push({ label: '修改時間', detail: 'PNG 最後修改時間' });
    } else {
      remove = false;
    }
    if (!remove) keep.push(bytes.subarray(offset, end));
    offset = end;
    if (type === 'IEND') break;
  }
  return { findings, cleaned: concat(keep) };
}

function cleanWebp(bytes: Uint8Array): Omit<CleanResult, 'format' | 'removedBytes'> {
  const findings: Finding[] = [];
  const keep: Uint8Array[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  let vp8xIndex = -1;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const end = Math.min(bytes.length, offset + 8 + size + (size % 2));
    const data = bytes.subarray(offset + 8, offset + 8 + size);
    if (type === 'EXIF') {
      const tiff = ascii(data, 0, 6) === 'Exif\0\0' ? data.subarray(6) : data;
      findings.push(...readExif(tiff).findings);
    } else if (type === 'XMP ') {
      findings.push(...xmpFindings(latin1(data)));
    } else if (type === 'C2PA') {
      findings.push({
        label: '內容憑證（C2PA）',
        detail: '記錄圖片的產生工具與編輯歷程',
        provenance: true,
      });
    } else {
      if (type === 'VP8X') vp8xIndex = keep.length;
      keep.push(bytes.slice(offset, end));
    }
    offset = end;
  }
  const vp8x = keep[vp8xIndex];
  // Clear the EXIF and XMP flags so decoders do not look for removed chunks.
  if (vp8x) vp8x[8] = vp8x[8]! & ~0x0c;
  const body = concat(keep);
  const header = new Uint8Array(12);
  header.set(bytes.subarray(0, 12));
  new DataView(header.buffer).setUint32(4, body.length + 4, true);
  return { findings, cleaned: concat([header, body]) };
}

export function cleanImage(bytes: Uint8Array): CleanResult {
  const format = detectFormat(bytes);
  if (!format) throw new Error('只支援 JPEG、PNG 和 WebP 圖片。');
  const result =
    format === 'jpeg' ? cleanJpeg(bytes) : format === 'png' ? cleanPng(bytes) : cleanWebp(bytes);
  return { format, ...result, removedBytes: bytes.length - result.cleaned.length };
}
