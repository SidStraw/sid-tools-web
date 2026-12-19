import type { AiToolSpec } from './shared';
import { tools as analysis } from './crm/analysis';
import { tools as campaigns } from './crm/campaigns';
import { tools as programs } from './crm/programs';

export const tools: readonly AiToolSpec[] = [...campaigns, ...programs, ...analysis];
