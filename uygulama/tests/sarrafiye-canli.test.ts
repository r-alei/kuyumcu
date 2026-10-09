// Bingöl Sarrafiye canlı bağlantısının testleri. Gerçek socket akışından
// çekilmiş fixture'lar (9 Ekim 2026) ve tablo CSV'si ile: hesabın siteyle
// birebirliği, ping/pong, yeniden bağlanma ve sessizlikte son fiyatın korunması.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { Magaza } from '../src/server/magaza';
import { kaynakDurumu } from '../src/server/kurKaynagi';
import { sarrafiyeCanli } from '../src/server/sarrafiyeCanli';
import { SARRAFIYE_KAYNAK, SARRAFIYE_TABLO_URL, SARRAFIYE_URL, SARRAFIYE_YENIDEN_BASLANGIC_MS, SARRAFIYE_YENIDEN_UST_MS } from '../src/shared/sarrafiye';
import { fiyatHesapla, tabloAyristir, type SarrafiyeTabanVeri } from '../src/shared/sarrafiyeHesap';
import { D } from '../src/shared/sayi';
import { VARSAYILAN_AYARLAR } from '../src/shared/tipler';

const CSV = readFileSync('tests/fixtures/sarrafiye-bingol.csv', 'utf8');
const SOCKET = JSON.parse(readFileSync('tests/fixtures/sarrafiye-socket.json', 'utf8'));
// Bu protokol testleri meta.time geri dönüşünü kullanır; satır tarihleri ayrı regresyonda sınanır.
const VERI = Object.fromEntries(Object.entries(SOCKET[1].data).map(([k, v]: [string, any]) => { const { tarih, ...fiyat } = v; return [k, fiyat]; }));
const META_TIME = SOCKET[1].meta.time;
const META_ISO = new Date(META_TIME).toISOString();

/** Test sahtesi: site socket.io istemcisinin yerine geçer. */
class SahteSocket {
  static son: SahteSocket | null = null;
  static hataFirlat = false;
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  giden: string[] = [];
  constructor(public url: string) {
    if (SahteSocket.hataFirlat) { SahteSocket.hataFirlat = false; throw new Error('bağlanılamadı'); }
    SahteSocket.son = this;
  }
  send(veri: string) { this.giden.push(veri); }
  close() { this.readyState = 3; }
  /** Testin socket'i açması. */
  ac() { this.readyState = 1; this.onopen?.(); }
  /** Testin bir socket.io olayı göndermesi. */
  olay(event: string, payload: unknown, meta: unknown = { time: META_TIME }) {
    this.onmessage?.({ data: '42' + JSON.stringify([event, { data: payload, meta }]) });
  }
  /** Testin bir Engine.IO kontrol paketi göndermesi. */
  paket(ham: string) { this.onmessage?.({ data: ham }); }
  kapat(code = 1005) { this.readyState = 3; this.onclose?.(); }
}

const tabanVeri = (altinAlis: string, altinSatis: string, ekle: Partial<SarrafiyeTabanVeri> = {}): SarrafiyeTabanVeri => ({
  altinAlis, altinSatis, usd: null, eur: null, ons: null, ...ekle,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(META_TIME);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(CSV, { status: 200 })));
  vi.stubGlobal('WebSocket', SahteSocket);
  SahteSocket.son = null;
  kaynakDurumu.hata = null;
  kaynakDurumu.sonBasari = null;
  kaynakDurumu.guncellenen = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Canlı bağlantıyı başlatıp tablo yüklenmesini ve socket açılışını bekler. */
async function baslat(magaza: Magaza) {
  magaza.ayarlarKaydet({ ...magaza.ayarlar(), kurKaynagi: { ...magaza.ayarlar().kurKaynagi, tur: 'sarrafiye', url: SARRAFIYE_URL } });
  const baglanti = sarrafiyeCanli(magaza, () => true);
  await vi.advanceTimersByTimeAsync(0);
  SahteSocket.son?.ac();
  return baglanti;
}

it('tablo açılışta socket adresini base64 olarak çözer ve Engine.IO sorgusunu ekler', async () => {
  const k = tabloAyristir(CSV);
  expect(k.wsUrl).toBe('wss://hrmsocketonly.haremaltin.com:443');
  const m = new Magaza(':memory:');
  await baslat(m);
  expect(SahteSocket.son!.url).toBe('wss://hrmsocketonly.haremaltin.com:443/socket.io/?EIO=4&transport=websocket');
  m.kapat();
});

