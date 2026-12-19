import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from './format';
import {
  adLandingMatch,
  adWordingCheck,
  campaignCountdown,
  chatAdCopyCheck,
  chatAdStaffing,
  extractFacts,
  largestRemainder,
  trackingInventory,
} from './rules';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });
const facts = (text: string) =>
  Object.fromEntries([...extractFacts(text)].map(([k, v]) => [k, [...v]]));

describe('ad landing match', () => {
  test('normalizes discounts, dates, thresholds and codes', () => {
    expect(facts('全館 8 折、精選 9.5 折、會員 79折，滿額折抵 100 元')).toMatchObject({
      折扣: ['20% off', '5% off', '21% off'],
      價格: ['100 元'],
    });
    expect(facts('滿NT$1,500 折 100，code: abc12，2027-05-10 截止，5 月 1 日開始')).toMatchObject({
      滿額門檻: ['滿 1500 元'],
      優惠碼: ['ABC12'],
      日期: ['5/10', '5/1'],
    });
    expect(facts('限時 20% OFF')).toMatchObject({ 折扣: ['20% off'] });
  });
  test('flags contradictions and items missing on the page', () => {
    const result = run(adLandingMatch);
    expect(result.tables![0]!.rows.map((r) => `${r[0]}:${r[3]}:${r[4]}`)).toEqual([
      '價格:一致:—',
      '折扣:矛盾:高',
      '滿額門檻:矛盾:高',
      '日期:矛盾:中',
      '優惠碼:一致:—',
    ]);
    expect(result.metrics[0]).toMatchObject({ value: '3 項', tone: 'bad' });
    const missing = run(adLandingMatch, { ad: '輸入優惠碼 SALE10', page: '歡迎選購' });
    expect(missing.tables![0]!.rows[0]?.slice(2)).toEqual(['沒有提到', '廣告有、頁面沒有', '中']);
    expect(missing.metrics[0]?.tone).toBe('warn');
  });
  test('lists page-only facts as low severity and passes matching copy', () => {
    const result = run(adLandingMatch, { ad: '新品上市', page: '售價 $990' });
    expect(result.tables![0]!.rows).toEqual([
      ['價格', '沒有提到', '990 元', '頁面有、廣告沒有', '低'],
    ]);
    expect(result.metrics[0]).toMatchObject({ value: '0 項', tone: 'good' });
  });
  test('requires both texts', () => {
    expect(() => run(adLandingMatch, { ad: '' })).toThrow('廣告文案');
    expect(() => run(adLandingMatch, { page: '' })).toThrow('到達頁文字');
  });
});

describe('ad wording check', () => {
  test('flags food medical claims, exaggerations and superlatives with their basis', () => {
    const result = run(adWordingCheck);
    expect(result.metrics.map((m) => m.value)).toEqual(['高', '1 個', '3 個', '2 個']);
    const rows = result.tables![0]!.rows;
    expect(rows.map((r) => `${r[0]}:${r[2]}`)).toEqual([
      '第一:中',
      '降血壓:高',
      '增強抵抗力:中',
      '美白:中',
    ]);
    expect(rows[1]?.[4]).toContain('食品安全衛生管理法第 28 條第 2 項');
    expect(rows[1]?.[5]).toContain('60 萬元以上 500 萬元以下');
  });
  test('judges the same word differently by category', () => {
    const cosmetic = run(adWordingCheck, { category: 'cosmetic', text: '美白肌膚，淡化細紋' });
    expect(cosmetic.metrics[0]).toMatchObject({ value: '低', tone: 'good' });
    expect(
      cosmetic.tables!.find((t) => t.caption === '通常可使用的詞句')!.rows.map((r) => r[0]),
    ).toEqual(['美白肌膚', '淡化細紋']);
  });
  test('reports the longest overlapping phrase only once', () => {
    const rows = run(adWordingCheck, { category: 'cosmetic', text: '可以消腫止痛' }).tables![0]!
      .rows;
    expect(rows.map((r) => r[0])).toEqual(['消腫止痛']);
  });
  test('applies the health food rule unless licensed', () => {
    const text = '本產品是健康食品';
    expect(run(adWordingCheck, { text }).tables![0]!.rows[0]?.[3]).toBe('非健康食品標示健康食品');
    expect(run(adWordingCheck, { text, licensed: 'true' }).metrics[0]?.value).toBe('低');
  });
  test('checks alcohol warnings', () => {
    const missing = run(adWordingCheck, { category: 'alcohol', text: '夏日限定精釀啤酒' });
    expect(missing.tables![0]!.rows.map((r) => `${r[0]}:${r[2]}`)).toEqual([
      '禁止酒駕:高',
      '飲酒過量，有害健康:中',
    ]);
    const ok = run(adWordingCheck, {
      category: 'alcohol',
      text: '夏日精釀啤酒。禁止酒駕，飲酒過量，有害健康。',
    });
    expect(ok.metrics[0]?.value).toBe('低');
  });
  test('applies the drug rule to general products', () => {
    const result = run(adWordingCheck, { category: 'general', text: '這款枕頭可以治療失眠' });
    expect(result.tables![0]!.rows[0]?.slice(0, 1)).toEqual(['治療']);
    expect(result.tables![0]!.rows[0]?.[4]).toBe('藥事法第 69 條');
  });
  test('rejects empty text and unknown categories', () => {
    expect(() => run(adWordingCheck, { text: '' })).toThrow('廣告文案');
    expect(() => run(adWordingCheck, { category: 'drug' })).toThrow(InputError);
  });
});

