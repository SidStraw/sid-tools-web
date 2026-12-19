import { test, expect, type Locator, type Page } from '@playwright/test';
import { mountGallery } from '../helpers/component-gallery';

async function token(page: Page, name: string) {
  return page.evaluate((n) => {
    const probe = document.createElement('span');
    probe.style.color = `var(--color-${n})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, name);
}
async function ring(locator: Locator) {
  return locator.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      style: s.outlineStyle,
      width: s.outlineWidth,
      color: s.outlineColor,
      offset: s.outlineOffset,
    };
  });
}
async function expectRing(page: Page, locator: Locator) {
  expect(await ring(locator)).toEqual({
    style: 'solid',
    width: '2px',
    color: await token(page, 'focus'),
    offset: expect.stringMatching(/^-?2px$/),
  });
}
const bg = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).backgroundColor);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('tools/cron/');
  await expect(page.locator('#route-loading')).toBeHidden();
  await mountGallery(page);
});

test('buttons, table and chips follow Tab order, skip disabled controls and show the focus ring', async ({
  page,
}) => {
  await page.locator('#g-disclosure > summary').focus();
  for (const id of ['g-primary', 'g-secondary', 'g-danger', 'g-busy', 'g-table', 'g-chip']) {
    await page.keyboard.press('Tab');
    const focused = page.locator(`#${id}`);
    await expect(focused).toBeFocused();
    await expectRing(page, focused);
  }
  await page.keyboard.press('Tab');
  await expect(page.locator('#g-chip-on')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#g-chip-off')).not.toBeFocused();
  // Keyboard activation reaches the button like a click.
  await page.evaluate(() => {
    document.querySelector('#g-primary')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLElement).dataset.clicked = 'yes';
    });
  });
  await page.locator('#g-primary').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#g-primary')).toHaveAttribute('data-clicked', 'yes');
});

test('button hover, active, disabled and loading states come from tokens', async ({ page }) => {
  const primary = page.locator('#g-primary');
  expect(await bg(primary)).toBe(await token(page, 'accent'));
  await primary.hover();
  await expect.poll(() => bg(primary)).toBe(await token(page, 'accent-hover'));
  await page.mouse.down();
  await expect.poll(() => bg(primary)).toBe(await token(page, 'accent-active'));
  await page.mouse.up();
  const secondary = page.locator('#g-secondary');
  await secondary.hover();
  await expect.poll(() => bg(secondary)).toBe(await token(page, 'hover'));
  const disabled = page.locator('#g-disabled');
  expect(await bg(disabled)).toBe(await token(page, 'sunken'));
  expect(await disabled.evaluate((el) => getComputedStyle(el).color)).toBe(
    await token(page, 'ink-3'),
  );
  expect(await disabled.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  const busy = page.locator('#g-busy');
  expect(
    await busy.evaluate((el) => getComputedStyle(el, '::after').content.replaceAll('"', '')),
  ).toBe('處理中…');
  const width = (await busy.boundingBox())!.width;
  await busy.evaluate((el) => el.removeAttribute('aria-busy'));
  expect((await busy.boundingBox())!.width).toBe(width);
});

test('fields show focus, error and disabled states; select and file picker work from the keyboard', async ({
  page,
}) => {
  await page.locator('#g-sample-a').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  // The menu summary comes first, then the text input.
  await expect(page.locator('#g-input')).toBeFocused();
  await expectRing(page, page.locator('#g-input'));
  expect(await page.locator('#g-invalid').evaluate((el) => getComputedStyle(el).borderColor)).toBe(
    await token(page, 'danger'),
  );
  await page.keyboard.press('Tab');
  await expect(page.locator('#g-invalid')).toBeFocused();
  await page.keyboard.press('Tab');
  const select = page.locator('#g-select');
  await expect(select).toBeFocused();
  await expectRing(page, select);
  expect(await bg(select)).toBe(await token(page, 'surface'));
  await select.selectOption('YAML');
  await expect(select).toHaveValue('YAML');
  // Disabled input is skipped; the hidden native file input takes focus and rings its button.
  await page.keyboard.press('Tab');
  await expect(page.locator('#g-file')).toBeFocused();
  await expectRing(page, page.locator('#g-picker label'));
  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('Space');
  await chooser;
  await page.locator('#g-file').setInputFiles([
    { name: 'before.json', mimeType: 'application/json', buffer: Buffer.from('{}') },
    { name: 'after.json', mimeType: 'application/json', buffer: Buffer.from('{}') },
  ]);
  const files = page.locator('#g-picker [data-file-list] li');
  await expect(files).toHaveCount(2);
  await page.getByRole('button', { name: '移除 before.json' }).click();
  await expect(files).toHaveText([/after\.json/]);
  await expect(page.locator('#g-file')).toBeFocused();
  await page.locator('#g-picker').dispatchEvent('dragover', {
    dataTransfer: await page.evaluateHandle(() => new DataTransfer()),
  });
  await expect(page.locator('#g-picker')).toHaveAttribute('data-dragging', '');
  const drop = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File(['{}'], 'dropped.json', { type: 'application/json' }));
    return data;
  });
  await page.locator('#g-picker').dispatchEvent('drop', { dataTransfer: drop });
  await expect(page.locator('#g-picker')).not.toHaveAttribute('data-dragging', '');
  await expect(files).toHaveText([/dropped\.json/]);
  await expect(page.locator('#g-input-disabled')).toBeDisabled();
  expect(await bg(page.locator('#g-input-disabled'))).toBe(await token(page, 'sunken'));
});

