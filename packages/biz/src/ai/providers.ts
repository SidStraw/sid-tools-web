/**
 * Bring-your-own-key model calls made directly from the browser. One small
 * fetch layer covers all four providers so the static site ships no SDKs;
 * `fetchImpl` is injectable for tests.
 */
export const aiProviders = {
  openai: 'OpenAI',
  compatible: 'OpenAI 相容 API',
  anthropic: 'Anthropic Claude',
  gemini: 'Google Gemini',
} as const;
export type AiProvider = keyof typeof aiProviders;

export interface AiConnection {
  provider: AiProvider;
  apiKey: string;
  /** Only for `compatible`, e.g. http://localhost:11434/v1. */
  baseUrl?: string;
  model: string;
}

export interface AiPrompt {
  system: string;
  user: string;
}

export interface AiModel {
  id: string;
  name: string;
}

export type AiErrorKind =
  | 'auth'
  | 'quota'
  | 'model'
  | 'request'
  | 'server'
  | 'network'
  | 'refusal'
  | 'aborted';

/** A failure the page can explain in plain language. */
export class AiError extends Error {
  constructor(
    readonly kind: AiErrorKind,
    readonly detail = '',
  ) {
    super(`${kind}${detail ? `: ${detail}` : ''}`);
    this.name = 'AiError';
  }
}

type Fetch = typeof fetch;

const OPENAI_BASE = 'https://api.openai.com/v1';
const ANTHROPIC_BASE = 'https://api.anthropic.com/v1';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const MAX_TOKENS = 16_000;

const trimBase = (url: string) => url.trim().replace(/\/+$/, '');

function openAiBase(connection: AiConnection) {
  if (connection.provider === 'openai') return OPENAI_BASE;
  const base = trimBase(connection.baseUrl ?? '');
  if (!/^https?:\/\//.test(base)) throw new AiError('request', '請填寫 API 網址');
  return base;
}

function anthropicHeaders(apiKey: string) {
  return {
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    // The key belongs to the person using the page and never leaves their browser.
    'anthropic-dangerous-direct-browser-access': 'true',
  };
}

async function send(fetchImpl: Fetch, url: string, init: RequestInit) {
  let response: Response;
  try {
    response = await fetchImpl(url, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new AiError('aborted');
    throw new AiError('network');
  }
  if (response.ok) return response;
  let detail = '';
  try {
    const body = (await response.json()) as { error?: { message?: string } | string };
    detail = typeof body.error === 'string' ? body.error : (body.error?.message ?? '');
  } catch {
    // Not JSON; the status code is enough.
  }
  const { status } = response;
  const kind: AiErrorKind =
    status === 401 || status === 403
      ? 'auth'
      : status === 429 || status === 402
        ? 'quota'
        : status === 404
          ? 'model'
          : status >= 500
            ? 'server'
            : 'request';
  throw new AiError(kind, detail);
}

/** Lists models the key can use, sorted by id. */
export async function listModels(
  connection: Omit<AiConnection, 'model'>,
  fetchImpl: Fetch = fetch,
): Promise<AiModel[]> {
  const { provider, apiKey } = connection;
  let models: AiModel[];
  if (provider === 'anthropic') {
    const response = await send(fetchImpl, `${ANTHROPIC_BASE}/models?limit=1000`, {
      headers: anthropicHeaders(apiKey),
    });
    const body = (await response.json()) as { data: { id: string; display_name?: string }[] };
    models = body.data.map((m) => ({ id: m.id, name: m.display_name ?? m.id }));
  } else if (provider === 'gemini') {
    const response = await send(fetchImpl, `${GEMINI_BASE}/models?pageSize=1000`, {
      headers: { 'x-goog-api-key': apiKey },
    });
    const body = (await response.json()) as {
      models: { name: string; displayName?: string; supportedGenerationMethods?: string[] }[];
    };
    models = body.models
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => ({ id: m.name.replace(/^models\//, ''), name: m.displayName ?? m.name }));
  } else {
    const base = openAiBase({ ...connection, model: '' });
    const response = await send(fetchImpl, `${base}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const body = (await response.json()) as { data: { id: string }[] };
    models = body.data.map((m) => ({ id: m.id, name: m.id }));
  }
  return models.sort((a, b) => a.id.localeCompare(b.id));
}

/** Server-sent events from a fetch body: yields each event's name and data. */
export async function* readEvents(body: ReadableStream<Uint8Array>) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let event = '';
  let data: string[] = [];
  const flush = () => {
    const out = data.length ? { event, data: data.join('\n') } : undefined;
    event = '';
    data = [];
    return out;
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let newline: number;
    while ((newline = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, newline).replace(/\r$/, '');
      buffer = buffer.slice(newline + 1);
      if (line === '') {
        const out = flush();
        if (out) yield out;
      } else if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
    }
  }
  if (buffer.startsWith('data:')) data.push(buffer.slice(5).replace(/^ /, ''));
  const out = flush();
  if (out) yield out;
}

function buildRequest(connection: AiConnection, prompt: AiPrompt): [string, RequestInit] {
  const { provider, apiKey, model } = connection;
  if (!apiKey.trim()) throw new AiError('auth', '尚未設定金鑰');
  if (!model.trim()) throw new AiError('model', '尚未選擇模型');
  const json = { 'content-type': 'application/json' };
  if (provider === 'anthropic') {
    return [
      `${ANTHROPIC_BASE}/messages`,
      {
        method: 'POST',
        headers: { ...json, ...anthropicHeaders(apiKey) },
        body: JSON.stringify({
          model,
          max_tokens: MAX_TOKENS,
          system: prompt.system,
          messages: [{ role: 'user', content: prompt.user }],
          stream: true,
        }),
      },
    ];
  }
  if (provider === 'gemini') {
    return [
      `${GEMINI_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
      {
        method: 'POST',
        headers: { ...json, 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: prompt.system }] },
          contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
        }),
      },
    ];
  }
  return [
    `${openAiBase(connection)}/chat/completions`,
    {
      method: 'POST',
      headers: { ...json, Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user },
        ],
        stream: true,
      }),
    },
  ];
}