describe('tracking inventory', () => {
  test('lists selected trackers and Taiwan reminders', () => {
    const result = run(trackingInventory);
    expect(result.tables![0]!.rows.map((r) => `${r[0]}:${r[2]}:${r[3]}`)).toEqual([
      'Google Analytics 4:_ga、_ga_<container-id>:2 年',
      'Meta 像素:_fbp:官方開發者文件未列',
    ]);
    expect(result.tables!.map((t) => t.caption)).toEqual(['追蹤工具盤點', '台灣規定提醒']);
    expect(result.metrics[2]?.value).toBe('4 項');
  });
  test('adds EU consent rules and unknown-cookie notes', () => {
    const result = run(trackingInventory, { eu: 'true', hotjar: 'true' });
    expect(result.tables!.at(-1)?.caption).toBe('歐盟規定提醒');
    expect(result.metrics[2]).toMatchObject({ value: '10 項', tone: 'warn' });
    expect(result.notes?.join('')).toContain('Hotjar');
  });
  test('requires at least one tracker', () => {
    expect(() => run(trackingInventory, { ga4: 'false', meta: 'false' })).toThrow('至少勾選');
  });
});

describe('chat ad staffing', () => {
  test('computes conversations, staff and slot coverage', () => {
    const result = run(chatAdStaffing);
    // 3,000 ÷ 6 = 500 clicks × 30% = 150 chats × 4 min = 10 h ÷ 5 h = 2 people
    expect(result.metrics.slice(0, 3).map((m) => m.value)).toEqual(['2 人', '150 則', '10 小時']);
    const slots = result.tables![0]!.rows;
    expect(slots.map((r) => r[1])).toEqual(['6 則', '18 則', '30 則', '21 則', '57 則', '18 則']);
    expect(slots[0]?.[4]).toBe('—');
    expect(slots[2]?.[4]).toBe('是');
    expect(result.tables![1]!.rows[0]).toEqual(['2027-01-04（一）', '2027-01-11（一）']);
  });
  test('splits integers with the largest remainder method', () => {
    expect(largestRemainder(150, [8, 4, 2, 4, 4, 2])).toEqual([50, 25, 13, 25, 25, 12]);
    expect(largestRemainder(1, [1, 1, 1])).toEqual([1, 0, 0]);
    expect(largestRemainder(0, [1, 2])).toEqual([0, 0]);
  });
  test('needs more people online when slots get busy', () => {
    const rows = run(chatAdStaffing, { budget: '30000', minutes: '10' }).tables![0]!.rows;
    // 18–22: 570 chats ÷ 4 h = 142.5/h × 10 ÷ 60 → 24 people
    expect(rows[4]?.[3]).toBe('24 人');
  });
  test('handles zero budget and rejects bad dates', () => {
    const result = run(chatAdStaffing, { budget: '0' });
    expect(result.metrics[0]?.value).toBe('0 人');
    expect(result.metrics[3]?.value).toBe('沒有');
    expect(() => run(chatAdStaffing, { start: '2027/01/04' })).toThrow('YYYY-MM-DD');
  });
});

