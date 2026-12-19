import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from './format';
import {
  buildCues,
  buildPool,
  buildPrompt,
  buildSchema,
  buildUtmUrl,
  checkOg,
  checkPrompt,
  decideAccess,
  defaultSchemaValues,
  displayWidth,
  drawWinners,
  escapeWifi,
  findPii,
  idNumberCheck,
  maskPii,
  nameKey,
  normalizeUtm,
  ogTags,
  parseRobots,
  patternMatches,
  PhraseTable,
  rateForDuration,
  replacePhrases,
  restorePii,
  robotsAiCheck,
  schemaScript,
  schemaTypes,
  splitScript,
  taxIdCheck,
  taxIdTest,
  toSrt,
  toVtt,
  truncateWidth,
  uniformInt,
  utmBuilder,
  wifiPayload,
  wifiProblem,
  type SchemaType,
} from './utility';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });

describe('robots.txt', () => {
  const text = [
    'User-agent: *',
    'Disallow: /private',
    'Allow: /private/public',
    '',
    'User-agent: GPTBot',
    'user-agent: ccbot   # comment',
    'Disallow: /',
    'Allow: /blog/',
    '',
    'User-agent: Googlebot',
    'Disallow: /*.pdf$',
    'Sitemap: https://example.com/sitemap.xml',
    'nonsense line',
  ].join('\n');
  const robots = parseRobots(text);

  test('groups consecutive user-agent lines and collects sitemaps and invalid lines', () => {
    expect(robots.groups.map((g) => g.agents)).toEqual([['*'], ['gptbot', 'ccbot'], ['googlebot']]);
    expect(robots.sitemaps).toEqual(['https://example.com/sitemap.xml']);
    expect(robots.invalid.map((l) => l.line)).toEqual([13]);
  });
  test('matches the specific group case-insensitively, else *', () => {
    expect(decideAccess(robots, 'GPTBot', '/').allowed).toBe(false);
    expect(decideAccess(robots, 'CCBot', '/blog/post').allowed).toBe(true);
    expect(decideAccess(robots, 'ClaudeBot', '/').allowed).toBe(true);
    expect(decideAccess(robots, 'ClaudeBot', '/private/x')).toMatchObject({
      allowed: false,
      group: '*',
    });
  });
  test('longest match wins and allow wins ties', () => {
    expect(decideAccess(robots, 'ClaudeBot', '/private/public/page').allowed).toBe(true);
    const tie = parseRobots('User-agent: *\nDisallow: /page\nAllow: /page');
    expect(decideAccess(tie, 'X', '/page').allowed).toBe(true);
  });
  test('supports * and $ patterns', () => {
    expect(patternMatches('/*.pdf$', '/files/a.pdf')).toBe(true);
    expect(patternMatches('/*.pdf$', '/files/a.pdf?x=1')).toBe(false);
    expect(patternMatches('/fish*', '/fishing')).toBe(true);
    expect(patternMatches('/fish', '/Fish')).toBe(false);
    expect(patternMatches('/商品', '/%E5%95%86%E5%93%81/1')).toBe(true);
    expect(decideAccess(robots, 'Googlebot', '/doc.pdf').allowed).toBe(false);
  });
  test('empty disallow allows everything and no robots.txt allows all', () => {
    const open = parseRobots('User-agent: *\nDisallow:');
    expect(decideAccess(open, 'GPTBot', '/').allowed).toBe(true);
    expect(decideAccess(parseRobots(''), 'GPTBot', '/')).toEqual({ allowed: true, group: '' });
  });
  test('tool reports blocked AI crawlers by purpose', () => {
    const result = run(robotsAiCheck);
    // Default blocks GPTBot, CCBot, Google-Extended (training) and nothing else.
    expect(result.metrics[0]?.value).toBe('3 / 14 隻');
    expect(result.metrics[2]?.value).toBe('0 / 3');
    expect(result.notes?.[0]).toContain('AI 搜尋爬蟲都放行');
    const cart = run(robotsAiCheck, { path: '/cart/1' });
    expect(cart.metrics[0]?.value).toBe('14 / 14 隻');
    expect(cart.notes?.join('')).toContain('Googlebot');
    expect(() => run(robotsAiCheck, { path: 'cart' })).toThrow(InputError);
  });
});

