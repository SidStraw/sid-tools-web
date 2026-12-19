import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vite-plus/test';
import {
  checklistCsv,
  cleanImage,
  crc32,
  itemsFor,
  readiness,
  readExif,
  signatureSvg,
  strokeBounds,
  strokePath,
} from './utility';

const bytes = (...parts: (number[] | string | Uint8Array)[]) => {
  const arrays = parts.map((p) =>
    typeof p === 'string' ? Uint8Array.from(p, (c) => c.charCodeAt(0)) : Uint8Array.from(p),
  );
  const out = new Uint8Array(arrays.reduce((n, a) => n + a.length, 0));
  let o = 0;
  for (const a of arrays) {
    out.set(a, o);
    o += a.length;
  }
  return out;
};
const u16 = (n: number) => [n >> 8, n & 0xff];
const u32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const le32 = (n: number) => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];

/** Big-endian TIFF with Software, Orientation 6 and a GPS pointer. */
function tiff() {
  const software = 'Photo Editor\0';
  const entries = 3;
  const ifdSize = 2 + entries * 12 + 4;
  const softwareOffset = 8 + ifdSize;
  return bytes(
    'MM',
    [0, 0x2a],
    u32(8),
    u16(entries),
    [...u16(0x0112), ...u16(3), ...u32(1), ...u16(6), 0, 0],
    [...u16(0x0131), ...u16(2), ...u32(software.length), ...u32(softwareOffset)],
    [...u16(0x8825), ...u16(4), ...u32(1), ...u32(0)],
    u32(0),
    software,
  );
}

const segment = (marker: number, payload: Uint8Array) =>
  bytes([0xff, marker], u16(payload.length + 2), payload);

describe('image metadata', () => {
  test('reads EXIF orientation, software and GPS', () => {
    const exif = readExif(tiff());
    expect(exif.orientation).toBe(6);
    expect(exif.findings.map((f) => f.label)).toEqual(['EXIF', '軟體署名', 'GPS 位置']);
    expect(exif.findings[1]?.detail).toBe('Photo Editor');
  });

  test('JPEG: removes EXIF, XMP, C2PA, IPTC and comments but keeps ICC, scan data and orientation', () => {
    const icc = segment(0xe2, bytes('ICC_PROFILE\0', [1, 1, 9, 9]));
    const xmp = segment(
      0xe1,
      bytes(
        'http://ns.adobe.com/xap/1.0/\0',
        '<x:xmpmeta Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia" xmp:CreatorTool="Image Generator 3"/>',
      ),
    );
    const jpeg = bytes(
      [0xff, 0xd8],
      segment(0xe0, bytes('JFIF\0', [1, 1, 0, 0, 1, 0, 1, 0, 0])),
      segment(0xe1, bytes('Exif\0\0', tiff())),
      xmp,
      icc,
      segment(0xeb, bytes('JP', [0, 0, 0, 1], 'jumb c2pa')),
      segment(0xed, bytes('Photoshop 3.0\0', '8BIM')),
      segment(0xfe, bytes('made by tool')),
      [0xff, 0xda, 0, 2, 0x11, 0x22, 0x33, 0xff, 0xd9],
    );
    const result = cleanImage(jpeg);
    expect(result.format).toBe('jpeg');
    const labels = result.findings.map((f) => f.label);
    expect(labels).toEqual(
      expect.arrayContaining([
        'EXIF',
        'GPS 位置',
        'AI 生成標記',
        '內容憑證（C2PA）',
        'IPTC',
        '註解',
        'XMP',
      ]),
    );
    expect(result.findings.find((f) => f.label === 'AI 生成標記')?.provenance).toBe(true);
    expect(result.findings.filter((f) => f.label === '軟體署名').map((f) => f.detail)).toEqual([
      'Photo Editor',
      'Image Generator 3',
    ]);
    const cleaned = cleanImage(result.cleaned);
    // Only the orientation-only EXIF block remains.
    expect(cleaned.findings.map((f) => f.label)).toEqual(['EXIF']);
    const text = String.fromCharCode(...result.cleaned);
    // APP0 stays first; the new EXIF block follows it.
    expect(text.indexOf('JFIF')).toBeLessThan(text.indexOf('Exif'));
    expect(readExif(result.cleaned.subarray(text.indexOf('Exif') + 6)).orientation).toBe(6);
    expect(text).toContain('ICC_PROFILE');
    expect(text.endsWith('\x11\x22\x33\xff\xd9')).toBe(true);
    expect(result.removedBytes).toBeGreaterThan(0);
  });

  const chunk = (type: string, data: Uint8Array) => {
    const body = bytes(type, data);
    return bytes(u32(data.length), body, u32(crc32(body)));
  };

  test('PNG: removes text chunks with prompts, eXIf, caBX and tIME', () => {
    const png = bytes(
      '\x89PNG\r\n\x1a\n',
      chunk('IHDR', bytes(u32(1), u32(1), [8, 6, 0, 0, 0])),
      chunk('tEXt', bytes('parameters\0a cat, 8k')),
      chunk('iTXt', bytes('Title\0\0\0\0\0Hello')),
      chunk('caBX', bytes('c2pa')),
      chunk('tIME', bytes([7, 234, 12, 20, 0, 0, 0])),
      chunk('IDAT', bytes([1, 2, 3])),
      chunk('IEND', bytes()),
    );
    const result = cleanImage(png);
    expect(result.findings.map((f) => f.label)).toEqual([
      '生成提示詞',
      '文字資料',
      '內容憑證（C2PA）',
      '修改時間',
    ]);
    const again = cleanImage(result.cleaned);
    expect(again.findings).toEqual([]);
    expect(String.fromCharCode(...result.cleaned)).toContain('IDAT');
  });

  test('WebP: removes EXIF and XMP chunks, clears VP8X flags and fixes the RIFF size', () => {
    const riffChunk = (type: string, data: Uint8Array) =>
      bytes(type, le32(data.length), data, data.length % 2 ? [0] : []);
    const body = bytes(
      'WEBP',
      riffChunk('VP8X', bytes([0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0])),
      riffChunk('VP8 ', bytes([1, 2, 3, 4])),
      riffChunk('EXIF', tiff()),
      riffChunk('XMP ', bytes('<x:xmpmeta/>')),
    );
    const webp = bytes('RIFF', le32(body.length), body);
    const result = cleanImage(webp);
    expect(result.findings.map((f) => f.label)).toContain('GPS 位置');
    const out = result.cleaned;
    const view = new DataView(out.buffer, out.byteOffset);
    expect(view.getUint32(4, true)).toBe(out.length - 8);
    expect(out[20]! & 0x0c).toBe(0);
    expect(cleanImage(out).findings).toEqual([]);
  });

  test('real JPEG fixture keeps orientation 6 after cleaning', () => {
    const file = new Uint8Array(
      readFileSync(new URL('../../../tests/fixtures/orientation-6.jpg', import.meta.url)),
    );
    const result = cleanImage(file);
    expect(result.findings[0]?.label).toBe('EXIF');
    expect(cleanImage(result.cleaned).findings.map((f) => f.label)).toEqual(['EXIF']);
  });

  test('rejects unsupported formats', () => {
    expect(() => cleanImage(bytes('GIF89a'))).toThrow('只支援');
  });
});

