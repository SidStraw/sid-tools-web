export const sqlDdlDemos = {
  resolved: {
    source: `CREATE TABLE library."Book" (
  tenant_id integer,
  book_id bigint,
  title character varying(120) NOT NULL,
  CONSTRAINT book_pk PRIMARY KEY (tenant_id, book_id)
);
CREATE TABLE library.loan (
  loan_id bigint PRIMARY KEY,
  tenant_id integer NOT NULL,
  book_id bigint NOT NULL,
  parent_id bigint,
  CONSTRAINT book_fk FOREIGN KEY (tenant_id, book_id)
    REFERENCES library."Book" (tenant_id, book_id) MATCH FULL ON DELETE CASCADE,
  CONSTRAINT parent_fk FOREIGN KEY (parent_id) REFERENCES library.loan
);`,
    note: '範例：複合主鍵和外鍵保留欄位順序；loan 的自我引用沒寫目標欄位，依目標主鍵推導。',
  },
  candidate: {
    source: `CREATE TABLE account (id integer PRIMARY KEY);
CREATE TABLE purchase (
  id integer PRIMARY KEY,
  account_id integer REFERENCES account (id),
  missing_id integer REFERENCES absent (id)
);
CREATE TABLE public.note (
  id integer PRIMARY KEY,
  purchase_id integer REFERENCES purchase
);`,
    note: '範例：沒寫 schema 的 account 只標為候選（虛線）；缺少的目標表不畫節點。',
  },
  unsupported: {
    source: `SET search_path TO public;
CREATE TABLE public.sample (
  id integer PRIMARY KEY,
  label text DEFAULT 'synthetic-private-default',
  score integer CHECK (score > 0)
);
ALTER TABLE public.sample ADD COLUMN later text;
DROP TABLE public.sample;
CREATE TABLE public.kept (id integer PRIMARY KEY);`,
    note: '範例：DEFAULT、CHECK 和 SET、ALTER、DROP 都會列出位置，但不執行。',
  },
  lexical: {
    source: `/* synthetic-private-comment ; /* nested ; */ still a comment */
CREATE TABLE public.lexical (
  id integer PRIMARY KEY,
  normal text DEFAULT 'synthetic-private-standard;value',
  escaped text DEFAULT E'synthetic-private-escape\\';value',
  tagged text DEFAULT $sample$synthetic-private-dollar;value$sample$
);
CREATE TABLE public.after_lexical (id integer PRIMARY KEY);`,
    note: '範例：字串和巢狀註解裡的分號不會切斷陳述式。',
  },
  invalid: {
    source: `CREATE TABLE public.earlier (id integer PRIMARY KEY);
CREATE TABLE public.broken (label text DEFAULT 'unterminated;
CREATE TABLE public.never_guessed (id integer);`,
    note: '範例：字串沒有結束，只保留前面已讀完的宣告。',
  },
  limit: {
    source: '('.repeat(33) + ')'.repeat(33),
    note: '範例：括號超過 32 層，超過上限時不產生結果。',
  },
  hostile: {
    source: `CREATE TABLE public."<img src=x onerror=alert(1)>&" (
  "id<&" integer PRIMARY KEY,
  "quote"" & column" text
);
CREATE TABLE public."child<&" (
  "ref<&" integer REFERENCES public."<img src=x onerror=alert(1)>&" ("id<&")
);`,
    note: '範例：名稱裡的 HTML 特殊字元以純文字顯示。',
  },
} as const;
