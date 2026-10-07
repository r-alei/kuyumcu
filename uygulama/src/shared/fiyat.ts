// Fiyat ve değerleme kuralları. Saf fonksiyonlar: veritabanına ve ağa dokunmaz.
import { D, Decimal, hata, has, tl, negatifOlmayan, sayi } from './sayi';
import type { Ayarlar, AyarSatiri, BirimKod, FiyatYontemi, Kur, KurKod, Kurlar, Urun, ZiynetBirimi } from './tipler';
import { BIRIMLER, ziynetMi } from './tipler';
import { kurSureSiniri } from './kur';

/** Kuru getirir; yoksa veya çok eskiyse satış yapılmasın diye hata verir. */
export function kurAl(kurlar: Kurlar, kod: KurKod, maxDakika: number, simdi = new Date()): Kur {
  const k = kurlar[kod];
  if (!k) return hata(`${BIRIMLER[kod].ad} kuru girilmemiş. Önce Kurlar ekranından kuru girin.`);
  const yas = simdi.getTime() - Date.parse(k.zaman);
  if (!Number.isFinite(yas)) return hata(`${BIRIMLER[kod].ad} kurunun zamanı okunamadı.`);
  if (yas < -60_000) return hata(`${BIRIMLER[kod].ad} kurunun zamanı gelecekte.`);
  const sinir = kurSureSiniri(k, maxDakika);
  if (yas > sinir * 60_000) {
    return hata(`${BIRIMLER[kod].ad} kuru ${Math.floor(yas / 60_000)} dakika önce güncellenmiş. Kuru güncelleyin (sınır ${sinir} dk).`);
  }
  if (D(k.satis).lte(0) || D(k.alis).lte(0)) return hata(`${BIRIMLER[kod].ad} kuru geçersiz.`);
  return k;
}

export function ayarBul(ayarlar: Ayarlar, ayar: string | null): AyarSatiri {
  const a = ayarlar.ayarlar.find((x) => x.ayar === ayar);
  if (!a) return hata(`"${ayar ?? ''}" ayarı tanımlı değil. Ayarlar ekranından ekleyin.`);
  return a;
}

/** Bir stok biriminin içerdiği saf altın (has gram). */
export function birimHas(urun: Urun, ayarlar: Ayarlar): Decimal {
  if (urun.tur === 'tekil') return D(urun.gram ?? 0).times(urun.milyem ?? 0).div(1000);
  if (urun.tur === 'adet') return D(urun.birim ? ayarlar.ziynetHas[urun.birim] : 0);
  return D(urun.milyem ?? 0).div(1000); // gram partisi: 1 gramın has karşılığı
}

export interface FiyatSonucu {
  /** TL, 2 hane */
  tutar: string;
  /** İşçilik dahil has karşılığı (milyem yönteminde) veya saf has. */
  has: string;
  yontem: FiyatYontemi | 'ziynet';
  aciklama: string;
  kullanilanKurlar: Kur[];
}

function satisTutari(tutar: Decimal): string {
  const sonuc = tl(tutar);
  if (!sonuc.isFinite() || sonuc.lt('0.01')) hata('Satış fiyatı en az 0,01 TL olmalı.');
  return sonuc.toFixed(2);
}

/** Ürünün etkin fiyat yöntemi ve değeri: ürün → grup → ayar tablosu sırasıyla. */
export function etkinYontem(urun: Urun, ayarlar: Ayarlar): { yontem: FiyatYontemi; deger: string } {
  const grup = ayarlar.gruplar.find((g) => g.id === urun.grupId);
  const yontem = urun.yontem ?? grup?.yontem ?? 'milyem';
  let deger = urun.deger ?? '';
  if (deger === '' && grup && grup.yontem === yontem) deger = grup.deger;
  if (deger === '' && yontem === 'milyem') deger = String(ayarBul(ayarlar, urun.ayar).satisMilyem);
  return { yontem, deger };
}