describe('chat ad copy check', () => {
  test('passes length rules and flags writing suggestions', () => {
    const result = run(chatAdCopyCheck);
    expect(result.metrics.map((m) => m.value)).toEqual(['0 項', '2 項', '9 字', '3 組']);
    const rows = result.tables![0]!.rows;
    expect(rows.find((r) => r[0] === '要求加好友')?.[3]).toContain('加好友、加入line好友');
    expect(rows.find((r) => r[0] === 'LINE 寫法')?.[2]).toBe('不符合');
    expect(rows.find((r) => r[0] === '初始訊息字數')?.[2]).toBe('不檢查');
  });
  test('flags over-length fields and too many FAQ groups', () => {
    const faq = Array.from({ length: 6 }, (_, i) => `問題${i}｜回答${i}`).join('\n');
    const result = run(chatAdCopyCheck, {
      title: '一二三四五六七八九十一二三四五六七八九十一',
      faq,
      questionMax: '2',
    });
    const failed = result
      .tables![0]!.rows.filter((r) => r[2] === '不符合' && r[4] === '一定要改')
      .map((r) => r[0]);
    expect(failed).toEqual([
      '標題字數',
      'FAQ 組數',
      'FAQ 1 問題',
      'FAQ 2 問題',
      'FAQ 3 問題',
      'FAQ 4 問題',
      'FAQ 5 問題',
      'FAQ 6 問題',
    ]);
    expect(result.metrics[0]?.tone).toBe('bad');
  });
  test('flags initial messages without a reply prompt', () => {
    const rows = run(chatAdCopyCheck, { message: '歡迎光臨山嵐。' }).tables![0]!.rows;
    expect(rows.find((r) => r[0] === '引導回覆')?.[2]).toBe('不符合');
  });
  test('rejects malformed FAQ lines and empty fields', () => {
    expect(() => run(chatAdCopyCheck, { faq: '只有問題' })).toThrow('FAQ 第 1 行');
    expect(() => run(chatAdCopyCheck, { title: '' })).toThrow('廣告標題');
    expect(() => run(chatAdCopyCheck, { message: '' })).toThrow('初始訊息');
  });
});

describe('campaign countdown', () => {
  test('counts phases backwards and splits at the last shipping day', () => {
    const result = run(campaignCountdown);
    expect(result.tables![0]!.rows.map((r) => `${r[0]}:${r[1]?.slice(0, 10)}:${r[3]}`)).toEqual([
      '蓄水期:2027-03-24:21 天',
      '預購期:2027-04-14:14 天',
      '衝刺期:2027-04-28:5 天',
      '母親節檔期:2027-05-03:4 天',
      '出貨截止後:2027-05-07:3 天',
      '檔期後:2027-05-10:7 天',
    ]);
    expect(result.metrics.map((m) => m.value)).toEqual(['2027-03-24（三）', '54 天', '0 項']);
  });
  test('ends the sprint on an early shipping cut-off', () => {
    const result = run(campaignCountdown, { lastShip: '2027-04-30' });
    const rows = result.tables![0]!.rows;
    expect(rows[2]?.slice(0, 3)).toEqual(['衝刺期', '2027-04-26（一）', '2027-04-30（五）']);
    expect(rows.map((r) => r[0])).not.toContain('母親節檔期');
    expect(result.notes?.join('')).toContain('早於檔期開始');
  });
  test('uses consultation wording for services and warns on short phases and overlaps', () => {
    const result = run(campaignCountdown, {
      kind: 'service',
      sprint: '2',
      lastShip: '',
      otherStart: '2027-05-14',
    });
    const rows = result.tables![0]!.rows;
    expect(rows[1]?.[0]).toBe('諮詢期');
    expect(rows[1]?.[4]).toContain('開始聊天廣告');
    expect(result.notes).toEqual([
      '衝刺期只有 2 天，短於 3 天，廣告可能來不及累積成效。',
      '和下一個檔期重疊 3 天，兩檔的廣告受眾和預算要分開規劃。',
    ]);
  });
  test('rejects an end date before the start', () => {
    expect(() => run(campaignCountdown, { end: '2027-05-01' })).toThrow('不能早於開始日');
    expect(() => run(campaignCountdown, { start: '' })).toThrow('檔期開始日');
  });
});