it('tablo URL bulunamayınca bilinen halka açık socket adresine düşer', async () => {
  const k = tabloAyristir(CSV.replace('d3NzOi8vaHJtc29ja2V0b25seS5oYXJlbWFsdGluLmNvbTo0NDM=', 'gecersiz'));
  expect(k.wsUrl.startsWith('wss://')).toBe(true);
});

it('hesap sitenin JS mantığıyla birebir örtüşür: 5 yuvarlama ve döviz', () => {
  const k = tabloAyristir(CSV);
  const veri = tabanVeri(VERI.ALTIN.alis, VERI.ALTIN.satis, {
    usd: VERI.USDTRY, eur: VERI.EURTRY, ons: VERI.ONS,
  });
  const sonuc = fiyatHesapla(k, veri, VARSAYILAN_AYARLAR.kurKaynagi, META_ISO);
  const kur = (kod: string) => sonuc.kurlar.find((x) => x.kod === kod);
  // kur = ALTIN × verial(1) − fal(0) / + fsat(0)
  expect(kur('HAS')!.alis).toBe('6624.64');
  expect(kur('HAS')!.satis).toBe('6654.07');
  // Tam Ata Lira: 6624.64 × 6.57 = 43523.5 → en yakın 5 → 43525
  expect(kur('ATA')!.alis).toBe('43525');
  expect(kur('ATA')!.satis).toBe('45180');
  // Çeyrek: 6624.64 × 1.61 = 10665.7 → 10665
  expect(kur('CEYREK')!.alis).toBe('10665');
  expect(kur('CEYREK')!.satis).toBe('11180');
  // Yarım: 6624.64 × 3.22 = 21331.3 → 21330
  expect(kur('YARIM')!.alis).toBe('21330');
  expect(kur('YARIM')!.satis).toBe('22360');
  // Tam Ziynet: 6624.64 × 6.38 = 42269.2 → 42270'den 42265
  expect(kur('TAM')!.alis).toBe('42265');
  expect(kur('TAM')!.satis).toBe('44185');
  // 24 Ayar Gram: 6624.64 × 0.992 = 6571.6 → 6570
  expect(kur('GRAMALTIN')!.alis).toBe('6570');
  expect(kur('GRAMALTIN')!.satis).toBe('6800');
  // Dolar: socketAlis − mAl = 49.2860 − 0.401
  expect(kur('USD')!.alis).toBe('48.885');
  expect(kur('USD')!.satis).toBe('49.747');
  expect(kur('EUR')!.alis).toBe('54.818');
  // Reşat satırları (grup 2) yuvarlanmaz
  const resat = sonuc.satirlar.find((s) => s.ad.startsWith('Reşat Yarım'));
  expect(resat!.alis).toBe(D('6624.64').times('2.56').toString());
  // Ons socket'ten gelir; bizim kur kodumuz olmadığı için bilgi satırıdır
  const ons = sonuc.satirlar.find((s) => s.ad === 'Ons');
  expect(ons!.alis).toBe('4175.9');
  expect(ons!.kod).toBeNull();
});

it('ürün adlarındaki boşluklar ve büyük/küçük harf gözetilir', () => {
  const k = tabloAyristir(CSV);
  const adlar = k.urunler.map((u) => u.ad);
  expect(adlar).toContain('Yarım Altın');
  expect(adlar).toContain('24 Ayar Gram Altın');
  // "Burma Bilezik " sonunda boşluk var; site trim yaptığı için ürün listesinde temiz ad olmalı
  const burma = k.urunler.find((u) => u.ad.startsWith('Burma'));
  expect(burma!.mAl.toString()).toBe('0.903');
});

it('tablo eksikse net hata verilir', () => {
  expect(() => tabloAyristir('')).toThrow(/boş/);
  expect(() => tabloAyristir(CSV.replace('"fark "', '"yok "'))).toThrow(/fark.*bulunamadı/);
  expect(() => tabloAyristir(CSV.replace('"nöbetçi"', '"nobetci"'))).toThrow(/nöbetçi.*bulunamadı/);
});

it('socketten gelen fiyatı kaydeder ve meta.time zamanı kullanır', async () => {
  const m = new Magaza(':memory:');
  await baslat(m);
  // Döviz kaynağı 'elle' seçiliyken socketin USD/EUR'u da yazılır
  m.ayarlarKaydet({ ...m.ayarlar(), kurKaynagi: { ...m.ayarlar().kurKaynagi, doviz: 'elle' } });
  SahteSocket.son!.olay('price_changed', { ALTIN: VERI.ALTIN, USDTRY: VERI.USDTRY, EURTRY: VERI.EURTRY, ONS: VERI.ONS });
  const kurlar = m.kurlar();
  expect(kurlar.HAS!.alis).toBe('6624.64');
  expect(kurlar.HAS!.zaman).toBe(META_ISO);
  expect(kurlar.HAS!.kaynak).toBe(SARRAFIYE_KAYNAK);
  expect(kurlar.ATA!.alis).toBe('43525.00');
  expect(kurlar.USD!.alis).toBe('48.8850');
  expect(kaynakDurumu.sonBasari).not.toBeNull();
  expect(kaynakDurumu.guncellenen).toContain('HAS');
  m.kapat();
});

