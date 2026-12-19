import { describe, expect, test } from 'vite-plus/test';
import { bizCatalog } from '../catalog';
import { InputError, defaultValues, readText } from '../format';
import { tools } from './copywriting';
import { countdownSchedule } from './copywriting/campaign';

const textFields = (spec: (typeof tools)[number]) =>
  spec.fields.filter((f) => f.kind === 'text' || f.kind === 'textarea');

describe('copywriting tools', () => {
  test('ids are unique and listed in the catalog as ai tools', () => {
    const ids = tools.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      const entry = bizCatalog.find((e) => e.id === id);
      expect(entry?.module).toBe('ai');
    }
    expect(tools.length).toBeGreaterThanOrEqual(25);
  });

  test.each(tools.map((t) => [t.id, t] as const))(
    '%s starts the system prompt with the base rules and states a task',
    (_, spec) => {
      const { system } = spec.prompt(defaultValues(spec.fields));
      expect(system.startsWith('你是台灣電商團隊的文字助理。')).toBe(true);
      expect(system.split('\n').length).toBeGreaterThan(6);
      expect(system).toContain('待補');
    },
  );

  test.each(tools.map((t) => [t.id, t] as const))(
    '%s puts every default text value into the user message',
    (_, spec) => {
      const values = defaultValues(spec.fields);
      const { user } = spec.prompt(values);
      const missing = textFields(spec)
        .map((field) => readText(values, field.key))
        .filter((value) => value && !user.includes(value));
      expect(missing).toEqual([]);
    },
  );

  test.each(tools.map((t) => [t.id, t] as const))(
    '%s reports an empty required field by its label',
    (_, spec) => {
      const defaults = defaultValues(spec.fields);
      const messages = spec.fields
        .filter((f) => f.kind !== 'select' && f.kind !== 'date')
        .flatMap((field) => {
          try {
            spec.prompt({ ...defaults, [field.key]: '' });
            return [];
          } catch (error) {
            return error instanceof InputError ? [[field.label, error.message]] : [['', 'bad']];
          }
        });
      expect(messages.length).toBeGreaterThan(0);
      expect(messages.filter(([label, text]) => text !== `請填寫「${label}」。`)).toEqual([]);
    },
  );

  test('prompts carry what the user typed, not only defaults', () => {
    const spec = tools.find((t) => t.id === 'brand-name');
    const prompt = spec?.prompt({
      ...defaultValues(spec.fields),
      category: '寵物零食',
      positioning: '給小型犬的低敏點心',
    });
    expect(prompt?.user).toContain('品類：寵物零食');
    expect(prompt?.user).toContain('給小型犬的低敏點心');
  });

  test('select values appear as their labels', () => {
    const spec = tools.find((t) => t.id === 'short-video-script');
    const prompt = spec?.prompt({ ...defaultValues(spec.fields), platform: 'tiktok' });
    expect(prompt?.user).toContain('平台：TikTok');
  });

  test('seo-article states the requested length and avoids ranking promises', () => {
    const spec = tools.find((t) => t.id === 'seo-article');
    const prompt = spec?.prompt({ ...defaultValues(spec.fields), length: 'long' });
    expect(prompt?.system).toContain('3,000');
    expect(prompt?.system).toContain('不要宣稱文章能提升搜尋排名');
    expect(prompt?.system).toContain('H2');
  });

  test('social-post limits the versions to the selected channels', () => {
    const spec = tools.find((t) => t.id === 'social-post');
    const push = spec?.prompt({ ...defaultValues(spec.fields), channels: 'push' });
    expect(push?.system).toContain('LINE 推播、電子郵件');
    expect(push?.system).not.toContain('要產生的版本：Facebook 長文');
  });

  test('image-alt-text reminds that only the written description is used', () => {
    const spec = tools.find((t) => t.id === 'image-alt-text');
    expect(spec?.fields.find((f) => f.key === 'images')?.hint).toContain('不會讀取圖片');
  });
});

describe('launch countdown schedule', () => {
  test('counts back from the launch date with weekdays', () => {
    expect(countdownSchedule('2027-01-15')).toEqual([
      'D-7：1/8（週五）',
      'D-3：1/12（週二）',
      'D-1：1/14（週四）',
      'D-Day：1/15（週五）',
    ]);
  });

  test('crosses month and year boundaries', () => {
    expect(countdownSchedule('2027-01-03')[0]).toBe('D-7：12/27（週日）');
  });

  test('rejects a missing date', () => {
    expect(() => countdownSchedule('')).toThrow('請填寫「開賣日」。');
  });

  test('the prompt includes the computed dates', () => {
    const spec = tools.find((t) => t.id === 'launch-countdown-posts');
    const prompt = spec?.prompt({ ...defaultValues(spec.fields), date: '2027-02-01' });
    expect(prompt?.user).toContain('D-7：1/25（週一）');
  });
});
