import { describe, expect, test, vi } from 'vite-plus/test';
import { AiError, generate, listModels, readEvents, type AiConnection } from './providers';

const sse = (chunks: string[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
      controller.close();
    },
  });
const ok = (chunks: string[]) => new Response(sse(chunks), { status: 200 });
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const prompt = { system: 'SYS', user: 'USER' };

function mock(response: Response | (() => Promise<Response>)) {
  return vi.fn<typeof fetch>(async () => (typeof response === 'function' ? response() : response));
}

describe('readEvents', () => {
  test('parses events split across chunks, CRLF and multi-line data', async () => {
    const events = [];
    for await (const e of readEvents(
      sse(['event: a\r\ndata: 1\r\n', '\r\ndata: x\ndata: y\n\n', 'data: tail']),
    ))
      events.push(e);
    expect(events).toEqual([
      { event: 'a', data: '1' },
      { event: '', data: 'x\ny' },
      { event: '', data: 'tail' },
    ]);
  });
});

describe('generate', () => {
  test('Anthropic: browser headers, system field and text deltas', async () => {
    const fetchImpl = mock(
      ok([
        'event: message_start\ndata: {"type":"message_start"}\n\n',
        'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"thinking_delta","thinking":""}}\n\n',
        'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"你好"}}\n\n',
        'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"！"}}\n\n',
        'event: message_stop\ndata: {"type":"message_stop"}\n\n',
      ]),
    );
    const seen: string[] = [];
    const conn: AiConnection = { provider: 'anthropic', apiKey: 'k', model: 'claude-x' };
    const text = await generate(conn, prompt, (t) => seen.push(t), undefined, fetchImpl);
    expect(text).toBe('你好！');
    expect(seen).toEqual(['你好', '你好！']);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(init?.headers).toMatchObject({
      'x-api-key': 'k',
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    });
    expect(JSON.parse(init?.body as string)).toMatchObject({
      model: 'claude-x',
      system: 'SYS',
      messages: [{ role: 'user', content: 'USER' }],
      stream: true,
    });
  });
  test('Anthropic: refusal stop reason and stream errors', async () => {
    const conn: AiConnection = { provider: 'anthropic', apiKey: 'k', model: 'm' };
    const refusal = mock(
      ok(['data: {"type":"message_delta","delta":{"stop_reason":"refusal"}}\n\n']),
    );
    await expect(generate(conn, prompt, () => {}, undefined, refusal)).rejects.toMatchObject({
      kind: 'refusal',
    });
    const overloaded = mock(
      ok(['event: error\ndata: {"type":"error","error":{"message":"Overloaded"}}\n\n']),
    );
    await expect(generate(conn, prompt, () => {}, undefined, overloaded)).rejects.toMatchObject({
      kind: 'server',
      detail: 'Overloaded',
    });
  });
  test('OpenAI-compatible: base URL, bearer key, chat deltas and [DONE]', async () => {
    const fetchImpl = mock(
      ok([
        'data: {"choices":[{"delta":{"role":"assistant"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"A"}}]}\n\ndata: {"choices":[{"delta":{"content":"B"}}]}\n\n',
        'data: [DONE]\n\n',
      ]),
    );
    const conn: AiConnection = {
      provider: 'compatible',
      apiKey: 'k',
      baseUrl: 'http://localhost:11434/v1/',
      model: 'llama',
    };
    expect(await generate(conn, prompt, () => {}, undefined, fetchImpl)).toBe('AB');
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('http://localhost:11434/v1/chat/completions');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer k' });
    expect(JSON.parse(init?.body as string).messages).toEqual([
      { role: 'system', content: 'SYS' },
      { role: 'user', content: 'USER' },
    ]);
  });
  test('Gemini: key header, systemInstruction and candidate parts', async () => {
    const fetchImpl = mock(
      ok([
        'data: {"candidates":[{"content":{"parts":[{"text":"甲"}]}}]}\n\n',
        'data: {"candidates":[{"content":{"parts":[{"text":"乙"}]},"finishReason":"STOP"}]}\n\n',
      ]),
    );
    const conn: AiConnection = { provider: 'gemini', apiKey: 'g', model: 'gemini-x' };
    expect(await generate(conn, prompt, () => {}, undefined, fetchImpl)).toBe('甲乙');
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-x:streamGenerateContent?alt=sse',
    );
    expect(init?.headers).toMatchObject({ 'x-goog-api-key': 'g' });
    expect(JSON.parse(init?.body as string).systemInstruction).toEqual({
      parts: [{ text: 'SYS' }],
    });
  });
  test.each([
    [401, 'auth'],
    [403, 'auth'],
    [429, 'quota'],
    [404, 'model'],
    [400, 'request'],
    [503, 'server'],
  ] as const)('HTTP %i becomes %s with the provider message', async (status, kind) => {
    const conn: AiConnection = { provider: 'openai', apiKey: 'k', model: 'm' };
    const fetchImpl = mock(json(status, { error: { message: 'detail' } }));
    await expect(generate(conn, prompt, () => {}, undefined, fetchImpl)).rejects.toMatchObject({
      kind,
      detail: 'detail',
    });
  });
  test('network failure, abort and missing settings', async () => {
    const conn: AiConnection = { provider: 'openai', apiKey: 'k', model: 'm' };
    const offline = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(generate(conn, prompt, () => {}, undefined, offline)).rejects.toMatchObject({
      kind: 'network',
    });
    const aborted = vi.fn<typeof fetch>(async () => {
      throw new DOMException('aborted', 'AbortError');
    });
    await expect(generate(conn, prompt, () => {}, undefined, aborted)).rejects.toMatchObject({
      kind: 'aborted',
    });
    await expect(generate({ ...conn, apiKey: ' ' }, prompt, () => {})).rejects.toBeInstanceOf(
      AiError,
    );
    await expect(
      generate(
        { provider: 'compatible', apiKey: 'k', model: 'm', baseUrl: 'ftp://x' },
        prompt,
        () => {},
      ),
    ).rejects.toMatchObject({ kind: 'request' });
  });
});

describe('listModels', () => {
  test('Gemini keeps only generateContent models and strips the prefix', async () => {
    const fetchImpl = mock(
      json(200, {
        models: [
          {
            name: 'models/gemini-b',
            displayName: 'B',
            supportedGenerationMethods: ['generateContent'],
          },
          { name: 'models/embed', supportedGenerationMethods: ['embedContent'] },
          { name: 'models/gemini-a', supportedGenerationMethods: ['generateContent'] },
        ],
      }),
    );
    expect(await listModels({ provider: 'gemini', apiKey: 'g' }, fetchImpl)).toEqual([
      { id: 'gemini-a', name: 'models/gemini-a' },
      { id: 'gemini-b', name: 'B' },
    ]);
  });
  test('Anthropic and OpenAI list shapes', async () => {
    const anthropic = mock(json(200, { data: [{ id: 'claude-b', display_name: 'Claude B' }] }));
    expect(await listModels({ provider: 'anthropic', apiKey: 'k' }, anthropic)).toEqual([
      { id: 'claude-b', name: 'Claude B' },
    ]);
    expect(anthropic.mock.calls[0]![0]).toBe('https://api.anthropic.com/v1/models?limit=1000');
    const openai = mock(json(200, { data: [{ id: 'z' }, { id: 'a' }] }));
    expect(
      (await listModels({ provider: 'openai', apiKey: 'k' }, openai)).map((m) => m.id),
    ).toEqual(['a', 'z']);
  });
});
