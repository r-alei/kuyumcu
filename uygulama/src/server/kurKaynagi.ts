// Kur kaynağından otomatik kur çekme. Kaynak değişirse yalnız bu dosya değişir.
import { kaynakCsvCevir, type KaynakSonucu } from '../shared/kurCsv';
import { BINGOLDER_URL, BINGOLDER_KAYNAK, bingolderCsvCevir } from '../shared/bingolder';
import { D, hata } from '../shared/sayi';
import type { KurKaynagiAyari, KurKod } from '../shared/tipler';
import { ELLE_KAPANIS_KAYNAK, ELLE_KAYNAK, kapanisKaynagiMi } from '../shared/kur';
import type { Magaza } from './magaza';
import { dovizCek, dovizDurumu } from './doviz';
import { SARRAFIYE_TABLO_URL } from '../shared/sarrafiye';
import { fiyatHesapla, tabloAyristir } from '../shared/sarrafiyeHesap';
import { sarrafiyeCanli, type SarrafiyeCanliBaglanti } from './sarrafiyeCanli';

export interface KaynakDurumu {
  duyuru?: string;
  sonDeneme: string | null;
  sonBasari: string | null;
  hata: string | null;
  satirlar: KaynakSonucu['satirlar'];
  guncellenen: string[];
  baglanti?: 'baglaniyor' | 'bagli' | 'yeniden-baglaniyor' | 'kapali';
  katsayiZamani?: string | null;
  katsayiHatasi?: string | null;
  /**
   * Canlı yayın piyasa kapalı (kapanış) görüntüsü veriyorsa `kapali: true` ve kapanışın
   * kaynak zamanı (ISO). Üst şerit/Kurlar etiketi `kapanisEtiketi(kapanis)` ile yazar.
   */
  piyasa?: { kapali: boolean; kapanis: string | null };
}

export const kaynakDurumu: KaynakDurumu = { sonDeneme: null, sonBasari: null, hata: null, satirlar: [], guncellenen: [] };

/** Açık canlı Sarrafiye bağlantısı; kaynak değişince kapatılır. */
let canliBaglanti: SarrafiyeCanliBaglanti | null = null;

/**
 * Sarrafiye kaynağı için kalıcı canlı bağlantıyı başlatır; zaten açıksa
 * dokunmaz. Kaynak `sarrafiye` dışına çıkınca bağlantı durdurulur.
 */
export function sarrafiyeCanliBaslat(magaza: Magaza, devam: () => boolean): void {
  if (canliBaglanti) return;
  canliBaglanti = sarrafiyeCanli(magaza, () => {
    const gecerli = devam() && magaza.ayarlar().kurKaynagi.tur === 'sarrafiye';
    if (!gecerli) {
      canliBaglanti?.durdur();
      canliBaglanti = null;
    }
    return gecerli;
  });
}

/** Canlı bağlantıyı kapat (sunucu kapanırken çağrılır). */
export function sarrafiyeCanliDurdur(): void {
  canliBaglanti?.durdur();
  canliBaglanti = null;
}

/** Ayar kaydı sonrası eski yayını hemen bırak; yeni kaynak için fiyat gelmesini bekle. */
export function kurAyariDegisti(magaza: Magaza): void {
  sarrafiyeCanliDurdur();
  Object.assign(kaynakDurumu, { sonDeneme: null, sonBasari: null, hata: null, satirlar: [], duyuru: undefined, guncellenen: [], baglanti: undefined, katsayiZamani: null, katsayiHatasi: null, piyasa: undefined });
  if (magaza.ayarlar().kurKaynagi.tur === 'sarrafiye') sarrafiyeCanliBaslat(magaza, () => true);
}

/**
 * Kurlar ekranından elle giriş/düzeltme; her kaynak modunda çalışır.
 * Canlı Bingöl seçiliyken ve piyasa kapalıyken (kapanış fiyatı geçerliyken) girilen
 * altın fiyatı "Elle düzeltme · Piyasa kapalı" olarak kaydedilir ve kapanış gibi 72
 * saate kadar satışta kabul edilir. Aksi hâlde normal "Elle giriş" (kurMaxDakika).
 * Her iki durumda da kendisinden daha yeni kaynak zamanlı canlı fiyat gelince
 * canlı fiyat elle düzeltmenin yerine geçer (sarrafiyeCanli.ts).
 */
