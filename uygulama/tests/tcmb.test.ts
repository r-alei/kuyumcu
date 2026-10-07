import { afterEach, expect, it, vi } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { dovizCek, tcmbCevir, TCMB_URL } from '../src/server/tcmb';
import { otomatikKurlariCek, kurZamanlayici } from '../src/server/kurKaynagi';
import { kurAl } from '../src/shared/fiyat';
import { TCMB_KAYNAK } from '../src/shared/kur';

const simdi = new Date('2026-10-06T16:00:00Z');
function bulten(tarih = '06.10.2026', eur = '55.2847') {
  return `<?xml version="1.0"?><Tarih_Date Tarih="${tarih}" Date="10/06/2026">
    <Currency Kod="USD" CurrencyCode="USD"><Unit>1</Unit><ForexBuying>49.0918</ForexBuying><ForexSelling>49.1802</ForexSelling><BanknoteBuying>49.0574</BanknoteBuying><BanknoteSelling>49.2540</BanknoteSelling></Currency>
    <Currency Kod="EUR" CurrencyCode="EUR"><Unit>1</Unit><ForexBuying>55.1853</ForexBuying><ForexSelling>${eur}</ForexSelling></Currency>
    </Tarih_Date>`;
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
function saatiSabitle() { vi.useFakeTimers(); vi.setSystemTime(simdi); }

it('TCMB döviz alış/satışını dört haneyle ve bülten tarihiyle okur; efektif fiyatı almaz', () => {
  expect(tcmbCevir(bulten(), simdi)).toEqual([
    { kod: 'USD', alis: '49.0918', satis: '49.1802', zaman: '2026-10-06T12:30:00.000Z', kaynak: TCMB_KAYNAK },
    { kod: 'EUR', alis: '55.1853', satis: '55.2847', zaman: '2026-10-06T12:30:00.000Z', kaynak: TCMB_KAYNAK },
  ]);
});
it('geçersiz, gelecekteki, eski ve eksik bültenleri reddeder', () => {
  for (const xml of [bulten('31.09.2026'), bulten('07.10.2026'), bulten('20.09.2026'), bulten().replace('CurrencyCode="EUR"', 'CurrencyCode="GBP"'), bulten().replace('<Unit>1</Unit>', '<Unit>100</Unit>'), bulten('06.10.2026', '0'), bulten('06.10.2026', '54'), '<!DOCTYPE test>' + bulten()]) {
    expect(() => tcmbCevir(xml, simdi)).toThrow();
  }
});
it('günlük kuru hafta sonunda kabul eder; altın ve elle girilen kurun dakika sınırını korur', () => {
  const [usd] = tcmbCevir(bulten('02.10.2026'), simdi);
  const kurlar = { USD: usd };
  expect(kurAl(kurlar, 'USD', 60, simdi).satis).toBe('49.1802');
  expect(() => kurAl({ USD: { ...usd, kaynak: 'Elle giriş' } }, 'USD', 60, simdi)).toThrow(/sınır 60/);
  expect(() => kurAl(kurlar, 'USD', 60, new Date('2026-10-10T16:00:00Z'))).toThrow();
});
it('tekrarlanan TCMB okuması bülten tarihini ve geçmiş kayıt sayısını değiştirmez', async () => {
  saatiSabitle(); const m = new Magaza(':memory:');
  vi.stubGlobal('fetch', vi.fn(async () => new Response(bulten())));
  try {
    const d = await dovizCek(m); expect(d.hata).toBeNull();
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe(TCMB_URL);
    expect(m.kurlar().USD?.alis).toBe('49.0918');
    await dovizCek(m);
    expect(m.kurGecmisi('USD')).toHaveLength(1);
    expect(m.kurlar().USD?.zaman).toBe('2026-10-06T12:30:00.000Z');
  } finally { m.kapat(); }
});
it('EUR bozuksa veya ağ yoksa iki dövizin son geçerli değer ve tarihlerini korur', async () => {
  saatiSabitle(); const m = new Magaza(':memory:');
  vi.stubGlobal('fetch', vi.fn(async () => new Response(bulten())));
  try {
    await dovizCek(m); const onceki = m.kurlar();
    vi.mocked(fetch).mockResolvedValue(new Response(bulten('06.10.2026', '0')));
    expect((await dovizCek(m)).hata).toContain('geçersiz');
    expect(m.kurlar()).toEqual(onceki);
    vi.mocked(fetch).mockRejectedValue(new Error('Ağ yok'));
    expect((await dovizCek(m)).hata).toContain('Ağ yok');
    expect(m.kurlar()).toEqual(onceki);
    expect(m.kurGecmisi('EUR')).toHaveLength(1);
  } finally { m.kapat(); }
});
it('daha eski TCMB bülteniyle geri gitmez', async () => {
  saatiSabitle(); const m = new Magaza(':memory:');
  vi.stubGlobal('fetch', vi.fn(async () => new Response(bulten())));
  try {
    await dovizCek(m); const onceki = m.kurlar();
    vi.mocked(fetch).mockResolvedValue(new Response(bulten('05.10.2026')));
    expect((await dovizCek(m)).hata).toContain('önceki bir bülten');
    expect(m.kurlar()).toEqual(onceki);
  } finally { m.kapat(); }
});
it('altın kaynağı başarısızken TCMB dövizini yine günceller', async () => {
  saatiSabitle(); const m = new Magaza(':memory:');
  const a = m.ayarlar(); a.kurKaynagi.tur = 'csv'; a.kurKaynagi.url = 'https://example.com/kurlar.csv'; m.ayarlarKaydet(a);
  vi.stubGlobal('fetch', vi.fn(async (url: string) => url === TCMB_URL ? new Response(bulten()) : new Response('Yok', { status: 503 })));
  try {
    const r = await otomatikKurlariCek(m);
    expect(r.kaynak.hata).toContain('503'); expect(r.dovizKaynak.hata).toBeNull();
    expect(m.kurlar().EUR?.satis).toBe('55.2847');
  } finally { m.kapat(); }
});
it('eşzamanlı TCMB istekleri tek okumayı paylaşır ve kapanış sonrası veritabanına dokunmaz', async () => {
  saatiSabitle(); const m = new Magaza(':memory:');
  let bitir!: (r: Response) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(r => { bitir = r; })));
  let etkin = true;
  const a = dovizCek(m, () => etkin), b = dovizCek(m);
  expect(a).toBe(b); expect(fetch).toHaveBeenCalledTimes(1);
  etkin = false; m.kapat(); bitir(new Response(bulten()));
  expect((await a).hata).toBeNull();
});
it('TCMB seçiliyken CSV döviz satırları resmi döviz fiyatını ezmez', async () => {
  saatiSabitle(); const m = new Magaza(':memory:');
  const a = m.ayarlar(); a.kurKaynagi.tur = 'csv'; a.kurKaynagi.url = 'https://example.com/kurlar.csv'; m.ayarlarKaydet(a);
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(url === TCMB_URL ? bulten() : 'Kalem,Alış,Satış\nHas,6000,6100\nUSD,1,2\nEUR,3,4')));
  try {
    await otomatikKurlariCek(m);
    expect(m.kurlar().USD?.satis).toBe('49.1802'); expect(m.kurlar().HAS?.satis).toBe('6100.00');
  } finally { m.kapat(); }
});