describe('form tools', () => {
  test('tax ID check counts valid, invalid and new-rule-only numbers', () => {
    const result = run(taxIdCheck, { list: '22099131\n12345678\n00000005\n\n' });
    expect(result.metrics.map((m) => m.value)).toEqual(['2 / 3 筆', '1 筆', '1 筆']);
    expect(result.tables?.[0]?.rows[1]).toEqual([
      '2',
      '12345678',
      '不通過',
      '檢查碼不符，可能有數字打錯。',
    ]);
    expect(() => run(taxIdCheck, { list: '  ' })).toThrow('至少一筆');
  });
  test('tax ID generator lists the requested count', () => {
    const result = run(taxIdTest, { count: '5' });
    expect(result.tables?.[0]?.rows).toHaveLength(5);
    expect(() => run(taxIdTest, { count: '51' })).toThrow('不能大於 50');
  });
  test('ID check detects kinds and explains failures', () => {
    const result = run(idNumberCheck);
    const rows = result.tables?.[0]?.rows ?? [];
    expect(rows.map((r) => r[3])).toEqual([
      '通過',
      '通過',
      '通過',
      '通過',
      '通過',
      '通過',
      '不通過',
    ]);
    expect(rows[2]?.[4]).toBe('新式居留證');
    const forced = run(idNumberCheck, { list: '12345678', kind: 'tax' });
    expect(forced.tables?.[0]?.rows[0]?.[3]).toBe('不通過');
  });
  test('UTM builder lowercases values and makes one link per KOL', () => {
    const result = run(utmBuilder);
    expect(result.tables?.[0]?.rows[0]?.[1]).toBe(
      'https://example.com/products/coffee?utm_source=instagram&utm_medium=social&utm_campaign=2026-xmas-sale',
    );
    expect(result.notes?.[0]).toContain('小寫');
    const kol = run(utmBuilder, { scenario: 'kol', kols: 'Amy Chen\n小美', content: 'Reel' });
    expect(kol.tables?.[0]?.rows.map((r) => r[0])).toEqual(['amy-chen', '小美']);
    expect(kol.tables?.[0]?.rows[1]?.[1]).toContain('utm_source=%E5%B0%8F%E7%BE%8E');
    expect(kol.tables?.[0]?.rows[0]?.[1]).toContain('utm_content=reel');
    expect(() => run(utmBuilder, { scenario: 'kol' })).toThrow(InputError);
    expect(() => run(utmBuilder, { url: 'ftp://x' })).toThrow('完整網址');
  });
  test('UTM URL keeps other query parameters and the hash', () => {
    expect(
      buildUtmUrl('https://a.tw/p?id=3&utm_source=old#top', {
        source: 'fb',
        medium: 'social',
        campaign: 'x',
      }),
    ).toBe('https://a.tw/p?id=3&utm_source=fb&utm_medium=social&utm_campaign=x#top');
    expect(normalizeUtm('  Summer  Sale ')).toBe('summer-sale');
  });
});

describe('WiFi payload', () => {
  test('escapes special characters', () => {
    expect(escapeWifi('a;b,c:d"e\\f')).toBe('a\\;b\\,c\\:d\\"e\\\\f');
    expect(wifiPayload({ ssid: 'Cafe;5G', password: 'p:ss', security: 'WPA', hidden: false })).toBe(
      'WIFI:T:WPA;S:Cafe\\;5G;P:p\\:ss;;',
    );
    expect(wifiPayload({ ssid: 'Open', password: 'x', security: 'nopass', hidden: true })).toBe(
      'WIFI:T:nopass;S:Open;H:true;;',
    );
  });
  test('reports fixable problems', () => {
    expect(wifiProblem({ ssid: '', password: '', security: 'WPA', hidden: false })).toContain(
      '網路名稱',
    );
    expect(wifiProblem({ ssid: 'a', password: 'short', security: 'WPA', hidden: false })).toContain(
      '8 到 63',
    );
    expect(
      wifiProblem({ ssid: 'a', password: '', security: 'nopass', hidden: false }),
    ).toBeUndefined();
  });
});

