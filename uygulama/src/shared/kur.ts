import type { Kur, KurKod } from './tipler';
import { SARRAFIYE_KAPANIS_KAYNAK, SARRAFIYE_KAYNAK } from './sarrafiye';

export const TCMB_KAYNAK = 'TCMB · Günlük döviz';
export const TCMB_MAX_DAKIKA = 7 * 24 * 60;
export const TRUNCGIL_KAYNAK = 'Trunçgil · Serbest piyasa';
export const CANLI_DOVIZ_MAX_DAKIKA = 10;
export const ELLE_KAYNAK = 'Elle giriş';
/** Piyasa kapalıyken kapanış fiyatının yerine elle girilen düzeltme. */
export const ELLE_KAPANIS_KAYNAK = 'Elle düzeltme · Piyasa kapalı';
/**
 * Kapanış fiyatı (ve piyasa kapalıyken yapılan elle düzeltme) satışta 72 saate kadar
 * kabul edilir: Cumartesi kapanışı Pazartesi açılışına kadar yeter, uzun tatilde
 * süre dolunca "kur eski" hatası ve elle giriş yönlendirmesi geri gelir.
 */
export const KAPANIS_MAX_DAKIKA = 72 * 60;
const ISTANBUL_GUN = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Europe/Istanbul' });
/**
 * Kapanış yalnız hafta sonu geçerlidir: ALTIN'ın kaynak zamanı İstanbul saatiyle
 * Cumartesi veya Pazar olmalı. Hafta içi bayat yayın (donmuş socket) kapanış sayılmaz;
 * 60 dk kuralıyla reddedilir. Bayram/resmî tatil kapsam dışıdır (elle düzeltme yolu var).
 */
export function kapanisGunuMu(ms: number): boolean {
  if (!Number.isFinite(ms)) return false;
  const gun = ISTANBUL_GUN.format(new Date(ms));
  return gun === 'Sat' || gun === 'Sun';
}
export const elleKaynakMi = (kaynak: string | undefined) => kaynak === ELLE_KAYNAK || kaynak === ELLE_KAPANIS_KAYNAK;
export const kapanisKaynagiMi = (kaynak: string | undefined) => kaynak === SARRAFIYE_KAPANIS_KAYNAK || kaynak === ELLE_KAPANIS_KAYNAK;

/** Günlük bülten, hafta sonu/tatil boyunca aynı tarihini korur. */
export function kurSureSiniri(kur: Kur, maxDakika: number): number {
  if (kapanisKaynagiMi(kur.kaynak)) return Math.max(maxDakika, KAPANIS_MAX_DAKIKA);
  if (kur.kod === 'USD' || kur.kod === 'EUR') {
    if (kur.kaynak === TCMB_KAYNAK) return TCMB_MAX_DAKIKA;
    if (kur.kaynak === TRUNCGIL_KAYNAK) return Math.min(maxDakika, CANLI_DOVIZ_MAX_DAKIKA);
    if (kur.kaynak === SARRAFIYE_KAYNAK) return Math.min(maxDakika, CANLI_DOVIZ_MAX_DAKIKA);
  }
  return maxDakika;
}

export function kurYaz(kod: KurKod, deger: string | number | undefined): string {
  return deger === undefined ? '—' : Number(deger).toLocaleString('tr-TR', {
    minimumFractionDigits: kod === 'USD' || kod === 'EUR' ? 4 : 2,
    maximumFractionDigits: kod === 'USD' || kod === 'EUR' ? 4 : 2,
  });
}

/** "Piyasa kapalı · son kapanış Cmt 13:39" — gün ve saat İstanbul saatiyle. */
export function kapanisEtiketi(kapanis: string | null | undefined): string {
  const t = kapanis ? Date.parse(kapanis) : NaN;
  if (!Number.isFinite(t)) return 'Piyasa kapalı';
  const tarih = new Date(t);
  const gun = tarih.toLocaleDateString('tr-TR', { weekday: 'short', timeZone: 'Europe/Istanbul' });
  const saat = tarih.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
  return `Piyasa kapalı · son kapanış ${gun} ${saat}`;
}
