export function yerelAgIp(ip: string) {
  const adres = ip.replace(/^::ffff:/, '');
  if (adres === '::1' || /^f[cd][0-9a-f]{2}:/i.test(adres) || /^fe80:/i.test(adres)) return true;
  const a = adres.split('.').map(Number);
  if (a.length !== 4 || a.some(v => !Number.isInteger(v) || v < 0 || v > 255)) return false;
  return a[0] === 127 || a[0] === 10 || (a[0] === 172 && a[1] >= 16 && a[1] <= 31) || (a[0] === 192 && a[1] === 168);
}
export function yerelTelefonAdresi(adres: string) {
  const u = new URL(adres);
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (u.protocol !== 'https:' || !yerelAgIp(host) || u.username || u.password || u.search || u.hash || u.pathname !== '/') throw new Error('Telefon adresi yalnız yerel ağdaki HTTPS IP adresi olabilir.');
  return u.origin;
}
export function guvenliTelefonAdresi(adres: string, uzakHttpsIzin = false) {
  if (!uzakHttpsIzin) return yerelTelefonAdresi(adres);
  const u = new URL(adres);
  if (u.protocol !== 'https:' || !u.hostname || u.username || u.password || u.search || u.hash || u.pathname !== '/') throw new Error('Telefon adresi geçerli bir HTTPS adresi olmalı.');
  return u.origin;
}
