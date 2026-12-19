/** UTM link building with consistent lowercase parameter values. */

export const utmScenarios = {
  kol: { label: 'KOL／網紅合作', source: '', medium: 'social' },
  facebook: { label: 'Facebook 貼文', source: 'facebook', medium: 'social' },
  instagram: { label: 'Instagram 貼文', source: 'instagram', medium: 'social' },
  line: { label: 'LINE 官方帳號', source: 'line', medium: 'social' },
  email: { label: '電子報', source: 'newsletter', medium: 'email' },
  ads: { label: '付費社群廣告', source: 'facebook', medium: 'paid_social' },
} as const;
export type UtmScenario = keyof typeof utmScenarios;

/** Lowercase, trimmed, inner whitespace → hyphen; GA4 treats case as different values. */
export function normalizeUtm(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '-');
}

export interface UtmParams {
  source: string;
  medium: string;
  campaign: string;
  content?: string;
  term?: string;
}

/** Adds UTM parameters, keeping the URL's other query parameters and hash. */
export function buildUtmUrl(base: string, params: UtmParams): string {
  const url = new URL(base);
  const entries: [string, string | undefined][] = [
    ['utm_source', params.source],
    ['utm_medium', params.medium],
    ['utm_campaign', params.campaign],
    ['utm_content', params.content],
    ['utm_term', params.term],
  ];
  for (const [key, value] of entries) {
    url.searchParams.delete(key);
    if (value) url.searchParams.set(key, value);
  }
  return url.toString();
}

/** Parses the landing URL; returns undefined when it is not http(s). */
export function parseLandingUrl(raw: string): URL | undefined {
  const value = raw.trim();
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : undefined;
  } catch {
    return undefined;
  }
}
