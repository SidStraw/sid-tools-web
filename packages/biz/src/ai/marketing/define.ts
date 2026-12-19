import { readText, type FieldSpec, type Values } from '../../format';
import { BASE_RULES, optionLabel, required, type AiToolSpec } from '../shared';

/** For tools whose answer depends on platform features, prices or market numbers. */
export const NO_LIVE_DATA = [
  '你沒有即時資料：平台功能與規則、費率、搜尋量、成本與市場數字都會變動，你的資訊可能已過時。',
  '凡是來自你的推測而非使用者提供的資料，一律在句尾標「〔需自行查證〕」，不要捏造數字、百分比或日期。',
].join('\n');

interface ToolConfig {
  id: string;
  fields: readonly FieldSpec[];
  /** Field keys that must be filled before the prompt can be built. */
  need: readonly string[];
  /** Task, output format and length; appended after BASE_RULES. */
  task: string;
  limits: readonly string[];
  /** Extra lines for the user message, computed from the values. */
  derive?: (values: Values) => readonly string[];
}

function describe(fields: readonly FieldSpec[], values: Values, field: FieldSpec) {
  const raw = readText(values, field.key);
  if (!raw) return `${field.label}：未提供`;
  const text =
    (field.kind === 'select' ? optionLabel(fields, field.key, raw) : raw) + (field.unit ?? '');
  return raw.includes('\n') ? `${field.label}：\n${text}` : `${field.label}：${text}`;
}

/** Builds a tool whose user message lists every field and whose system prompt is BASE_RULES plus a task. */
export function defineTool(config: ToolConfig): AiToolSpec {
  const { id, fields, need, task, limits, derive } = config;
  return {
    id,
    fields,
    prompt(values) {
      for (const key of need) required(values, fields, key);
      const lines = fields.map((f) => describe(fields, values, f));
      return {
        system: `${BASE_RULES}\n${task}`,
        user: [...lines, ...(derive?.(values) ?? [])].join('\n'),
      };
    },
    limits,
  };
}