it('sunucu pingine pong cevabı verilir (bağlantı canlı kalır)', async () => {
  const m = new Magaza(':memory:');
  await baslat(m);
  SahteSocket.son!.paket('2');
  expect(SahteSocket.son!.giden).toContain('3');
  expect(SahteSocket.son!.readyState).toBe(1);
  m.kapat();
});

it('aynı fiyat tekrar gelince geçmiş şişmez', async () => {
  const m = new Magaza(':memory:');
  await baslat(m);
  const veri = { ALTIN: VERI.ALTIN, USDTRY: VERI.USDTRY, EURTRY: VERI.EURTRY, ONS: VERI.ONS };
  SahteSocket.son!.olay('price_changed', veri);
  SahteSocket.son!.olay('price_changed', veri);
  SahteSocket.son!.olay('price_changed', veri);
  const gecmis = m.kurGecmisi('HAS');
  expect(gecmis.length).toBe(1);
  m.kapat();
});

it('meta.time yoksa son fiyat kendi zamanıyla korunur, uydurma zaman yazılmaz', async () => {
  const m = new Magaza(':memory:');
  await baslat(m);
  SahteSocket.son!.olay('price_changed', { ALTIN: VERI.ALTIN }, null);
  const once = m.kurlar().HAS;
  expect(once).toBeUndefined();
  // Önce geçerli zamanla bir fiyat yaz, sonra meta.time'sız geleni reddet
  SahteSocket.son!.olay('price_changed', { ALTIN: VERI.ALTIN });
  const yazilan = m.kurlar().HAS;
  expect(yazilan!.zaman).toBe(META_ISO);
  SahteSocket.son!.olay('price_changed', { ALTIN: { alis: '7000', satis: '7010' } }, null);
  expect(m.kurlar().HAS!.zaman).toBe(META_ISO);
  expect(m.kurlar().HAS!.alis).toBe('6624.64');
  expect(kaynakDurumu.hata).toContain('meta.time');
  m.kapat();
});

it('bağlantı kopunca geri beslemeli yeniden bağlanır', async () => {
  const m = new Magaza(':memory:');
  await baslat(m);
  const ilkUrl = SahteSocket.son!.url;
  const ilkSocket = SahteSocket.son!;
  ilkSocket.kapat();
  // İlk kopma: 2 saniye sonra yeni bir socket açılır
  await vi.advanceTimersByTimeAsync(SARRAFIYE_YENIDEN_BASLANGIC_MS);
  expect(SahteSocket.son).not.toBe(ilkSocket);
  expect(SahteSocket.son!.url).toBe(ilkUrl);
  SahteSocket.son!.ac();
  const ikinciSocket = SahteSocket.son!;
  ikinciSocket.kapat();
  // İkinci kopma daha uzun bekler (geri besleme: 2 × 2 = 4 saniye)
  await vi.advanceTimersByTimeAsync(SARRAFIYE_YENIDEN_BASLANGIC_MS);
  expect(SahteSocket.son).toBe(ikinciSocket);
  expect(SahteSocket.son!.readyState).toBe(3);
  await vi.advanceTimersByTimeAsync(SARRAFIYE_YENIDEN_BASLANGIC_MS);
  expect(SahteSocket.son).not.toBe(ikinciSocket);
  SahteSocket.son!.ac();
  expect(SahteSocket.son!.readyState).toBe(1);
  m.kapat();
});

it('socket adresi tabloda değişirse yeni yayına geçilir', async () => {
  const m = new Magaza(':memory:');
  await baslat(m);
  expect(SahteSocket.son!.url).toContain('hrmsocketonly');
  const yeniCsv = CSV.replace('d3NzOi8vaHJtc29ja2V0b25seS5oYXJlbWFsdGluLmNvbTo0NDM=', 'd3NzOi8vc29ja2V0LmhhcmVtYWx0aW4uY29tOjQ0Mw==');
  vi.mocked(fetch).mockResolvedValue(new Response(yeniCsv, { status: 200 }));
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  await vi.advanceTimersByTimeAsync(SARRAFIYE_YENIDEN_BASLANGIC_MS);
  expect(SahteSocket.son!.url).toContain('socket.haremaltin.com');
  m.kapat();
});

