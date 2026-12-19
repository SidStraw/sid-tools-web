import { origin } from '../helpers/origin';
import { isNavRoute, routes } from '../../apps/web/src/routes';
import { test, expect } from '@playwright/test';
import { navigateTool, openToolMenu } from '../helpers/navigation';

const navRoutes = routes.filter(isNavRoute);
test('desktop sidebar groups every tool once and scrolls independently of the tool', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  await expect(page.locator('#route-loading')).toBeHidden();
  const nav = page.getByRole('navigation', { name: '工具選單' });
  await expect(nav.getByRole('heading')).toHaveText([
    '圖片與樣式',
    'API 與資料',
    '程式碼與套件',
    '網站效能與 SEO',
    '部署與排程',
    '商業工具',
  ]);
  const hrefs = await nav
    .getByRole('link')
    .evaluateAll((links) => links.map((el) => el.getAttribute('href')));
  expect(hrefs).toHaveLength(navRoutes.length);
  expect(new Set(hrefs).size).toBe(navRoutes.length);
  await expect(page.locator('#menu-toggle')).toBeHidden();
  await expect(nav.locator('[aria-current="page"]')).toHaveText('圖片壓縮');
  const header = await page.locator('.site-header').boundingBox();
  const main = await page.locator('main').boundingBox();
  expect(main!.x).toBeGreaterThanOrEqual(header!.width);
  await page.screenshot({ path: info.outputPath('desktop.png'), fullPage: false });
  for (const width of [1101, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('.intro-decoration')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await page.screenshot({ path: info.outputPath('desktop-narrow.png') });
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.evaluate(() => window.scrollTo(0, 500));
  expect((await page.locator('.site-header').boundingBox())!.y).toBe(0);
  const scroll = await page.evaluate(() => scrollY);
  await nav.getByRole('link', { name: 'Dockerfile 審查', exact: true }).scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
  expect(await page.locator('#tool-menu').evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await navigateTool(page, 'Dockerfile 審查');
  await expect(nav.locator('[aria-current="page"]')).toHaveText('Dockerfile 審查');
});

test('mobile drawer manages focus, dismissal, scrolling and SPA switching without losing input', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('tools/json-diff/');
  await expect(page.locator('#route-loading')).toBeHidden();
  await page.locator('#before').fill('{"keep":1}');
  const toggle = page.locator('#menu-toggle'),
    close = page.locator('#menu-close');
  await expect(toggle).toBeVisible();
  await expect(page.getByRole('navigation')).toBeHidden();
  expect((await page.locator('h1').boundingBox())!.y).toBeLessThan(200);
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: '探索工具' })).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(await page.locator('#site-content').evaluate((el) => (el as HTMLElement).inert)).toBe(
    true,
  );
  await expect(page.locator('.tool-nav [aria-current="page"]')).toBeFocused();
  await page.screenshot({ path: info.outputPath('mobile-open.png') });
  await close.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(
    page.getByRole('link', { name: navRoutes.at(-1)!.label, exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(page.locator('#before')).toHaveValue('{"keep":1}');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await openToolMenu(page);
  await page.locator('.nav-backdrop').click({ position: { x: 380, y: 100 } });
  await expect(toggle).toBeFocused();
  await expect(page.getByRole('navigation')).toBeHidden();
  await openToolMenu(page);
  await close.click();
  await expect(toggle).toBeFocused();
  await page.evaluate(() => {
    document.documentElement.dataset.navSession = 'same';
  });
  await navigateTool(page, 'Cron 預覽');
  await expect(page).toHaveURL(/tools\/cron\/$/);
  await expect(page.locator('#route-loading')).toBeHidden();
  await expect(page.locator('h1')).toBeFocused();
  await expect(page.getByRole('navigation')).toBeHidden();
  expect(await page.locator('#site-content').evaluate((el) => (el as HTMLElement).inert)).toBe(
    false,
  );
  expect(await page.evaluate(() => document.documentElement.dataset.navSession)).toBe('same');
  await openToolMenu(page);
  await page.goBack();
  await expect(page).toHaveURL(/tools\/json-diff\/$/);
  await expect(page.getByRole('navigation')).toBeHidden();
  for (const width of [320, 768, 1100]) {
    await page.setViewportSize({ width, height: 700 });
    await openToolMenu(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await close.click();
  }
  await page.setViewportSize({ width: 320, height: 700 });
  await page.screenshot({ path: info.outputPath('mobile-closed.png') });
});

test('breakpoint changes and failed navigation release the drawer and keep the page usable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('./');
  await expect(page.locator('#route-loading')).toBeHidden();
  await openToolMenu(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole('navigation')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.locator('#site-content').evaluate((el) => (el as HTMLElement).inert)).toBe(
    false,
  );
  expect(await page.evaluate(() => document.documentElement.classList.contains('nav-open'))).toBe(
    false,
  );
  await page.setViewportSize({ width: 390, height: 700 });
  await expect(page.getByRole('navigation')).toBeHidden();
  await expect(page.locator('#menu-toggle')).toBeFocused();
  await page.route('**/assets/json-diff-*.js', (route) => route.abort(), { times: 1 });
  await navigateTool(page, 'JSON 差異');
  await expect(page.locator('#route-message')).toContainText('載入失敗');
  await expect(page.getByRole('navigation')).toBeHidden();
  expect(await page.locator('#site-content').evaluate((el) => (el as HTMLElement).inert)).toBe(
    false,
  );
  await page.locator('#route-retry').click();
  await expect(page).toHaveURL(/tools\/json-diff\/$/);
  await expect(page.locator('#route-loading')).toBeHidden();
});

test('SSG navigation remains usable on mobile without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 700 },
  });
  const page = await context.newPage();
  await page.goto(`${origin}/`);
  await expect(page.locator('#menu-toggle')).toBeVisible();
  await page.locator('#menu-toggle').click();
  await expect(page.getByRole('navigation', { name: '工具選單' }).getByRole('link')).toHaveCount(
    navRoutes.length,
  );
  await expect(page.getByRole('navigation').getByRole('heading')).toHaveCount(6);
  await page.getByRole('link', { name: 'Dockerfile 審查', exact: true }).click();
  await expect(page).toHaveURL(/tools\/dockerfile-review\/$/);
  await expect(page.locator('h1')).toContainText('Dockerfile');
  await context.close();
});

