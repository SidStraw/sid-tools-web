import { resolve } from 'node:path';
import { buildBundlePair } from '../helpers/bundle-build';
import { expect, test, type Page } from '../helpers/test';

/*
 * 防退化檢查（STW-47.12）：代表頁面在桌機與手機寬度下，
 * 可見文字不小於 12px、文字對比不低於 4.5:1、頁面沒有水平溢出。
 * 全部在頁面內用 getComputedStyle 計算，不依賴額外套件。
 */

type Pair = Awaited<ReturnType<typeof buildBundlePair>>;
let bundlePair: Promise<Pair> | undefined;
const fixture = (name: string) => resolve('tests/fixtures', name);
const reportFile = (value: unknown) => ({
  name: 'report.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(value)),
});

/** Each page is checked after it shows a result, so result panels are covered too. */
const pages: { name: string; path: string; prepare: (page: Page) => Promise<void> }[] = [
  {
    name: 'home (images)',
    path: './',
    prepare: async (page) => {
      await page
        .locator('#file-input')
        .setInputFiles([fixture('photo.jpg'), fixture('transparent.png')]);
      await page.locator('#start').click();
      await expect(page.locator('.result-row .status.complete')).toHaveCount(2, {
        timeout: 60_000,
      });
    },
  },
  {
    name: 'cron',
    path: 'tools/cron/',
    prepare: async (page) => {
      await page.locator('#demo').click();
      await page.locator('#run').click();
      await expect(page.locator('#output')).toBeVisible();
    },
  },
  {
    name: 'bundle-diff',
    path: 'tools/bundle-diff/',
    prepare: async (page) => {
      const pair = await (bundlePair ??= buildBundlePair());
      await page.locator('#base-file').setInputFiles(reportFile(pair.before));
      await page.locator('#candidate-file').setInputFiles(reportFile(pair.after));
      await page.locator('#budget').fill('0');
      await page.locator('#compare').click();
      await expect(page.locator('#budget-result')).toContainText('超過');
      await page.locator('#items summary').first().click();
    },
  },
  {
    name: 'git-diff',
    path: 'tools/git-diff/',
    prepare: async (page) => {
      await page.locator('#demo').click();
      await page.locator('#run').click();
      await expect(page.locator('#status')).toContainText('4 個檔案');
    },
  },
  {
    name: 'compose',
    path: 'tools/compose/',
    prepare: async (page) => {
      await page.locator('#demo-menu > summary').click();
      await page.locator('#demo').click();
      await page.locator('#run').click();
      await expect(page.locator('#report-state')).toHaveAttribute('data-state', 'complete');
    },
  },
  {
    name: 'biz form (roas)',
    path: 'biz/roas/',
    prepare: async (page) => {
      await expect(page.locator('.biz-metric-main dd')).toHaveText('4.00 倍');
    },
  },
  {
    name: 'biz custom (qr-code)',
    path: 'biz/qr-code/',
    prepare: async (page) => {
      await expect(page.locator('#qr-preview canvas')).toBeVisible();
    },
  },
];

interface Floor {
  failures: string[];
  overflow: string[];
  minFontSize: number;
  minContrast: number;
}

/**
 * Measures every visible text node owner in the document, shell included.
 * Finite CSS transitions (for example a button returning from its busy colors)
 * are awaited first, so slow machines never sample an in-between color.
 */
