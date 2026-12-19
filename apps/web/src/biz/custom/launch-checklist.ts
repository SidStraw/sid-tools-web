import html from './launch-checklist.html?raw';
import {
  checklistCsv,
  itemsFor,
  pageTypes,
  readiness,
  type ItemState,
  type PageType,
} from '@sid-tools/biz/utility';
import { copyText, Disposer, download, el, escapeHtml, storage } from './lib/ui';

export { html };

const storageKey = 'stw-launch-checklist';

interface Saved {
  project: string;
  type: PageType;
  states: Record<string, ItemState>;
  notes: Record<string, string>;
}

function loadSaved(): Saved | undefined {
  try {
    const raw = storage.get(storageKey);
    const data = raw ? (JSON.parse(raw) as Partial<Saved>) : undefined;
    if (!data || !(data.type && data.type in pageTypes)) return undefined;
    return {
      project: String(data.project ?? ''),
      type: data.type,
      states: data.states ?? {},
      notes: data.notes ?? {},
    };
  } catch {
    return undefined;
  }
}

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const project = el<HTMLInputElement>(root, '#check-project');
  const type = el<HTMLSelectElement>(root, '#check-type');
  const list = el(root, '#check-list');
  const status = el(root, '#check-status');
  const saved = loadSaved();
  let states: Record<string, ItemState> = saved?.states ?? {};
  let notes: Record<string, string> = saved?.notes ?? {};
  if (saved) {
    project.value = saved.project;
    type.value = saved.type;
  }
  const pageType = () => type.value as PageType;

  const save = () =>
    storage.set(
      storageKey,
      JSON.stringify({ project: project.value, type: pageType(), states, notes }),
    );

  const renderList = () => {
    const items = itemsFor(pageType());
    const sections = [...new Set(items.map((i) => i.section))];
    list.innerHTML = sections
      .map(
        (section) =>
          `<fieldset><legend>${escapeHtml(section)}</legend>${items
            .filter((i) => i.section === section)
            .map((i) => {
              const state = states[i.id] ?? 'todo';
              return `<div class="bc-item" data-state="${state}"><label class="biz-check"><input type="checkbox" data-id="${i.id}"${state === 'done' ? ' checked' : ''}${state === 'na' ? ' disabled' : ''}> <span>${escapeHtml(i.text)} ${i.required ? '<span class="bc-tag" data-tone="warn">必做</span>' : '<span class="bc-tag">選做</span>'}</span></label><label class="biz-check"><input type="checkbox" data-na="${i.id}"${state === 'na' ? ' checked' : ''}> 不適用</label><input class="ui-input" type="text" data-note="${i.id}" value="${escapeHtml(notes[i.id] ?? '')}" placeholder="備註" aria-label="${escapeHtml(i.text)}的備註"></div>`;
            })
            .join('')}</fieldset>`,
      )
      .join('');
  };

  const renderSummary = () => {
    const r = readiness(pageType(), states);
    el(root, '#check-ready').textContent = r.ready ? '可以上線' : '還不能上線';
    el(root, '#check-ready-metric').dataset.tone = r.ready ? 'good' : 'bad';
    el(root, '#check-progress').textContent = `${r.done} / ${r.total}`;
    el(root, '#check-blocking').textContent = `${r.blocking.length} 項`;
    const bar = el<HTMLProgressElement>(root, '#check-bar');
    bar.value = r.total ? r.done / r.total : 0;
    el(root, '#check-blocking-list').replaceChildren(
      ...r.blocking.slice(0, 5).map((i) => {
        const li = document.createElement('li');
        li.textContent = `還沒完成：${i.text}`;
        return li;
      }),
    );
    el(root, '#check-blocking-notice').hidden = r.blocking.length === 0;
  };

  const textSummary = () => {
    const r = readiness(pageType(), states);
    const mark = { done: '[x]', todo: '[ ]', na: '[-]' } as const;
    const lines = [
      `${project.value.trim() || '未命名專案'}（${pageTypes[pageType()]}）上線檢查`,
      `${r.ready ? '可以上線' : '還不能上線'}，完成 ${r.done} / ${r.total}`,
      '',
      ...itemsFor(pageType()).map(
        (i) =>
          `${mark[states[i.id] ?? 'todo']} ${i.text}${i.required ? '（必做）' : ''}${notes[i.id] ? ` — ${notes[i.id]}` : ''}`,
      ),
    ];
    return lines.join('\n');
  };

  d.on(list, 'change', (e) => {
    const box = e.target as HTMLInputElement;
    if (box.dataset.id) states[box.dataset.id] = box.checked ? 'done' : 'todo';
    else if (box.dataset.na) states[box.dataset.na] = box.checked ? 'na' : 'todo';
    else return;
    const item = box.closest<HTMLElement>('.bc-item');
    const id = box.dataset.id ?? box.dataset.na!;
    if (item) {
      item.dataset.state = states[id]!;
      const done = item.querySelector<HTMLInputElement>(`input[data-id="${id}"]`);
      if (done) {
        done.disabled = states[id] === 'na';
        done.checked = states[id] === 'done';
      }
    }
    save();
    renderSummary();
  });
  d.on(list, 'input', (e) => {
    const field = e.target as HTMLInputElement;
    if (!field.dataset.note) return;
    notes[field.dataset.note] = field.value;
    save();
  });
  d.on(type, 'change', () => {
    save();
    renderList();
    renderSummary();
  });
  d.on(project, 'input', save);
  d.on(el(root, '#check-form'), 'submit', (e) => e.preventDefault());
  d.on(el(root, '#check-copy'), 'click', () => void copyText(textSummary(), status));
  d.on(el(root, '#check-csv'), 'click', () => {
    download(
      `launch-checklist-${pageType()}.csv`,
      checklistCsv(pageType(), states, notes),
      'text/csv;charset=utf-8',
    );
    status.textContent = '已下載 CSV';
  });
  d.on(el(root, '#check-reset'), 'click', () => {
    states = {};
    notes = {};
    save();
    renderList();
    renderSummary();
    status.textContent = '已清除勾選';
  });
  renderList();
  renderSummary();
  return d.dispose;
}
