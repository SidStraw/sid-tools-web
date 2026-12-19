import type { AiToolSpec } from './shared';
import { tools as brand } from './copywriting/brand';
import { tools as campaign } from './copywriting/campaign';
import { tools as page } from './copywriting/page';
import { tools as social } from './copywriting/social';

export const tools: readonly AiToolSpec[] = [...brand, ...page, ...campaign, ...social];