test('a tap before the media change event opens the drawer and its late event cannot close it', async ({
  page,
}) => {
  await page.addInitScript(`
    const originalMatchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      const media = originalMatchMedia(query);
      if (query === '(max-width: 1100px)') {
        const add = media.addEventListener.bind(media);
        media.addEventListener = (type, listener, options) => {
          if (type === 'change') window.flushNavigationResize = () => listener.call(media, new Event('change'));
          else add(type, listener, options);
        };
      }
      return media;
    };
  `);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('./');
  await expect(page.locator('#route-loading')).toBeHidden();
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.locator('#menu-toggle')).toBeVisible();
  // Desktop details.open is deliberately still true until the delayed callback.
  expect(await page.locator('#tool-menu').evaluate((el) => (el as HTMLDetailsElement).open)).toBe(
    true,
  );
  await openToolMenu(page);
  await expect(page.getByRole('dialog', { name: '探索工具' })).toBeVisible();
  await page.evaluate(() =>
    (window as unknown as { flushNavigationResize: () => void }).flushNavigationResize(),
  );
  await expect(page.getByRole('dialog', { name: '探索工具' })).toBeVisible();
  await navigateTool(page, 'Cron 預覽');
  await expect(page).toHaveURL(/tools\/cron\/$/);
  await expect(page.getByRole('navigation')).toBeHidden();
});

test('the shell states privacy once, in a footer without a tagline', async ({ page }) => {
  for (const path of ['./', 'tools/cron/']) {
    await page.goto(path);
    await expect(page.locator('#route-loading')).toBeHidden();
    const footer = page.locator('.site-footer');
    await expect(footer).toContainText('資料在你的瀏覽器處理，不經過本站伺服器。');
    await expect(footer).toContainText('Cloudflare Web Analytics');
    await expect(footer).not.toContainText('開發與營運的小工具');
    await expect(page.locator('#tool-menu-panel')).not.toContainText('在你的裝置處理');
    const shellText = await page.evaluate(() =>
      [...document.querySelectorAll('.site-header, .site-footer, #route-loading, noscript')]
        .map((el) => el.textContent ?? '')
        .join('\n'),
    );
    expect(shellText.match(/瀏覽器處理|裝置處理|資料不上傳/g)).toHaveLength(1);
  }
});

test('the shell matches the page canvas and marks the current tool with a tint, not a side bar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('tools/cron/');
  await expect(page.locator('#route-loading')).toBeHidden();
  const shell = await page.evaluate(() => {
    const probe = (name: string) => {
      const el = document.createElement('span');
      el.style.color = `var(--color-${name})`;
      document.body.append(el);
      const value = getComputedStyle(el).color;
      el.remove();
      return value;
    };
    const active = getComputedStyle(document.querySelector('.tool-nav [aria-current="page"]')!);
    const footer = document.querySelector<HTMLElement>('.site-footer')!;
    const heading = getComputedStyle(document.querySelector('.nav-group h2')!);
    return {
      themeColor: document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content,
      colorSchemeMeta: document.querySelector<HTMLMetaElement>('meta[name=color-scheme]')!.content,
      colorScheme: getComputedStyle(document.documentElement).colorScheme,
      body: getComputedStyle(document.body).backgroundColor,
      canvas: probe('canvas'),
      activeBg: active.backgroundColor,
      activeWeight: active.fontWeight,
      activeShadow: active.boxShadow,
      activeBorder: active.borderLeftWidth,
      subtle: probe('accent-subtle'),
      footerSize: parseFloat(getComputedStyle(footer).fontSize),
      footerLines: Math.round(
        footer.querySelector('p')!.getBoundingClientRect().height /
          parseFloat(getComputedStyle(footer.querySelector('p')!).lineHeight),
      ),
      headingSize: parseFloat(heading.fontSize),
    };
  });
  expect(shell.themeColor).toBe('#f7f8f7');
  expect(shell.colorSchemeMeta).toBe('light');
  expect(shell.colorScheme).toBe('light');
  expect(shell.body).toBe(shell.canvas);
  expect(shell.activeBg).toBe(shell.subtle);
  expect(shell.activeWeight).toBe('600');
  expect(shell.activeShadow).toBe('none');
  expect(shell.activeBorder).toBe('0px');
  expect(shell.footerSize).toBeGreaterThanOrEqual(12);
  expect(shell.headingSize).toBeGreaterThanOrEqual(12);
  expect(shell.footerLines).toBe(1);
  const footerBox = await page.locator('.site-footer p').boundingBox();
  const brandBox = await page.locator('.footer-brand').boundingBox();
  expect(Math.abs(footerBox!.y - brandBox!.y)).toBeLessThan(4);
});
