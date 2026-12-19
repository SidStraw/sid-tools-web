/** Open Graph / Twitter meta tags and length checks for share previews. */

export interface OgInput {
  title: string;
  description: string;
  image: string;
  url: string;
  siteName: string;
}

export interface OgIssue {
  field: keyof OgInput;
  message: string;
}

/** Display width: CJK and full-width characters count as 2, others 1. */
export function displayWidth(text: string): number {
  let width = 0;
  for (const c of text) width += /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/.test(c) ? 2 : 1;
  return width;
}

/** Cuts text to a display width, adding an ellipsis when shortened. */
export function truncateWidth(text: string, max: number): string {
  if (displayWidth(text) <= max) return text;
  let out = '';
  for (const c of text) {
    if (displayWidth(out + c) > max - 1) break;
    out += c;
  }
  return `${out}…`;
}

/** Approximate truncation widths per surface, in half-width units. */
export const previewLimits = {
  facebookTitle: 88,
  lineTitle: 64,
  googleTitle: 60,
  googleDescription: 160,
  description: 200,
} as const;

export function checkOg(input: OgInput): OgIssue[] {
  const issues: OgIssue[] = [];
  const title = displayWidth(input.title.trim());
  if (!input.title.trim()) issues.push({ field: 'title', message: '請填寫標題。' });
  else if (title > previewLimits.googleTitle)
    issues.push({
      field: 'title',
      message: `標題寬度 ${title}，Google 搜尋結果約 ${previewLimits.googleTitle} 後會截斷（中文 1 字算 2）。`,
    });
  const desc = displayWidth(input.description.trim());
  if (!input.description.trim())
    issues.push({ field: 'description', message: '請填寫描述，沒有描述時平台會自己抓頁面文字。' });
  else if (desc > previewLimits.googleDescription)
    issues.push({
      field: 'description',
      message: `描述寬度 ${desc}，超過 ${previewLimits.googleDescription} 的部分多數平台不會顯示。`,
    });
  if (!input.image.trim())
    issues.push({ field: 'image', message: '沒有分享圖，Facebook 和 LINE 會顯示小卡或沒有圖。' });
  else if (!/^https:\/\//.test(input.image.trim()))
    issues.push({ field: 'image', message: '分享圖要用 https 開頭的完整網址。' });
  if (input.url.trim() && !/^https?:\/\//.test(input.url.trim()))
    issues.push({ field: 'url', message: '頁面網址要用 http 或 https 開頭。' });
  return issues;
}

const attr = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function ogTags(input: OgInput): string {
  const v = {
    title: input.title.trim(),
    description: input.description.trim(),
    image: input.image.trim(),
    url: input.url.trim(),
    siteName: input.siteName.trim(),
  };
  const tags: string[] = [];
  if (v.title) tags.push(`<title>${attr(v.title)}</title>`);
  if (v.description) tags.push(`<meta name="description" content="${attr(v.description)}">`);
  if (v.url) tags.push(`<link rel="canonical" href="${attr(v.url)}">`);
  tags.push('<meta property="og:type" content="website">');
  if (v.siteName) tags.push(`<meta property="og:site_name" content="${attr(v.siteName)}">`);
  if (v.title) tags.push(`<meta property="og:title" content="${attr(v.title)}">`);
  if (v.description) tags.push(`<meta property="og:description" content="${attr(v.description)}">`);
  if (v.url) tags.push(`<meta property="og:url" content="${attr(v.url)}">`);
  if (v.image) tags.push(`<meta property="og:image" content="${attr(v.image)}">`);
  tags.push(`<meta name="twitter:card" content="${v.image ? 'summary_large_image' : 'summary'}">`);
  return tags.join('\n');
}

/** Host shown in previews, e.g. "example.com". */
export function previewHost(url: string): string {
  try {
    return new URL(url.trim()).host.replace(/^www\./, '');
  } catch {
    return '';
  }
}
