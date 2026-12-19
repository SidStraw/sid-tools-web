import { readNumber, readText, type FieldSpec, type Values } from '../../format';
import { optionLabel } from '../shared';

/** Limit shown on every tool that handles member data. */
export const PRIVACY_LIMIT =
  '請不要貼上姓名、電話、Email、地址等可識別個人的資料，改用代稱、等級或統計數字。';

/** Limit shown on every tool whose output may become a message to members. */
export const REVIEW_LIMIT =
  '優惠金額、期限與成本請自行核對；寄送行銷訊息前要確認會員同意接收，並提供退訂方式。';

const numericKinds = new Set(['number', 'money', 'percent', 'integer']);

/**
 * Turns the filled fields into "label：value" lines for the user message.
 * Numeric fields are validated; empty optional fields are skipped.
 */
export function describe(fields: readonly FieldSpec[], values: Values, keys: readonly string[]) {
  const lines: string[] = [];
  for (const key of keys) {
    const spec = fields.find((f) => f.key === key);
    const raw = readText(values, key);
    if (!spec || !raw) continue;
    const numeric = numericKinds.has(spec.kind);
    if (numeric) readNumber(values, fields, key);
    const shown = spec.kind === 'select' ? optionLabel(fields, key, raw) : raw;
    const unit = numeric ? (spec.unit ?? '') : '';
    lines.push(
      spec.kind === 'textarea' ? `${spec.label}：\n${shown}` : `${spec.label}：${shown}${unit}`,
    );
  }
  return lines.join('\n');
}
