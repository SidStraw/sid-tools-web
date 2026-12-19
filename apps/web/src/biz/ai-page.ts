import {
  AiError,
  aiProviders,
  generate,
  listModels,
  type AiConnection,
  type AiErrorKind,
  type AiProvider,
  type AiToolSpec,
} from '@sid-tools/biz/ai';
import { InputError } from '@sid-tools/biz/format';

type Persist = 'session' | 'local';
interface Settings {
  provider: AiProvider;
  keys: Partial<Record<AiProvider, string>>;
  models: Partial<Record<AiProvider, string>>;
  baseUrl: string;
}

const STORAGE_KEY = 'sid-tools:ai-settings';
const empty: Settings = { provider: 'openai', keys: {}, models: {}, baseUrl: '' };

function storage(kind: Persist): Storage | undefined {
  try {
    return kind === 'local' ? localStorage : sessionStorage;
  } catch {
    return undefined;
  }
}

/** Settings live in exactly one store; local wins when both exist. */
function loadSettings(): { settings: Settings; persist: Persist } {
  for (const persist of ['local', 'session'] as const) {
    try {
      const raw = storage(persist)?.getItem(STORAGE_KEY);
      if (raw) return { settings: { ...empty, ...(JSON.parse(raw) as Settings) }, persist };
    } catch {
      // Corrupt or blocked storage: start fresh.
    }
  }
  return { settings: structuredClone(empty), persist: 'session' };
}

function saveSettings(settings: Settings, persist: Persist) {
  try {
    storage(persist)?.setItem(STORAGE_KEY, JSON.stringify(settings));
    storage(persist === 'local' ? 'session' : 'local')?.removeItem(STORAGE_KEY);
  } catch {
    // Storage may be full or blocked; settings still work for this page view.
  }
}

const errorText: Record<AiErrorKind, string> = {
  auth: '金鑰無效或沒有權限。請檢查 AI 設定裡的金鑰。',
  quota: '已達用量或速率上限。請稍後再試，或到服務後台確認額度與帳單。',
  model: '找不到這個模型。請在 AI 設定重新選擇模型。',
  request: '服務拒絕了這次請求。請檢查模型與 API 網址。',
  server: 'AI 服務暫時無法回應。請稍後再試。',
  network:
    '無法連到 AI 服務。可能是網路中斷、API 網址錯誤，或這個服務不允許從瀏覽器直接呼叫（CORS）。',
  refusal: '模型拒絕回覆這個內容。請調整輸入後再試。',
  aborted: '已停止產生。',
};

export function describeAiError(error: unknown) {
  if (error instanceof AiError) {
    const base = errorText[error.kind];
    return error.detail && error.kind !== 'aborted' ? `${base}（${error.detail}）` : base;
  }
  return '發生未預期的錯誤，請重新整理頁面後再試。';
}

