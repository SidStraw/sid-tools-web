const json = (value: unknown) => JSON.stringify(value, null, 2);
const base = (paths: unknown, schemas?: unknown) => ({
  openapi: '3.0.3',
  info: { title: 'Synthetic contract', version: '1' },
  paths,
  ...(schemas ? { components: { schemas } } : {}),
});
const response = (schema: unknown) => ({
  description: 'Synthetic response',
  content: { 'application/json': { schema } },
});
const operation = (schema: unknown) => ({
  post: {
    requestBody: { content: { 'application/json': { schema } } },
    responses: { '200': response(schema) },
  },
});
const schema = (changed: boolean) => ({
  type: 'object',
  required: changed ? ['label'] : [],
  properties: {
    label: { type: 'string' },
    quantity: { type: changed ? 'integer' : 'number' },
    choice: { type: 'string', enum: changed ? ['PAPER', 'EBOOK'] : ['PAPER'] },
    optional: { type: 'string', nullable: !changed },
  },
});
export const openapiDemos = {
  directional: {
    before: json(base({ '/books': operation(schema(false)) })),
    after: json(base({ '/books': operation(schema(true)) })),
    note: 'Request 新增必填、number 改 integer、取消 nullable 屬於不相容；同樣的變更在 response 屬於相容。',
  },
  shared: {
    before: json(
      base(
        { '/books': operation({ $ref: '#/components/schemas/Book~1item~0' }) },
        { 'Book/item~': { type: 'object', properties: { title: { type: 'string' } } } },
      ),
    ),
    after: json(
      base(
        { '/books': operation({ $ref: '#/components/schemas/Book~1item~0' }) },
        {
          'Book/item~': {
            type: 'object',
            required: ['title'],
            properties: { title: { type: 'string' } },
          },
        },
      ),
    ),
    note: '同一個共用定義同時用在 request 和 response，名稱含有 / 和 ~。',
  },
  unknown: {
    before: json(
      base(
        {
          '/remote': {
            get: {
              responses: {
                '200': response({ $ref: 'https://invalid.example/synthetic-contract.yaml#/Book' }),
              },
            },
          },
          '/recursive': {
            get: { responses: { '200': response({ $ref: '#/components/schemas/Node' }) } },
          },
        },
        { Node: { type: 'object', properties: { child: { $ref: '#/components/schemas/Node' } } } },
      ),
    ),
    after: json(
      base(
        {
          '/remote': {
            get: {
              responses: {
                '200': response({ $ref: 'https://invalid.example/synthetic-contract.yaml#/Book' }),
              },
            },
          },
          '/recursive': {
            get: { responses: { '200': response({ $ref: '#/components/schemas/Node' }) } },
          },
        },
        { Node: { type: 'object', properties: { child: { $ref: '#/components/schemas/Node' } } } },
      ),
    ),
    note: '外部 $ref 不會載入、循環 schema 無法判斷，所以兩份相同也會列為無法判斷。',
  },
  equivalent: {
    before: json(
      base({ '/health': { get: { responses: { '200': { description: 'Synthetic' } } } } }),
    ),
    after:
      'paths:\n  /health:\n    get:\n      responses:\n        "200":\n          description: Synthetic\ninfo: {version: "1", title: Synthetic contract}\nopenapi: 3.0.3\n',
    note: '內容相同、只有格式和順序不同，不算變更。',
  },
  unsupported: {
    before: json(base({})),
    after: json({ ...base({}), openapi: '3.1.0' }),
    note: 'OpenAPI 3.1 不支援，不會產生比較結果。',
  },
  invalid: {
    before: json(base({})),
    after:
      'openapi: 3.0.3\ninfo: {title: Synthetic, version: "1"}\npaths: &paths {}\ncopy: *paths\n',
    note: 'YAML 用了 anchor 和 alias，會被拒絕。',
  },
  deep: {
    before: json(base({})),
    after: '['.repeat(5000) + ']'.repeat(5000),
    note: '5,000 層巢狀超過上限，會被拒絕。',
  },
} as const;
