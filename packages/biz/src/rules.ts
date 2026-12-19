import type { ToolSpec } from './format';
import { adTools } from './rules/ads';
import { complianceTools } from './rules/compliance';
import { crmTools } from './rules/crm';
import { lineTools } from './rules/line';
import { productTools } from './rules/product';
import { promoTools } from './rules/promo';

export * from './rules/ads';
export * from './rules/compliance';
export * from './rules/crm';
export * from './rules/line';
export * from './rules/product';
export * from './rules/promo';

export const tools: readonly ToolSpec[] = [
  ...adTools,
  ...complianceTools,
  ...lineTools,
  ...promoTools,
  ...productTools,
  ...crmTools,
];
