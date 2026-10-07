import { afterEach, expect, it, vi } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { truncgilCek, truncgilCevir, TRUNCGIL_URL } from '../src/server/truncgil';
import { dovizDurumu } from '../src/server/doviz';
import { kurZamanlayici, otomatikKurlariCek } from '../src/server/kurKaynagi';
import { TRUNCGIL_KAYNAK } from '../src/shared/kur';
import { kurAl } from '../src/shared/fiyat';

const simdi = new Date('2026-10-06T21:39:30.000Z');
const veri = (zaman = '2026-10-07 00:39:01', usd = 49.2019, eur = 55.4617) => ({ Update_Date: zaman, USD: { Buying: 49.1713, Selling: usd, Type: 'Currency' }, EUR: { Buying: 55.3564, Selling: eur, Type: 'Currency' } });
const json = (...args: Parameters<typeof veri>) => JSON.stringify(veri(...args));
function magaza() {
  const m = new Magaza(':memory:'); const a = m.ayarlar(); a.kurKaynagi.doviz = 'truncgil'; m.ayarlarKaydet(a); return m;
}
function saat() { vi.useFakeTimers(); vi.setSystemTime(simdi); }
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('v4 sayısal döviz alış/satışını dört haneyle, Türkiye yayın zamanını UTC olarak okur', () => {
  const k = truncgilCevir(json(), simdi);
  expect(k).toEqual([
    { kod: 'USD', alis: '49.1713', satis: '49.2019', zaman: '2026-10-06T21:39:01.000Z', kaynak: TRUNCGIL_KAYNAK },
    { kod: 'EUR', alis: '55.3564', satis: '55.4617', zaman: '2026-10-06T21:39:01.000Z', kaynak: TRUNCGIL_KAYNAK },
  ]);
  expect(kurAl({ USD: k[0] }, 'USD', 60, simdi).satis).toBe('49.2019');
  expect(() => kurAl({ USD: k[0] }, 'USD', 60, new Date('2026-10-06T21:50:00Z'))).toThrow();
});

it('bozuk JSON, tarih, eksik satır, yanlış tür, fiyat ve hassasiyeti reddeder', () => {
  const v = veri();
  for (const s of [
    '<html>Hata</html>', 'null', '[]', '{}', json('2026-02-30 00:39:01'), json('2026-10-07 24:39:01'),
    JSON.stringify({ ...v, EUR: null }), JSON.stringify({ ...v, USD: { ...v.USD, Type: 'Gold' } }),
    JSON.stringify({ ...v, USD: { ...v.USD, Buying: '49,1713' } }),
    json(undefined, 49), json(undefined, 0), json(undefined, 49.12345),
  ]) expect(() => truncgilCevir(s, simdi)).toThrow();
});

it('gelecekteki ve 10 dakikadan eski yayın zamanını kabul etmez', () => {
  expect(() => truncgilCevir(json('2026-10-07 00:41:00'), simdi)).toThrow(/gelecekte/);
  expect(() => truncgilCevir(json('2026-10-07 00:29:00'), simdi)).toThrow(/eski/);
});

it('aynı yayını çoğaltmaz; fiyat aynıyken ilerleyen kaynak zamanı güncellenir, geçmiş ve yön korunur', async () => {
  saat(); const m = magaza();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(json())));
  try {
    expect((await truncgilCek(m)).hata).toBeNull();
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe(TRUNCGIL_URL);
    await truncgilCek(m);
    expect(m.kurGecmisi('USD')).toHaveLength(1);
    vi.setSystemTime(new Date('2026-10-06T21:40:30Z'));
    vi.mocked(fetch).mockResolvedValue(new Response(json('2026-10-07 00:40:01', 49.2020)));
    await truncgilCek(m);
    expect(m.kurOncekiFiyatlar().USD?.satis).toBe('49.2019');
    vi.setSystemTime(new Date('2026-10-06T21:41:30Z'));
    vi.mocked(fetch).mockResolvedValue(new Response(json('2026-10-07 00:41:01', 49.2020)));
    await truncgilCek(m);
    expect(m.kurlar().USD?.zaman).toBe('2026-10-06T21:41:01.000Z');
    expect(m.kurGecmisi('USD')).toHaveLength(2);
    expect(m.kurOncekiFiyatlar().USD?.satis).toBe('49.2019');
  } finally { m.kapat(); }
});

it('bir döviz bozuksa veya ağ başarısızsa iki fiyatın ve kaynak zamanının son geçerli halini korur', async () => {
  saat(); const m = magaza();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(json())));
  try {
    await truncgilCek(m); const once = m.kurlar();
    vi.mocked(fetch).mockResolvedValue(new Response(json(undefined, 49.2020, 0)));
    expect((await truncgilCek(m)).hata).toContain('geçersiz'); expect(m.kurlar()).toEqual(once);
    vi.mocked(fetch).mockResolvedValue(new Response('Hata', { status: 503 }));
    expect((await truncgilCek(m)).hata).toContain('503'); expect(m.kurlar()).toEqual(once);
    vi.mocked(fetch).mockRejectedValue(new Error('Ağ yok'));
    expect((await truncgilCek(m)).hata).toContain('Ağ yok'); expect(m.kurlar()).toEqual(once);
  } finally { m.kapat(); }
});

