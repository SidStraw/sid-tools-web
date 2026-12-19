/** WiFi network QR payload (the WIFI: scheme read by iOS and Android cameras). */

export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';

export interface WifiNetwork {
  ssid: string;
  password: string;
  security: WifiSecurity;
  hidden: boolean;
}

/** Backslash-escapes the characters with meaning in the payload: \ ; , : " */
export function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

/** Returns a user-facing problem with the network settings, or undefined. */
export function wifiProblem(network: WifiNetwork): string | undefined {
  if (!network.ssid) return '請填寫網路名稱。';
  if (new TextEncoder().encode(network.ssid).length > 32) return '網路名稱最多 32 個位元組。';
  if (network.security === 'nopass') return undefined;
  if (!network.password) return '請填寫密碼，或把加密方式改成「不需要密碼」。';
  if (network.security === 'WPA' && (network.password.length < 8 || network.password.length > 63))
    return 'WPA 密碼要 8 到 63 個字元。';
  return undefined;
}

export function wifiPayload(network: WifiNetwork): string {
  const parts = [`T:${network.security}`, `S:${escapeWifi(network.ssid)}`];
  if (network.security !== 'nopass') parts.push(`P:${escapeWifi(network.password)}`);
  if (network.hidden) parts.push('H:true');
  return `WIFI:${parts.join(';')};;`;
}
