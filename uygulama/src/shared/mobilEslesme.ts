import { yerelTelefonAdresi } from './yerelAg';
export interface MobilEslesme { adres: string; kod: string; parmakIzi: string }
const ON_EK = 'KUYUMCU1:';
export function mobilEslesmeyiOku(metin: string): MobilEslesme {
  if (!metin.startsWith(ON_EK) || metin.length > 512) throw new Error('Bilgisayardaki telefon eşleştirme QR kodunu okutun.');
  const v = JSON.parse(metin.slice(ON_EK.length));
  if (!v || Object.keys(v).sort().join(',') !== 'adres,kod,parmakIzi' || typeof v.adres !== 'string' || !/^\d{8}$/.test(v.kod) || !/^[a-f0-9]{64}$/.test(v.parmakIzi)) throw new Error('Eşleştirme QR kodu geçersiz.');
  const adres = yerelTelefonAdresi(v.adres);
  if (!/^https:\/\/(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(adres)) throw new Error('Mobil okuyucu aynı Wi-Fi ağındaki bilgisayara bağlanır.');
  return { adres, kod: v.kod, parmakIzi: v.parmakIzi };
}
export function mobilEslesmeMetni(v: MobilEslesme) {
  const metin = ON_EK + JSON.stringify(v); mobilEslesmeyiOku(metin); return metin;
}