it('daha eski yayın ve aynı zamanla çelişen yeni fiyatla geri gitmez', async () => {
  saat(); const m = magaza();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(json())));
  try {
    await truncgilCek(m); const once = m.kurlar();
    vi.mocked(fetch).mockResolvedValue(new Response(json('2026-10-07 00:38:01')));
    expect((await truncgilCek(m)).hata).toContain('daha eski'); expect(m.kurlar()).toEqual(once);
    vi.mocked(fetch).mockResolvedValue(new Response(json(undefined, 49.2020)));
    expect((await truncgilCek(m)).hata).toContain('aynı kaynak zamanı'); expect(m.kurlar()).toEqual(once);
  } finally { m.kapat(); }
});

it('iki dövizin yazımı tek işlemde geri alınır', async () => {
  saat(); const m = magaza();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(json())));
  try {
    m.db.exec("CREATE TRIGGER eur_hatasi BEFORE INSERT ON kur WHEN NEW.kod = 'EUR' BEGIN SELECT RAISE(ABORT, 'Test EUR hatası'); END");
    expect((await truncgilCek(m)).hata).toContain('Test EUR hatası');
    expect(m.kurlar()).toEqual({}); expect(m.kurGecmisi('USD')).toHaveLength(0);
  } finally { m.kapat(); }
});

it('eşzamanlı istekler tek okumayı paylaşır; okuma sürerken kaynak kapatılırsa sonucu kaydetmez', async () => {
  saat(); const m = magaza(); let bitir!: (r: Response) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(r => { bitir = r; })));
  try {
    const a = truncgilCek(m), b = truncgilCek(m); expect(a).toBe(b); expect(fetch).toHaveBeenCalledTimes(1);
    const ayar = m.ayarlar(); ayar.kurKaynagi.doviz = 'elle'; m.ayarlarKaydet(ayar);
    bitir(new Response(json())); await a;
    expect(m.kurlar()).toEqual({}); expect(dovizDurumu(m).sonBasari).toBeNull();
  } finally { m.kapat(); }
});

it('kapanış sonrası tamamlanan okuma kapalı veritabanına yazmaz', async () => {
  saat(); const m = magaza(); let bitir!: (r: Response) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(r => { bitir = r; })));
  let etkin = true; const p = truncgilCek(m, () => etkin);
  etkin = false; m.kapat(); bitir(new Response(json()));
  expect((await p).hata).toBeNull();
});

it('Trunçgil seçiliyken altın CSV döviz satırları bağımsız döviz fiyatını ezmez', async () => {
  saat(); const m = magaza();
  const a = m.ayarlar(); a.kurKaynagi.tur = 'csv'; a.kurKaynagi.url = 'https://example.com/kurlar.csv'; m.ayarlarKaydet(a);
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(url === TRUNCGIL_URL ? json() : 'Kalem,Alış,Satış\nHas,6000,6100\nUSD,1,2\nEUR,3,4')));
  try {
    const r = await otomatikKurlariCek(m); expect(r.dovizKaynak.hata).toBeNull();
    expect(m.kurlar().USD?.satis).toBe('49.2019'); expect(m.kurlar().HAS?.satis).toBe('6100.00');
    expect(r.dovizKaynak.kaynak).toBe('truncgil');
  } finally { m.kapat(); }
});

it('piyasa kaynağını 30 saniyede kontrol eder ve durdurulduğunda okumayı keser', async () => {
  saat(); const m = magaza();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(json())));
  const durdur = kurZamanlayici(m);
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(30_000); expect(fetch).toHaveBeenCalledTimes(2);
    expect(m.kurGecmisi('USD')).toHaveLength(1);
    durdur(); await vi.advanceTimersByTimeAsync(90_000); expect(fetch).toHaveBeenCalledTimes(2);
  } finally { durdur(); m.kapat(); }
});

it('Trunçgil seçimi API şeması ve ayar doğrulamasıyla etkinleştirilebilir', async () => {
  const m = new Magaza(':memory:'); const app = uygulamaKur(m);
  try {
    const a = m.ayarlar(); a.kurKaynagi.doviz = 'truncgil';
    const r = await app.inject({ method: 'PUT', url: '/api/ayarlar', payload: a });
    expect(r.statusCode).toBe(200);
    const d = await app.inject({ method: 'GET', url: '/api/durum' });
    expect(d.json().dovizKaynak.kaynak).toBe('truncgil');
  } finally { await app.close(); m.kapat(); }
});
