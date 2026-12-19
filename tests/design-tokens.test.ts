import { readFileSync } from 'node:fs';
import { expect, test } from 'vite-plus/test';

const tokensCss = readFileSync(new URL('../apps/web/src/tokens.css', import.meta.url), 'utf8');
const tokens = new Map(
  [...tokensCss.matchAll(/--(color-[a-z0-9-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [
    m[1]!,
    m[2]!.toLowerCase(),
  ]),
);
function color(name: string) {
  const value = tokens.get(`color-${name}`);
  if (!value) throw new Error(`Missing token --color-${name}`);
  return value;
}
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
/** WCAG 2.x contrast ratio between two opaque colors. */
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const surfaces = ['surface', 'canvas', 'sunken', 'hover', 'accent-subtle'];
const textPairs: [string, string][] = [
  ...surfaces.flatMap((bg) =>
    ['ink', 'ink-2', 'ink-3', 'accent'].map((fg) => [fg, bg] as [string, string]),
  ),
  ...['accent', 'accent-hover', 'accent-active', 'danger', 'danger-hover'].map(
    (bg) => ['on-accent', bg] as [string, string],
  ),
  ...['success', 'warning', 'danger', 'info'].flatMap((tone) => [
    [tone, `${tone}-bg`] as [string, string],
    [tone, 'surface'] as [string, string],
    ['ink', `${tone}-bg`] as [string, string],
    ['ink-2', `${tone}-bg`] as [string, string],
  ]),
  ...['diff-add', 'diff-del'].flatMap((bg) => [
    ['ink', bg] as [string, string],
    ['ink-2', bg] as [string, string],
  ]),
];

test.each(textPairs)('text --color-%s on --color-%s reaches 4.5:1', (fg, bg) => {
  expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(4.5);
});

test.each(surfaces)('focus ring on --color-%s reaches 3:1', (bg) => {
  expect(contrast(color('focus'), color(bg))).toBeGreaterThanOrEqual(3);
});

test.each(['surface', 'canvas', 'sunken'])('control border on --color-%s reaches 3:1', (bg) => {
  expect(contrast(color('border-strong'), color(bg))).toBeGreaterThanOrEqual(3);
});

test('components.css takes every color from tokens', () => {
  const css = readFileSync(new URL('../apps/web/src/components.css', import.meta.url), 'utf8');
  expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
});
