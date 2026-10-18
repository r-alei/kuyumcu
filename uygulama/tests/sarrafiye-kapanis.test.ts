// Piyasa kapalı modu: Harem yayını Cumartesi öğleden sonra kapanınca yalnız kapanış
// görüntüsü verir. Kullanıcı kararı: hafta sonu Cumartesi son kapanış fiyatıyla satılır,
// gerekirse elle düzeltilir; Pazartesi ilk yeni tikte canlıya dönülür.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { Magaza } from '../src/server/magaza';
import { sarrafiyeCanli } from '../src/server/sarrafiyeCanli';
import { elleKurKaydet, kaynakDurumu, sarrafiyeCanliDurdur } from '../src/server/kurKaynagi';
import { uygulamaKur } from '../src/server/app';
import { kurAl } from '../src/shared/fiyat';
import { ELLE_KAPANIS_KAYNAK, ELLE_KAYNAK, KAPANIS_MAX_DAKIKA, kapanisEtiketi, kapanisGunuMu } from '../src/shared/kur';
import { SARRAFIYE_KAPANIS_KAYNAK, SARRAFIYE_KAYNAK } from '../src/shared/sarrafiye';

const CSV = readFileSync('tests/fixtures/sarrafiye-bingol.csv', 'utf8');
/** Cumartesi 17 Ekim 2026 13:39 (İstanbul) = 10:39Z — Harem'in son tiki. */
const KAPANIS = Date.parse('2026-10-17T10:39:00.000Z');
const KAPANIS_TARIH = '17-10-2026 13:39:00';
/** Pazar 18 Ekim 2026 06:32 (İstanbul). */
const PAZAR = Date.parse('2026-10-18T03:32:00.000Z');
/** Pazartesi 19 Ekim 2026 09:00 (İstanbul). */
const PAZARTESI = Date.parse('2026-10-19T06:00:00.000Z');

