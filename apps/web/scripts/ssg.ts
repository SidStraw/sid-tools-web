import { readFileSync } from 'node:fs';
import { bizCatalog, type BizModule } from '@sid-tools/biz/catalog';
import type { ToolSpec } from '@sid-tools/biz/format';
import { tools as finance } from '@sid-tools/biz/finance';
import { tools as utility } from '@sid-tools/biz/utility';
import { tools as analytics } from '@sid-tools/biz/analytics';
import { tools as taiwan } from '@sid-tools/biz/taiwan';
import { tools as rules } from '@sid-tools/biz/rules';
import {
  homeRoute,
  isNavRoute,
  routes,
  toolCategories,
  SITE_ORIGIN,
  type Route,
} from '../src/routes';
import { renderAiTool, renderIndex, renderTool } from '../src/biz/render';
import { tools as aiTools } from '@sid-tools/biz/ai';

const bizSpecs: Record<Exclude<BizModule, 'ai'>, readonly ToolSpec[]> = {
  finance,
  utility,
  analytics,
  taiwan,
  rules,
};

function renderView(route: Route, prefix: string) {
  const href = (path: string) => prefix + path;
  switch (route.kind) {
    case 'dev':
      return readFileSync(new URL(`../src/pages/${route.id}.html`, import.meta.url), 'utf8');
    case 'biz-index':
    case 'biz-group':
      return renderIndex(href, route.group);
    case 'biz-tool': {
      const entry = bizCatalog.find((t) => `biz-tool-${t.id}` === route.id)!;
      if (entry.custom)
        return readFileSync(new URL(`../src/biz/custom/${entry.id}.html`, import.meta.url), 'utf8');
      if (entry.module === 'ai') {
        const aiSpec = aiTools.find((t) => t.id === entry.id);
        if (!aiSpec) throw new Error(`Missing AI tool spec ${entry.id}`);
        return renderAiTool(entry, aiSpec, href);
      }
      const spec = bizSpecs[entry.module].find((t) => t.id === entry.id);
      if (!spec) throw new Error(`Missing biz tool spec ${entry.id}`);
      return renderTool(entry, spec, href);
    }
  }
}
export function renderPage(filename: string) {
  const route =
    routes.find((r) => r.path && filename.replaceAll('\\', '/').endsWith(`/${r.path}index.html`)) ??
    homeRoute;
  const depth = route.path.split('/').filter(Boolean).length;
  const prefix = depth ? '../'.repeat(depth) : './';
  const view = renderView(route, prefix);
  const navId = route.kind === 'biz-tool' ? `biz-${route.group}` : route.id;
  const nav = Object.entries(toolCategories)
    .map(
      ([category, label]) =>
        `<section class="nav-group" aria-labelledby="nav-${category}"><h2 id="nav-${category}">${label}</h2><ul>${routes
          .filter((r) => r.category === category && isNavRoute(r))
          .map(
            (r) =>
              `<li><a data-tool-link href="${prefix}${r.path}"${r.id === navId ? ' aria-current="page" class="nav-active"' : ''}>${r.label}</a></li>`,
          )
          .join('')}</ul></section>`,
    )
    .join('');
  return `<!doctype html><html lang="zh-Hant"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="description" content="${route.description}"><meta name="app-base" content="${prefix}"><link rel="canonical" href="${SITE_ORIGIN}/${route.path}"><meta name="theme-color" content="#f7f8f7"><meta name="color-scheme" content="light"><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://static.cloudflareinsights.com/beacon.min.js https://static.cloudflareinsights.com/beacon.min.js/; style-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; connect-src https://tools.sid.tw/cdn-cgi/rum https://cloudflareinsights.com/cdn-cgi/rum https: http://localhost:* http://127.0.0.1:*; object-src 'none'; base-uri 'self'; form-action 'none'"><title>${route.title} | Sid Tools</title><link rel="icon" type="image/svg+xml" href="/favicon.svg"></head><body data-tool="${route.id}"><a class="skip-link" href="#workspace">跳至工具</a><header class="site-header"><a class="wordmark" data-tool-link href="${prefix}" aria-label="Sid Tools 首頁"><span class="brand-mark" aria-hidden="true">s<span>·</span></span>sid<span class="wordmark-light">tools</span></a><details id="tool-menu"><summary id="menu-toggle" aria-controls="tool-menu-panel"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>工具選單</span></summary><div class="nav-backdrop" aria-hidden="true"></div><div id="tool-menu-panel" tabindex="-1"><div class="nav-panel-heading"><span id="tool-menu-title">探索工具</span><button type="button" id="menu-close" aria-label="關閉工具選單" hidden><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></div><nav class="tool-nav" aria-label="工具選單">${nav}</nav></div></details></header><div id="site-content"><div id="route-loading" class="route-loading" role="status" aria-live="polite"><span id="route-message">正在載入工具…</span><button id="route-retry" class="ui-button ui-button--secondary ui-button--sm" hidden>重新載入</button></div><noscript><p class="result-notice">這個工具需要 JavaScript。仍可從選單瀏覽各工具。</p></noscript><div id="app-view">${view}</div><footer class="site-footer"><a data-tool-link class="footer-brand" href="${prefix}">sid tools</a><p>資料在你的瀏覽器處理，不經過本站伺服器。本站用 Cloudflare Web Analytics 統計瀏覽次數與載入速度。</p></footer></div><script type="module" src="/src/router.ts"></script></body></html>`;
}
