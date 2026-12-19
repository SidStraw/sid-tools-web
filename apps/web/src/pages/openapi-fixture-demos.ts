const doc = (schema: unknown, mediaExtra: Record<string, unknown> = {}, components?: unknown) =>
  JSON.stringify(
    {
      openapi: '3.0.3',
      info: { title: 'Synthetic fixture study', version: '1' },
      paths: {
        '/books/~sample': {
          get: {
            responses: {
              '200': {
                description: 'Synthetic response',
                content: { 'application/json': { schema, ...mediaExtra } },
              },
            },
          },
        },
      },
      ...(components ? { components } : {}),
    },
    null,
    2,
  );
const basic = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'kind', 'tags', 'secret'],
  properties: {
    id: { type: 'integer', readOnly: true, minimum: 10, maximum: 99 },
    kind: { type: 'string', enum: ['paper', 'ebook'] },
    tags: {
      type: 'array',
      minItems: 2,
      maxItems: 4,
      uniqueItems: true,
      items: { type: 'integer', minimum: 0, maximum: 100 },
    },
    label: { type: 'string', minLength: 3, maxLength: 8 },
    secret: { type: 'string', writeOnly: true },
  },
};
export const fixtureDemos = {
  basic: {
    source: doc(basic),
    note: '必填欄位、enum、不重複陣列和上下限；保留 readOnly 欄位，不輸出 writeOnly 欄位。',
  },
  inline: {
    source: doc(
      {
        type: 'object',
        required: ['title'],
        additionalProperties: false,
        properties: { title: { type: 'string' } },
      },
      { example: { title: 'Synthetic library copy' } },
    ),
    note: 'inline example 通過驗證就直接使用，改 seed 也不會覆蓋。',
  },
  fallback: {
    source: doc(
      { type: 'integer', minimum: 10, maximum: 20, default: 999 },
      { example: 'Synthetic invalid number' },
    ),
    note: 'example 型別不符會被拒絕，改用 seed 產生；default 不會當成 example。',
  },
  schema: {
    source: doc(
      { $ref: '#/components/schemas/Book~1copy~0' },
      {},
      {
        schemas: {
          'Book/copy~': {
            type: 'object',
            required: ['title'],
            properties: { title: { type: 'string' } },
            example: { title: 'Synthetic schema example' },
          },
        },
      },
    ),
    note: '本機 $ref 和 schema example；可以分別跳到引用處和定義。',
  },
  named: {
    source: doc(
      { type: 'integer', minimum: 1, maximum: 100 },
      { examples: { Zulu: { value: 90 }, Alpha: { value: 10 } } },
    ),
    note: '沒有指定時用名稱排序第一個（Alpha），也可以改選 Zulu。',
  },
  unsupported: {
    source: JSON.stringify(
      {
        openapi: '3.0.3',
        info: { title: 'Synthetic unsupported', version: '1' },
        paths: Object.fromEntries(
          [
            ['/oneOf', { type: 'string', oneOf: [{ type: 'string' }] }],
            ['/format', { type: 'string', format: 'uuid' }],
            ['/external', { $ref: 'https://invalid.example/synthetic.yaml#/Book' }],
            ['/cycle', { $ref: '#/components/schemas/Node' }],
          ].map(([path, schema]) => [
            path,
            {
              get: {
                responses: {
                  '200': { description: 'Synthetic', content: { 'application/json': { schema } } },
                },
              },
            },
          ]),
        ),
        components: {
          schemas: {
            Node: { type: 'object', properties: { next: { $ref: '#/components/schemas/Node' } } },
          },
        },
      },
      null,
      2,
    ),
    note: 'oneOf、format、外部引用和循環引用不在支援範圍，不會產生 fixture。',
  },
  invalid: {
    source: 'openapi: 3.0.3\ninfo: {title: Synthetic, version: "1"}\npaths: &blocked {}\n',
    note: 'YAML 用了 anchor，檢查時會被拒絕。',
  },
  version: {
    source: 'openapi: 3.1.0\ninfo: {title: Synthetic, version: "1"}\npaths: {}\n',
    note: 'OpenAPI 3.1 不支援，不會產生 fixture。',
  },
} as const;
