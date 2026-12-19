/** Field input kinds the shared form renderer knows how to draw and parse. */
export type FieldKind =
  | 'number'
  | 'money'
  | 'percent'
  | 'integer'
  | 'text'
  | 'textarea'
  | 'select'
  | 'toggle'
  | 'date';

export interface FieldOption {
  value: string;
  label: string;
}

export interface FieldSpec {
  key: string;
  label: string;
  kind: FieldKind;
  /** Initial value as the input's string value; toggles use 'true' or 'false'. */
  default: string;
  options?: readonly FieldOption[];
  /** Short unit shown after the input, such as 元, %, 件. */
  unit?: string;
  /** One short sentence shown under the field. */
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  rows?: number;
  /** Span the full form width. */
  wide?: boolean;
}

/** Raw form values keyed by field key, always strings as read from inputs. */
export type Values = Readonly<Record<string, string>>;

export type Tone = 'good' | 'warn' | 'bad';

export interface Metric {
  label: string;
  value: string;
  tone?: Tone;
  note?: string;
}

export interface ResultTable {
  caption: string;
  headers: readonly string[];
  rows: readonly (readonly string[])[];
  /** Sources or references listed under the table (http/https only). */
  links?: readonly { text: string; href: string }[];
  /** Offer this table as a CSV download with this file name. */
  csv?: string;
}

/** Generated text the user copies or downloads as-is (JSON-LD, SQL, CSV). */
export interface CodeBlock {
  label: string;
  text: string;
  /** Offer a download with this file name. */
  filename?: string;
}

export interface ToolResult {
  /** Headline numbers; the first one is the main answer. */
  metrics: readonly Metric[];
  tables?: readonly ResultTable[];
  /** Plain observations or rule-based advice derived from the numbers. */
  notes?: readonly string[];
  code?: readonly CodeBlock[];
}

export interface Source {
  label: string;
  url: string;
  /** ISO date the figure was last checked against the source. */
  checked: string;
}

export interface ToolSpec {
  id: string;
  fields: readonly FieldSpec[];
  /** Throws InputError for input the user must fix. */
  compute: (values: Values) => ToolResult;
  /** Scope, assumptions and known limits, shown in a collapsed section. */
  limits?: readonly string[];
  sources?: readonly Source[];
}

/** An input problem the user can fix; its message is shown as-is. */
export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}
