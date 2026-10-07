import { CANLI_DOVIZ_MAX_DAKIKA, TRUNCGIL_KAYNAK } from '../shared/kur';
import { D, hata } from '../shared/sayi';
import type { Kur } from '../shared/tipler';
import type { Magaza } from './magaza';
import type { DovizKaynakDurumu } from './tcmb';

export const TRUNCGIL_URL = 'https://finans.truncgil.com/v4/today.json';
export interface CanliDovizDurumu extends DovizKaynakDurumu { kaynakZamani: string | null }
const durumlar = new WeakMap<Magaza, CanliDovizDurumu>();
const bekleyenler = new WeakMap<Magaza, Promise<CanliDovizDurumu>>();
export function truncgilDurumu(m: Magaza): CanliDovizDurumu {
  let d = durumlar.get(m);
  if (!d) {
    d = { sonDeneme: null, sonBasari: null, bultenTarihi: null, kaynakZamani: null, hata: null, guncellenen: [] };
    durumlar.set(m, d);
  }
  return d;
}

/** API v4: sayısal alış/satış, JSON yayın zamanı Türkiye saati (UTC+3). */
export function truncgilCevir(metin: string, simdi = new Date()): Kur[] {
  if (metin.length > 1_000_000) hata('Trunçgil yanıtı beklenenden büyük.');
  let veri: any;
  try { veri = JSON.parse(metin); } catch { hata('Trunçgil yanıtı JSON değil.'); }
  if (!veri || typeof veri !== 'object' || Array.isArray(veri)) hata('Trunçgil yanıtı geçersiz.');
  const tarih = typeof veri.Update_Date === 'string' ? veri.Update_Date : '';
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(tarih)) hata('Trunçgil kaynak zamanı okunamadı.');
  const kontrol = new Date(tarih.replace(' ', 'T') + 'Z');
  if (!Number.isFinite(kontrol.getTime()) || kontrol.toISOString().slice(0, 19).replace('T', ' ') !== tarih) hata('Trunçgil kaynak zamanı geçersiz.');
  const zaman = new Date(tarih.replace(' ', 'T') + '+03:00').toISOString();
  const yas = simdi.getTime() - Date.parse(zaman);
  if (yas < -60_000 || yas > CANLI_DOVIZ_MAX_DAKIKA * 60_000) hata('Trunçgil verisi gelecekte veya 10 dakikadan eski.');
  return (['USD', 'EUR'] as const).map(kod => {
    const satir = veri[kod];
    if (!satir || satir.Type !== 'Currency') hata(`Trunçgil ${kod} satırı eksik veya türü geçersiz.`);
    const alan = (ad: string) => {
      const n = satir[ad];
      if (typeof n !== 'number' || !Number.isFinite(n)) hata(`Trunçgil ${kod} ${ad} alanı geçersiz.`);
      const d = D(n);
      if (d.lte(0) || d.gt('1000000000000') || d.decimalPlaces() > 4) hata(`Trunçgil ${kod} ${ad} değeri geçersiz.`);
      return d;
    };
    const alis = alan('Buying'), satis = alan('Selling');
    if (alis.gt(satis)) hata(`Trunçgil ${kod} alış fiyatı satıştan büyük.`);
    return { kod, alis: alis.toFixed(4), satis: satis.toFixed(4), zaman, kaynak: TRUNCGIL_KAYNAK };
  });
}

/** İki döviz birlikte doğrulanır; kaynak hatasında son kayıt ve tarihi korunur. */
export function truncgilCek(m: Magaza, devam = () => true): Promise<CanliDovizDurumu> {
  const bekleyen = bekleyenler.get(m);
  if (bekleyen) return bekleyen;
  const islem = (async () => {
    const d = truncgilDurumu(m);
    d.sonDeneme = new Date().toISOString(); d.guncellenen = [];
    try {
      if (m.ayarlar().kurKaynagi.doviz !== 'truncgil') hata('Trunçgil döviz kaynağı kapalı.');
      const r = await fetch(TRUNCGIL_URL, { signal: AbortSignal.timeout(15_000), headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' } });
      if (!r.ok) hata(`Trunçgil kaynağı ${r.status} hatası verdi.`);
      const kurlar = truncgilCevir(await r.text());
      if (!devam() || m.ayarlar().kurKaynagi.doviz !== 'truncgil') return d;
      const mevcut = m.kurlar();
      for (const k of kurlar) {
        const eski = mevcut[k.kod];
        if (!eski || eski.kaynak !== TRUNCGIL_KAYNAK) continue;
        if (eski.zaman > k.zaman) hata('Trunçgil daha eski veri döndürdü. Daha yeni fiyatlar korundu.');
        if (eski.zaman === k.zaman && (!D(eski.alis).eq(k.alis) || !D(eski.satis).eq(k.satis))) hata('Trunçgil aynı kaynak zamanıyla farklı fiyat döndürdü. Son kayıt korundu.');
      }
      const yenilenen = kurlar.filter(k => {
        const eski = mevcut[k.kod];
        return !eski || eski.kaynak !== k.kaynak || eski.zaman !== k.zaman || eski.alis !== k.alis || eski.satis !== k.satis;
      });
      if (yenilenen.length) m.kurKaydet(yenilenen, TRUNCGIL_KAYNAK, kurlar[0].zaman, { yalnizFiyatDegisimi: true });
      d.guncellenen = yenilenen.map(k => k.kod);
      d.kaynakZamani = kurlar[0].zaman; d.sonBasari = new Date().toISOString(); d.hata = null;
    } catch (e) { d.hata = `Trunçgil: ${(e as Error).message}`; }
    return d;
  })();
  bekleyenler.set(m, islem);
  void islem.finally(() => bekleyenler.delete(m));
  return islem;
}
