import { Decimal } from 'decimal.js';
import { hata } from './sayi';
import { KUR_KODLARI, type Kur, type KurKod, type Kurlar } from './tipler';

export type SehirKodu =
  | 'bingol'
  | 'istanbul_kapalicarsi'
  | 'ankara'
  | 'izmir'
  | 'diyarbakir'
  | 'gaziantep'
  | 'genel_turkiye';

export interface SehirMakasKurali {
  alisFarkiOran: string;
  satisFarkiOran: string;
}

export interface SehirKurProfili {
  kod: SehirKodu;
  ad: string;
  bolge: string;
  birincilKaynak: 'sarrafiye' | 'bingolder' | 'truncgil' | 'tcmb' | 'elle';
  yedekKaynak: 'truncgil' | 'tcmb' | 'elle';
  aciklama: string;
  varsayilanUrl: string;
  oranFarklari: Partial<Record<KurKod, SehirMakasKurali>>;
}

export const SEHIR_KUR_PROFILLERI: readonly SehirKurProfili[] = [
  {
    kod: 'bingol',
    ad: 'Bingöl Sarrafiye & Kuyumcular Derneği',
    bolge: 'Doğu Anadolu',
    birincilKaynak: 'sarrafiye',
    yedekKaynak: 'truncgil',
    aciklama: 'Bingöl yerel sarrafiye canlı ekranı ve dernek katsayıları.',
    varsayilanUrl: 'https://bingolsarrafiye.com',
    oranFarklari: {},
  },
  {
    kod: 'istanbul_kapalicarsi',
    ad: 'İstanbul Kapalıçarşı (Merkez Piyasa)',
    bolge: 'Marmara',
    birincilKaynak: 'truncgil',
    yedekKaynak: 'tcmb',
    aciklama: 'İstanbul Kapalıçarşı spot has altın ve döviz referans piyasası.',
    varsayilanUrl: 'https://finans.truncgil.com/v4/today.json',
    oranFarklari: {
      HAS: { alisFarkiOran: '0', satisFarkiOran: '0' },
      GRAMALTIN: { alisFarkiOran: '0', satisFarkiOran: '0.002' },
    },
  },
  {
    kod: 'ankara',
    ad: 'Ankara Kuyumcular & Sarraflar Piyasası',
    bolge: 'İç Anadolu',
    birincilKaynak: 'truncgil',
    yedekKaynak: 'tcmb',
    aciklama: 'Ankara bölgesi perakende kuyumcu alış/satış makas profili.',
    varsayilanUrl: 'https://finans.truncgil.com/v4/today.json',
    oranFarklari: {
      HAS: { alisFarkiOran: '-0.001', satisFarkiOran: '0.003' },
      GRAMALTIN: { alisFarkiOran: '-0.001', satisFarkiOran: '0.004' },
      CEYREK: { alisFarkiOran: '-0.002', satisFarkiOran: '0.005' },
    },
  },
  {
    kod: 'izmir',
    ad: 'İzmir Kuyumcular Odası Piyasası',
    bolge: 'Ege',
    birincilKaynak: 'truncgil',
    yedekKaynak: 'tcmb',
    aciklama: 'İzmir ve Ege bölgesi perakende kuyumcu alış/satış makas profili.',
    varsayilanUrl: 'https://finans.truncgil.com/v4/today.json',
    oranFarklari: {
      HAS: { alisFarkiOran: '-0.001', satisFarkiOran: '0.0025' },
      GRAMALTIN: { alisFarkiOran: '-0.001', satisFarkiOran: '0.0035' },
    },
  },
  {
    kod: 'diyarbakir',
    ad: 'Diyarbakır & Güneydoğu Sarrafiye Piyasası',
    bolge: 'Güneydoğu Anadolu',
    birincilKaynak: 'sarrafiye',
    yedekKaynak: 'truncgil',
    aciklama: 'Güneydoğu bölgesi sarrafiye ve 22 ayar bilezik ağırlıklı kur profili.',
    varsayilanUrl: 'https://bingolsarrafiye.com',
    oranFarklari: {
      HAS: { alisFarkiOran: '-0.0015', satisFarkiOran: '0.0035' },
      GRAMALTIN: { alisFarkiOran: '-0.0015', satisFarkiOran: '0.0045' },
    },
  },
  {
    kod: 'gaziantep',
    ad: 'Gaziantep Kuyumcular Piyasası',
    bolge: 'Güneydoğu Anadolu',
    birincilKaynak: 'truncgil',
    yedekKaynak: 'tcmb',
    aciklama: 'Gaziantep bölgesi ziynet ve sarrafiye makas profili.',
    varsayilanUrl: 'https://finans.truncgil.com/v4/today.json',
    oranFarklari: {
      HAS: { alisFarkiOran: '-0.001', satisFarkiOran: '0.003' },
      CEYREK: { alisFarkiOran: '-0.002', satisFarkiOran: '0.004' },
    },
  },
  {
    kod: 'genel_turkiye',
    ad: 'Türkiye Genel (TCMB + Standart Spot)',
    bolge: 'Genel',
    birincilKaynak: 'truncgil',
    yedekKaynak: 'tcmb',
    aciklama: 'Bölgesel ek makas olmadan standart Türkiye spot altın ve TCMB döviz kurları.',
    varsayilanUrl: 'https://finans.truncgil.com/v4/today.json',
    oranFarklari: {},
  },
] as const;

