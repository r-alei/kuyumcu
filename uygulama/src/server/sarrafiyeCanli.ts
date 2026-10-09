// Fiyat kalemleri kendi kaynak zamanlarını taşır. Reddedilen mesaj birikimi değiştirmez.
import { tabloAyristir, fiyatHesapla, type SarrafiyeKatsayi } from '../shared/sarrafiyeHesap';
import { D, sayi } from '../shared/sayi';
import type { KurKod } from '../shared/tipler';
import { SARRAFIYE_KATSAYI_ARALIK_MS, SARRAFIYE_KAYNAK, SARRAFIYE_TABLO_URL, SARRAFIYE_YENIDEN_BASLANGIC_MS, SARRAFIYE_YENIDEN_UST_MS, socketAdresi } from '../shared/sarrafiye';
import { kaynakDurumu } from './kurKaynagi';
import type { Magaza } from './magaza';

const SESSIZLIK_MS = 90_000;
const ANAHTARLAR = ['ALTIN', 'USDTRY', 'EURTRY', 'ONS'] as const;
type Anahtar = typeof ANAHTARLAR[number];
type Deger = { alis: string; satis: string; zaman: number; olayZamani: number; satirSaati: boolean };
type Birikim = Partial<Record<Anahtar, Deger>>;
type Payload = { data?: Record<string, unknown>; meta?: { time?: unknown } };
export interface SarrafiyeCanliSecenek { WebSocket?: typeof WebSocket; tablo?: string; simdikiZaman?: () => number }
export interface SarrafiyeCanliBaglanti { durdur: () => void }

/** Kaynağın satır tarihleri Türkiye saatidir; makinenin saat dilimine bağlı değildir. */
function satirZamani(ham: unknown, varsayilan: number): number {
  if (ham === undefined || ham === null || ham === '') return varsayilan;
  if (typeof ham !== 'string') throw new Error('Fiyat satırının zamanı okunamadı.');
  const m = /^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(ham);
  if (!m) throw new Error('Fiyat satırının zamanı okunamadı.');
  const iso = `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:${m[6]}+03:00`;
  const n = Date.parse(iso);
  if (!Number.isFinite(n) || new Date(n + 3 * 3600_000).toISOString().slice(0,19) !== iso.slice(0,19)) throw new Error('Fiyat satırının zamanı geçersiz.');
  return n;
}

