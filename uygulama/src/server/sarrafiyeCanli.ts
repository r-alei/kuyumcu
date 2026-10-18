// Fiyat kalemleri kendi kaynak zamanlarını taşır. Reddedilen mesaj birikimi değiştirmez.
//
// Piyasa kapalı modu: Harem yayını piyasa kapanınca (ör. Cumartesi öğleden sonra) yeni
// tik göndermez; bağlanınca yalnız kapanış anının görüntüsünü verir. Kapanış şu üç koşulla
// belirlenir: (1) fiyat AÇIK bağlantıdan gelmiş/gelmekte (bağlantı canlı, katsayılar taze),
// (2) ALTIN'ın kaynak zamanı normal canlı sınırından (kurMaxDakika) eski, (3) bu kaynak
// zamanı İstanbul saatiyle Cumartesi veya Pazar (shared/kur.ts kapanisGunuMu). Hafta içi
// eski kaynak zamanı (donmuş yayın) kapanış sayılmaz, eskisi gibi reddedilir; kullanıcı
// elle düzeltebilir. Bayram/resmî tatil kapsam dışıdır. Kapanış sayılan fiyat reddedilmez; KAYNAK zamanıyla "Bingöl Sarrafiye · Kapanış" olarak kaydedilir ve
// satışta 72 saate kadar kabul edilir (shared/kur.ts kurSureSiniri). Döviz yalnız altın da
// kapanıştayken kapanış sayılır; hafta içi seyrek döviz tiki 72 saate dönüşmez.
import { tabloAyristir, fiyatHesapla, type SarrafiyeKatsayi } from '../shared/sarrafiyeHesap';
import { D, sayi } from '../shared/sayi';
import type { KurKod } from '../shared/tipler';
import { CANLI_DOVIZ_MAX_DAKIKA, KAPANIS_MAX_DAKIKA, elleKaynakMi, kapanisGunuMu } from '../shared/kur';
import { SARRAFIYE_KAPANIS_KAYNAK, SARRAFIYE_KATSAYI_ARALIK_MS, SARRAFIYE_KAYNAK, SARRAFIYE_TABLO_URL, SARRAFIYE_YENIDEN_BASLANGIC_MS, SARRAFIYE_YENIDEN_UST_MS, sarrafiyeKaynagiMi, socketAdresi } from '../shared/sarrafiye';
import { kaynakDurumu } from './kurKaynagi';
import type { Magaza } from './magaza';

