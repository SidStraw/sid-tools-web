/** Assembles a structured AI prompt from role, task, context and output format. */

export interface PromptParts {
  role: string;
  task: string;
  context: string;
  format: string;
  /** Things the answer must avoid or limits it must respect. */
  constraints: string;
}

export interface PromptCheck {
  key: keyof PromptParts;
  label: string;
  ok: boolean;
  advice: string;
}

const sections: [keyof PromptParts, string][] = [
  ['role', '角色'],
  ['task', '任務'],
  ['context', '背景'],
  ['format', '輸出格式'],
  ['constraints', '限制'],
];

export function buildPrompt(parts: PromptParts): string {
  const blocks: string[] = [];
  for (const [key, title] of sections) {
    const value = parts[key].trim();
    if (!value) continue;
    blocks.push(
      key === 'role' ? `你是${value.replace(/^(你是|擔任)/, '')}。` : `## ${title}\n${value}`,
    );
  }
  if (blocks.length) blocks.push('資訊不足時，先列出你需要我補充的內容，不要自行假設。');
  return blocks.join('\n\n');
}

/** Rule-based checks; each passed check is worth 20 points. */
export function checkPrompt(parts: PromptParts): { score: number; checks: PromptCheck[] } {
  const len = (s: string) => Array.from(s.trim()).length;
  const checks: PromptCheck[] = [
    {
      key: 'role',
      label: '角色',
      ok: len(parts.role) >= 2,
      advice: '寫出角色與專長，例如「有 5 年經驗的電商文案」。',
    },
    {
      key: 'task',
      label: '任務',
      ok: len(parts.task) >= 8,
      advice: '任務用動詞開頭，寫清楚要產出什麼、幾則。',
    },
    {
      key: 'context',
      label: '背景',
      ok: len(parts.context) >= 20,
      advice: '補上商品、對象、通路或品牌語氣，至少 20 字。',
    },
    {
      key: 'format',
      label: '輸出格式',
      ok: len(parts.format) >= 4,
      advice: '指定格式，例如條列、表格、字數上限。',
    },
    {
      key: 'constraints',
      label: '限制',
      ok: len(parts.constraints) >= 4,
      advice: '寫出不能做的事，例如不誇大療效、不用簡體字。',
    },
  ];
  return { score: checks.filter((c) => c.ok).length * 20, checks };
}
