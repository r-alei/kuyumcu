// Kur kaynağından otomatik kur çekme. Kaynak değişirse yalnız bu dosya değişir.
import { kaynakCsvCevir, type KaynakSonucu } from '../shared/kurCsv';
import { BINGOLDER_URL, BINGOLDER_KAYNAK, bingolderCsvCevir } from '../shared/bingolder';
import { hata } from '../shared/sayi';
import type { KurKaynagiAyari } from '../shared/tipler';
import type { Magaza } from './magaza';
import { dovizCek, dovizDurumu } from './doviz';
import type { SarrafiyeKaynakDenemesi } from '../shared/sarrafiye';
import { sarrafiyeErisiminiDene } from './sarrafiye';

export interface KaynakDurumu {
  sonDeneme: string | null;
  sonBasari: string | null;
  hata: string | null;
  satirlar: KaynakSonucu['satirlar'];
  guncellenen: string[];
}

export const kaynakDurumu: KaynakDurumu = { sonDeneme: null, sonBasari: null, hata: null, satirlar: [], guncellenen: [] };

/** Kaynağı indirir ve ayrıştırır; kaydetmez (önizleme için de kullanılır). */
export async function kaynakOku(ayar: KurKaynagiAyari | SarrafiyeKaynakDenemesi): Promise<KaynakSonucu> {
  if (ayar.tur === 'sarrafiye') return sarrafiyeErisiminiDene();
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

/** Kaynağı okuyup kurları kaydeder. */
export async function kurCek(magaza: Magaza, devam = () => true): Promise<KaynakDurumu> {
  const ayar = magaza.ayarlar().kurKaynagi;
  kaynakDurumu.sonDeneme = new Date().toISOString();
  kaynakDurumu.guncellenen = [];
  try {
    if (ayar.tur === 'elle') hata('Otomatik kur kaynağı kapalı (elle giriş seçili).');
    const sonuc = await kaynakOku(ayar);
    if (!devam()) return kaynakDurumu;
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
  };
}