const SESSIZLIK_MS = 90_000;
const ANAHTARLAR = ['ALTIN', 'USDTRY', 'EURTRY', 'ONS'] as const;
type Anahtar = typeof ANAHTARLAR[number];
type Deger = { alis: string; satis: string; zaman: number; olayZamani: number; satirSaati: boolean; kapanis: boolean };
const KAPANIS_MS = KAPANIS_MAX_DAKIKA * 60_000;
const kurAnahtari = (kod: KurKod): Anahtar => kod === 'USD' ? 'USDTRY' : kod === 'EUR' ? 'EURTRY' : 'ALTIN';
const iso = (ms: number) => new Date(ms).toISOString();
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
  const kayitliHas = magaza.kurlar().HAS;
  Object.assign(kaynakDurumu, { baglanti: 'baglaniyor', sonBasari: null, katsayiZamani: null, katsayiHatasi: null, satirlar: [], duyuru: undefined, guncellenen: [], hata: null,
    piyasa: kayitliHas?.kaynak === SARRAFIYE_KAPANIS_KAYNAK ? { kapali: true, kapanis: kayitliHas.zaman } : undefined });
  const altinSiniri = () => magaza.ayarlar().kurMaxDakika * 60_000;
  const dovizSiniri = () => Math.min(CANLI_DOVIZ_MAX_DAKIKA, magaza.ayarlar().kurMaxDakika) * 60_000;
  const katsayiTaze = () => !!kaynakDurumu.katsayiZamani && simdi() - Date.parse(kaynakDurumu.katsayiZamani) <= 2 * SARRAFIYE_KATSAYI_ARALIK_MS;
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
    if (!katsayiTaze()) throw new Error('Katsayılar güncellenemiyor; yeni fiyat kaydı durduruldu.');
    const aday: Birikim = { ...birikim }, degisen = new Set<Anahtar>();
    let altinKapanis = birikim.ALTIN?.kapanis === true;
    for (const k of anahtarlar) {
      const v = data[k] as { alis?: unknown; satis?: unknown; tarih?: unknown };
      if (!v || typeof v !== 'object') throw new Error(`${k} fiyatı okunamadı.`);
      const alis = sayi(v.alis, `${k} alış`), satis = sayi(v.satis, `${k} satış`);
      if (alis.lte(0) || alis.gte(satis)) throw new Error(`${k} alış/satış fiyatı geçersiz.`);
      const zaman = satirZamani(v.tarih, meta);
      const satirSaati = typeof v.tarih === 'string' && v.tarih !== '';
      const yas = simdi() - zaman, eskimis = yas > (k === 'ALTIN' ? altinSiniri() : dovizSiniri());
      // Bağlantı canlıyken gelen eski kaynak zamanı = piyasa kapalı (kapanış görüntüsü).
      const kapanis = eskimis && yas <= KAPANIS_MS && (k === 'ALTIN' ? kapanisGunuMu(zaman) : altinKapanis);
      if (zaman > meta + 60_000 || zaman > simdi() + 60_000 || (eskimis && !kapanis)) throw new Error(`${k} kaynak zamanı eski veya gelecekte.`);
      if (k === 'ALTIN') altinKapanis = kapanis;
      const eski = aday[k];
      const fiyatDegisti = eski && (!D(eski.alis).eq(alis) || !D(eski.satis).eq(satis));
      // tarih saniye hassasiyetindedir; aynı saniyede yeni meta.time ile gerçek tick gelir.
      if (eski && (zaman < eski.zaman || meta < eski.olayZamani || (zaman === eski.zaman && fiyatDegisti && !(satirSaati && eski.satirSaati && meta > eski.olayZamani)))) throw new Error(`${k} kaynak zamanı geri gidiyor veya aynı zamanda fiyat çelişiyor.`);
      aday[k] = { alis: alis.toString(), satis: satis.toString(), zaman, olayZamani: meta, satirSaati, kapanis }; degisen.add(k);
    }
    const altin = aday.ALTIN;
    if (!altin) { birikim = aday; return; }
    const ayar = magaza.ayarlar().kurKaynagi;
    const sonuc = fiyatHesapla(katsayi, { altinAlis: altin.alis, altinSatis: altin.satis, usd: aday.USDTRY, eur: aday.EURTRY, ons: aday.ONS }, ayar, new Date(altin.zaman).toISOString(), Object.fromEntries(Object.entries(aday).map(([k,v]) => [k, new Date(v.zaman).toISOString()])));
    const zamanlar: Partial<Record<KurKod, string>> = {}, kaynaklar: Partial<Record<KurKod, string>> = {}, mevcut = magaza.kurlar();
    const kurlar = sonuc.kurlar.filter(k => {
      const anahtar = kurAnahtari(k.kod);
      // ALTIN'dan önce gelmiş ilk döviz de kendi tarihiyle ilk kayda katılır.
      if (!degisen.has(anahtar) && !(aday[anahtar] && !mevcut[k.kod])) return false;
      if ((k.kod === 'USD' || k.kod === 'EUR') && (ayar.doviz === 'tcmb' || ayar.doviz === 'truncgil')) return false;
      const deger = aday[anahtar]!, zaman = deger.zaman, eski = mevcut[k.kod];
      const kaynak = deger.kapanis ? SARRAFIYE_KAPANIS_KAYNAK : SARRAFIYE_KAYNAK;
      // Elle düzeltme, kendisinden DAHA YENİ kaynak zamanlı canlı fiyat gelene kadar geçerlidir
      // (hafta sonu elle düzeltme Pazartesi açılışındaki ilk yeni tikte canlıya döner).
      if (eski && elleKaynakMi(eski.kaynak) && zaman <= Date.parse(eski.zaman)) return false;
      if (eski && sarrafiyeKaynagiMi(eski.kaynak)) {
        const once = Date.parse(eski.zaman), hane = k.kod === 'USD' || k.kod === 'EUR' ? 4 : 2;
        const ayniFiyat = D(eski.alis).eq(D(k.alis).toFixed(hane)) && D(eski.satis).eq(D(k.satis).toFixed(hane));
        if (zaman < once || (zaman === once && !deger.satirSaati && !ayniFiyat)) throw new Error(`${k.kod} kayıtlı kaynak zamanı veya fiyatıyla çelişiyor.`);
        // Aynı (kapanış) görüntüsü yeniden geldi: yeni kayıt veya sahte değişim üretme.
        if (zaman === once && ayniFiyat && eski.kaynak === kaynak) return false;
      }
      zamanlar[k.kod] = iso(zaman); kaynaklar[k.kod] = kaynak; return true;
    });
    if (kurlar.length) {
      magaza.kurKaydet(kurlar, SARRAFIYE_KAYNAK, iso(altin.zaman), { yalnizFiyatDegisimi: true, kaynakZamanlari: zamanlar, kaynaklar });
      kaynakDurumu.sonBasari = iso(simdi()); kaynakDurumu.guncellenen = kurlar.map(k => k.kod);
    }
    birikim = aday; kaynakDurumu.satirlar = sonuc.satirlar;
    kaynakDurumu.piyasa = altin.kapanis ? { kapali: true, kapanis: iso(altin.zaman) } : { kapali: false, kapanis: null };
    if (!kurlar.length) magaza.piyasaDegisiminiBildir();
    yayinHatasi = null; deneme = 0; hataGoster();
  }
  /**
   * Bağlantı açık kalırken piyasa kapanırsa yayın yeni mesaj göndermez; son tik canlı
   * olarak kayıtlı kalır. Bağlantı canlı (açık socket, ping/mesaj alınıyor, katsayılar
   * taze) ve bu bağlantının verdiği son ALTIN fiyatının kaynak zamanı canlı sınırı aştıysa
   * o fiyat kapanış fiyatıdır: aynı fiyat ve KAYNAK zamanıyla kapanış olarak işaretlenir.
   * Yalnız bu bağlantıda alınan son fiyatla birebir aynı zamanlı kayıtlar işaretlenir.
   */
  function kapanisiIsaretle() {
    if (!socket || kaynakDurumu.baglanti !== 'bagli' || !katsayi || !katsayiTaze()) return;
    const altin = birikim.ALTIN;
    if (!altin || altin.kapanis) return;
    const yas = simdi() - altin.zaman;
    // Hafta içi susan yayın donmuş olabilir: kapanış değil, 60 dk sonra kur eski sayılır.
    if (yas <= altinSiniri() || yas > KAPANIS_MS || !kapanisGunuMu(altin.zaman)) return;
    const yeni: Birikim = { ...birikim, ALTIN: { ...altin, kapanis: true } };
    for (const k of ['USDTRY', 'EURTRY', 'ONS'] as const) {
      const d = yeni[k], dYas = d ? simdi() - d.zaman : 0;
      if (d && dYas > dovizSiniri() && dYas <= KAPANIS_MS) yeni[k] = { ...d, kapanis: true };
    }
    birikim = yeni;
    const liste: { kod: KurKod; alis: string; satis: string }[] = [], zamanlar: Partial<Record<KurKod, string>> = {};
    for (const kur of Object.values(magaza.kurlar())) {
      if (!kur || kur.kaynak !== SARRAFIYE_KAYNAK) continue;
      const d = yeni[kurAnahtari(kur.kod)];
      if (!d?.kapanis || Date.parse(kur.zaman) !== d.zaman) continue;
      liste.push({ kod: kur.kod, alis: kur.alis, satis: kur.satis }); zamanlar[kur.kod] = kur.zaman;
    }
    kaynakDurumu.piyasa = { kapali: true, kapanis: iso(altin.zaman) };
    if (liste.length) magaza.kurKaydet(liste, SARRAFIYE_KAPANIS_KAYNAK, iso(altin.zaman), { yalnizFiyatDegisimi: true, kaynakZamanlari: zamanlar });
    else magaza.piyasaDegisiminiBildir();
  }
  kontrolTimer = setInterval(() => {
    if (!etkin()) return;
    try { kapanisiIsaretle(); } catch (e) { yayinHatasi = `Kapanış fiyatı işaretlenemedi: ${(e as Error).message}`; hataGoster(); }
    if (socket && simdi() - sonMesaj >= SESSIZLIK_MS) { yayinHatasi = 'Canlı fiyat bağlantısı yanıt vermiyor; yeniden deneniyor.'; hataGoster(); yenidenBagla(); }
  }, 5_000);
  void tabloYukle();
  return { durdur };
}
