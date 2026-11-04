import type { Page } from '@playwright/test';
export async function openToolMenu(page: Page) {
  const toggle = page.locator('#menu-toggle');
  if (await toggle.isVisible()) {
    const open = await page.locator('#tool-menu').evaluate((el) => (el as HTMLDetailsElement).open);
    if (!open) await toggle.click();
  }
}
export async function navigateTool(page: Page, label: string) {
  await openToolMenu(page);
  await page
    .getByRole('navigation', { name: '工具選單' })
    .getByRole('link', { name: label, exact: true })
    .click();
}