/** Okutulan ürünün güncel kurla satış fiyatı. */
export function urunFiyati(urun: Urun, ayarlar: Ayarlar, kurlar: Kurlar, simdi = new Date()): FiyatSonucu {
  const max = ayarlar.kurMaxDakika;
  if (urun.tur === 'adet') {
    if (!urun.birim) return hata('Ziynet ürününün birimi eksik.');
    const k = kurAl(kurlar, urun.birim, max, simdi);
    return {
      tutar: satisTutari(D(k.satis)),
      has: D(ayarlar.ziynetHas[urun.birim]).toFixed(3),
      yontem: 'ziynet',
      aciklama: `${BIRIMLER[urun.birim].ad} satış kuru`,
      kullanilanKurlar: [k],
    };
  }
  if (urun.tur === 'gram') return hata('Hurda / has partisi tezgâhtan satılmaz.');

  const gram = D(urun.gram ?? 0);
  if (gram.lte(0)) return hata('Ürünün gramı girilmemiş.');
  const milyem = D(urun.milyem ?? 0);
  const saf = gram.times(milyem).div(1000);
  const { yontem, deger } = etkinYontem(urun, ayarlar);

  if (yontem === 'sabit') {
    const t = sayi(deger || '0', 'Sabit fiyat');
    if (t.lte(0)) return hata('Sabit fiyatlı ürünün fiyatı girilmemiş.');
    return { tutar: satisTutari(t), has: has(saf).toFixed(3), yontem, aciklama: 'Sabit fiyat', kullanilanKurlar: [] };
  }

  const hk = kurAl(kurlar, 'HAS', max, simdi);
  if (yontem === 'milyem') {
    const satisMilyem = sayi(deger, 'Satış milyemi');
    if (satisMilyem.lte(0)) return hata('Satış milyemi geçersiz.');
    const hasMiktar = gram.times(satisMilyem).div(1000);
    return {
      tutar: satisTutari(hasMiktar.times(hk.satis)),
      has: has(hasMiktar).toFixed(3),
      yontem,
      aciklama: `${gram.toString()} g × ${satisMilyem.toString()} milyem × ${hk.satis} TL (has satış)`,
      kullanilanKurlar: [hk],
    };
  }

  // gramTl
  const iscilik = negatifOlmayan(deger || '0', 'Gram başı işçilik');
  const tutar = saf.times(hk.satis).plus(gram.times(iscilik));
  return {
    tutar: satisTutari(tutar),
    has: has(saf).toFixed(3),
    yontem,
    aciklama: `${gram.toString()} g × ${milyem.toString()} milyem × ${hk.satis} TL + ${gram.toString()} g × ${iscilik.toString()} TL işçilik`,
    kullanilanKurlar: [hk],
  };
}

/** Müşteriden alınan hurdanın has ve TL değeri. */
export function hurdaDegeri(gram: Decimal, milyem: Decimal, kurlar: Kurlar, maxDakika: number, simdi = new Date()) {
  const hk = kurAl(kurlar, 'HAS', maxDakika, simdi);
  const hasMiktar = has(gram.times(milyem).div(1000));
  return { has: hasMiktar, tutar: tl(hasMiktar.times(hk.alis)), kur: hk };
}

/**
 * Bir birimi dükkânın ALIŞ kuruyla TL'ye çevirir (müşteri bize bu birimle ödeme yaptığında).
 */
export function alisTl(birim: BirimKod, miktar: Decimal, kurlar: Kurlar, maxDakika: number, simdi = new Date()): Decimal {
  if (birim === 'TRY') return tl(miktar);
  return tl(miktar.times(kurAl(kurlar, birim, maxDakika, simdi).alis));
}

/** TL'yi dükkânın SATIŞ kuruyla bir birime çevirir (kalan borcu has/döviz olarak yazarken). */
export function tlBirime(birim: BirimKod, tutar: Decimal, kurlar: Kurlar, maxDakika: number, simdi = new Date()): Decimal {
  if (birim === 'TRY') return tl(tutar);
  const sonuc = tutar.div(kurAl(kurlar, birim, maxDakika, simdi).satis);
  return sonuc.toDecimalPlaces(BIRIMLER[birim].ondalik, Decimal.ROUND_HALF_UP);
}

/** Bir birimin has karşılığı (raporlar için). TL/döviz için güncel kur gerekir; yoksa null. */
export function hasKarsiligi(birim: BirimKod, miktar: Decimal, ayarlar: Ayarlar, kurlar: Kurlar, simdi = new Date()): Decimal | null {
  if (birim === 'HAS') return miktar;
  if (ziynetMi(birim)) return miktar.times(ayarlar.ziynetHas[birim as ZiynetBirimi]);
  try {
    const hk = kurAl(kurlar, 'HAS', ayarlar.kurMaxDakika, simdi);
    const tlTutar = birim === 'TRY' ? miktar : miktar.times(kurAl(kurlar, birim, ayarlar.kurMaxDakika, simdi).alis);
    return tlTutar.div(hk.satis);
  } catch { return null; }
}

export function birimYuvarla(birim: BirimKod, d: Decimal): Decimal {
  return d.toDecimalPlaces(BIRIMLER[birim].ondalik, Decimal.ROUND_HALF_UP);
}
