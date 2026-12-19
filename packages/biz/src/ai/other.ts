import type { AiToolSpec } from './shared';
import { tools as analytics } from './other/analytics';
import { tools as hospitality } from './other/hospitality';
import { tools as product } from './other/product';
import { tools as restaurant } from './other/restaurant';
import { tools as work } from './other/work';

export const tools: readonly AiToolSpec[] = [
  ...product,
  ...analytics,
  ...restaurant,
  ...hospitality,
  ...work,
];
