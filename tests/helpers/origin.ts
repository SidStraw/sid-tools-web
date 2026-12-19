/** Preview server origin, matching playwright.config.ts (no trailing slash). */
export const origin = `http://127.0.0.1:${process.env.E2E_PORT ?? 4173}`;
