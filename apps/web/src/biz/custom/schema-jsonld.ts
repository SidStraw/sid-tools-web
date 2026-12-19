import html from './schema-jsonld.html?raw';
import {
  buildSchema,
  defaultSchemaValues,
  schemaFields,
  schemaScript,
  schemaTypes,
  type SchemaField,
  type SchemaType,
} from '@sid-tools/biz/utility';
import { copyText, debounce, Disposer, el, escapeHtml, showError } from './lib/ui';

export { html };

function fieldMarkup(f: SchemaField, value: string) {
  const id = `schema-f-${f.key}`;
  const label = `${escapeHtml(f.label)}${f.required ? '' : '（選填）'}`;
  const placeholder = f.placeholder ? ` placeholder="${escapeHtml(f.placeholder)}"` : '';
  const hint = f.hint
    ? `<span id="${id}-hint" class="ui-field-help">${escapeHtml(f.hint)}</span>`
    : '';
  const describedBy = f.hint ? ` aria-describedby="${id}-hint"` : '';
  let control: string;
  if (f.kind === 'textarea') {
    control = `<textarea class="ui-textarea" id="${id}" name="${f.key}" rows="5"${placeholder}${describedBy}>${escapeHtml(value)}</textarea>`;
  } else if (f.kind === 'select') {
    control = `<span class="ui-select"><select id="${id}" name="${f.key}"${describedBy}>${(
      f.options ?? []
    )
      .map(
        (o) =>
          `<option value="${escapeHtml(o.value)}"${o.value === value ? ' selected' : ''}>${escapeHtml(o.label)}</option>`,
      )
      .join('')}</select></span>`;
  } else {
    const mode =
      f.kind === 'number' ? ' inputmode="decimal"' : f.kind === 'url' ? ' inputmode="url"' : '';
    control = `<input class="ui-input" type="text" id="${id}" name="${f.key}" value="${escapeHtml(value)}"${mode}${placeholder}${describedBy} autocomplete="off">`;
  }
  const wide = f.kind === 'textarea' ? ' ui-field--wide' : '';
  return `<div class="ui-field${wide}"><label class="ui-field-label" for="${id}">${label}</label>${control}${hint}</div>`;
}

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const type = el<HTMLSelectElement>(root, '#schema-type');
  const fields = el(root, '#schema-fields');
  const output = el<HTMLTextAreaElement>(root, '#schema-output');
  const status = el(root, '#schema-status');
  const error = el(root, '#schema-error');
  const current = () => type.value as SchemaType;

  const renderFields = () => {
    const values = defaultSchemaValues(current());
    fields.innerHTML = schemaFields[current()]
      .map((f) => fieldMarkup(f, values[f.key] ?? ''))
      .join('');
  };

  const render = () => {
    status.textContent = '';
    const values = Object.fromEntries(
      schemaFields[current()].map((f) => [
        f.key,
        root.querySelector<HTMLInputElement>(`#schema-f-${f.key}`)?.value ?? '',
      ]),
    );
    const result = buildSchema(current(), values);
    el(root, '#schema-type-label').textContent = schemaTypes[current()];
    const filled = Object.values(values).filter((v) => v.trim()).length;
    el(root, '#schema-filled').textContent = `${filled} / ${schemaFields[current()].length}`;
    showError(error, result.problems.length ? result.problems.join(' ') : undefined);
    output.classList.toggle('biz-stale', !result.data);
    if (result.data) output.value = schemaScript(result.data);
  };
  const schedule = debounce(render, 150);
  d.add(schedule.cancel);
  d.on(el(root, '#schema-form'), 'input', (e) => {
    if (e.target !== type) schedule();
  });
  d.on(el(root, '#schema-form'), 'submit', (e) => e.preventDefault());
  d.on(type, 'change', () => {
    renderFields();
    render();
  });
  d.on(el(root, '#schema-copy'), 'click', () => void copyText(output.value, status));
  renderFields();
  render();
  return d.dispose;
}
