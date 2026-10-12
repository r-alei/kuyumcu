import { mobilIstek, mobilUygulama } from './mobilOkuyucu';
export class TelefonApiHatasi extends Error {
  constructor(mesaj: string, readonly status?: number) { super(mesaj); }
}
/** Anahtar ve barkod yalnız bellekte; otomatik kalıcı kuyruk yok. */
export async function telefonApi<T>(yol: string, govde?: unknown, token?: string): Promise<T> {
  if (mobilUygulama()) {
    const r = await mobilIstek(yol, govde, token);
    const veri = JSON.parse(r.body);
    if (r.status < 200 || r.status >= 300) throw new TelefonApiHatasi(veri.hata ?? 'Telefon bağlantısı kurulamadı.', r.status);
    return veri as T;
  }
  const r = await fetch('/api/telefon' + yol, {
    method: govde === undefined ? 'GET' : 'POST', cache: 'no-store',
    credentials: token || yol === '/baglan' ? 'omit' : 'same-origin',
    headers: { ...(govde === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: govde === undefined ? undefined : JSON.stringify(govde), signal: AbortSignal.timeout(8000),
  });
  const veri = await r.json();
  if (!r.ok) throw new TelefonApiHatasi(veri.hata ?? 'Telefon bağlantısı kurulamadı.', r.status);
  return veri as T;
}
export const okutmaKimligi = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
