import { D, hata } from '../shared/sayi';
import { TCMB_KAYNAK, TCMB_MAX_DAKIKA } from '../shared/kur';
import type { Kur } from '../shared/tipler';
import type { Magaza } from './magaza';

export const TCMB_URL = 'https://www.tcmb.gov.tr/kurlar/today.xml';
export interface DovizKaynakDurumu {
  sonDeneme: string | null;
  sonBasari: string | null;
  bultenTarihi: string | null;
  hata: string | null;
  guncellenen: string[];
}
const durumlar = new WeakMap<Magaza, DovizKaynakDurumu>();
const bekleyenler = new WeakMap<Magaza, Promise<DovizKaynakDurumu>>();
export function dovizDurumu(m: Magaza): DovizKaynakDurumu {
  let d = durumlar.get(m);
  if (!d) { d = { sonDeneme: null, sonBasari: null, bultenTarihi: null, hata: null, guncellenen: [] }; durumlar.set(m, d); }
  return d;
}

/** Sabit TCMB şemasının yalnız tarih ve USD/EUR sayısal alanları okunur. */
export function tcmbCevir(xml: string, simdi = new Date()): Kur[] {
  if (xml.length > 1_000_000 || /<!DOCTYPE|<!ENTITY/i.test(xml)) hata('TCMB yanıtı geçersiz.');
  const kok = xml.match(/<Tarih_Date\b[^>]*\bTarih="(\d{2})\.(\d{2})\.(\d{4})"[^>]*>/);
  if (!kok || !/<\/Tarih_Date>\s*$/.test(xml)) hata('TCMB bülten tarihi okunamadı.');
  const tarih = `${kok![3]}-${kok![2]}-${kok![1]}`;
  const gun = new Date(`${tarih}T00:00:00Z`);
  if (!Number.isFinite(gun.getTime()) || gun.toISOString().slice(0, 10) !== tarih) hata('TCMB bülten tarihi geçersiz.');
  // Kaynak yalnız gün verir; resmi günlük belirleme saati 15:30 (İstanbul).
  const zaman = `${tarih}T12:30:00.000Z`;
  const yas = simdi.getTime() - Date.parse(zaman);
  if (yas < -60_000 || yas > TCMB_MAX_DAKIKA * 60_000) hata('TCMB bülteni gelecekte veya 7 günden eski. Son geçerli kurlar korundu.');
  return (['USD', 'EUR'] as const).map(kod => {
    const bloklar = [...xml.matchAll(/<Currency\b([^>]*)>([\s\S]*?)<\/Currency>/g)]
      .filter(b => new RegExp(`\\bCurrencyCode="${kod}"`).test(b[1]));
    if (bloklar.length !== 1) hata(`TCMB ${kod} satırı eksik veya tekrarlı.`);
    const alan = (ad: string) => {
      const alanlar = [...bloklar[0][2].matchAll(new RegExp(`<${ad}>\\s*([0-9]+(?:\\.[0-9]+)?)\\s*</${ad}>`, 'g'))];
      if (alanlar.length !== 1) hata(`TCMB ${kod} ${ad} alanı geçersiz.`);
      const n = D(alanlar[0][1]);
      if (!n.isFinite() || n.lte(0) || n.gt('1000000000000')) hata(`TCMB ${kod} ${ad} değeri geçersiz.`);
      return n;
    };
    if (!alan('Unit').eq(1)) hata(`TCMB ${kod} birimi 1 olmalı.`);
    const alis = alan('ForexBuying'), satis = alan('ForexSelling');
    if (alis.gt(satis) || alis.decimalPlaces() > 4 || satis.decimalPlaces() > 4) hata(`TCMB ${kod} alış/satış değerleri geçersiz.`);
    return { kod, alis: alis.toFixed(4), satis: satis.toFixed(4), zaman, kaynak: TCMB_KAYNAK };
  });
}

/** Ağ hatasında değer ve kaynak tarihi korunur. Aynı bülten geçmişi şişirmez. */
export function dovizCek(m: Magaza, devam = () => true): Promise<DovizKaynakDurumu> {
  const bekleyen = bekleyenler.get(m);
  if (bekleyen) return bekleyen;
  const islem = (async () => {
    const d = dovizDurumu(m);
    d.sonDeneme = new Date().toISOString(); d.guncellenen = [];
    try {
      if (m.ayarlar().kurKaynagi.doviz !== 'tcmb') hata('TCMB döviz kaynağı kapalı.');
      const r = await fetch(TCMB_URL, { signal: AbortSignal.timeout(15_000) });
      if (!r.ok) hata(`TCMB kaynağı ${r.status} hatası verdi.`);
      const kurlar = tcmbCevir(await r.text());
      if (!devam()) return d;
      // Okuma sırasında kaynak kapatılmışsa elle girilen kuru değiştirme.
      if (m.ayarlar().kurKaynagi.doviz !== 'tcmb') return d;
      const mevcut = m.kurlar();
      if (kurlar.some(k => mevcut[k.kod] && Date.parse(mevcut[k.kod]!.zaman) > Date.parse(k.zaman) && mevcut[k.kod]!.kaynak === TCMB_KAYNAK)) hata('TCMB önceki bir bülten döndürdü. Daha yeni kurlar korundu.');
      const degisen = kurlar.filter(k => {
        const eski = mevcut[k.kod];
        return !eski || eski.zaman !== k.zaman || eski.kaynak !== k.kaynak || eski.alis !== k.alis || eski.satis !== k.satis;
      });
      if (degisen.length) m.kurKaydet(degisen, TCMB_KAYNAK, kurlar[0].zaman);
      d.guncellenen = degisen.map(k => k.kod);
      d.bultenTarihi = kurlar[0].zaman; d.sonBasari = new Date().toISOString(); d.hata = null;
    } catch (e) { d.hata = `TCMB: ${(e as Error).message}`; }
    return d;
  })();
  bekleyenler.set(m, islem);
  void islem.finally(() => bekleyenler.delete(m));
  return islem;
}
