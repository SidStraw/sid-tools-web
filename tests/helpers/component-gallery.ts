import type { Page } from '@playwright/test';

/** Every shared component in one panel, injected into a live page that loads components.css. */
export const componentGallery = `
<section id="gallery" class="ui-panel" aria-labelledby="gallery-title">
  <div class="ui-panel-header">
    <h2 id="gallery-title" class="ui-panel-title">元件</h2>
    <div class="ui-sample-menu">
      <button type="button" id="g-sample-a" class="ui-button ui-button--ghost ui-button--sm">範例 A</button>
    </div>
    <details id="g-menu" class="ui-menu">
      <summary class="ui-button ui-button--ghost ui-button--sm">載入範例</summary>
      <div class="ui-menu-list">
        <button type="button" class="ui-menu-item" id="g-menu-1">範例一</button>
        <button type="button" class="ui-menu-item" id="g-menu-2">範例二</button>
        <button type="button" class="ui-menu-item" id="g-menu-3">範例三</button>
        <button type="button" class="ui-menu-item" id="g-menu-4">範例四</button>
      </div>
    </details>
  </div>
  <div class="ui-field-grid">
    <label class="ui-field">
      <span class="ui-field-label">名稱</span>
      <input id="g-input" class="ui-input" placeholder="例如 api" />
      <span class="ui-field-help">一句說明。</span>
    </label>
    <label class="ui-field">
      <span class="ui-field-label">錯誤欄位</span>
      <input id="g-invalid" class="ui-input ui-input--code" aria-invalid="true" aria-describedby="g-invalid-error" value="0 0 0 * * *" />
      <span id="g-invalid-error" class="ui-field-error">只支援五欄。</span>
    </label>
    <label class="ui-field">
      <span class="ui-field-label">格式</span>
      <span class="ui-select"><select id="g-select"><option>JSON</option><option>YAML</option><option>TOML</option></select></span>
    </label>
    <label class="ui-field">
      <span class="ui-field-label">停用欄位</span>
      <input id="g-input-disabled" class="ui-input" disabled value="不能修改" />
    </label>
    <div class="ui-field ui-field--wide">
      <span class="ui-field-label" id="g-file-label">報告檔案</span>
      <div class="ui-filepicker" id="g-picker">
        <input id="g-file" class="ui-filepicker-input" type="file" multiple aria-labelledby="g-file-label" />
        <label for="g-file" class="ui-button ui-button--secondary">選擇檔案</label>
        <span class="ui-filepicker-hint">或把檔案拖到這裡</span>
        <ul class="ui-filepicker-files" data-file-list></ul>
      </div>
    </div>
  </div>
  <details id="g-disclosure" class="ui-disclosure">
    <summary><h3 class="ui-disclosure-title">支援範圍與限制</h3></summary>
    <div class="ui-disclosure-body"><ul><li>每份最多 2 MB。</li></ul></div>
  </details>
  <div class="ui-actions">
    <button type="button" id="g-primary" class="ui-button ui-button--primary">預覽排程</button>
    <button type="button" id="g-secondary" class="ui-button ui-button--secondary">清除</button>
    <button type="button" id="g-danger" class="ui-button ui-button--danger">刪除</button>
    <button type="button" id="g-disabled" class="ui-button ui-button--primary" disabled>停用</button>
    <button type="button" id="g-busy" class="ui-button ui-button--primary" aria-busy="true">比較報告</button>
    <p id="g-status" class="ui-status" role="status">按「預覽排程」查看結果。</p>
  </div>
  <p id="g-status-error" class="ui-status" data-tone="error">請修正輸入後重試。</p>
  <p id="g-notice-info" class="ui-notice">提示內容。</p>
  <p id="g-notice-warning" class="ui-notice ui-notice--warning">前提內容。</p>
  <p id="g-notice-danger" class="ui-notice ui-notice--danger">錯誤內容。</p>
  <p id="g-notice-success" class="ui-notice ui-notice--success">完成內容。</p>
  <div class="ui-readout">
    <p class="ui-readout-stat"><span class="ui-readout-value">10</span><span class="ui-readout-unit">次執行</span></p>
    <ul class="ui-readout-conditions"><li>依 cron-parser 5.10.2</li></ul>
  </div>
  <div id="g-table" class="ui-table-scroll" tabindex="0" role="region" aria-label="結果表格">
    <table class="ui-table">
      <thead><tr><th scope="col">America/New_York</th><th scope="col">Asia/Taipei</th><th scope="col">UTC</th></tr></thead>
      <tbody><tr><td class="is-time">2026-03-08 03:30:00</td><td class="is-time">2026-03-08 15:30:00</td><td class="is-time">2026-03-08T07:30:00.000Z</td></tr></tbody>
    </table>
  </div>
  <div class="ui-sample-menu">
    <button type="button" id="g-chip" class="ui-chip" aria-pressed="false">財務</button>
    <button type="button" id="g-chip-on" class="ui-chip" aria-pressed="true">分析</button>
    <button type="button" id="g-chip-off" class="ui-chip" disabled>停用</button>
  </div>
</section>`;

export async function mountGallery(page: Page) {
  await page.evaluate((html) => {
    const view = document.querySelector('#app-view')!;
    view.insertAdjacentHTML('afterbegin', html);
  }, componentGallery);
}
