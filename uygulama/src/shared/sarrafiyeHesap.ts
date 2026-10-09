// Bingöl Sarrafiye fiyat hesabı. bingol.sarrafiye.net'in kamuya açık JS'sindeki
// hesap birebir çoğaltılır: kur = canlı ALTIN × verial − fal / × verial + fsat;
// ürün = kur × katsayı; ilk iki grupta en yakın 5 TL'ye yuvarlama; döviz socket
// değerlerinden katsayıyla düzeltilir. Amaç tablomuzun siteyle sürekli örtüşmesidir.
import { csvAyristir, type KaynakSatiri, type KaynakSonucu } from './kurCsv';
import { D, hata, sayi } from './sayi';
import { SARRAFIYE_SOCKET_URL } from './sarrafiye';
import type { Kur, KurKod, KurKaynagiAyari } from './tipler';
import type Decimal from 'decimal.js';

/** Tablodaki bir ürün satırı: ad, alış katsayısı, satış katsayısı. */
export interface SarrafiyeUrun {
  ad: string;
  mAl: Decimal;
  mSat: Decimal;
}

export interface SarrafiyeKatsayi {
  duyuru?: string;
  fal: Decimal;
  fsat: Decimal;
  verial: Decimal;
  /** Tablodaki base64 değerden çözülmüş socket adresi. */
  wsUrl: string;
  /** Tablonun kendi `kur` satırı; socket bağlanmadan önceki taban (önizleme). */
  tabanKur: { alis: Decimal; satis: Decimal } | null;
  /** Sıralı ürün listesi; site `multipliers` nesnesini bu sırayla kurar. */
  urunler: SarrafiyeUrun[];
}

/** Socket'ten gelen taban fiyatlar. Önizlemede döviz boş bırakılabilir. */
export interface SarrafiyeTabanVeri {
  altinAlis: Decimal.Value;
  altinSatis: Decimal.Value;
  usd?: { alis: Decimal.Value; satis: Decimal.Value } | null;
  eur?: { alis: Decimal.Value; satis: Decimal.Value } | null;
  ons?: { alis: Decimal.Value; satis: Decimal.Value } | null;
}

const DUZELT = (s: string) => s.toLocaleLowerCase('tr-TR').trim();

/** Tablodaki adlar → bizim kur kodumuz. kodTahmin kullanılmaz: "Beşli Ata Lira"
 *  gibi adlar yanlış koda düşer; siteyle aynı kalemler deterministik seçilir. */
const URUN_ESLESMESI: Record<string, KurKod> = {
  'tam ata lira': 'ATA',
  'tam ziynet': 'TAM',
  'yarım altın': 'YARIM',
  'çeyrek altın': 'CEYREK',
  '24 ayar gram altın': 'GRAMALTIN',
};

/** Sitenin `parseGoogleSheetsData`'da atladığı satır adları. */
const ATLAMA = new Set(['kur', 'fark', 'ürün adı', 'urun']);

/** Tablodaki ham sayıyı okur; site gibi virgül ondalık ayraç olabilir. */
function katsayiOku(ham: string | undefined, alan: string): Decimal {
  if (ham === undefined || ham === null) return D(0);
  const d = sayi(String(ham).replace(/\s/g, ''), alan);
  return d.isFinite() ? d : D(0);
}

function sayiMi(ham: string | undefined): boolean {
  if (ham === undefined || ham === null) return false;
  try {
    return sayi(String(ham).replace(/\s/g, ''), 'katsayı').isFinite();
  } catch {
    return false;
  }
}

function base64Coz(ham: string | undefined): string | null {
  if (!ham) return null;
  try {
    const cozum = atob(ham.trim());
    return /^wss?:\/\//i.test(cozum) ? cozum : null;
  } catch {
    return null;
  }
}

/**
 * Yeni sitenin katsayı tablosunu ayrıştırır. Ayar satırları adla aranır
 * (`fark`, `atob/rfrs`, `nöbetçi`); site bunları sabit dizinlerden okur
 * (v[18], v[19], v[20]) — günümüzde aynı satırlar, adla arama satır
 * eklenmesine dayanıklıdır.
 */
