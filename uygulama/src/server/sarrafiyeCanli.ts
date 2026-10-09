// Bingöl Sarrafiye canlı bağlantısı. bingol.sarrafiye.net'in kamuya açık
// socket.io (Engine.IO v4) yayınına doğrudan WebSocket ile bağlanılır; ek
// bağımlılık yoktur. Protokol sitenin kendi istemcisiyle aynıdır: açılınca
// `40` bağlantı paketi, sunucunun `2` ping'ine `3` pong cevabı,
// `42["price_changed", …]` olayları işlenir. Socket event'leri artımlıdır
// (yalnızca değişen anahtarları taşır); site verileri biriktirir, biz de öyle.
import { tabloAyristir, fiyatHesapla, type SarrafiyeKatsayi, type SarrafiyeTabanVeri } from '../shared/sarrafiyeHesap';
import {
  SARRAFIYE_KATSAYI_ARALIK_MS,
  SARRAFIYE_KAYNAK,
  SARRAFIYE_TABLO_URL,
  SARRAFIYE_YENIDEN_BASLANGIC_MS,
  SARRAFIYE_YENIDEN_UST_MS,
  socketAdresi,
} from '../shared/sarrafiye';
import { kaynakDurumu } from './kurKaynagi';
import type { Magaza } from './magaza';

/** Tabloyu ve socket'i en fazla bu kadar mesaj yokluğunda yeniden bağlanırız. */
const SESSIZLIK_MS = 90_000;

export interface SarrafiyeCanliSecenek {
  /** Testlerde gerçek socket yerine sahte bir WebSocket sınıfı verilir. */
  WebSocket?: typeof WebSocket;
  /** Testlerde tablo indirilmez, bu CSV sabit olarak kullanılır. */
  tablo?: string;
  /** Zamanlayıcı tiki (testlerde fake timer'larla ilerletilir). */
  simdikiZaman?: () => number;
}

export interface SarrafiyeCanliBaglanti {
  durdur: () => void;
}

type SocketBenzeri = {
  readonly readyState: number;
  send: (veri: string) => void;
  close: () => void;
  onopen: (() => void) | null;
  onmessage: ((e: { data: string | ArrayBuffer }) => void) | null;
  onclose: ((e: { code?: number }) => void) | null;
  onerror: (() => void) | null;
};

const OLAYLAR = new Set(['price_changed', 'price_changes']);

/** meta.time'ı ISO'ya çevirir; geçersizse null (o an yazılmaz). */
function zamanIso(ham: unknown): string | null {
  const n = Number(ham);
  return Number.isFinite(n) && n > 0 ? new Date(n).toISOString() : null;
}

/**
 * Canlı Bingöl Sarrafiye kaynağını başlatır. Kalıcı bir bağlantıdır; kaynak
 * `sarrafiye` olduğu sürece socket'ten gelen her fiyatı kaydeder. Kaynak
 * değişirse veya `durdur()` çağrılırsa bağlantı kapanır.
 */
