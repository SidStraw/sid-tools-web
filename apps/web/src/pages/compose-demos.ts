export const composeDemos = {
  declared: {
    source: `services:
  web:
    image: synthetic-web
    depends_on:
      db:
        condition: service_healthy
        required: true
        restart: true
    networks: [frontend]
    volumes: [cache:/cache, ./synthetic:/workspace, /scratch]
  db:
    image: synthetic-db
    volumes:
      - type: volume
        source: data
        target: /data
networks:
  frontend: {}
volumes:
  data: {}
  cache: {}
  unused: {}
`,
    note: '範例：web 依賴 db，並掛載 network、named volume、bind 和匿名 volume；db 沒寫 networks，使用預設 network。',
  },
  conditional: {
    source: `services:
  app:
    image: synthetic-app
    depends_on:
      db:
        condition: service_started
        required: false
    networks: [shared]
  db:
    image: synthetic-db
    profiles: [database]
    networks: [shared]
    volumes: [external-data:/data]
networks:
  shared:
    external: true
volumes:
  external-data:
    external: true
`,
    note: '範例：db 需要 database profile；external 的 network 和 volume 不檢查是否存在。',
  },
  missing: {
    source: `services:
  app:
    image: synthetic-app
    depends_on:
      absent:
        condition: service_started
        required: false
    networks: [missing-network]
    volumes: [missing-volume:/data]
`,
    note: '範例：引用不存在的服務、network 和 volume；即使 required: false，缺少的服務仍是錯誤。',
  },
  cycles: {
    source: `services:
  first:
    image: synthetic-first
    depends_on: [second]
  second:
    image: synthetic-second
    depends_on: [first]
  optional-a:
    image: synthetic-optional-a
    profiles: [testing]
    depends_on: [optional-b]
  optional-b:
    image: synthetic-optional-b
    profiles: [testing]
    depends_on: [optional-a]
`,
    note: '範例：first 和 second 互相依賴；另一組循環只在 testing profile 出現。',
  },
  unresolved: {
    source: `include: [synthetic-other.yaml]
services:
  app:
    image: \${SYNTHETIC_IMAGE:-synthetic-app}
    depends_on: ["\${SYNTHETIC_DEP}"]
    extends:
      file: synthetic-base.yaml
      service: base
    environment:
      NOTE: $SYNTHETIC_UNSET
    volumes:
      - type: volume
        source: \${SYNTHETIC_VOLUME:-data}
        target: /data
`,
    note: '範例：變數、include 和 extends 都不代入，相關引用標為「未解析」。',
  },
  unsupported: {
    source: `services:
  app:
    image: synthetic-app
    network_mode: host
    command: [echo, synthetic-private-command]
    future_option: synthetic-private-value
x-synthetic:
  note: synthetic-private-extension
`,
    note: '範例：network_mode 不處理，x- 開頭的擴充欄位會略過。',
  },
  invalid: {
    source: 'services:\n  app:\n    image: synthetic-app\n    networks: null\n',
    note: '範例：服務的 networks 設為 null，屬於結構錯誤。',
  },
  alias: {
    source: 'services:\n  app: &synthetic\n    image: synthetic-app\n  other: *synthetic\n',
    note: '範例：不支援 YAML anchor 和 alias，結果不完整。',
  },
  limit: {
    source: '['.repeat(100) + ']'.repeat(100),
    note: '範例：巢狀超過 64 層，超過上限時不產生結果。',
  },
} as const;