it('TCMB bültenini altın aralığından bağımsız her dakika kontrol eder, yeni bülteni alır ve durunca okumayı keser', async () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-10-07T16:00:00Z'));
  const m = new Magaza(':memory:');
  const a = m.ayarlar(); a.kurKaynagi.yenilemeDakika = 30; m.ayarlarKaydet(a);
  vi.stubGlobal('fetch', vi.fn(async () => new Response(bulten())));
  const durdur = kurZamanlayici(m);
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(m.kurlar().EUR?.satis).toBe('55.2847');
    vi.mocked(fetch).mockImplementation(async () => new Response(bulten('07.10.2026', '55.3800')));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(m.kurlar().EUR?.satis).toBe('55.3800');
    expect(m.kurlar().EUR?.zaman).toBe('2026-10-07T12:30:00.000Z');
    expect(m.kurOncekiFiyatlar().EUR?.satis).toBe('55.2847');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(m.kurGecmisi('EUR')).toHaveLength(2);
    expect(m.kurOncekiFiyatlar().EUR?.satis).toBe('55.2847');
    durdur(); m.kapat();
    await vi.advanceTimersByTimeAsync(30 * 60_000);
    expect(fetch).toHaveBeenCalledTimes(3);
  } finally { durdur(); if (m.db.isOpen) m.kapat(); }
});

it('kaynak kapalıyken dakikalık döviz kontrolü elle girilmiş fiyatı değiştirmez', async () => {
  saatiSabitle(); const m = new Magaza(':memory:');
  const a = m.ayarlar(); a.kurKaynagi.doviz = 'elle'; m.ayarlarKaydet(a);
  m.kurKaydet([{ kod: 'USD', alis: '49', satis: '50' }], 'Elle giriş');
  vi.stubGlobal('fetch', vi.fn());
  const durdur = kurZamanlayici(m);
  try {
    await vi.advanceTimersByTimeAsync(3 * 60_000);
    expect(fetch).not.toHaveBeenCalled();
    expect(m.kurlar().USD?.satis).toBe('50.0000');
  } finally { durdur(); m.kapat(); }
});