test('sample menu and disclosure open, close and return focus from the keyboard', async ({
  page,
}) => {
  const menu = page.locator('#g-menu');
  const summary = menu.locator('summary');
  await page.locator('#g-sample-a').focus();
  await page.keyboard.press('Tab');
  await expect(summary).toBeFocused();
  await expectRing(page, summary);
  await page.keyboard.press('Enter');
  await expect(menu).toHaveAttribute('open', '');
  await page.keyboard.press('Tab');
  await expect(page.locator('#g-menu-1')).toBeFocused();
  await expectRing(page, page.locator('#g-menu-1'));
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open', '');
  await expect(summary).toBeFocused();
  await page.keyboard.press('Enter');
  await page.locator('#g-menu-2').click();
  await expect(menu).not.toHaveAttribute('open', '');
  await page.keyboard.press('Enter');
  await page.locator('#gallery-title').click();
  await expect(menu).not.toHaveAttribute('open', '');

  const disclosure = page.locator('#g-disclosure');
  await expect(
    page.getByRole('heading', { name: '支援範圍與限制', level: 3 }).first(),
  ).toBeVisible();
  await expect(disclosure.locator('.ui-disclosure-body')).toBeHidden();
  await page.locator('#g-file').focus();
  await page.keyboard.press('Tab');
  await expect(disclosure.locator('summary')).toBeFocused();
  await expectRing(page, disclosure.locator('summary'));
  await page.keyboard.press('Enter');
  await expect(disclosure.locator('.ui-disclosure-body')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(disclosure.locator('.ui-disclosure-body')).toBeHidden();
});

test('component text is at least 12px with 4.5:1 contrast, and the table scrolls by keyboard', async ({
  page,
}) => {
  const failures = await page.locator('#gallery').evaluate((root) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r = 0, g = 0, b = 0]: number[]) =>
      [r, g, b]
        .map((v) => v / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
    const background = (el: Element | null): number[] => {
      for (let node = el; node; node = node.parentElement) {
        const c = parse(getComputedStyle(node).backgroundColor);
        if (c.length === 3 || (c[3] ?? 0) > 0) return c;
      }
      return [255, 255, 255];
    };
    const out: string[] = [];
    for (const el of root.querySelectorAll('*')) {
      const text = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent?.trim())
        .join('');
      if (!text || !(el as HTMLElement).checkVisibility()) continue;
      const style = getComputedStyle(el);
      const fg = parse(style.color);
      if (fg.length === 4 && fg[3] === 0) continue; // loading label is drawn by ::after
      const [a, b] = [lum(fg), lum(background(el))].sort((x, y) => y - x);
      const ratio = (a! + 0.05) / (b! + 0.05);
      if (ratio < 4.5 || parseFloat(style.fontSize) < 12)
        out.push(`${text}: ${ratio.toFixed(2)} ${style.fontSize}`);
    }
    return out;
  });
  expect(failures).toEqual([]);
  const table = page.locator('#g-table');
  // Inline style attributes are blocked by CSP; CSSOM narrows the scroller instead.
  await table.evaluate((el) => (el.style.maxWidth = '280px'));
  await table.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => table.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});