export function elleKurKaydet(magaza: Magaza, liste: { kod: string; alis: unknown; satis: unknown }[]) {
  const ayar = magaza.ayarlar().kurKaynagi, mevcut = magaza.kurlar();
  const kaynaklar: Partial<Record<KurKod, string>> = {};
  if (ayar.tur === 'sarrafiye' && Array.isArray(liste)) {
    for (const k of liste) {
      const kod = k?.kod as KurKod;
      // Ayrı döviz kaynağı (TCMB/Trunçgil) seçiliyse USD/EUR canlı Bingöl yayınından gelmez.
      if ((kod === 'USD' || kod === 'EUR') && (ayar.doviz === 'tcmb' || ayar.doviz === 'truncgil')) continue;
      if (kaynakDurumu.piyasa?.kapali || kapanisKaynagiMi(mevcut[kod]?.kaynak)) kaynaklar[kod] = ELLE_KAPANIS_KAYNAK;
    }
  }
  return magaza.kurKaydet(liste, ELLE_KAYNAK, undefined, { kaynaklar });
}

/**
 * Kaynağı indirir ve ayrıştırır; kaydetmez (önizleme için de kullanılır).
 * Sarrafiye için katsayı tablosu okunur ve sitenin açılıştaki hesabı yapılır:
 * taban olarak tablonun kendi `kur` satırı alınır (socket bağlanmadan önceki
 * değer). Canlı fiyatlar kalıcı bağlantıyla gelir (aşağıdaki kurCek).
 */
export async function kaynakOku(ayar: KurKaynagiAyari): Promise<KaynakSonucu> {
  if (ayar.tur === 'sarrafiye') {
    const k = tabloAyristir(await indir(SARRAFIYE_TABLO_URL));
    const taban = k.tabanKur;
    if (!taban) hata('Bingöl tablosunda `kur` (taban) satırı bulunamadı.');
    // Tablonun kur satırı zaten hesaplanmış tabandır; ikinci kez fark uygulama.
    return fiyatHesapla({ ...k, verial: D(1), fal: D(0), fsat: D(0) }, { altinAlis: taban!.alis, altinSatis: taban!.satis, usd: null, eur: null, ons: null }, ayar, new Date().toISOString());
  }
  if (ayar.tur === 'bingolder') {
    const html = await indir(BINGOLDER_URL);
    // Yalnız sayfanın kullandığı tablo kimliği okunur; uzaktaki kod çalıştırılmaz.
    const eslesme = html.match(/const\s+API_URL\s*=\s*["']https:\/\/sheets\.googleapis\.com\/v4\/spreadsheets\/([A-Za-z0-9_-]+)\/values\/bingolder!A1:C22\?[^"']+["']/);
    if (!eslesme) hata('Bingöl sayfasının veri bağlantısı bulunamadı. Kaynak yapısı değişmiş olabilir.');
    const csvUrl = `https://docs.google.com/spreadsheets/d/${eslesme![1]}/gviz/tq?tqx=out:csv&sheet=bingolder`;
    // Tablo herkese açık CSV olarak okunur; sitenin API anahtarı kullanılmaz.
    return bingolderCsvCevir(await indir(csvUrl), ayar, new Date().toISOString());
  }
  if (!/^https:\/\//i.test(ayar.url)) hata('Kur kaynağı bağlantısı https:// ile başlamalı.');
  const metin = await indir(ayar.url);
  if (/<html/i.test(metin.slice(0, 500))) hata('Kaynak CSV yerine web sayfası döndürdü. "Web\'de yayınla" adımında biçim olarak CSV seçilmeli.');
  return kaynakCsvCevir(metin, ayar, new Date().toISOString());
}

async function indir(url: string): Promise<string> {
  let yanit: Response;
  try {
    yanit = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: 'follow' });
  } catch (e) {
    return hata(`Kur kaynağına ulaşılamadı: ${(e as Error).message}`);
  }
  if (!yanit.ok) hata(`Kur kaynağı ${yanit.status} hatası verdi.`);
  const metin = await yanit.text();
  if (metin.length > 1_000_000) hata('Kur kaynağı yanıtı beklenenden büyük.');
  return metin;
}