export function sarrafiyeCanli(magaza: Magaza, devam: () => boolean, secenek: SarrafiyeCanliSecenek = {}): SarrafiyeCanliBaglanti {
  const Socket = secenek.WebSocket ?? WebSocket;
  const simdi = secenek.simdikiZaman ?? Date.now;
  const iptal = new AbortController();
  let katsayi: SarrafiyeKatsayi | null = null;
  let socket: WebSocket | null = null;
  let birikim: Birikim = {};
  let sonMesaj = 0, deneme = 0, tabloDeneme = 0;
  let durdu = false;
  let tabloHatasi: string | null = null, yayinHatasi: string | null = null;
  let tabloTimer: ReturnType<typeof setTimeout> | undefined;
  let yenidenTimer: ReturnType<typeof setTimeout> | undefined;
  let kontrolTimer: ReturnType<typeof setInterval> | undefined;
  Object.assign(kaynakDurumu, { baglanti: 'baglaniyor', sonBasari: null, katsayiZamani: null, katsayiHatasi: null, satirlar: [], duyuru: undefined, guncellenen: [], hata: null });
  const hataGoster = () => {
    kaynakDurumu.katsayiHatasi = tabloHatasi;
    kaynakDurumu.hata = [tabloHatasi, yayinHatasi].filter(Boolean).join(' · ') || null;
  };
  function etkin() {
    if (durdu) return false;
    if (!devam() || magaza.ayarlar().kurKaynagi.tur !== 'sarrafiye') { durdur(); return false; }
    return true;
  }
  function socketKapat() {
    if (!socket) return;
    const eski = socket; socket = null;
    eski.onopen = eski.onmessage = eski.onerror = eski.onclose = null;
    eski.close(); birikim = {};
  }
  function durdur() {
    if (durdu) return;
    durdu = true; iptal.abort();
    clearTimeout(tabloTimer); clearTimeout(yenidenTimer); clearInterval(kontrolTimer);
    socketKapat(); kaynakDurumu.baglanti = 'kapali';
  }
  function yenidenBagla() {
    if (!etkin()) return;
    socketKapat(); kaynakDurumu.baglanti = 'yeniden-baglaniyor';
    if (yenidenTimer) return;
    const bekle = Math.min(SARRAFIYE_YENIDEN_UST_MS, SARRAFIYE_YENIDEN_BASLANGIC_MS * 2 ** Math.min(deneme++, 10));
    yenidenTimer = setTimeout(() => { yenidenTimer = undefined; bagla(); }, bekle);
  }
  function bagla() {
    if (!etkin() || !katsayi) return;
    socketKapat();
    try {
      const ws = new Socket(socketAdresi(katsayi.wsUrl)); socket = ws; sonMesaj = simdi();
      ws.onopen = () => { if (socket !== ws || !etkin()) return; ws.send('40'); sonMesaj = simdi(); kaynakDurumu.baglanti = 'bagli'; };
      ws.onmessage = (e) => {
        if (socket !== ws || !etkin()) return;
        sonMesaj = simdi(); const ham = typeof e.data === 'string' ? e.data : '';
        if (ham === '2') { ws.send('3'); return; }
        if (!ham.startsWith('42')) return;
        try {
          const olay: [string, Payload] = JSON.parse(ham.slice(2));
          if (['price_changed', 'price_changes'].includes(olay[0])) isle(olay[1]);
        } catch (e) { yayinHatasi = `Bingöl fiyat mesajı reddedildi: ${(e as Error).message}`; hataGoster(); }
      };
      ws.onerror = () => { if (socket !== ws || !etkin()) return; yayinHatasi = 'Bingöl canlı fiyat bağlantısında hata; yeniden deneniyor.'; hataGoster(); yenidenBagla(); };
      ws.onclose = () => { if (socket !== ws || !etkin()) return; yayinHatasi = 'Bingöl canlı fiyat bağlantısı kesildi; son fiyatlar korunuyor.'; hataGoster(); yenidenBagla(); };
    } catch (e) { yayinHatasi = `Bingöl canlı bağlantısı açılamadı: ${(e as Error).message}`; hataGoster(); yenidenBagla(); }
  }
  async function tabloYukle() {
    if (!etkin()) return;
    try {
      let csv = secenek.tablo;
      if (csv === undefined) {
        const r = await fetch(SARRAFIYE_TABLO_URL, { signal: AbortSignal.any([iptal.signal, AbortSignal.timeout(15_000)]) });
        if (!r.ok) throw new Error(`Kur kaynağı ${r.status} hatası verdi.`);
        csv = await r.text(); if (csv.length > 1_000_000) throw new Error('Kur kaynağı yanıtı beklenenden büyük.');
      }
      if (!etkin()) return;
      const yeni = tabloAyristir(csv), degisti = katsayi && katsayi.wsUrl !== yeni.wsUrl;
      katsayi = yeni; kaynakDurumu.duyuru = yeni.duyuru; tabloDeneme = 0; tabloHatasi = null;
      kaynakDurumu.katsayiZamani = new Date(simdi()).toISOString(); hataGoster();
      if (degisti) { clearTimeout(yenidenTimer); yenidenTimer = undefined; deneme = 0; yenidenBagla(); }
      else if (!socket && !yenidenTimer) bagla();
    } catch (e) {
      if (!etkin()) return;
      tabloDeneme++; tabloHatasi = `Bingöl katsayı tablosu okunamadı: ${(e as Error).message}`; hataGoster();
    }
    if (!etkin()) return;
    const aralik = tabloHatasi ? Math.min(15_000, 2_000 * 2 ** Math.min(tabloDeneme - 1, 10)) : SARRAFIYE_KATSAYI_ARALIK_MS;
    tabloTimer = setTimeout(() => { void tabloYukle(); }, aralik);
  }
  function isle(payload: Payload) {
    if (!etkin() || !katsayi || !payload?.data || typeof payload.data !== 'object') return;
    const data = payload.data, anahtarlar = ANAHTARLAR.filter(k => data[k] !== undefined);
    if (!anahtarlar.length) return;
    const meta = payload.meta?.time;
    if (typeof meta !== 'number' || !Number.isSafeInteger(meta) || meta <= 0 || !Number.isFinite(new Date(meta).getTime())) throw new Error('Geçerli meta.time gelmedi; son fiyat korundu.');
    if (meta > simdi() + 60_000) throw new Error('Kaynak zamanı gelecekte; son fiyat korundu.');
    if (!kaynakDurumu.katsayiZamani || simdi() - Date.parse(kaynakDurumu.katsayiZamani) > 2 * SARRAFIYE_KATSAYI_ARALIK_MS) throw new Error('Katsayılar güncellenemiyor; yeni fiyat kaydı durduruldu.');
    const aday: Birikim = { ...birikim }, degisen = new Set<Anahtar>();
    for (const k of anahtarlar) {
      const v = data[k] as { alis?: unknown; satis?: unknown; tarih?: unknown };
      if (!v || typeof v !== 'object') throw new Error(`${k} fiyatı okunamadı.`);
      const alis = sayi(v.alis, `${k} alış`), satis = sayi(v.satis, `${k} satış`);
      if (alis.lte(0) || alis.gte(satis)) throw new Error(`${k} alış/satış fiyatı geçersiz.`);
      const zaman = satirZamani(v.tarih, meta);
      const satirSaati = typeof v.tarih === 'string' && v.tarih !== '';
      const max = k === 'ALTIN' ? magaza.ayarlar().kurMaxDakika : Math.min(10, magaza.ayarlar().kurMaxDakika);
      if (zaman > meta + 60_000 || zaman > simdi() + 60_000 || simdi() - zaman > max * 60_000) throw new Error(`${k} kaynak zamanı eski veya gelecekte.`);
      const eski = aday[k];
      const fiyatDegisti = eski && (!D(eski.alis).eq(alis) || !D(eski.satis).eq(satis));
      // tarih saniye hassasiyetindedir; aynı saniyede yeni meta.time ile gerçek tick gelir.
      if (eski && (zaman < eski.zaman || meta < eski.olayZamani || (zaman === eski.zaman && fiyatDegisti && !(satirSaati && eski.satirSaati && meta > eski.olayZamani)))) throw new Error(`${k} kaynak zamanı geri gidiyor veya aynı zamanda fiyat çelişiyor.`);
      aday[k] = { alis: alis.toString(), satis: satis.toString(), zaman, olayZamani: meta, satirSaati }; degisen.add(k);
    }
    const altin = aday.ALTIN;
    if (!altin) { birikim = aday; return; }
    const ayar = magaza.ayarlar().kurKaynagi;
    const sonuc = fiyatHesapla(katsayi, { altinAlis: altin.alis, altinSatis: altin.satis, usd: aday.USDTRY, eur: aday.EURTRY, ons: aday.ONS }, ayar, new Date(altin.zaman).toISOString(), Object.fromEntries(Object.entries(aday).map(([k,v]) => [k, new Date(v.zaman).toISOString()])));
    const zamanlar: Partial<Record<KurKod, string>> = {}, mevcut = magaza.kurlar();
    const kurlar = sonuc.kurlar.filter(k => {
      const anahtar: Anahtar = k.kod === 'USD' ? 'USDTRY' : k.kod === 'EUR' ? 'EURTRY' : 'ALTIN';
      // ALTIN'dan önce gelmiş ilk döviz de kendi tarihiyle ilk kayda katılır.
      if (!degisen.has(anahtar) && !(aday[anahtar] && !mevcut[k.kod])) return false;
      if ((k.kod === 'USD' || k.kod === 'EUR') && (ayar.doviz === 'tcmb' || ayar.doviz === 'truncgil')) return false;
      const zaman = aday[anahtar]!.zaman, eski = mevcut[k.kod];
      if (eski?.kaynak === SARRAFIYE_KAYNAK) {
        const once = Date.parse(eski.zaman), hane = k.kod === 'USD' || k.kod === 'EUR' ? 4 : 2;
        if (zaman < once || (zaman === once && !aday[anahtar]!.satirSaati && (!D(eski.alis).eq(D(k.alis).toFixed(hane)) || !D(eski.satis).eq(D(k.satis).toFixed(hane))))) throw new Error(`${k.kod} kayıtlı kaynak zamanı veya fiyatıyla çelişiyor.`);
      }
      zamanlar[k.kod] = new Date(zaman).toISOString(); return true;
    });
    if (kurlar.length) {
      magaza.kurKaydet(kurlar, SARRAFIYE_KAYNAK, new Date(altin.zaman).toISOString(), { yalnizFiyatDegisimi: true, kaynakZamanlari: zamanlar });
      kaynakDurumu.sonBasari = new Date(simdi()).toISOString(); kaynakDurumu.guncellenen = kurlar.map(k => k.kod);
    }
    birikim = aday; kaynakDurumu.satirlar = sonuc.satirlar;
    if (!kurlar.length) magaza.piyasaDegisiminiBildir();
    yayinHatasi = null; deneme = 0; hataGoster();
  }
  kontrolTimer = setInterval(() => {
    if (!etkin()) return;
    if (socket && simdi() - sonMesaj >= SESSIZLIK_MS) { yayinHatasi = 'Canlı fiyat bağlantısı yanıt vermiyor; yeniden deneniyor.'; hataGoster(); yenidenBagla(); }
  }, 5_000);
  void tabloYukle();
  return { durdur };
}