class Socket {
  static liste: Socket[] = [];
  readyState = 0;
  onopen: (()=>void)|null = null; onclose: (()=>void)|null = null;
  onerror: (()=>void)|null = null; onmessage: ((e:{data:string})=>void)|null = null;
  constructor(public url: string) { Socket.liste.push(this); }
  send() {} close() { this.readyState = 3; }
  ac() { this.readyState = 1; this.onopen?.(); }
  emit(data: unknown, time: unknown) { this.onmessage?.({data: '42'+JSON.stringify(['price_changed',{data, meta:{time}}])}); }
  ping() { this.onmessage?.({data: '2'}); }
  kapat() { this.readyState = 3; this.onclose?.(); }
}
const son = () => Socket.liste.at(-1)!;
/** Bağlanınca gelen kapanış anlık görüntüsü (meta.time ve satır tarihi Cmt 13:39). */
const kapanisGoruntusu = (alis = '6600', satis = '6700') => ({ ALTIN: { alis, satis, tarih: KAPANIS_TARIH }, USDTRY: { alis: '49', satis: '50', tarih: KAPANIS_TARIH } });
let m: Magaza; let durdur: (()=>void)|undefined;
async function baslat() { const b = sarrafiyeCanli(m, () => true); durdur = b.durdur; await vi.advanceTimersByTimeAsync(0); son().ac(); return son(); }

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(PAZAR); Socket.liste = [];
  vi.stubGlobal('WebSocket', Socket);
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response(CSV)));
  m = new Magaza(':memory:');
  m.ayarlarKaydet({ ...m.ayarlar(), kurKaynagi: { ...m.ayarlar().kurKaynagi, tur: 'sarrafiye', doviz: 'elle' } });
});
afterEach(() => { durdur?.(); durdur = undefined; sarrafiyeCanliDurdur(); m.kapat(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it('Cumartesi 13:39 kapanış görüntüsü Pazar sabahı gelince kaynak zamanıyla kapanış olarak kaydedilir ve satışta kabul edilir', async () => {
  const s = await baslat(); s.emit(kapanisGoruntusu(), KAPANIS);
  const has = m.kurlar().HAS!, usd = m.kurlar().USD!;
  expect(has).toMatchObject({ kaynak: SARRAFIYE_KAPANIS_KAYNAK, zaman: new Date(KAPANIS).toISOString() });
  expect(usd).toMatchObject({ kaynak: SARRAFIYE_KAPANIS_KAYNAK, zaman: new Date(KAPANIS).toISOString() });
  expect(kaynakDurumu.piyasa).toEqual({ kapali: true, kapanis: new Date(KAPANIS).toISOString() });
  expect(kaynakDurumu.hata).toBeNull();
  expect(kapanisEtiketi(kaynakDurumu.piyasa!.kapanis)).toBe('Piyasa kapalı · son kapanış Cmt 13:39');
  // Satış yolu: kurAl 60 dk sınırına rağmen kapanış kurunu ek tıklama olmadan kabul eder.
  expect(kurAl(m.kurlar(), 'HAS', m.ayarlar().kurMaxDakika, new Date(PAZAR)).satis).toBe(has.satis);
  expect(kurAl(m.kurlar(), 'USD', m.ayarlar().kurMaxDakika, new Date(PAZAR)).satis).toBe(usd.satis);
  expect(kurAl(m.kurlar(), 'CEYREK', m.ayarlar().kurMaxDakika, new Date(PAZAR)).kaynak).toBe(SARRAFIYE_KAPANIS_KAYNAK);
});

it('kapanış kuru 72 saati aşınca satışta mevcut "kur eski" hatasına döner; 72 saatten eski görüntü kaydedilmez', async () => {
  const s = await baslat(); s.emit(kapanisGoruntusu(), KAPANIS);
  const sinir = KAPANIS + KAPANIS_MAX_DAKIKA * 60_000;
  expect(() => kurAl(m.kurlar(), 'HAS', 60, new Date(sinir - 60_000))).not.toThrow();
  expect(() => kurAl(m.kurlar(), 'HAS', 60, new Date(sinir + 60_000))).toThrow(/dakika önce güncellenmiş. Kuru güncelleyin \(sınır 4320 dk\)/);
  // Yeni bağlantı 72 saati geçmiş kapanış görüntüsünü reddeder.
  durdur!(); sarrafiyeCanliDurdur(); m.kapat(); m = new Magaza(':memory:');
  m.ayarlarKaydet({ ...m.ayarlar(), kurKaynagi: { ...m.ayarlar().kurKaynagi, tur: 'sarrafiye', doviz: 'elle' } });
  vi.setSystemTime(sinir + 60_000);
  const s2 = await baslat(); s2.emit(kapanisGoruntusu(), KAPANIS);
  expect(m.kurlar().HAS).toBeUndefined(); expect(kaynakDurumu.hata).toContain('eski');
});

it('canlı (kapanış işaretsiz) kurda 60 dk kuralı aynen kalır; altın canlıyken eski döviz reddedilir', async () => {
  vi.setSystemTime(PAZARTESI);
  const s = await baslat(); s.emit({ ALTIN: { alis: '6600', satis: '6700' } }, PAZARTESI);
  expect(m.kurlar().HAS!.kaynak).toBe(SARRAFIYE_KAYNAK);
  expect(() => kurAl(m.kurlar(), 'HAS', 60, new Date(PAZARTESI + 61 * 60_000))).toThrow(/sınır 60 dk/);
  // Hafta içi seyrek döviz tiki kapanış sayılmaz (10 dk canlı döviz sınırı).
  s.emit({ USDTRY: { alis: '49', satis: '50' } }, PAZARTESI - 11 * 60_000);
  expect(m.kurlar().USD).toBeUndefined(); expect(kaynakDurumu.hata).toContain('USDTRY kaynak zamanı eski');
  expect(kaynakDurumu.piyasa).toEqual({ kapali: false, kapanis: null });
});

it('aynı kapanış görüntüsü yeniden bağlantıda tekrar gelirse yeni kayıt ve sahte değişim üretmez', async () => {
  const s = await baslat(); s.emit(kapanisGoruntusu(), KAPANIS);
  const once = m.kurlar(), gecmis = m.kurGecmisi('HAS');
  const bildir = vi.fn(); const birak = m.kurDegisiminiDinle(bildir);
  s.kapat(); await vi.advanceTimersByTimeAsync(2_000); son().ac();
  vi.setSystemTime(PAZAR + 3_600_000); son().emit(kapanisGoruntusu(), KAPANIS);
  await vi.advanceTimersByTimeAsync(0);
  expect(m.kurlar()).toEqual(once); expect(m.kurGecmisi('HAS')).toEqual(gecmis);
  expect(m.kurGecmisi('HAS')).toHaveLength(1);
  expect(m.kurOncekiFiyatlar().HAS).toBeUndefined();
  birak();
});

it('elle düzeltme daha eski kaynak zamanlı canlı fiyatla ezilmez; Pazartesi yeni tik ezer ve kapanış işareti kalkar', async () => {
  const s = await baslat(); s.emit(kapanisGoruntusu(), KAPANIS);
  vi.setSystemTime(PAZAR + 60_000);
  elleKurKaydet(m, [{ kod: 'HAS', alis: '6650', satis: '6750' }]);
  expect(m.kurlar().HAS).toMatchObject({ kaynak: ELLE_KAPANIS_KAYNAK, alis: '6650.00' });
  // Piyasa kapalıyken elle düzeltme de kapanış gibi 72 saate kadar satışta geçerlidir.
  expect(kurAl(m.kurlar(), 'HAS', 60, new Date(PAZAR + 5 * 3_600_000)).satis).toBe('6750.00');
  // Aynı kapanış görüntüsü (Cmt 13:39 < elle düzeltme zamanı) elle fiyatı ezmez.
  s.kapat(); await vi.advanceTimersByTimeAsync(2_000); son().ac();
  son().emit(kapanisGoruntusu('6600', '6700'), KAPANIS);
  expect(m.kurlar().HAS).toMatchObject({ kaynak: ELLE_KAPANIS_KAYNAK, alis: '6650.00' });
  expect(kaynakDurumu.piyasa!.kapali).toBe(true);
  // Pazartesi açılış: daha yeni kaynak zamanlı canlı fiyat elle düzeltmenin yerine geçer.
  // Gece boyunca katsayı tablosu 5 dakikada bir yenilenir; açılıştan önceki son yenileme.
  vi.setSystemTime(PAZARTESI - 5 * 60_000);
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  // Sessiz gece bağlantısı yeniden kurulur; açılış tiki yeni bağlantıdan gelir.
  await vi.advanceTimersByTimeAsync(15_000); son().ac();
  son().emit({ ALTIN: { alis: '6610', satis: '6710' } }, PAZARTESI);
  expect(m.kurlar().HAS).toMatchObject({ kaynak: SARRAFIYE_KAYNAK, alis: '6610.00', zaman: new Date(PAZARTESI).toISOString() });
  expect(kaynakDurumu.piyasa).toEqual({ kapali: false, kapanis: null });
});

it('piyasa açıkken elle düzeltme normal elle giriştir ve bir sonraki canlı tikte canlıya döner', async () => {
  vi.setSystemTime(PAZARTESI);
  const s = await baslat(); s.emit({ ALTIN: { alis: '6600', satis: '6700' } }, PAZARTESI);
  vi.setSystemTime(PAZARTESI + 10_000);
  elleKurKaydet(m, [{ kod: 'HAS', alis: '6650', satis: '6750' }]);
  expect(m.kurlar().HAS!.kaynak).toBe(ELLE_KAYNAK);
  s.emit({ ALTIN: { alis: '6601', satis: '6701' } }, PAZARTESI + 5_000);
  expect(m.kurlar().HAS!.alis).toBe('6650.00');
  vi.setSystemTime(PAZARTESI + 20_000);
  s.emit({ ALTIN: { alis: '6602', satis: '6702' } }, PAZARTESI + 20_000);
  expect(m.kurlar().HAS).toMatchObject({ kaynak: SARRAFIYE_KAYNAK, alis: '6602.00' });
});

it('bağlantı açıkken yayın susarsa son tik canlı sınırı aşınca kapanış olarak işaretlenir', async () => {
  vi.setSystemTime(KAPANIS);
  const s = await baslat(); s.emit(kapanisGoruntusu(), KAPANIS);
  expect(m.kurlar().HAS!.kaynak).toBe(SARRAFIYE_KAYNAK);
  const ping = setInterval(() => s.ping(), 25_000);
  await vi.advanceTimersByTimeAsync(61 * 60_000);
  clearInterval(ping);
  expect(m.kurlar().HAS).toMatchObject({ kaynak: SARRAFIYE_KAPANIS_KAYNAK, zaman: new Date(KAPANIS).toISOString(), alis: '6600.00' });
  expect(m.kurlar().USD!.kaynak).toBe(SARRAFIYE_KAPANIS_KAYNAK);
  expect(kaynakDurumu.piyasa).toEqual({ kapali: true, kapanis: new Date(KAPANIS).toISOString() });
  expect(() => kurAl(m.kurlar(), 'HAS', 60, new Date())).not.toThrow();
});

it('API ve SSE durumu piyasa alanını taşır; PUT /api/kurlar sarrafiye modunda elle düzeltmeyi kabul eder', async () => {
  const s = await baslat(); s.emit(kapanisGoruntusu(), KAPANIS);
  vi.useRealTimers();
  const app = uygulamaKur(m);
  try {
    const durum = (await app.inject({ method: 'GET', url: '/api/durum' })).json();
    expect(durum.kaynak.piyasa).toEqual({ kapali: true, kapanis: new Date(KAPANIS).toISOString() });
    const r = await app.inject({ method: 'PUT', url: '/api/kurlar', payload: { kurlar: [{ kod: 'CEYREK', alis: '10900', satis: '11100' }] } });
    expect(r.statusCode).toBe(200);
    expect(r.json().CEYREK).toMatchObject({ kaynak: ELLE_KAPANIS_KAYNAK, satis: '11100.00' });
  } finally { await app.close(); }
});

/** Salı 20 Ekim 2026 10:00 (İstanbul) = 07:00Z. */
const SALI = Date.parse('2026-10-20T07:00:00.000Z');

it('kapanış günü İstanbul saatiyle Cumartesi/Pazar; gece yarısı sınırları UTC değil İstanbul', () => {
  expect(kapanisGunuMu(KAPANIS)).toBe(true);
  expect(kapanisGunuMu(PAZAR)).toBe(true);
  expect(kapanisGunuMu(PAZARTESI)).toBe(false);
  expect(kapanisGunuMu(SALI)).toBe(false);
  // Cuma 23:30 İstanbul = Cuma 20:30Z; Cumartesi 00:30 İstanbul = Cuma 21:30Z.
  expect(kapanisGunuMu(Date.parse('2026-10-16T20:30:00.000Z'))).toBe(false);
  expect(kapanisGunuMu(Date.parse('2026-10-16T21:30:00.000Z'))).toBe(true);
  // Pazar 23:59 İstanbul = Pazar 20:59Z; Pazartesi 00:01 İstanbul = Pazar 21:01Z.
  expect(kapanisGunuMu(Date.parse('2026-10-18T20:59:00.000Z'))).toBe(true);
  expect(kapanisGunuMu(Date.parse('2026-10-18T21:01:00.000Z'))).toBe(false);
  expect(kapanisGunuMu(NaN)).toBe(false);
});

it('hafta içi (Salı 10:00 kaynak zamanlı) 2 saatlik eski görüntü kapanış sayılmaz, reddedilir', async () => {
  vi.setSystemTime(SALI + 2 * 3_600_000);
  const s = await baslat();
  s.emit({ ALTIN: { alis: '6600', satis: '6700', tarih: '20-10-2026 10:00:00' }, USDTRY: { alis: '49', satis: '50', tarih: '20-10-2026 10:00:00' } }, SALI);
  expect(m.kurlar().HAS).toBeUndefined(); expect(m.kurlar().USD).toBeUndefined();
  expect(kaynakDurumu.hata).toContain('ALTIN kaynak zamanı eski');
  expect(kaynakDurumu.piyasa).toBeUndefined();
});

it('hafta içi bağlantı açıkken yayın donarsa kapanış olarak işaretlenmez; 60 dk sonra satış kur eski hatası verir', async () => {
  vi.setSystemTime(SALI);
  const s = await baslat(); s.emit({ ALTIN: { alis: '6600', satis: '6700' } }, SALI);
  const ping = setInterval(() => s.ping(), 25_000);
  await vi.advanceTimersByTimeAsync(61 * 60_000);
  clearInterval(ping);
  expect(m.kurlar().HAS!.kaynak).toBe(SARRAFIYE_KAYNAK);
  expect(kaynakDurumu.piyasa).toEqual({ kapali: false, kapanis: null });
  expect(() => kurAl(m.kurlar(), 'HAS', 60, new Date())).toThrow(/sınır 60 dk/);
});