describe('signature', () => {
  const strokes = [
    {
      points: [
        { x: 10, y: 20 },
        { x: 30, y: 40 },
        { x: 50, y: 20 },
      ],
      width: 4,
      color: '#111111',
    },
    { points: [{ x: 60, y: 60 }], width: 2, color: '#1d4ed8' },
  ];
  test('crops to stroke bounds with padding', () => {
    // pad = 4 / 2 + 8 = 10
    expect(strokeBounds(strokes)).toEqual({ x: 0, y: 10, width: 70, height: 60 });
    expect(strokeBounds([])).toBeUndefined();
  });
  test('builds smooth paths and dots', () => {
    expect(strokePath(strokes[0]!.points)).toBe('M10 20Q30 40 40 30L50 20');
    expect(strokePath(strokes[1]!.points)).toBe('M60 60l0.1 0');
    const svg = signatureSvg(strokes)!;
    expect(svg).toContain('width="70" height="60"');
    expect(svg).toContain('d="M10 10Q30 30 40 20L50 10"');
    expect(signatureSvg([])).toBeUndefined();
  });
});

describe('launch checklist', () => {
  test('filters items by page type', () => {
    expect(itemsFor('lead').some((i) => i.id === 'checkout-test')).toBe(false);
    expect(itemsFor('product').some((i) => i.id === 'checkout-test')).toBe(true);
  });
  test('is ready only when every required item is done or not applicable', () => {
    const required = itemsFor('lead').filter((i) => i.required);
    const states = Object.fromEntries(required.map((i) => [i.id, 'done' as const]));
    expect(readiness('lead', states).ready).toBe(true);
    const first = required[0]!.id;
    expect(readiness('lead', { ...states, [first]: 'todo' }).blocking.map((i) => i.id)).toEqual([
      first,
    ]);
    const na = readiness('lead', { ...states, [first]: 'na' });
    expect(na.ready).toBe(true);
    expect(na.total).toBe(itemsFor('lead').length - 1);
  });
  test('exports CSV with a BOM and quoted notes', () => {
    const csv = checklistCsv('lead', { 'copy-proof': 'done' }, { 'copy-proof': '主管已核, 12/20' });
    expect(csv.startsWith('﻿分類,項目,類型,狀態,備註\n')).toBe(true);
    expect(csv).toContain('完成,"主管已核, 12/20"');
  });
});
