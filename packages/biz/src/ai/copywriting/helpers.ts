import { readText, type FieldSpec, type Values } from '../../format';
import { BASE_RULES, optionLabel, required, type AiToolSpec } from '../shared';

type Extra = Partial<Pick<FieldSpec, 'hint' | 'placeholder' | 'wide'>>;

export const text = (key: string, label: string, value: string, extra: Extra = {}): FieldSpec => ({
  key,
  label,
  kind: 'text',
  default: value,
  ...extra,
});

export const area = (
  key: string,
  label: string,
  value: string,
  rows = 4,
  extra: Extra = {},
): FieldSpec => ({ key, label, kind: 'textarea', rows, default: value, ...extra });

export const pick = (
  key: string,
  label: string,
  value: string,
  options: readonly { value: string; label: string }[],
  extra: Extra = {},
): FieldSpec => ({ key, label, kind: 'select', default: value, options, ...extra });

export const day = (key: string, label: string, value: string, extra: Extra = {}): FieldSpec => ({
  key,
  label,
  kind: 'date',
  default: value,
  ...extra,
});

interface TextToolConfig {
  id: string;
  fields: readonly FieldSpec[];
  /** Keys that must be filled in; the error names the field label. */
  required: readonly string[];
  /** Task, output format and length, appended after BASE_RULES. */
  task: string | ((values: Values) => string);
  /** Extra user-message lines derived from the values, such as computed dates. */
  extra?: (values: Values) => string[];
  limits?: readonly string[];
}

/**
 * Builds a text tool whose user message lists every filled field as
 * "label：value", so the prompt always carries exactly what the user entered.
 */
export function defineTool(config: TextToolConfig): AiToolSpec {
  const { id, fields } = config;
  return {
    id,
    fields,
    prompt(values) {
      for (const key of config.required) required(values, fields, key);
      const lines = fields.flatMap((field) => {
        const value = readText(values, field.key);
        if (!value) return [];
        if (field.kind === 'textarea') return [`${field.label}：\n${value}`];
        const shown = field.kind === 'select' ? optionLabel(fields, field.key, value) : value;
        return [`${field.label}：${shown}`];
      });
      const task = typeof config.task === 'function' ? config.task(values) : config.task;
      return {
        system: `${BASE_RULES}\n${task}`,
        user: [...lines, ...(config.extra?.(values) ?? [])].join('\n'),
      };
    },
    ...(config.limits ? { limits: config.limits } : {}),
  };
}

export const platformOptions = [
  { value: 'reels', label: 'IG Reels' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'shorts', label: 'YouTube Shorts' },
] as const;