/** Text pieces of one streamed event, or an error the stream reported. */
function textOf(provider: AiProvider, event: string, data: string): string {
  if (data === '[DONE]') return '';
  let payload: unknown;
  try {
    payload = JSON.parse(data);
  } catch {
    return '';
  }
  const p = payload as Record<string, any>;
  if (provider === 'anthropic') {
    if (event === 'error' || p.type === 'error')
      throw new AiError('server', p.error?.message ?? '');
    if (p.type === 'content_block_delta' && p.delta?.type === 'text_delta') return p.delta.text;
    if (p.type === 'message_delta' && p.delta?.stop_reason === 'refusal')
      throw new AiError('refusal');
    return '';
  }
  if (provider === 'gemini') {
    if (p.error) throw new AiError('server', p.error.message ?? '');
    const candidate = p.candidates?.[0];
    if (candidate?.finishReason === 'SAFETY') throw new AiError('refusal');
    return (candidate?.content?.parts ?? [])
      .map((part: { text?: string }) => part.text ?? '')
      .join('');
  }
  if (p.error) throw new AiError('server', p.error.message ?? '');
  return p.choices?.[0]?.delta?.content ?? '';
}

/** Streams generated text; `onText` receives the text so far after each piece. */
export async function generate(
  connection: AiConnection,
  prompt: AiPrompt,
  onText: (text: string) => void,
  signal?: AbortSignal,
  fetchImpl: Fetch = fetch,
): Promise<string> {
  const [url, init] = buildRequest(connection, prompt);
  const response = await send(fetchImpl, url, signal ? { ...init, signal } : init);
  if (!response.body) throw new AiError('server', '沒有收到回應內容');
  let text = '';
  try {
    for await (const { event, data } of readEvents(response.body)) {
      const piece = textOf(connection.provider, event, data);
      if (piece) {
        text += piece;
        onText(text);
      }
    }
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (signal?.aborted) throw new AiError('aborted');
    throw new AiError('network');
  }
  return text;
}
