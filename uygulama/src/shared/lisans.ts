import { hata } from './sayi';

export type LisansPaketi = 'standart' | 'profesyonel' | 'kurumsal';

export const LISANS_PAKETLERI: readonly LisansPaketi[] = [
  'standart',
  'profesyonel',
  'kurumsal',
] as const;

export interface LisansVerisi {
  surum: 1;
  magazaKodu: string;
  magazaAdi: string;
  paket: LisansPaketi;
  bitisTarihi: string;
  cihazSiniri: number;
  semaAdi: string;
  olusturma: string;
}

export interface LisansDurumuOzeti {
  etkin: boolean;
  gecerli: boolean;
  suresiDoldu: boolean;
  kalanGun: number | null;
  magazaKodu: string | null;
  magazaAdi: string | null;
  paket: LisansPaketi | null;
  bitisTarihi: string | null;
  cihazSiniri: number | null;
  semaAdi: string | null;
  mesaj: string;
}

const TURKCE_KARAKTER_HARITASI: Record<string, string> = {
  ç: 'c',
  Ç: 'c',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  I: 'i',
  İ: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u',
};

export function gecerliSemaAdiMi(semaAdi: string): boolean {
  if (typeof semaAdi !== 'string') return false;
  return semaAdi === 'public' || /^magaza_[a-z0-9_]{1,40}$/.test(semaAdi);
}

export function izoleSemaAdiUret(magazaKodu: string): string {
  if (typeof magazaKodu !== 'string') {
    return hata('Geçerli bir mağaza kodu gerekli.');
  }
  const ham = magazaKodu.trim();
  if (!ham) {
    return hata('Geçerli bir mağaza kodu gerekli.');
  }

  let donusturulmus = '';
  for (const kr of ham) {
    donusturulmus += TURKCE_KARAKTER_HARITASI[kr] ?? kr;
  }

  const temiz = donusturulmus
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const govde = temiz.startsWith('magaza_')
    ? temiz.slice('magaza_'.length).replace(/^_+/, '')
    : temiz;

  if (!govde) {
    return hata('Geçerli bir mağaza kodu gerekli.');
  }

  const semaAdi = `magaza_${govde}`;
  if (!/^[a-z][a-z0-9_]{1,48}$/.test(semaAdi) || !gecerliSemaAdiMi(semaAdi)) {
    return hata('Mağaza kodu çok uzun veya geçersiz şema adı üretiyor.');
  }

  return semaAdi;
}
