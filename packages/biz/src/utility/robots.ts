/** robots.txt parsing and matching following RFC 9309. */

export interface RobotsRule {
  allow: boolean;
  path: string;
  line: number;
}

export interface RobotsGroup {
  agents: string[];
  rules: RobotsRule[];
}

export interface ParsedRobots {
  groups: RobotsGroup[];
  sitemaps: string[];
  /** Line numbers and text of lines that are not valid records. */
  invalid: { line: number; text: string }[];
}

export function parseRobots(text: string): ParsedRobots {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  const invalid: { line: number; text: string }[] = [];
  let current: RobotsGroup | undefined;
  // A user-agent line after rules starts a new group; consecutive ones share it.
  let lastWasAgent = false;
  text.split(/\r\n|\r|\n/).forEach((rawLine, index) => {
    const line = index + 1;
    const content = rawLine.replace(/#.*$/, '').trim();
    if (!content) return;
    const colon = content.indexOf(':');
    if (colon < 0) {
      invalid.push({ line, text: rawLine.trim() });
      return;
    }
    const key = content.slice(0, colon).trim().toLowerCase();
    const value = content.slice(colon + 1).trim();
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      return;
    }
    lastWasAgent = false;
    if (key === 'allow' || key === 'disallow') {
      if (!current) {
        invalid.push({ line, text: rawLine.trim() });
        return;
      }
      // An empty disallow means "nothing is disallowed" and adds no rule.
      if (value) current.rules.push({ allow: key === 'allow', path: value, line });
      return;
    }
    if (key === 'sitemap') {
      sitemaps.push(value);
      return;
    }
    // Crawl-delay, Host and other extensions are allowed but not used for access.
    if (!/^[a-z-]+$/.test(key)) invalid.push({ line, text: rawLine.trim() });
  });
  return { groups, sitemaps, invalid };
}

/** Percent-encodes characters that are not URL-safe so patterns and paths compare alike. */
function normalizePath(path: string): string {
  return path
    .replace(/%[0-9a-f]{2}/gi, (m) => m.toUpperCase())
    .replace(/[^\x21-\x7e]/g, (c) =>
      [...new TextEncoder().encode(c)]
        .map((b) => `%${b.toString(16).toUpperCase().padStart(2, '0')}`)
        .join(''),
    );
}

/** True when a robots.txt path pattern (with * and $) matches the path. */
export function patternMatches(pattern: string, path: string): boolean {
  const normalized = normalizePath(pattern);
  const anchored = normalized.endsWith('$');
  const body = anchored ? normalized.slice(0, -1) : normalized;
  const regex = new RegExp(
    `^${body
      .split('*')
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*')}${anchored ? '$' : ''}`,
  );
  return regex.test(normalizePath(path));
}

export interface AccessDecision {
  allowed: boolean;
  /** Which group applied: the matched user-agent, '*' or none. */
  group: string;
  rule?: RobotsRule;
}

/** Decides whether a crawler product token may fetch a path. */
export function decideAccess(robots: ParsedRobots, token: string, path: string): AccessDecision {
  const lower = token.toLowerCase();
  let matched = robots.groups.filter((g) => g.agents.includes(lower));
  let group = token;
  if (!matched.length) {
    matched = robots.groups.filter((g) => g.agents.includes('*'));
    group = matched.length ? '*' : '';
  }
  const rules = matched.flatMap((g) => g.rules);
  let best: RobotsRule | undefined;
  let bestLength = -1;
  for (const rule of rules) {
    if (!patternMatches(rule.path, path)) continue;
    const length = normalizePath(rule.path).length;
    // Longest match wins; on a tie, allow wins (least restrictive).
    if (length > bestLength || (length === bestLength && rule.allow && best && !best.allow)) {
      best = rule;
      bestLength = length;
    }
  }
  return best ? { allowed: best.allow, group, rule: best } : { allowed: true, group };
}

export type CrawlerPurpose = 'training' | 'search' | 'user' | 'engine';

export const crawlerPurposes: Record<CrawlerPurpose, string> = {
  training: '模型訓練',
  search: 'AI 搜尋',
  user: '使用者要求時讀取',
  engine: '一般搜尋引擎',
};

export interface Crawler {
  token: string;
  owner: string;
  purpose: CrawlerPurpose;
}

/** Product tokens published by each operator; checked 2026-12-20. */
export const aiCrawlers: readonly Crawler[] = [
  { token: 'GPTBot', owner: 'OpenAI', purpose: 'training' },
  { token: 'OAI-SearchBot', owner: 'OpenAI', purpose: 'search' },
  { token: 'ChatGPT-User', owner: 'OpenAI', purpose: 'user' },
  { token: 'ClaudeBot', owner: 'Anthropic', purpose: 'training' },
  { token: 'Claude-SearchBot', owner: 'Anthropic', purpose: 'search' },
  { token: 'Claude-User', owner: 'Anthropic', purpose: 'user' },
  { token: 'Google-Extended', owner: 'Google', purpose: 'training' },
  { token: 'Applebot-Extended', owner: 'Apple', purpose: 'training' },
  { token: 'PerplexityBot', owner: 'Perplexity', purpose: 'search' },
  { token: 'Perplexity-User', owner: 'Perplexity', purpose: 'user' },
  { token: 'CCBot', owner: 'Common Crawl', purpose: 'training' },
  { token: 'meta-externalagent', owner: 'Meta', purpose: 'training' },
  { token: 'Bytespider', owner: 'ByteDance', purpose: 'training' },
  { token: 'Amazonbot', owner: 'Amazon', purpose: 'training' },
  { token: 'Googlebot', owner: 'Google', purpose: 'engine' },
  { token: 'Bingbot', owner: 'Microsoft', purpose: 'engine' },
];