export interface MagazaSehirKurAyari {
  sehirKodu: SehirKodu;
  ekAlisMakasOran: string;
  ekSatisMakasOran: string;
  otomatikYedekKaynak: boolean;
  guncelleme: string;
}

export function sehirProfiliBul(kod: string): SehirKurProfili {
  const bulunan = SEHIR_KUR_PROFILLERI.find(p => p.kod === kod);
  if (!bulunan) {
    return hata(`Geçersiz şehir kur profili: ${kod}`);
  }
  return bulunan;
}

export function oranDogrula(deger: string, alanAdi: string): Decimal {
  if (typeof deger !== 'string' || !deger.trim()) {
    return hata(`${alanAdi} boş olamaz.`);
  }
  let d: Decimal;
  try {
    d = new Decimal(deger.trim());
  } catch {
    return hata(`${alanAdi} geçerli bir ondalık sayı olmalıdır.`);
  }
  if (!d.isFinite() || d.lt('-0.25') || d.gt('0.50')) {
    return hata(`${alanAdi} -0.25 ile +0.50 (-%25 ile +%50) aralığında olmalıdır.`);
  }
  return d;
}

/**
 * Merkezden gelen ham kurları mağazanın bulunduğu şehre ve mağaza özel makasına göre dönüştürür.
 * Böylece tek bir merkez kur akışından farklı şehirlerdeki abonelere kendi şehirlerinin piyasası yansıtılır.
 */
export function sehirKurlariniHesapla(
  hamKurlar: Kurlar,
  sehirKodu: SehirKodu,
  ekAlisOran = '0',
  ekSatisOran = '0',
): Kurlar {
  const profil = sehirProfiliBul(sehirKodu);
  const ekAlis = oranDogrula(ekAlisOran, 'Ek alış oranı');
  const ekSatis = oranDogrula(ekSatisOran, 'Ek satış oranı');

  const sonuc = {} as Kurlar;
  for (const kod of KUR_KODLARI) {
    const mevcut: Kur | undefined = hamKurlar[kod];
    if (!mevcut) continue;

    const sehirFarki = profil.oranFarklari[kod];
    const sehirAlisOran = new Decimal(sehirFarki?.alisFarkiOran ?? '0').plus(ekAlis);
    const sehirSatisOran = new Decimal(sehirFarki?.satisFarkiOran ?? '0').plus(ekSatis);

    const yeniAlis = new Decimal(mevcut.alis)
      .mul(new Decimal(1).plus(sehirAlisOran))
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const yeniSatis = new Decimal(mevcut.satis)
      .mul(new Decimal(1).plus(sehirSatisOran))
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    if (yeniAlis.lte(0) || yeniSatis.lte(0) || yeniSatis.lt(yeniAlis)) {
      hata(`${kod} için hesaplanan şehir kuru geçersiz (satış alıştan küçük olamaz).`);
    }

    sonuc[kod] = {
      kod,
      alis: yeniAlis.toFixed(2),
      satis: yeniSatis.toFixed(2),
      zaman: mevcut.zaman,
      kaynak: `${mevcut.kaynak}:${profil.kod}`,
    };
  }
  return sonuc;
}
