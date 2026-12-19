import type { ToolSpec } from './format';
import { adTools } from './rules/ads';
import { productTools } from './rules/product';
import { promoTools } from './rules/promo';

export * from './rules/ads';
export * from './rules/product';
export * from './rules/promo';

export const tools: readonly ToolSpec[] = [...adTools, ...productTools, ...promoTools];