export function mountAiTool(root: HTMLElement, title: string, spec: AiToolSpec) {
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const form = $<HTMLFormElement>('#biz-form');
  const settingsForm = $<HTMLFormElement>('#ai-settings-form');
  const panel = $<HTMLDetailsElement>('#ai-settings');
  const summary = $('#ai-summary');
  const provider = $<HTMLSelectElement>('#ai-provider');
  const key = $<HTMLInputElement>('#ai-key');
  const baseField = $('#ai-base-field');
  const base = $<HTMLInputElement>('#ai-base');
  const model = $<HTMLInputElement>('#ai-model');
  const models = $<HTMLDataListElement>('#ai-models');
  const settingsStatus = $('#ai-settings-status');
  const promptView = $('#ai-prompt');
  const run = $<HTMLButtonElement>('#ai-run');
  const stop = $<HTMLButtonElement>('#ai-stop');
  const output = $('#ai-output');
  const outputPanel = $('#output');
  const outputTitle = $('#biz-result-title');
  const copyStatus = $('#ai-copy-status');
  const error = $('#biz-error');
  const status = $('#biz-status');
  const copy = $<HTMLButtonElement>('#biz-copy');
  const loadButton = $<HTMLButtonElement>('#ai-load-models');
  const clearButton = $<HTMLButtonElement>('#ai-clear');

  let { settings, persist } = loadSettings();
  let controller: AbortController | undefined;
  let result = '';

  const persistChoice = () =>
    (settingsForm.querySelector<HTMLInputElement>('input[name=persist]:checked')?.value ??
      'session') as Persist;

  function showSettings() {
    provider.value = settings.provider;
    key.value = settings.keys[settings.provider] ?? '';
    model.value = settings.models[settings.provider] ?? '';
    base.value = settings.baseUrl;
    baseField.hidden = settings.provider !== 'compatible';
    for (const radio of settingsForm.querySelectorAll<HTMLInputElement>('input[name=persist]'))
      radio.checked = radio.value === persist;
    const ready = Boolean(key.value && model.value);
    summary.textContent = ready
      ? `${aiProviders[settings.provider]} · ${model.value}`
      : key.value
        ? '尚未選擇模型'
        : '尚未設定金鑰';
    if (!ready) panel.open = true;
  }

  function readSettings() {
    const p = provider.value as AiProvider;
    if (p !== settings.provider) {
      settings.provider = p;
      showSettings();
      return;
    }
    settings.keys[p] = key.value.trim();
    settings.models[p] = model.value.trim();
    settings.baseUrl = base.value.trim();
    persist = persistChoice();
    saveSettings(settings, persist);
    showSettings();
  }

  const connection = (): AiConnection => ({
    provider: settings.provider,
    apiKey: settings.keys[settings.provider] ?? '',
    model: settings.models[settings.provider] ?? '',
    baseUrl: settings.baseUrl,
  });

  const values = () =>
    Object.fromEntries(
      spec.fields.map((f) => {
        const el = form.elements.namedItem(f.key) as HTMLInputElement | null;
        return [f.key, f.kind === 'toggle' ? String(el?.checked ?? false) : (el?.value ?? '')];
      }),
    );

  function preview() {
    try {
      const prompt = spec.prompt(values());
      promptView.textContent = `【系統指示】\n${prompt.system}\n\n【你的資料】\n${prompt.user}`;
      return prompt;
    } catch (e) {
      if (!(e instanceof InputError)) throw e;
      promptView.textContent = e.message;
      return undefined;
    }
  }

  function setError(message: string) {
    error.textContent = message;
    error.hidden = !message;
  }

  function say(node: HTMLElement, text: string, tone?: 'success' | 'error') {
    node.textContent = text;
    if (tone) node.dataset.tone = tone;
    else delete node.dataset.tone;
  }

  async function start() {
    setError('');
    let prompt;
    try {
      prompt = spec.prompt(values());
    } catch (e) {
      if (e instanceof InputError) {
        say(status, '請修正輸入後重試。', 'error');
        return setError(e.message);
      }
      throw e;
    }
    const conn = connection();
    if (!conn.apiKey || !conn.model) {
      panel.open = true;
      say(status, '請先完成 AI 設定。', 'error');
      setError('請先在 AI 設定填寫金鑰並選擇模型。');
      (conn.apiKey ? model : key).focus();
      return;
    }
    controller = new AbortController();
    run.hidden = true;
    stop.hidden = false;
    copy.disabled = true;
    say(copyStatus, '');
    outputPanel.hidden = false;
    stop.focus();
    result = '';
    output.replaceChildren();
    const text = document.createElement('div');
    text.className = 'ai-text';
    output.append(text);
    output.setAttribute('aria-busy', 'true');
    say(status, '產生中…');
    try {
      result = await generate(
        conn,
        prompt,
        (t) => {
          text.textContent = t;
        },
        controller.signal,
      );
      if (result) say(status, '已完成', 'success');
      else {
        say(status, '無法產生內容。', 'error');
        setError('模型沒有回傳內容。請換個模型或調整輸入。');
      }
    } catch (e) {
      result = text.textContent ?? '';
      const aborted = e instanceof AiError && e.kind === 'aborted';
      say(status, aborted ? '已停止。' : '無法產生內容。', aborted ? undefined : 'error');
      setError(describeAiError(e));
    } finally {
      controller = undefined;
      run.hidden = false;
      stop.hidden = true;
      copy.disabled = !result;
      output.setAttribute('aria-busy', 'false');
      outputPanel.hidden = !result;
      // Focus follows the outcome: the result when there is one, otherwise the run button.
      (result ? outputTitle : run).focus();
    }
  }

  async function loadModelList() {
    readSettings();
    const conn = connection();
    if (!conn.apiKey) {
      say(settingsStatus, '請先填寫金鑰。', 'error');
      key.focus();
      return;
    }
    say(settingsStatus, '載入中…');
    loadButton.disabled = true;
    try {
      const list = await listModels(conn);
      models.replaceChildren(
        ...list.map((m) => {
          const option = document.createElement('option');
          option.value = m.id;
          option.label = m.name;
          return option;
        }),
      );
      say(settingsStatus, `找到 ${list.length} 個模型，請在「模型」欄選擇。`, 'success');
      model.focus();
    } catch (e) {
      say(settingsStatus, describeAiError(e), 'error');
    } finally {
      loadButton.disabled = false;
    }
  }

  function clearKeys() {
    settings = structuredClone(empty);
    for (const kind of ['local', 'session'] as const) {
      try {
        storage(kind)?.removeItem(STORAGE_KEY);
      } catch {
        // Nothing stored.
      }
    }
    models.replaceChildren();
    showSettings();
    say(settingsStatus, '已清除金鑰與設定。', 'success');
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(`${title}\n\n${result}`);
      say(copyStatus, '已複製', 'success');
    } catch {
      say(copyStatus, '無法複製，請手動選取結果。', 'error');
    }
  }

  const onStop = () => controller?.abort();
  const onRun = () => void start();
  const onLoad = () => void loadModelList();
  const onCopy = () => void copyResult();
  const onSubmit = (event: Event) => event.preventDefault();
  settingsForm.addEventListener('change', readSettings);
  settingsForm.addEventListener('submit', onSubmit);
  form.addEventListener('input', preview);
  form.addEventListener('submit', onSubmit);
  run.addEventListener('click', onRun);
  stop.addEventListener('click', onStop);
  loadButton.addEventListener('click', onLoad);
  clearButton.addEventListener('click', clearKeys);
  copy.addEventListener('click', onCopy);
  showSettings();
  preview();
  return () => {
    controller?.abort();
    settingsForm.removeEventListener('change', readSettings);
    settingsForm.removeEventListener('submit', onSubmit);
    form.removeEventListener('input', preview);
    form.removeEventListener('submit', onSubmit);
    run.removeEventListener('click', onRun);
    stop.removeEventListener('click', onStop);
    loadButton.removeEventListener('click', onLoad);
    clearButton.removeEventListener('click', clearKeys);
    copy.removeEventListener('click', onCopy);
  };
}