/** Kaynağı okuyup kurları kaydeder. Sarrafiye canlı olduğu için kalıcı socket
 *  bağlantısı başlatır; yoklama yapılmaz, bağlantı her fiyat değişiminde yazar. */
export async function kurCek(magaza: Magaza, devam = () => true): Promise<KaynakDurumu> {
  const ayar = magaza.ayarlar().kurKaynagi;
  kaynakDurumu.sonDeneme = new Date().toISOString();
  kaynakDurumu.guncellenen = [];
  try {
    if (ayar.tur === 'elle') hata('Otomatik kur kaynağı kapalı (elle giriş seçili).');
    if (ayar.tur === 'sarrafiye') {
      // Canlı kaynak: kalıcı socket bağlantısı başlatılır. Bağlantı her
      // fiyat değişiminde yazar; kaynakDurumu'nu kendisi günceller.
      sarrafiyeCanliBaslat(magaza, devam);
      return kaynakDurumu;
    }
    sarrafiyeCanliDurdur();
    const sonuc = await kaynakOku(ayar);
    if (!devam() || JSON.stringify(magaza.ayarlar().kurKaynagi) !== JSON.stringify(ayar)) return kaynakDurumu;
    if (ayar.doviz === 'tcmb' || ayar.doviz === 'truncgil') sonuc.kurlar = sonuc.kurlar.filter(k => k.kod !== 'USD' && k.kod !== 'EUR');
    kaynakDurumu.satirlar = sonuc.satirlar;
    if (!sonuc.kurlar.length) hata('Kaynakta tanınan kur satırı bulunamadı. Ayarlar ekranından satırları eşleştirin.');
    magaza.kurKaydet(sonuc.kurlar, ayar.tur === 'bingolder' ? BINGOLDER_KAYNAK : 'Otomatik (CSV)', sonuc.kurlar[0].zaman);
    kaynakDurumu.guncellenen = sonuc.kurlar.map((k) => k.kod);
    kaynakDurumu.sonBasari = kaynakDurumu.sonDeneme;
    kaynakDurumu.hata = null;
  } catch (e) {
    kaynakDurumu.hata = (e as Error).message;
  }
  return kaynakDurumu;
}

export async function otomatikKurlariCek(magaza: Magaza, devam = () => true) {
  const a = magaza.ayarlar().kurKaynagi;
  await Promise.all([
    a.tur !== 'elle' ? kurCek(magaza, devam) : Promise.resolve(),
    a.doviz === 'tcmb' || a.doviz === 'truncgil' ? dovizCek(magaza, devam) : Promise.resolve(),
  ]);
  return { kurlar: devam() ? magaza.kurlar() : {}, kaynak: kaynakDurumu, dovizKaynak: dovizDurumu(magaza) };
}

/** Altın ayarlı aralıkla, döviz bağımsız olarak kontrol edilir (piyasa 30 sn, TCMB 60 sn). */
export function kurZamanlayici(magaza: Magaza): () => void {
  let zamanlayici: NodeJS.Timeout | undefined;
  let dovizZamanlayici: NodeJS.Timeout | undefined;
  let durdu = false;
  const planla = () => {
    if (durdu) return;
    const ayar = magaza.ayarlar().kurKaynagi;
    const dk = Math.max(1, ayar.yenilemeDakika || 5);
    zamanlayici = setTimeout(async () => {
      if (magaza.ayarlar().kurKaynagi.tur !== 'elle') await kurCek(magaza, () => !durdu);
      planla();
    }, dk * 60_000);
  };
  const dovizPlanla = () => {
    if (durdu) return;
    dovizZamanlayici = setTimeout(async () => {
      await dovizCek(magaza, () => !durdu);
      dovizPlanla();
    }, magaza.ayarlar().kurKaynagi.doviz === 'truncgil' ? 30_000 : 60_000);
  };
  void otomatikKurlariCek(magaza, () => !durdu);
  planla();
  dovizPlanla();
  return () => {
    durdu = true;
    if (zamanlayici) clearTimeout(zamanlayici);
    if (dovizZamanlayici) clearTimeout(dovizZamanlayici);
    sarrafiyeCanliDurdur();
  };
}
