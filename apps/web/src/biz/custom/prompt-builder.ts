import html from './prompt-builder.html?raw';
import { buildPrompt, checkPrompt, type PromptParts } from '@sid-tools/biz/utility';
import { copyText, debounce, Disposer, el } from './lib/ui';

export { html };

const examples: Record<string, PromptParts> = {
  post: {
    role: '有 5 年經驗的電商社群小編',
    task: '寫 3 則 Instagram 貼文，推廣聖誕節濾掛咖啡禮盒。',
    context:
      '禮盒有 3 種產地各 4 包，售價 680 元，12 月 25 日前下單免運。主要客群是 25 到 35 歲的上班族，買來送同事。品牌語氣親切，不浮誇。',
    format: '每則 100 字以內，附 3 到 5 個 hashtag，用編號分開。',
    constraints: '不使用「最」「第一」等誇大用語，用台灣繁體中文。',
  },
  reply: {
    role: '網路商店的資深客服',
    task: '回覆一則抱怨商品延遲出貨的訊息，並提出補償方案。',
    context:
      '客人 12 月 15 日下單，原訂 3 天內出貨，因為物流塞車延到 12 月 21 日。可以提供 50 元購物金，或免費升級宅配。客人語氣不耐煩。',
    format: '一段 150 字以內的訊息，先道歉，再說明原因和兩個選項。',
    constraints: '不承諾無法確定的到貨日期，不怪罪物流業者。',
  },
  product: {
    role: '熟悉台灣法規的商品文案',
    task: '寫一段保溫瓶的商品頁說明。',
    context:
      '容量 500 ml，316 不鏽鋼內膽，保溫 12 小時、保冷 24 小時，重量 280 公克，有 4 種顏色。目標客群是通勤族和學生。',
    format: '一段 80 字的開場，接著 5 點條列規格，最後一行注意事項。',
    constraints: '不寫醫療或健康功效，數字照我提供的寫。',
  },
};

const keys: (keyof PromptParts)[] = ['role', 'task', 'context', 'format', 'constraints'];

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const fields = Object.fromEntries(
    keys.map((k) => [k, el<HTMLInputElement | HTMLTextAreaElement>(root, `#prompt-${k}`)]),
  ) as Record<keyof PromptParts, HTMLInputElement | HTMLTextAreaElement>;
  const example = el<HTMLSelectElement>(root, '#prompt-example');
  const output = el<HTMLTextAreaElement>(root, '#prompt-output');
  const status = el(root, '#prompt-status');

  const render = () => {
    status.textContent = '';
    const parts = Object.fromEntries(
      keys.map((k) => [k, fields[k].value]),
    ) as unknown as PromptParts;
    output.value = buildPrompt(parts);
    const check = checkPrompt(parts);
    el(root, '#prompt-score').textContent = `${check.score} 分`;
    el(root, '#prompt-score-metric').dataset.tone =
      check.score >= 80 ? 'good' : check.score >= 60 ? 'warn' : 'bad';
    const advice = el(root, '#prompt-advice');
    advice.replaceChildren(
      ...check.checks
        .filter((c) => !c.ok)
        .map((c) => {
          const li = document.createElement('li');
          li.textContent = `${c.label}：${c.advice}`;
          return li;
        }),
    );
  };
  const schedule = debounce(render, 150);
  d.add(schedule.cancel);
  d.on(el(root, '#prompt-form'), 'input', (e) => {
    if (e.target !== example) schedule();
  });
  d.on(el(root, '#prompt-form'), 'submit', (e) => e.preventDefault());
  d.on(example, 'change', () => {
    const chosen = examples[example.value];
    if (!chosen) return;
    for (const k of keys) fields[k].value = chosen[k];
    render();
  });
  d.on(el(root, '#prompt-copy'), 'click', () => void copyText(output.value, status));
  render();
  return d.dispose;
}
