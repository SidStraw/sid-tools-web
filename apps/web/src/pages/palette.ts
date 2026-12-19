import html from './palette.html?raw';
import { makePaletteDemo } from './palette-demos';
import type { RGB, RGBA, PaletteReport, ContrastEvaluation } from '@sid-tools/core/palette';
import type { DecodedPaletteImage } from './palette-image';
export { html };

type Role = 'foreground' | 'background' | 'accent';
const roles = [
  ['foreground', '文字', 'text'],
  ['background', '底色', 'surface'],
  ['accent', '強調色', 'accent'],
] as const;
const noTokens = '尚未勾選任何變數。';
const idleSource = '還沒有圖片。也可以拖曳到這裡。';
const idleStatus = '選擇圖片和透明區底色，或載入範例。';
const defaults = { foreground: '#234f43', background: '#f5f3eb', accent: '#956c2a' } as const;
const rgbText = (color: RGB) => `rgb(${color.r} ${color.g} ${color.b})`;
function hexRGB(text: string): RGB {
  if (!/^#[0-9a-f]{6}$/i.test(text)) throw new Error('請輸入 # 加六位 HEX 色碼，例如 #214f43。');
  return {
    r: parseInt(text.slice(1, 3), 16),
    g: parseInt(text.slice(3, 5), 16),
    b: parseInt(text.slice(5, 7), 16),
  };
}

export function mount(root: HTMLElement) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const value = (id: string) => get<HTMLInputElement | HTMLSelectElement>(id).value;
  const events = new AbortController();
  let renderEvents = new AbortController(),
    work = new AbortController();
  let engine: typeof import('@sid-tools/core/palette') | undefined;
  let source: File | { kind: 'forest' | 'alpha' } | undefined,
    decoded: DecodedPaletteImage | undefined,
    report: PaletteReport | undefined;
  let revision = 0,
    busy = false,
    downloadUrl = '',
    css = '';
  let resolved: Record<Role, RGB> | undefined;
  const output = get('output'),
    status = get('status'),
    error = get('error'),
    canvas = get<HTMLCanvasElement>('source-preview'),
    fileInput = get<HTMLInputElement>('palette-file');
  const tokenInputs = new Map<
    Role,
    { check: HTMLInputElement; name: HTMLInputElement; color: HTMLElement }
  >();
  function say(text: string, tone?: 'error' | 'success') {
    status.textContent = text;
    if (tone) status.dataset.tone = tone;
    else delete status.dataset.tone;
  }
  function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }
  function revoke() {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = '';
  }
  function clearTokens() {
    revoke();
    css = '';
    resolved = undefined;
    get<HTMLButtonElement>('export').disabled = true;
    get('css-output').textContent = noTokens;
    get('token-status').textContent = noTokens;
    for (const [role, fields] of tokenInputs) {
      fields.check.checked = false;
      fields.name.value = roles.find(([id]) => id === role)![2];
      fields.color.textContent = '尚未取色';
    }
  }
  function invalidateImage() {
    revision++;
    work.abort();
    work = new AbortController();
    busy = false;
    get<HTMLButtonElement>('cancel').disabled = true;
    renderEvents.abort();
    renderEvents = new AbortController();
    decoded = undefined;
    report = undefined;
    canvas.width = 0;
    canvas.height = 0;
    output.hidden = true;
    error.hidden = true;
    clearTokens();
    get('swatches').replaceChildren();
    get('source-meta').textContent = '';
    get('sample-meta').textContent = '';
    get('readout-stats').replaceChildren();
    get('readout-conditions').replaceChildren();
    get('contrast-results').replaceChildren();
    get('resolved-colors').replaceChildren();
    get('interface-preview').style.removeProperty('color');
    get('interface-preview').style.removeProperty('background-color');
    get('accent-preview').style.removeProperty('color');
  }
  function backing(): RGB {
    if (!value('backing')) throw new Error('請先選擇透明區底色。');
    return hexRGB(value('backing') === 'custom' ? value('custom-backing') : value('backing'));
  }
  function rgba(role: Role): RGBA {
    const text = value(`${role}-alpha`),
      alpha = Number(text);
    if (!text.trim() || !Number.isFinite(alpha) || alpha < 0 || alpha > 1)
      throw new Error('透明度要填 0 到 1 的數字。');
    return { ...hexRGB(value(role)), a: alpha };
  }
  function tokenPreview() {
    revoke();
    css = '';
    get<HTMLButtonElement>('export').disabled = true;
    if (!engine || !resolved) {
      get('css-output').textContent = '配色輸入無效，沒有可下載的內容。';
      get('token-status').textContent = '請先修正配色輸入。';
      return;
    }
    try {
      css = engine.exportCssTokens(
        [...tokenInputs]
          .filter(([, fields]) => fields.check.checked)
          .map(([role, fields]) => ({ name: fields.name.value, color: resolved![role] })),
      );
      get('css-output').textContent = css || noTokens;
      get('token-status').textContent = css ? '以下是完整的下載內容。' : noTokens;
      get<HTMLButtonElement>('export').disabled = !css;
    } catch {
      get('css-output').textContent = '名稱無效或重複，沒有產生 CSS。';
      get('token-status').textContent =
        '名稱只能用小寫英文、數字和連字號，1–64 個字元，不加 --，也不能重複。';
    }
  }
  for (const [role, label, name] of roles) {
    const row = el('div', '', 'palette-token-row'),
      check = el('input'),
      checkLabel = el('label', label),
      nameLabel = el('label', '變數名稱', 'ui-field-label'),
      nameInput = el('input', '', 'ui-input ui-input--code'),
      color = el('code', '尚未取色');
    check.type = 'checkbox';
    check.id = `token-${role}`;
    checkLabel.htmlFor = check.id;
    nameInput.type = 'text';
    nameInput.value = name;
    nameInput.id = `name-${role}`;
    nameInput.maxLength = 64;
    nameInput.spellcheck = false;
    nameInput.autocomplete = 'off';
    nameLabel.htmlFor = nameInput.id;
    const choice = el('div', '', 'palette-token-check'),
      field = el('div', '', 'ui-field');
    choice.append(check, checkLabel);
    field.append(nameLabel, nameInput);
    row.append(choice, field, color);
    get('token-choices').append(row);
    tokenInputs.set(role, { check, name: nameInput, color });
    check.addEventListener('change', tokenPreview, { signal: events.signal });
    nameInput.addEventListener('input', tokenPreview, { signal: events.signal });
  }
  function contrastCard(title: string, data: ContrastEvaluation) {
    const card = el('section', '', 'palette-contrast-card');
    card.dataset.pair = title === '文字／底色' ? 'text' : 'accent';
    card.dataset.ratio = String(data.ratio);
    const ratio = el('p', '', 'palette-contrast-ratio');
    ratio.append(
      el('span', String(Math.floor(data.ratio * 100) / 100), 'ui-readout-value'),
      el('span', ': 1', 'ui-readout-unit'),
    );
    card.append(el('h4', title, 'palette-contrast-title'), ratio);
    const list = el('ul');
    for (const [key, label] of [
      ['aaNormal', 'AA 一般文字 ≥ 4.5'],
      ['aaLarge', 'AA 大型文字 ≥ 3'],
      ['aaaNormal', 'AAA 一般文字 ≥ 7'],
      ['aaaLarge', 'AAA 大型文字 ≥ 4.5'],
    ] as const) {
      const item = el('li', `${label} · ${data.passes[key] ? '通過' : '未通過'}`);
      item.dataset.threshold = key;
      item.dataset.pass = String(data.passes[key]);
      list.append(item);
    }
    card.append(list);
    return card;
  }
  function updateRoles() {
    if (!engine || !report) return;
    error.hidden = true;
    resolved = undefined;
    try {
      const text = engine.evaluateContrast(rgba('foreground'), rgba('background'), backing()),
        accent = engine.evaluateContrast(rgba('accent'), rgba('background'), backing());
      resolved = {
        foreground: text.foreground,
        background: text.background,
        accent: accent.foreground,
      };
      const preview = get('interface-preview');
      preview.hidden = false;
      preview.style.color = rgbText(text.foreground);
      preview.style.backgroundColor = rgbText(text.background);
      get('accent-preview').style.color = rgbText(accent.foreground);
      get('resolved-colors').replaceChildren();
      for (const [role, label] of roles) {
        const text = rgbText(resolved[role]);
        get('resolved-colors').append(el('dt', `${label}（混色後）`), el('dd', text));
        tokenInputs.get(role)!.color.textContent = text;
      }
      get('contrast-results').replaceChildren(
        contrastCard('文字／底色', text),
        contrastCard('強調色／底色', accent),
      );
    } catch {
      get('interface-preview').hidden = true;
      get('resolved-colors').replaceChildren();
      get('contrast-results').replaceChildren(
        el(
          'p',
          '色碼或透明度無效：請輸入 # 加六位 HEX，透明度 0–1。沒有可判定的對比。',
          'ui-notice ui-notice--warning',
        ),
      );
      for (const fields of tokenInputs.values()) fields.color.textContent = '輸入無效';
    }
    tokenPreview();
  }
  function extract() {
    if (!decoded || !engine) return;
    report = engine.extractPalette(decoded.pixels, {
      backing: backing(),
      maxSamples: Number(value('samples')),
      maxColors: Number(value('colors')),
    });
    renderEvents.abort();
    renderEvents = new AbortController();
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    canvas.style.backgroundColor = rgbText(report.backing);
    const context = canvas.getContext('2d', { colorSpace: 'srgb' });
    if (!context) throw new Error('Canvas unavailable');
    const image = context.createImageData(decoded.width, decoded.height);
    image.data.set(decoded.pixels);
    context.putImageData(image, 0, 0);
    get('source-meta').textContent = `${decoded.width} × ${decoded.height} px`;
    get('sample-meta').textContent =
      `圖片 ${report.pixelCount.toLocaleString('en-US')} 像素 ／ 取樣 ${report.sampleCount.toLocaleString('en-US')} ／ 列出 ${report.colors.length} 組 ／ 省略 ${report.omittedSampleCount.toLocaleString('en-US')} 個取樣`;
    const stats = get('readout-stats');
    stats.replaceChildren();
    for (const [count, unit] of [
      [report.colors.length, '組色票'],
      [report.sampleCount, '個取樣'],
    ] as const) {
      const stat = el('div', '', 'ui-readout-stat');
      stat.append(
        el('span', count.toLocaleString('en-US'), 'ui-readout-value'),
        el('span', unit, 'ui-readout-unit'),
      );
      stats.append(stat);
    }
    get('readout-conditions').replaceChildren(
      el('li', `底色 ${rgbText(report.backing)}`),
      el('li', '比例以取樣數計算'),
    );
    const swatches = get('swatches');
    swatches.replaceChildren();
    for (const color of report.colors) {
      const button = el('button', '', 'palette-swatch');
      button.type = 'button';
      button.dataset.hex = color.hex;
      const chip = el('span', '', 'palette-chip');
      chip.style.backgroundColor = rgbText(color.rgb);
      chip.setAttribute('aria-hidden', 'true');
      button.append(
        chip,
        el('strong', color.hex),
        el('span', `${Number((color.frequency * 100).toFixed(2))}% · ${color.count} 個取樣`),
      );
      button.addEventListener(
        'click',
        () => {
          const role = value('assign-role') as Role;
          get<HTMLInputElement>(role).value = color.hex;
          get<HTMLInputElement>(`${role}-alpha`).value = '1';
          updateRoles();
          say(`已把 ${color.hex} 指定給${roles.find(([id]) => id === role)![1]}。`);
        },
        { signal: renderEvents.signal },
      );
      swatches.append(button);
    }
    output.hidden = false;
    updateRoles();
  }
  function selectSource(next: typeof source, label: string) {
    invalidateImage();
    source = next;
    fileInput.value = '';
    get('source-name').textContent = label;
    for (const [role] of roles) {
      get<HTMLInputElement>(role).value = defaults[role];
      get<HTMLInputElement>(`${role}-alpha`).value = '1';
    }
    say('已選擇圖片，按「取色」開始。');
  }
  fileInput.addEventListener(
    'change',
    () => {
      const files = fileInput.files;
      if (!files?.length) return;
      if (files.length !== 1) {
        selectSource(undefined, '沒有選擇圖片。');
        error.textContent = '一次只能選一張圖片，請重新選擇。';
        error.hidden = false;
        return;
      }
      const file = files[0]!;
      selectSource(file, file.name);
    },
    { signal: events.signal },
  );
  for (const [id, kind] of [
    ['demo', 'forest'],
    ['demo-alpha', 'alpha'],
  ] as const)
    get(id).addEventListener(
      'click',
      () =>
        selectSource(
          { kind },
          kind === 'forest' ? '範例：森林色塊（240×160 PNG）' : '範例：透明色塊（240×160 PNG）',
        ),
      { signal: events.signal },
    );
  get('run').addEventListener(
    'click',
    () => {
      if (busy) return;
      invalidateImage();
      const token = revision,
        signal = work.signal,
        selected = source;
      try {
        backing();
        if (!selected) throw new Error('請選擇一張圖片，或載入範例。');
      } catch (issue) {
        error.textContent = issue instanceof Error ? issue.message : '請檢查輸入。';
        error.hidden = false;
        say('請修正輸入後重試。', 'error');
        return;
      }
      busy = true;
      get<HTMLButtonElement>('cancel').disabled = false;
      say('讀取圖片中…');
      void (async () => {
        try {
          const [core, adapter] = await Promise.all([
            import('@sid-tools/core/palette'),
            import('./palette-image'),
          ]);
          if (token !== revision) return;
          const file =
            selected instanceof File ? selected : await makePaletteDemo(selected!.kind, signal);
          if (token !== revision) return;
          const image = await adapter.decodePaletteImage(file, signal);
          if (token !== revision) return;
          engine = core;
          decoded = image;
          extract();
          say(`取出 ${report?.colors.length ?? 0} 組色票。`, 'success');
          get('output-title').focus();
        } catch (issue) {
          if (token !== revision || signal.aborted) return;
          decoded = undefined;
          report = undefined;
          output.hidden = true;
          error.textContent =
            issue instanceof Error ? issue.message : '無法讀取這張圖片，請換一張再試。';
          error.hidden = false;
          say('沒有完成取色。', 'error');
        } finally {
          if (token === revision) {
            busy = false;
            get<HTMLButtonElement>('cancel').disabled = true;
          }
        }
      })();
    },
    { signal: events.signal },
  );
  get('cancel').addEventListener(
    'click',
    () => {
      invalidateImage();
      say('已取消。');
    },
    { signal: events.signal },
  );
  function adjustExtraction() {
    revoke();
    get('custom-backing-wrap').hidden = value('backing') !== 'custom';
    if (busy) {
      invalidateImage();
      say('設定已變更，請重新取色。');
      return;
    }
    if (!decoded) return;
    try {
      error.hidden = true;
      extract();
      say('已依新設定重新取色。');
    } catch {
      report = undefined;
      output.hidden = true;
      clearTokens();
      error.textContent = '請選擇有效的底色和取樣設定，再按「取色」。';
      error.hidden = false;
    }
  }
  for (const id of ['backing', 'custom-backing', 'samples', 'colors'])
    get(id).addEventListener(id === 'custom-backing' ? 'input' : 'change', adjustExtraction, {
      signal: events.signal,
    });
  for (const [role] of roles)
    for (const id of [role, `${role}-alpha`])
      get(id).addEventListener('input', updateRoles, { signal: events.signal });
  get('reference').addEventListener(
    'click',
    () => {
      for (const [role] of roles) {
        get<HTMLInputElement>(role).value = role === 'background' ? '#ffffff' : '#000000';
        get<HTMLInputElement>(`${role}-alpha`).value = '1';
      }
      updateRoles();
      say('已套用黑白參考，兩組對比都是 21:1。');
    },
    { signal: events.signal },
  );
  get('clear').addEventListener(
    'click',
    () => {
      invalidateImage();
      source = undefined;
      fileInput.value = '';
      get('source-name').textContent = idleSource;
      get<HTMLSelectElement>('backing').value = '';
      get('custom-backing-wrap').hidden = true;
      get<HTMLInputElement>('custom-backing').value = '#ffffff';
      get<HTMLSelectElement>('samples').value = '10000';
      get<HTMLSelectElement>('colors').value = '8';
      get<HTMLSelectElement>('assign-role').value = 'foreground';
      for (const [role] of roles) {
        get<HTMLInputElement>(role).value = defaults[role];
        get<HTMLInputElement>(`${role}-alpha`).value = '1';
      }
      say(idleStatus);
    },
    { signal: events.signal },
  );
  get('export').addEventListener(
    'click',
    () => {
      if (!css) return;
      revoke();
      downloadUrl = URL.createObjectURL(new Blob([css], { type: 'text/css;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = 'selected-color-tokens.css';
      link.click();
      say('已下載 CSS。');
    },
    { signal: events.signal },
  );
  return () => {
    events.abort();
    invalidateImage();
    renderEvents.abort();
    source = undefined;
    fileInput.value = '';
    get('source-name').textContent = '';
    engine = undefined;
  };
}
