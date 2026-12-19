import { readdirSync, readFileSync } from 'node:fs';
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

const webRoot = new URL('../apps/web/', import.meta.url);
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const literalColor = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i;
/** Custom property declarations of the first :root block, whitespace-normalized. */
function rootDeclarations(css: string) {
  const block = /:root\s*\{([^}]*)\}/.exec(stripComments(css))?.[1] ?? '';
  return new Map(
    [...block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)].map((m) => [
      m[1]!,
      m[2]!.replace(/\s+/g, ' ').trim(),
    ]),
  );
}
const cssFiles = [
  ...readdirSync(new URL('src/', webRoot), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.css') && file !== 'tokens.css')
    .map((file) => `src/${file.replaceAll('\\', '/')}`),
  ...readdirSync(new URL('public/', webRoot))
    .filter((file) => file.endsWith('.css') && file !== '404.css')
    .map((file) => `public/${file}`),
].sort();

test('stylesheets other than tokens.css exist and are scanned', () => {
  expect(cssFiles).toEqual(
    expect.arrayContaining(['src/base.css', 'src/components.css', 'src/navigation.css']),
  );
});

test.each(cssFiles)('%s takes every color from tokens.css', (file) => {
  const css = stripComments(readFileSync(new URL(file, webRoot), 'utf8'));
  const offending = css.split('\n').filter((line) => literalColor.test(line));
  expect(offending).toEqual([]);
});

// 404.html is served without Vite, so 404.css declares the tokens it needs; they must match.
test('404.css only repeats tokens.css values and uses var() everywhere else', () => {
  const css = readFileSync(new URL('public/404.css', webRoot), 'utf8');
  const declared = rootDeclarations(css);
  const source = rootDeclarations(tokensCss);
  expect(declared.size).toBeGreaterThan(0);
  for (const [name, value] of declared) expect([name, value]).toEqual([name, source.get(name)]);
  const rest = stripComments(css).replace(/:root\s*\{[^}]*\}/, '');
  expect(rest.split('\n').filter((line) => literalColor.test(line))).toEqual([]);
});
