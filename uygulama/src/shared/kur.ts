import type { Kur, KurKod } from './tipler';
import { SARRAFIYE_KAYNAK } from './sarrafiye';

export const TCMB_KAYNAK = 'TCMB · Günlük döviz';
export const TCMB_MAX_DAKIKA = 7 * 24 * 60;
export const TRUNCGIL_KAYNAK = 'Trunçgil · Serbest piyasa';
export const CANLI_DOVIZ_MAX_DAKIKA = 10;

/** Günlük bülten, hafta sonu/tatil boyunca aynı tarihini korur. */
export function kurSureSiniri(kur: Kur, maxDakika: number): number {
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