export function tabloAyristir(csv: string): SarrafiyeKatsayi {
  const satirlar = csvAyristir(csv);
  if (!satirlar.length) hata('Bingöl Sarrafiye tablosu boş döndü.');
  const isimle = new Map<string, string[]>();
  for (const s of satirlar) {
    const ad = (s[0] ?? '').trim();
    if (ad && !isimle.has(DUZELT(ad))) isimle.set(DUZELT(ad), s);
  }
  const fark = isimle.get('fark') ?? hata('Bingöl tablosunda `fark` (fal/fsat) satırı bulunamadı.');
  const nobetci = isimle.get('nöbetçi') ?? hata('Bingöl tablosunda `nöbetçi` (verial) satırı bulunamadı.');
  const fal = katsayiOku(fark[1], 'fal');
  const fsat = katsayiOku(fark[2], 'fsat');
  const verial = katsayiOku(nobetci[2], 'verial');
  if (verial.lte(0)) hata('Bingöl tablosundaki verial katsayısı sıfırdan büyük olmalı.');
  const wsUrl = base64Coz(isimle.get('atob/rfrs')?.[1]) ?? SARRAFIYE_SOCKET_URL;

  // Site açılışta tablonun `kur` satırını taban alır; socket gelince üstüne yazar.
  const kurSatiri = isimle.get('kur');
  const tabanKur = kurSatiri && sayiMi(kurSatiri[1]) && sayiMi(kurSatiri[2])
    ? { alis: katsayiOku(kurSatiri[1], 'taban kur alış'), satis: katsayiOku(kurSatiri[2], 'taban kur satış') }
    : null;

  const urunler: SarrafiyeUrun[] = [];
  for (const s of satirlar) {
    const ad = (s[0] ?? '').trim();
    if (!ad || ATLAMA.has(DUZELT(ad))) continue;
    if (!sayiMi(s[1]) || !sayiMi(s[2])) continue;
    urunler.push({ ad, mAl: katsayiOku(s[1], 'alış katsayısı'), mSat: katsayiOku(s[2], 'satış katsayısı') });
  }
  if (!urunler.length) hata('Bingöl tablosunda ürün katsayısı bulunamadı.');
  return { fal, fsat, verial, wsUrl, tabanKur, urunler, duyuru: (nobetci[1] ?? '').trim() };
}

/** En yakın 5'in katına yuvarlar; sitenin `Math.round(n / 5) * 5` ile aynı. */
function yuvarla5(d: Decimal): Decimal {
  return d.div(5).round().times(5);
}

/**
 * Tablo katsayılarıyla canlı taban fiyatları kur kayıtlarına çevirir.
 * Grup dizinleri sitenin `updateTableValues`/`updateGroupValues` mantığını izler.
 */
