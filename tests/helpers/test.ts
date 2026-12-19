import { test as base } from '@playwright/test';

export * from '@playwright/test';

/**
 * The router keeps #app-view inert until the route module has mounted, so
 * input typed earlier is ignored. Waiting here keeps tests from racing the
 * first mount on a busy machine. Failed loads are left to the test to assert.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page);
    page.goto = async (url, options) => {
      const response = await goto(url, options);
      await page
        .waitForFunction(() => !document.getElementById('app-view')?.inert, undefined, {
          timeout: 15_000,
        })
        .catch(() => {});
      return response;
    };
    await use(page);
  },
});
