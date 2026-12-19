import type { AiToolSpec } from './shared';
import { tools as ads } from './marketing/ads';
import { tools as outreach } from './marketing/outreach';
import { tools as partner } from './marketing/partner';
import { tools as strategy } from './marketing/strategy';

export const tools: readonly AiToolSpec[] = [...ads, ...outreach, ...partner, ...strategy];