async function measure(page: Page) {
  await page.evaluate(() =>
    Promise.race([
      Promise.all(
        document
          .getAnimations()
          .filter(
            (a) =>
              a.playState === 'running' &&
              Number.isFinite(a.effect?.getComputedTiming().endTime ?? Infinity),
          )
          .map((a) => a.finished.catch(() => {})),
      ),
      // Never let a stalled animation block the measurement.
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]),
  );
  return page.evaluate((): Floor => {
    type Rgba = [number, number, number, number];
    const failures: string[] = [];
    const parse = (value: string): Rgba | null => {
      const m = /^rgba?\(([^)]+)\)$/.exec(value.trim());
      if (!m) return null;
      const [r = 0, g = 0, b = 0, a = 1] = m[1]!
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(Number);
      return [r, g, b, a];
    };
    const over = (top: Rgba, bottom: Rgba): Rgba => {
      const a = top[3];
      return [0, 1, 2].map((i) => top[i]! * a + bottom[i]! * (1 - a)).concat(1) as Rgba;
    };
    // Composite translucent backgrounds from the root down to the element.
    const backgroundOf = (el: Element): Rgba => {
      const layers: Rgba[] = [];
      for (let node: Element | null = el; node; node = node.parentElement) {
        const c = parse(getComputedStyle(node).backgroundColor);
        if (!c || c[3] === 0) continue;
        layers.push(c);
        if (c[3] >= 1) break;
      }
      return layers.reduceRight<Rgba>((acc, layer) => over(layer, acc), [255, 255, 255, 1]);
    };
    const opacityOf = (el: Element) => {
      let value = 1;
      for (let node: Element | null = el; node; node = node.parentElement)
        value *= Number(getComputedStyle(node).opacity);
      return value;
    };
    const luminance = ([r, g, b]: Rgba) =>
      [r, g, b]
        .map((v) => v / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
    let minFontSize = Infinity,
      minContrast = Infinity;
    for (const el of document.body.querySelectorAll('*')) {
      if (el.closest('svg, canvas, script, style, noscript, template')) continue;
      const text = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent?.trim())
        .join('');
      if (!text) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const style = getComputedStyle(el);
      const label = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} "${text.slice(0, 32)}"`;
      const fg = parse(style.color);
      if (!fg) {
        failures.push(`${label}: unparsed color ${style.color}`);
        continue;
      }
      if (fg[3] === 0) continue; // e.g. a busy label drawn by ::after
      const bg = backgroundOf(el);
      const shown = over([fg[0], fg[1], fg[2], fg[3] * opacityOf(el)], bg);
      const [hi, lo] = [luminance(shown), luminance(bg)].sort((x, y) => y - x);
      const ratio = (hi! + 0.05) / (lo! + 0.05);
      const size = parseFloat(style.fontSize);
      minFontSize = Math.min(minFontSize, size);
      minContrast = Math.min(minContrast, ratio);
      if (size < 12) failures.push(`${label}: font-size ${style.fontSize}`);
      if (ratio < 4.5) failures.push(`${label}: contrast ${ratio.toFixed(2)}`);
    }
    // Page-level horizontal overflow; list the widest offenders outside scroll containers.
    const root = document.documentElement;
    const overflow: string[] = [];
    if (root.scrollWidth > root.clientWidth) {
      overflow.push(`document ${root.scrollWidth}px > ${root.clientWidth}px`);
      for (const el of document.body.querySelectorAll('*')) {
        const rect = el.getBoundingClientRect();
        if (rect.right <= root.clientWidth + 0.5 || rect.width === 0) continue;
        const clipped = (node: Element | null): boolean => {
          for (let p = node?.parentElement ?? null; p && p !== document.body; p = p.parentElement)
            if (getComputedStyle(p).overflowX !== 'visible') return true;
          return false;
        };
        if (!clipped(el))
          overflow.push(`${el.tagName.toLowerCase()}.${el.className} right ${rect.right}`);
        if (overflow.length > 8) break;
      }
    }
    return { failures, overflow, minFontSize, minContrast };
  });
}

test.afterAll(async () => {
  if (bundlePair) await (await bundlePair).cleanup();
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test.describe(`design floor at ${viewport.width}px`, () => {
    test.use({ viewport });
    for (const target of pages) {
      test(`${target.name}: text ≥12px, contrast ≥4.5:1, no horizontal overflow`, async ({
        page,
      }) => {
        await page.goto(target.path);
        await expect(page.locator('#route-loading')).toBeHidden();
        await target.prepare(page);
        const floor = await measure(page);
        test.info().annotations.push({
          type: 'design-floor',
          description: `min font ${floor.minFontSize}px, min contrast ${floor.minContrast.toFixed(2)}`,
        });
        expect(floor.failures).toEqual([]);
        expect(floor.overflow).toEqual([]);
        expect(floor.minFontSize).toBeGreaterThanOrEqual(12);
      });
    }
  });
}