describe('subtitles', () => {
  const options = { rate: 300, maxChars: 16, offset: 0, pause: 0.3 };
  test('splits at punctuation, merges short clauses and drops trailing commas', () => {
    const pieces = splitScript(
      '大家好，今天介紹三款咖啡。第一款是衣索比亞淺焙，帶有莓果香氣！',
      16,
    );
    expect(pieces.map((p) => p.text)).toEqual([
      '大家好 今天介紹三款咖啡',
      '第一款是衣索比亞淺焙',
      '帶有莓果香氣！',
    ]);
    expect(pieces.map((p) => p.endsSentence)).toEqual([true, false, true]);
  });
  test('splits long clauses evenly without breaking numbers', () => {
    const pieces = splitScript('一二三四五六七八九十一二三四五六七八九十', 16);
    expect(pieces.map((p) => p.text.length)).toEqual([10, 10]);
    expect(splitScript('現在下單到 12 月 25 日都免運', 10).map((p) => p.text)).toEqual([
      '現在下單到 12',
      '月 25 日都免運',
    ]);
  });
  test('times cues by speaking rate and pauses after sentences', () => {
    // 300 chars/min → 0.2 s per char; 「大家好。」 = 3 chars = 0.6 s
    const cues = buildCues('大家好。歡迎收看節目。', options);
    expect(cues[0]).toEqual({ start: 0, end: 0.6000000000000001, text: '大家好' });
    expect(cues[1]?.start).toBeCloseTo(0.9);
    expect(cues[1]?.end).toBeCloseTo(0.9 + 1.2);
    expect(toSrt(cues)).toBe(
      '1\n00:00:00,000 --> 00:00:00,600\n大家好\n\n2\n00:00:00,900 --> 00:00:02,100\n歡迎收看節目\n',
    );
    expect(toVtt(cues).startsWith('WEBVTT\n\n00:00:00.000 --> 00:00:00.600\n大家好')).toBe(true);
  });
  test('derives the rate that fills a given video length', () => {
    // 9 spoken chars, one pause of 0.3 s, 3.3 s video → 9 chars in 3 s = 180/min
    expect(rateForDuration('大家好。歡迎收看節目。', options, 3.3)).toBeCloseTo(180);
  });
});

