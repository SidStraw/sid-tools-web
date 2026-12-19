import { readNumber, readText, type FieldOption, type FieldSpec, type Values } from '../../format';
import { BASE_RULES, optionLabel, required, type AiToolSpec } from '../shared';

/** Declarative AI tool: the user message is built from the fields in order. */
export interface ToolDef {
  id: string;
  fields: readonly FieldSpec[];
  /** Field keys that must not be empty. */
  required: readonly string[];
  /** Task rules appended after BASE_RULES, one line each. */
  system: readonly string[];
  /** Extra user-message lines computed from validated input (for example a price floor). */
  extra?: (values: Values) => readonly string[];
  limits?: readonly string[];
}

const numeric = new Set(['number', 'money', 'percent', 'integer']);

export function defineTool(def: ToolDef): AiToolSpec {
  return {
    id: def.id,
    fields: def.fields,
    ...(def.limits ? { limits: def.limits } : {}),
    prompt(values) {
      for (const key of def.required) required(values, def.fields, key);
      const lines: string[] = [];
      for (const f of def.fields) {
        const raw = readText(values, f.key);
        if (raw === '') continue;
        if (numeric.has(f.kind)) {
          readNumber(values, def.fields, f.key);
          lines.push(`${f.label}：${raw}${f.unit ?? ''}`);
        } else if (f.kind === 'select') {
          lines.push(`${f.label}：${optionLabel(def.fields, f.key, raw)}`);
        } else if (f.kind === 'textarea') {
          lines.push(`${f.label}：\n${raw}`);
        } else {
          lines.push(`${f.label}：${raw}`);
        }
      }
      lines.push(...(def.extra?.(values) ?? []));
      return { system: [BASE_RULES, ...def.system].join('\n'), user: lines.join('\n') };
    },
  };
}

export const text = (
  key: string,
  label: string,
  value: string,
  extra: Partial<FieldSpec> = {},
): FieldSpec => ({ key, label, kind: 'text', default: value, ...extra });

export const area = (
  key: string,
  label: string,
  value: string,
  rows = 4,
  extra: Partial<FieldSpec> = {},
): FieldSpec => ({ key, label, kind: 'textarea', rows, default: value, ...extra });

export const pick = (
  key: string,
  label: string,
  value: string,
  options: readonly FieldOption[],
  extra: Partial<FieldSpec> = {},
): FieldSpec => ({ key, label, kind: 'select', default: value, options, ...extra });

export const num = (
  kind: 'money' | 'integer' | 'percent' | 'number',
  key: string,
  label: string,
  value: string,
  extra: Partial<FieldSpec> = {},
): FieldSpec => ({ key, label, kind, default: value, ...extra });

/** Options whose value equals their label. */
export const plain = (...labels: string[]): FieldOption[] =>
  labels.map((label) => ({ value: label, label }));
