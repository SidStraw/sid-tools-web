export const sdlDemos = {
  review: {
    before:
      'type Query {\n  book(id: ID!): Book\n}\ntype Book {\n  title: String!\n  legacyCode: String\n}\nenum Format { PAPER EBOOK }',
    after:
      'type Query {\n  book(id: ID!): Book\n}\ntype Book {\n  title: String\n  summary: String\n}\nenum Format { PAPER EBOOK AUDIO }',
    note: 'Book.title 改成可為 null、移除 legacyCode 屬於不相容；新增 summary 相容；enum 新增 AUDIO 有風險。',
  },
  variance: {
    before: 'type Query {\n  find(filter: Filter): String\n}\ninput Filter {\n  term: String\n}',
    after: 'type Query {\n  find(filter: Filter): String!\n}\ninput Filter {\n  term: String!\n}',
    note: 'Output 從 String 改成 String! 相容；同樣的變更在 input 不相容。',
  },
  defaults: {
    before: 'type Query {\n  search(limit: Int = 10): String\n}',
    after: 'type Query {\n  search(limit: Int = 20, page: Int): String\n}',
    note: '修改或移除預設值有風險，新增預設值相容；新增選填 argument 列為有風險。',
  },
  unknown: {
    before:
      'directive @policy(note: String) on FIELD_DEFINITION\ntype Query {\n  book: String @policy(note: "synthetic policy")\n}',
    after:
      'directive @policy(note: String) on FIELD_DEFINITION\ntype Query {\n  book: String @policy(note: "synthetic policy")\n}',
    note: '兩份相同仍列為無法判斷：自訂 directive 的執行效果無法從 SDL 判斷。',
  },
  ambiguous: {
    before: 'type Query {\n  first: String\n  second: String\n}',
    after: 'type Query {\n  replacement: String\n}',
    note: '兩筆同類型的欄位移除無法對應到確切位置，只列出可能的位置。',
  },
  invalid: {
    before: 'type Query {\n  book: String\n}',
    after: 'type Query {\n  book: String\n}\nextend type Missing {\n  title: String\n}',
    note: 'extension 指向不存在的型別，不會比較；沒有列出變更不代表沒有變更。',
  },
} as const;