describe('PII masking', () => {
  const text =
    '收件人：王小明\n電話 0912-345-678，市話 (02)2345-6789 #12\nEmail: ming@example.com\n地址：台北市中山區南京東路二段100巷5號3樓\n身分證 A123456789，卡號 4111 1111 1111 1111\n請跟陳大華確認，王小明說週五可收。';

  test('finds explicit formats and labeled names', () => {
    const found = findPii(text, { guesses: false }).map((m) => [m.kind, m.text]);
    expect(found).toEqual([
      ['name', '王小明'],
      ['phone', '0912-345-678'],
      ['phone', '(02)2345-6789 #12'],
      ['email', 'ming@example.com'],
      ['address', '台北市中山區南京東路二段100巷5號3樓'],
      ['id', 'A123456789'],
      ['card', '4111 1111 1111 1111'],
    ]);
  });
  test('guesses names from surnames and context when enabled', () => {
    const names = findPii(text, { guesses: true })
      .filter((m) => m.kind === 'name')
      .map((m) => [m.text, m.guess]);
    expect(names).toEqual([
      ['王小明', false],
      ['陳大華', true],
      ['王小明', true],
    ]);
    expect(findPii('方便的方式', { guesses: true })).toEqual([]);
  });
  test('masks with stable placeholders and restores the reply', () => {
    const masked = maskPii(text, findPii(text, { guesses: true }));
    expect(masked.text).toContain('收件人：【姓名A】');
    expect(masked.text).toContain('【姓名A】說週五');
    expect(masked.text).toContain('請跟【姓名B】確認');
    expect(masked.text).not.toContain('0912');
    expect(masked.mapping.filter((m) => m.kind === 'name')).toHaveLength(2);
    const reply = '已通知【姓名A】，並寄信到【EmailA】。';
    expect(restorePii(reply, masked.mapping)).toEqual({
      text: '已通知王小明，並寄信到ming@example.com。',
      restored: 2,
    });
  });
  test('8-digit numbers and handles are guesses', () => {
    const found = findPii('統編 22099131，IG：@coffee.tw', { guesses: true });
    expect(found.map((m) => [m.kind, m.text, m.guess])).toEqual([
      ['taxId', '22099131', true],
      ['account', '@coffee.tw', true],
    ]);
    expect(findPii('統編 22099131', { guesses: false })).toEqual([]);
  });
});

describe('prompt builder', () => {
  const parts = {
    role: '電商文案',
    task: '寫 3 則 Instagram 貼文',
    context: '商品是淺焙濾掛咖啡，對象是 25 到 35 歲上班族，品牌語氣輕鬆。',
    format: '每則 80 字內，附 3 個 hashtag',
    constraints: '',
  };
  test('assembles sections in order and skips empty ones', () => {
    const prompt = buildPrompt(parts);
    expect(prompt.startsWith('你是電商文案。\n\n## 任務\n寫 3 則')).toBe(true);
    expect(prompt).not.toContain('## 限制');
    expect(buildPrompt({ ...parts, role: '你是資深客服' })).toContain('你是資深客服。');
    expect(buildPrompt({ role: '', task: '', context: '', format: '', constraints: '' })).toBe('');
  });
  test('scores 20 points per filled part', () => {
    const check = checkPrompt(parts);
    expect(check.score).toBe(80);
    expect(check.checks.filter((c) => !c.ok).map((c) => c.key)).toEqual(['constraints']);
  });
});

describe('schema JSON-LD', () => {
  test.each(Object.keys(schemaTypes) as SchemaType[])('%s builds from its defaults', (type) => {
    const result = buildSchema(type, defaultSchemaValues(type));
    expect(result.problems).toEqual([]);
    expect(result.data?.['@type']).toBe(type);
  });
  test('product includes an offer and omits empty fields', () => {
    const data = buildSchema('Product', defaultSchemaValues('Product')).data!;
    expect(data.offers).toEqual({
      '@type': 'Offer',
      price: 350,
      priceCurrency: 'TWD',
      availability: 'https://schema.org/InStock',
      url: 'https://example.com/products/drip',
    });
    expect(data).not.toHaveProperty('gtin13');
    expect(data).not.toHaveProperty('aggregateRating');
  });
  test('FAQ pairs questions and answers', () => {
    const data = buildSchema('FAQPage', defaultSchemaValues('FAQPage')).data!;
    expect(data.mainEntity).toHaveLength(2);
    expect(buildSchema('FAQPage', { faq: '只有問題？' }).problems).toEqual([
      '第 1 組問答缺少答案。',
    ]);
  });
  test('reports missing required fields and bad URLs', () => {
    const values = { ...defaultSchemaValues('Product'), name: '', image: 'coffee.jpg' };
    expect(buildSchema('Product', values).problems).toEqual([
      '請填寫「商品名稱」。',
      '「商品圖片網址」要是 http 或 https 開頭的完整網址。',
    ]);
    expect(buildSchema('BreadcrumbList', { items: '首頁' }).problems[0]).toContain('第 1 行');
  });
  test('script tag escapes < so JSON cannot end the tag', () => {
    expect(schemaScript({ name: '</script>' })).toContain('\\u003c/script>');
  });
});

