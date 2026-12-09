import { ECOM_ORIGIN, ecomGroups } from './ecom-data';

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export const ecomToolCount = ecomGroups.reduce((sum, group) => sum + group.tools.length, 0);

/** Static catalog markup shared by SSG and the client route module. */
export function renderEcomCatalog() {
  const chips = ecomGroups
    .map(
      (g) =>
        `<button type="button" data-ecom-filter="${g.id}" aria-pressed="false">${escape(g.label)} <span>${g.tools.length}</span></button>`,
    )
    .join('');
  const groups = ecomGroups
    .map(
      (g) =>
        `<section class="ecom-group" data-ecom-group="${g.id}" aria-labelledby="ecom-${g.id}"><h2 id="ecom-${g.id}">${escape(g.label)} <span>${g.tools.length}</span></h2><ul class="ecom-list">${g.tools
          .map(
            ([path, name, tagline]) =>
              `<li data-ecom-text="${escape(`${name} ${tagline}`.toLowerCase())}"><a href="${ECOM_ORIGIN}${path}" target="_blank" rel="noopener noreferrer"><strong>${escape(name)}</strong><span>${escape(tagline)}</span></a></li>`,
          )
          .join('')}</ul></section>`,
    )
    .join('');
  return `<main class="utility-main ecom-main"><section class="tool-intro"><p class="eyebrow">電商營運</p><h1>電商營運工具目錄</h1><p class="intro-copy">收錄 <a href="${ECOM_ORIGIN}" target="_blank" rel="noopener noreferrer">電商營運工具箱</a> 的 ${ecomToolCount} 個工具，依用途分 ${ecomGroups.length} 類。點選後在原站開啟，需免費登入。</p><div class="intro-tags"><span>外部網站</span><span>新分頁開啟</span><span>部分使用 AI</span></div></section><section id="workspace" class="utility-panel ecom-panel" aria-label="電商營運工具目錄"><div class="ecom-filters" id="ecom-filters" hidden><label class="ecom-search">搜尋工具<input id="ecom-search" type="search" placeholder="例如：ROAS、RFM、客服" autocomplete="off" /></label><div class="ecom-chips" role="group" aria-label="依分類篩選"><button type="button" data-ecom-filter="all" aria-pressed="true">全部 <span>${ecomToolCount}</span></button>${chips}</div></div><p id="ecom-count" class="ecom-count" role="status" aria-live="polite">共 ${ecomToolCount} 個工具</p>${groups}<p id="ecom-empty" class="ecom-empty" hidden>找不到符合的工具，換個關鍵字試試。</p></section></main>`;
}
