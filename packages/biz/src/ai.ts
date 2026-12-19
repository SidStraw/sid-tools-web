export * from './ai/providers';
export type { AiToolSpec } from './ai/shared';
import type { AiToolSpec } from './ai/shared';
import { tools as pilot } from './ai/pilot';
import { tools as copywriting } from './ai/copywriting';
import { tools as marketing } from './ai/marketing';
import { tools as service } from './ai/service';
import { tools as crm } from './ai/crm';
import { tools as other } from './ai/other';

export const tools: readonly AiToolSpec[] = [
  ...pilot,
  ...copywriting,
  ...marketing,
  ...service,
  ...crm,
  ...other,
];