describe('share preview', () => {
  test('measures CJK as double width and truncates', () => {
    expect(displayWidth('ab中文')).toBe(6);
    expect(truncateWidth('一二三四五', 6)).toBe('一二…');
    expect(truncateWidth('短', 6)).toBe('短');
  });
  test('flags long titles, missing image and non-https image', () => {
    const base = {
      title: '標題',
      description: '描述',
      image: 'https://a.tw/og.jpg',
      url: 'https://a.tw/',
      siteName: 'A',
    };
    expect(checkOg(base)).toEqual([]);
    expect(checkOg({ ...base, title: '很'.repeat(31) })[0]?.message).toContain('寬度 62');
    expect(checkOg({ ...base, image: '' })[0]?.field).toBe('image');
    expect(checkOg({ ...base, image: 'http://a.tw/og.jpg' })[0]?.message).toContain('https');
  });
  test('generates escaped meta tags', () => {
    const tags = ogTags({ title: 'A "B" & C', description: 'd', image: '', url: '', siteName: '' });
    expect(tags).toContain('<meta property="og:title" content="A &quot;B&quot; &amp; C">');
    expect(tags).toContain('content="summary"');
  });
});

describe('lucky draw', () => {
  test('normalizes names: width, case and leading @', () => {
    expect(nameKey('@ＡＢＣ ')).toBe('abc');
    expect(nameKey('Amy')).toBe(nameKey('amy'));
  });
  test('builds unique, weighted and raw pools', () => {
    const list = '@amy\nAmy\nBen\n\nＢｅｎ\nCat';
    expect(buildPool(list, 'unique').map((e) => [e.name, e.tickets])).toEqual([
      ['amy', 1],
      ['Ben', 1],
      ['Cat', 1],
    ]);
    expect(buildPool(list, 'weighted').map((e) => e.tickets)).toEqual([2, 2, 1]);
    expect(buildPool(list, 'raw')).toHaveLength(5);
  });
  test('uniformInt rejects values in the biased tail', () => {
    const values = [2 ** 32 - 1, 7];
    // max 3: limit = 2^32 - (2^32 % 3) = 4294967295, so 2^32-1 is rejected.
    expect(uniformInt(3, () => values.shift()!)).toBe(1);
  });
  test('draws without repeats using ticket weights', () => {
    const pool = [
      { name: 'A', tickets: 1 },
      { name: 'B', tickets: 3 },
      { name: 'C', tickets: 1 },
    ];
    // Ticket 1 of 5 falls in B's range (1–3); then 0 of 2 → A.
    const draws = [1, 0];
    const winners = drawWinners(pool, 2, () => draws.shift()!);
    expect(winners.map((w) => w.name)).toEqual(['B', 'A']);
    expect(
      drawWinners(pool, 10)
        .map((w) => w.name)
        .sort(),
    ).toEqual(['A', 'B', 'C']);
  });
});

describe('Taiwan phrase replacement', () => {
  const table = new PhraseTable()
    .load('軟件 軟體|軟件包 套件|質量 品質')
    .load([['充電寶', '行動電源']]);
  test('uses longest match and reports replacements', () => {
    const result = replacePhrases('這個軟件包和軟件，充電寶質量好', table);
    expect(result.text).toBe('這個套件和軟體，行動電源品質好');
    expect(result.replacements).toEqual([
      { from: '軟件包', to: '套件', count: 1, review: false },
      { from: '軟件', to: '軟體', count: 1, review: false },
      { from: '充電寶', to: '行動電源', count: 1, review: false },
      { from: '質量', to: '品質', count: 1, review: true },
    ]);
  });
  test('keeps skipped source phrases', () => {
    expect(replacePhrases('質量和軟件', table, new Set(['質量'])).text).toBe('質量和軟體');
  });
});
