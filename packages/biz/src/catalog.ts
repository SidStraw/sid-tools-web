/**
 * Lightweight tool metadata for routing, navigation and SSG. Compute code
 * lives in one module per batch (`@sid-tools/biz/<module>`) and is loaded on
 * demand, so nothing here may import calculation logic.
 */
import { entries as finance } from './catalog/finance';
import { entries as utility } from './catalog/utility';
import { entries as analytics } from './catalog/analytics';
import { entries as taiwan } from './catalog/taiwan';
import { entries as rules } from './catalog/rules';
import { entries as ai } from './catalog/ai';
import { entries as aiCopywriting } from './catalog/ai-copywriting';
import { entries as aiMarketing } from './catalog/ai-marketing';
import { entries as aiService } from './catalog/ai-service';
import { entries as aiCrm } from './catalog/ai-crm';
import { entries as aiOther } from './catalog/ai-other';

import type { CatalogEntry } from './catalog/types';

export * from './catalog/types';

export const bizCatalog: readonly CatalogEntry[] = [
  ...finance,
  ...utility,
  ...analytics,
  ...taiwan,
  ...rules,
  ...ai,
  ...aiCopywriting,
  ...aiMarketing,
  ...aiService,
  ...aiCrm,
  ...aiOther,
];
