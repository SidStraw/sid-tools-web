import html from './wifi-qr.html?raw';
import { wifiPayload, wifiProblem, type WifiSecurity } from '@sid-tools/biz/utility';
import { canvasBlob, debounce, Disposer, download, el, showError } from './lib/ui';
import { drawQr, makeQr, qrDataUrl } from './lib/qr';

export { html };

export function mount(root: HTMLElement) {
  const d = new Disposer();
  const ssid = el<HTMLInputElement>(root, '#wifi-ssid');
  const password = el<HTMLInputElement>(root, '#wifi-password');
  const security = el<HTMLSelectElement>(root, '#wifi-security');
  const shop = el<HTMLInputElement>(root, '#wifi-shop');
  const hidden = el<HTMLInputElement>(root, '#wifi-hidden');
  const show = el<HTMLInputElement>(root, '#wifi-show');
  const error = el(root, '#wifi-error');
  const status = el(root, '#wifi-status');
  const png = el<HTMLButtonElement>(root, '#wifi-png');
  const print = el<HTMLButtonElement>(root, '#wifi-print');
  const card = el(root, '#wifi-card');
  const style = { foreground: '#111111', background: '#ffffff', margin: 4 };
  let payload = '';

  const network = () => ({
    ssid: ssid.value,
    password: password.value,
    security: security.value as WifiSecurity,
    hidden: hidden.checked,
  });

  const render = () => {
    status.textContent = '';
    password.disabled = security.value === 'nopass';
    const net = network();
    const problem = wifiProblem(net);
    showError(error, problem);
    png.disabled = print.disabled = Boolean(problem);
    card.hidden = Boolean(problem);
    if (problem) return;
    payload = wifiPayload(net);
    el(root, '#wifi-payload').textContent = payload;
    el<HTMLImageElement>(root, '#wifi-card-qr').src = qrDataUrl(makeQr(payload, 'M'), style, 480);
    el(root, '#wifi-card-shop').textContent = shop.value.trim();
    el(root, '#wifi-card-shop').hidden = !shop.value.trim();
    const info = el(root, '#wifi-card-info');
    info.hidden = !show.checked;
    info.replaceChildren(
      `網路：${net.ssid}`,
      ...(net.security === 'nopass' ? [] : [document.createElement('br'), `密碼：${net.password}`]),
    );
  };
  const schedule = debounce(render, 120);
  d.add(schedule.cancel);
  d.on(el(root, '#wifi-form'), 'input', schedule);
  d.on(el(root, '#wifi-form'), 'submit', (e) => e.preventDefault());
  d.on(png, 'click', async () => {
    const canvas = document.createElement('canvas');
    drawQr(canvas, makeQr(payload, 'M'), style, 1024);
    download('wifi-qr.png', await canvasBlob(canvas));
    status.textContent = '已下載 PNG';
  });
  d.on(print, 'click', () => window.print());
  render();
  return d.dispose;
}