export function fiyatHesapla(
  k: SarrafiyeKatsayi,
  veri: SarrafiyeTabanVeri,
  ayar: Pick<KurKaynagiAyari, 'makas'>,
  zaman: string,
  zamanlar: Partial<Record<'ALTIN' | 'USDTRY' | 'EURTRY' | 'ONS', string>> = { ALTIN: zaman },
): KaynakSonucu {
  const kurAlis = D(veri.altinAlis).times(k.verial).minus(k.fal);
  const kurSatis = D(veri.altinSatis).times(k.verial).plus(k.fsat);
  if (kurAlis.lte(0) || kurSatis.lte(0) || kurAlis.gte(kurSatis)) {
    hata(`Bingöl Sarrafiye taban kur geçersiz: ${kurAlis} / ${kurSatis}.`);
  }

  const n = k.urunler.length;
  const anahtarlar = Array.from({ length: n }, (_, i) => i);
  // Site: ozel = keys.slice(10,19).slice(3,6); grup0 = slice(0,5);
  // grup1 = [...slice(5,10), keys[12]]; grup2 = slice(10,12).
  const ozelIdx = anahtarlar.slice(10, 19).slice(3, 6);
  const ozelSira = new Map(ozelIdx.map((idx, sira) => [idx, sira] as const));
  const grup0 = new Set(anahtarlar.slice(0, 5));
  const grup1 = new Set([...anahtarlar.slice(5, 10), anahtarlar[12]].filter((x) => x !== undefined));
  const grup2 = new Set(anahtarlar.slice(10, 12));

  const satirlar: KaynakSatiri[] = [{ id: 'taban', grup: 'Piyasa', hane: 2, para: 'TRY', zaman: zamanlar.ALTIN ?? null, ad: 'Kur (taban)', alis: kurAlis.toString(), satis: kurSatis.toString(), kod: 'HAS' }];
  const kurlar: Kur[] = [];
  const kullanilan = new Set<KurKod>();
  const makasUygula = (kod: KurKod, alis: Decimal, satis: Decimal): Kur => {
    const m = ayar.makas[kod];
    const a = alis.plus(sayi(m?.alis || '0', 'Alış farkı'));
    const st = satis.plus(sayi(m?.satis || '0', 'Satış farkı'));
    if (a.lte(0) || st.lte(0) || a.gte(st)) hata(`Bingöl Sarrafiye: ${kod} dükkân farkıyla fiyat geçersiz.`);
    return { kod, alis: a.toString(), satis: st.toString(), zaman, kaynak: 'Bingöl Sarrafiye · Canlı' };
  };

  // Taban kur HAS olarak yazılır; site kur satırını 2 hanede gösterir.
  if (!kullanilan.has('HAS')) {
    kurlar.push(makasUygula('HAS', kurAlis, kurSatis));
    kullanilan.add('HAS');
  }

  k.urunler.forEach((urun, idx) => {
    let alis: Decimal;
    let satis: Decimal;
    let kod: KurKod | null = URUN_ESLESMESI[DUZELT(urun.ad)] ?? null;

    if (ozelSira.has(idx)) {
      // ONS/Dolar/Euro socket değerlerinden gelir; ons'un bizim kodu yoktur.
      const sira = ozelSira.get(idx)!;
      if (sira === 0) {
        // Site: socket yoksa tablodaki son Ons değerine düşer.
        const taban = veri.ons;
        alis = taban ? D(taban.alis) : urun.mAl;
        satis = taban ? D(taban.satis) : urun.mSat;
        kod = null;
      } else {
        const taban = sira === 1 ? veri.usd : veri.eur;
        if (!taban) {
          satirlar.push({ ad: urun.ad, alis: null, satis: null, kod });
          return;
        }
        alis = D(taban.alis).minus(urun.mAl);
        satis = D(taban.satis).plus(urun.mSat);
        kod = sira === 1 ? 'USD' : 'EUR';
      }
    } else {
      alis = kurAlis.times(urun.mAl);
      satis = kurSatis.times(urun.mSat);
      if (grup0.has(idx) || grup1.has(idx)) {
        alis = yuvarla5(alis);
        satis = yuvarla5(satis);
      } else if (!grup2.has(idx)) {
        // Tanımsız grup; site de bu dizinleri kullanmaz.
        satirlar.push({ ad: urun.ad, alis: null, satis: null, kod: null });
        return;
      }
    }
    if (alis.lte(0) || satis.lte(0) || alis.gte(satis)) {
      satirlar.push({ ad: urun.ad, alis: null, satis: null, kod });
      return;
    }
    satirlar.push({ ad: urun.ad, alis: alis.toString(), satis: satis.toString(), kod });
    if (!kod || kullanilan.has(kod)) return;
    kurlar.push(makasUygula(kod, alis, satis));
    kullanilan.add(kod);
  });

  // Görüntü fiyatları işlem birimlerinden bağımsızdır; makas bu listeyi değiştirmez.
  satirlar.slice(1).forEach((s, idx) => {
    const ozel = ozelSira.get(idx);
    Object.assign(s, {
      id: `urun-${DUZELT(s.ad)}`,
      grup: grup0.has(idx) ? 'Ürünler' : grup1.has(idx) ? 'Sarrafiye' : grup2.has(idx) ? 'Reşat' : 'Piyasa',
      hane: ozel === 0 ? 1 : ozel !== undefined ? 3 : 0,
      para: ozel === 0 ? 'USD' : 'TRY',
      zaman: zamanlar[ozel === 0 ? 'ONS' : ozel === 1 ? 'USDTRY' : ozel === 2 ? 'EURTRY' : 'ALTIN'] ?? null,
    });
  });
  const bilezik = k.urunler[1] ?? k.urunler[0];
  if (bilezik) for (const gram of [40, 35, 30, 25, 20, 15, 10]) {
    satirlar.push({ id: `bilezik-${gram}`, ad: `${gram} gr Bilezik`, grup: 'Bilezik', hane: 0, para: 'TRY',
      zaman: zamanlar.ALTIN ?? null, kod: null,
      alis: yuvarla5(kurAlis.times(bilezik.mAl).times(gram)).toString(),
      satis: yuvarla5(kurSatis.times(bilezik.mSat).times(gram)).toString() });
  }
  return { satirlar, kurlar };
}