it('kapanınca bir daha yazmaz', async () => {
  const m = new Magaza(':memory:');
  const baglanti = await baslat(m);
  baglanti.durdur();
  SahteSocket.son!.olay('price_changed', { ALTIN: VERI.ALTIN });
  expect(m.kurlar().HAS).toBeUndefined();
  m.kapat();
});

it('katsayı tablosu okunamazsa son katsayılar korunur ve hata kaydedilir', async () => {
  const m = new Magaza(':memory:');
  await baslat(m);
  SahteSocket.son!.olay('price_changed', { ALTIN: VERI.ALTIN });
  expect(m.kurlar().HAS!.alis).toBe('6624.64');
  vi.mocked(fetch).mockResolvedValue(new Response('hata', { status: 500 }));
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  await vi.advanceTimersByTimeAsync(0);
  expect(kaynakDurumu.hata).toContain('tablo');
  // Eski katsayılarla yazmaya devam eder
  SahteSocket.son!.olay('price_changed', { ALTIN: { alis: '6700', satis: '6710' } }, { time: Date.now() });
  expect(m.kurlar().HAS!.alis).toBe('6700.00');
  m.kapat();
});

it('döviz kaynağı TCMB seçiliyken altın kaynağı USD/EUR yazmaz', async () => {
  const m = new Magaza(':memory:');
  m.ayarlarKaydet({ ...m.ayarlar(), kurKaynagi: { ...m.ayarlar().kurKaynagi, tur: 'sarrafiye', doviz: 'tcmb' } });
  await baslat(m);
  SahteSocket.son!.olay('price_changed', { ALTIN: VERI.ALTIN, USDTRY: VERI.USDTRY, EURTRY: VERI.EURTRY });
  const kurlar = m.kurlar();
  expect(kurlar.HAS).toBeDefined();
  expect(kurlar.USD).toBeUndefined();
  expect(kurlar.EUR).toBeUndefined();
  m.kapat();
});

it('taban kur geçersizse (alış ≥ satış) fiyat yazılmaz', async () => {
  const m = new Magaza(':memory:');
  await baslat(m);
  SahteSocket.son!.olay('price_changed', { ALTIN: { alis: '7000', satis: '6000' } });
  expect(m.kurlar().HAS).toBeUndefined();
  m.kapat();
});

it('SARRAFIYE_TABLO_URL halka açık Google CSV dışa aktarımıdır', () => {
  expect(SARRAFIYE_TABLO_URL).toMatch(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[^/]+\/gviz\/tq\?tqx=out:csv&sheet=bingol$/);
});

it('sitedeki tüm fiyat kalemlerini ve bilezik gramlarını bağımsız hesapla eşler',()=>{
  const katsayi=tabloAyristir(CSV);
  const sonuc=fiyatHesapla(katsayi,{altinAlis:'6624.64',altinSatis:'6654.07',usd:VERI.USDTRY,eur:VERI.EURTRY,ons:VERI.ONS},VARSAYILAN_AYARLAR.kurKaynagi,META_ISO);
  expect(sonuc.satirlar).toHaveLength(24);
  expect(new Set(sonuc.satirlar.map(s=>s.id)).size).toBe(24);
  expect(sonuc.satirlar.filter(s=>s.grup==='Ürünler')).toHaveLength(5);
  expect(sonuc.satirlar.filter(s=>s.grup==='Sarrafiye')).toHaveLength(6);
  expect(sonuc.satirlar.filter(s=>s.grup==='Reşat')).toHaveLength(2);
  for(const gram of [40,35,30,25,20,15,10]) {
    const s=sonuc.satirlar.find(s=>s.id===`bilezik-${gram}`)!;
    expect(Number(s.alis)).toBe(Math.round(6624.64*.903*gram/5)*5);
    expect(Number(s.satis)).toBe(Math.round(6654.07*.948*gram/5)*5);
    expect(s.zaman).toBe(META_ISO);
  }
  expect(katsayi.duyuru!.length).toBeGreaterThan(10);
});
it('ons için canlı fiyat yoksa tablo fiyatının zamanını canlı diye sunmaz',()=>{
  const sonuc=fiyatHesapla(tabloAyristir(CSV),{altinAlis:'6600',altinSatis:'6700'},VARSAYILAN_AYARLAR.kurKaynagi,META_ISO);
  expect(sonuc.satirlar.find(s=>s.ad==='Ons')).toMatchObject({zaman:null,para:'USD'});
  expect(sonuc.satirlar.find(s=>s.ad==='Dolar')).toMatchObject({zaman:null,alis:null,satis:null});
});