export function sarrafiyeCanli(magaza: Magaza, devam: () => boolean, secenek: SarrafiyeCanliSecenek = {}): SarrafiyeCanliBaglanti {
  const Socket = secenek.WebSocket ?? WebSocket;
  const simdikiZaman = secenek.simdikiZaman ?? (() => Date.now());
  let katsayi: SarrafiyeKatsayi | null = null;
  let socket: SocketBenzeri | null = null;
  let birikim: Record<string, { alis: string; satis: string }> = {};
  let sonMesaj = 0;
  let yenidenDeneme = 0;
  let durdu = false;

  let yenidenBaglanmaTimer: ReturnType<typeof setTimeout> | undefined;
  let katsayiTimer: ReturnType<typeof setInterval> | undefined;
  let sessizlikTimer: ReturnType<typeof setTimeout> | undefined;

  const hataKaydet = (mesaj: string) => {
    kaynakDurumu.hata = mesaj;
  };

  const tabloYukle = async () => {
    let csv: string;
    try {
      csv = secenek.tablo ?? await indir(SARRAFIYE_TABLO_URL);
    } catch (e) {
      // Tablo okunamazsa son katsayılar korunur; site de tabloyu yeniden
      // okuyana kadar mevcut katsayıları kullanır.
      hataKaydet(`Bingöl katsayı tablosu okunamadı: ${(e as Error).message}`);
      return;
    }
    try {
      const yenisi = tabloAyristir(csv);
      const urlDegisti = katsayi && katsayi.wsUrl !== yenisi.wsUrl;
      katsayi = yenisi;
      yenidenDeneme = 0;
      // Socket adresi değiştiyse eski yayın kapatılıp yenisi açılır.
      if (urlDegisti) yenidenBagla();
    } catch (e) {
      hataKaydet(`Bingöl katsayı tablosu çözülemedi: ${(e as Error).message}`);
    }
  };

  /** Kaynak hâlâ sarrafiye mi, yoksa bağlantı kapatılmalı mı. */
  const kaynakGecerli = () => !durdu && devam() && magaza.ayarlar().kurKaynagi.tur === 'sarrafiye';

  const yaz = (veri: SarrafiyeTabanVeri, zaman: string) => {
    if (!kaynakGecerli() || !katsayi) return;
    const ayar = magaza.ayarlar().kurKaynagi;
    let sonuc;
    try {
      sonuc = fiyatHesapla(katsayi, veri, ayar, zaman);
    } catch (e) {
      hataKaydet((e as Error).message);
      return;
    }
    // TCMB/Trunçgil döviz seçiliyse altın kaynağı döviz yazmaz (mevcut filtre).
    let kurlar = sonuc.kurlar;
    if (ayar.doviz === 'tcmb' || ayar.doviz === 'truncgil') {
      kurlar = kurlar.filter((k) => k.kod !== 'USD' && k.kod !== 'EUR');
    }
    kaynakDurumu.satirlar = sonuc.satirlar;
    if (!kurlar.length) {
      hataKaydet('Bingöl Sarrafiye kaynağında tanınan kur kalemı bulunamadı.');
      return;
    }
    try {
      magaza.kurKaydet(kurlar as { kod: string; alis: unknown; satis: unknown }[], SARRAFIYE_KAYNAK, zaman, { yalnizFiyatDegisimi: true });
    } catch (e) {
      hataKaydet((e as Error).message);
      return;
    }
    kaynakDurumu.sonBasari = new Date().toISOString();
    kaynakDurumu.hata = null;
    kaynakDurumu.guncellenen = kurlar.map((k) => k.kod);
  };

  /** Socket'ten gelen artımlı veriyi biriktirip fiyatları yeniden hesaplar. */
  const isleOlay = (payload: { data?: Record<string, unknown>; meta?: { time?: unknown } }) => {
    const data = payload?.data;
    if (!data || typeof data !== 'object') return;
    let degisti = false;
    for (const anahtar of ['ALTIN', 'USDTRY', 'EURTRY', 'ONS']) {
      const v = data[anahtar] as { alis?: string; satis?: string } | undefined;
      if (v && typeof v === 'object' && v.alis !== undefined && v.satis !== undefined) {
        birikim[anahtar] = { alis: String(v.alis), satis: String(v.satis) };
        degisti = true;
      }
    }
    if (!degisti) return;
    const zaman = zamanIso(payload.meta?.time);
    if (!zaman) {
      // Kaynağın saati yoksa eskisi gibi kalırız; uydurma zaman yazılmaz.
      hataKaydet('Bingöl Sarrafiye socketinden geçerli bir zaman (meta.time) gelmedi; son fiyat korundu.');
      return;
    }
    const altin = birikim.ALTIN;
    if (!altin) return; // Taban altın fiyatı olmadan hesap anlamsızdır.
    const veri: SarrafiyeTabanVeri = {
      altinAlis: altin.alis,
      altinSatis: altin.satis,
      usd: birikim.USDTRY ?? null,
      eur: birikim.EURTRY ?? null,
      ons: birikim.ONS ?? null,
    };
    yaz(veri, zaman);
  };

  const mesajIsle = (ham: string) => {
    sonMesaj = simdikiZaman();
    if (ham === '2') {
      // Engine.IO v4: sunucu ping'ler, istemci pong'la cevap vermeli.
      socket?.send('3');
      return;
    }
    if (ham === '3' || ham.charCodeAt(0) === 1 /* close */ || ham === '6' /* noop */) return;
    if (ham[0] === '0') return; // El sıkışma (pingInterval/pingTimeout).
    if (ham[0] === '4' && ham[1] !== '2') return; // Bağlantı/namespace hatası.
    if (!ham.startsWith('42')) return;
    try {
      const olay = JSON.parse(ham.slice(2)) as [string, { data?: Record<string, unknown>; meta?: { time?: unknown } }];
      if (OLAYLAR.has(olay[0])) isleOlay(olay[1] ?? {});
    } catch {
      // Bozuk yük yok sayılır; bağlantı açık kalır.
    }
  };

  const bagla = () => {
    if (durdu || !katsayi) return;
    if (socket && socket.readyState === 1 /* OPEN */) socket.close();
    let ws: SocketBenzeri;
    try {
      ws = new Socket(socketAdresi(katsayi.wsUrl)) as unknown as SocketBenzeri;
    } catch (e) {
      hataKaydet(`Bingöl Sarrafiye socketine bağlanılamadı: ${(e as Error).message}`);
      yenidenBagla();
      return;
    }
    socket = ws;
    ws.onopen = () => {
      // socket.io bağlantı paketi; site `io.connect(url)` ile aynı el sıkışmayı yapar.
      ws.send('40');
      sonMesaj = simdikiZaman();
    };
    ws.onmessage = (e) => {
      const t = typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data as ArrayBuffer);
      mesajIsle(t);
    };
    ws.onerror = () => {
      // Ayrıntı bağlantı kapanışında gelir; burada yalnız işaretlenir.
      hataKaydet('Bingöl Sarrafiye socket bağlantısında hata.');
    };
    ws.onclose = () => {
      if (durdu) return;
      yenidenBagla();
    };
  };

  const yenidenBagla = () => {
    if (durdu) return;
    if (yenidenBaglanmaTimer) clearTimeout(yenidenBaglanmaTimer);
    const bekle = Math.min(SARRAFIYE_YENIDEN_UST_MS, SARRAFIYE_YENIDEN_BASLANGIC_MS * 2 ** yenidenDeneme);
    yenidenDeneme += 1;
    yenidenBaglanmaTimer = setTimeout(() => {
      if (!kaynakGecerli()) return;
      bagla();
    }, bekle);
  };

  const sessizlikKontrol = () => {
    if (durdu || !socket) return;
    if (simdikiZaman() - sonMesaj < SESSIZLIK_MS) return;
    // Sunucu ping göndermiyor; bağlantı ölmüş olabilir. Yenisi açılır.
    hataKaydet('Bingöl Sarrafiye socketinden uzun süre veri gelmedi; bağlantı yenileniyor.');
    yenidenBagla();
  };

  // İlk açılışta sitenin de yaptığı gibi tablodaki `kur` satırı taban alınır;
  // socket bağlanınca gelen canlı ALTIN fiyatının yerini alır. Bu yalnızca
  // önizlemede (kaynakOku) kullanılır; canlı bağlantı yalnızca socketten
  // gelmiş fiyatları kaydeder, böylece "canlı" etiketi her zaman gerçek bir
  // tick anlamına gelir.

  const baslat = async () => {
    await tabloYukle();
    if (!katsayi) return; // Hata kaydedildi; katsayı gelinceye kadar beklenir.
    bagla();
    katsayiTimer = setInterval(tabloYukle, SARRAFIYE_KATSAYI_ARALIK_MS);
    sessizlikTimer = setInterval(sessizlikKontrol, SESSIZLIK_MS);
  };

  void baslat();

  return {
    durdur: () => {
      durdu = true;
      if (yenidenBaglanmaTimer) clearTimeout(yenidenBaglanmaTimer);
      if (katsayiTimer) clearInterval(katsayiTimer);
      if (sessizlikTimer) clearInterval(sessizlikTimer);
      if (socket) {
        socket.onclose = null;
        socket.onerror = null;
        socket.onmessage = null;
        socket.close();
        socket = null;
      }
    },
  };
}

async function indir(url: string): Promise<string> {
  let yanit: Response;
  try {
    yanit = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: 'follow' });
  } catch (e) {
    throw new Error(`Kur kaynağına ulaşılamadı: ${(e as Error).message}`);
  }
  if (!yanit.ok) throw new Error(`Kur kaynağı ${yanit.status} hatası verdi.`);
  const metin = await yanit.text();
  if (metin.length > 1_000_000) throw new Error('Kur kaynağı yanıtı beklenenden büyük.');
  return metin;
}
