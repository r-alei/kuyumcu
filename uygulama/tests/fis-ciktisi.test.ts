// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FisCiktisi, SatisFisDetayi } from '../src/web/FisCiktisi';
import { fisYazdir } from '../src/web/fisYazdir';
import { Magaza } from '../src/server/magaza';
import type { Fis } from '../src/shared/tipler';

let m: Magaza, host: HTMLDivElement, root: Root, fis: Fis;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  m = new Magaza(':memory:');
  const u = m.urunEkle({ ad: 'Yüzük', grupId: null, ayar: '22', gram: '1', yontem: 'sabit', deger: '1000' }).urun;
  fis = m.satis({ cariId: null, hizliCari: { ad: '<script>alert(1)</script>', telefon: '555' }, kalemler: [{ urunId: u.id }], hurdalar: [],
    odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '100' }, { yontem: 'banka', birim: 'TRY', miktar: '300' }], kalanBirimi: 'TRY', aciklama: 'Kalanı cuma günü ödeyecek.' });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); document.querySelectorAll('iframe').forEach(f => f.remove()); m.kapat(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

it('özgün karma ödeme, kalan, kişi ve notu fiş önizlemesinde gösterir; kapatmayı ve odağı yönetir', async () => {
  const kapat = vi.fn(); const dugme = document.createElement('button'); host.append(dugme); dugme.focus();
  await act(async () => root.render(createElement(FisCiktisi, { fis, onKapat: kapat })));
  const dialog = document.querySelector('dialog')!;
  expect(dialog.open).toBe(true); expect(document.body.style.overflow).toBe('hidden');
  const kagit = document.querySelector('.fis-kagit')!;
  expect(kagit.textContent).toContain('Nakit'); expect(kagit.textContent).toContain('Havale / EFT');
  expect(kagit.textContent).toContain('400,00'); expect(kagit.textContent).toContain('600,00');
  expect(kagit.textContent).toContain('Kalan borç · satış anı'); expect(kagit.textContent).toContain('Kalanı cuma günü');
  expect(kagit.textContent).toContain('<script>alert(1)</script>'); expect(kagit.querySelector('script')).toBeNull();
  expect(kagit.textContent).toContain('fatura veya mali yazar kasa fişi yerine geçmez');
  await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Fiş önizlemesini kapat"]')!.click());
  expect(kapat).toHaveBeenCalledOnce();
  await act(async () => root.unmount()); root = createRoot(host);
  expect(document.body.style.overflow).toBe('');
});

it('baskıya yalnız fiş kopyasını gönderir; kullanıcı metni çalıştırılabilir HTML oluşturmaz', () => {
  vi.useFakeTimers();
  const icerik = document.createElement('article'); icerik.className = 'fis-kagit';
  const p = document.createElement('p'); p.textContent = '<img src=x onerror=alert(1)>'; icerik.append(p);
  const ekle = document.body.append.bind(document.body);
  const yazdir = vi.fn(); let cerceve: HTMLIFrameElement | undefined;
  const zamanla = vi.spyOn(window, 'setTimeout'), iptal = vi.spyOn(window, 'clearTimeout');
  vi.spyOn(document.body, 'append').mockImplementation((...nesneler) => {
    ekle(...nesneler); cerceve = nesneler[0] as HTMLIFrameElement;
    Object.defineProperty(cerceve.contentWindow!, 'print', { value: yazdir, configurable: true });
  });
  fisYazdir(icerik, 'İşlem fişi #1');
  expect(yazdir).toHaveBeenCalledOnce();
  expect(cerceve!.contentDocument!.title).toBe('İşlem fişi #1');
  expect(cerceve!.contentDocument!.querySelector('img')).toBeNull();
  expect(cerceve!.contentDocument!.body.textContent).toBe('<img src=x onerror=alert(1)>');
  expect(cerceve!.contentDocument!.querySelectorAll('article')).toHaveLength(1);
  cerceve!.contentWindow!.dispatchEvent(new Event('afterprint')); expect(cerceve!.isConnected).toBe(false);
  const baskiZamanlayicisi = zamanla.mock.calls.findIndex(c => c[1] === 60_000);
  expect(baskiZamanlayicisi).toBeGreaterThanOrEqual(0);
  expect(iptal).toHaveBeenCalledWith(zamanla.mock.results[baskiZamanlayicisi].value);
  vi.restoreAllMocks();
});

it.each(['TRY', 'HAS'] as const)('fazla ödenen cari satışında %s müşteri alacağını pozitif tutarla etiketler', async birim => {
  m.ters(fis.id, 'Fazla ödeme senaryosu');
  m.kurKaydet([{ kod: 'HAS', alis: '3900', satis: '4000' }], 'Test');
  const satir = (fis.ozet.satirlar as { urunId: string }[])[0];
  fis = m.satis({ cariId: fis.cariId, kalemler: [{ urunId: satir.urunId }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '1200' }], kalanBirimi: birim, beklenenHasSatis: '4000' });
  await act(async () => root.render(createElement(FisCiktisi, { fis, onKapat: vi.fn() })));
  const kagit = document.querySelector('.fis-kagit')!;
  expect(kagit.textContent).toContain('Müşteri alacağı · satış anı');
  expect(kagit.textContent).not.toContain('Kalan borç');
  expect(kagit.textContent).toContain(birim === 'TRY' ? '200,00' : '0,050');
  expect(kagit.textContent).not.toContain(birim === 'TRY' ? '-200' : '-0,050');
  await act(async () => root.render(createElement(SatisFisDetayi, { fis })));
  expect(host.textContent).toContain('Müşteri alacağı · satış anı'); expect(host.textContent).not.toContain('Kalan borç');
});

it('baskı hatasında iframe ve zamanlayıcı bırakmaz', () => {
  vi.useFakeTimers();
  const icerik = document.createElement('article'); const ekle = document.body.append.bind(document.body);
  const zamanla = vi.spyOn(window, 'setTimeout'), iptal = vi.spyOn(window, 'clearTimeout');
  vi.spyOn(document.body, 'append').mockImplementation((...nesneler) => {
    ekle(...nesneler); const cerceve = nesneler[0] as HTMLIFrameElement;
    Object.defineProperty(cerceve.contentWindow!, 'print', { value: () => { throw new Error('Yazıcı penceresi kapalı'); }, configurable: true });
  });
  expect(() => fisYazdir(icerik, 'Fiş')).toThrow('Yazıcı penceresi kapalı');
  expect(document.querySelector('iframe')).toBeNull();
  const baskiZamanlayicisi = zamanla.mock.calls.findIndex(c => c[1] === 60_000);
  expect(baskiZamanlayicisi).toBeGreaterThanOrEqual(0);
  expect(iptal).toHaveBeenCalledWith(zamanla.mock.results[baskiZamanlayicisi].value);
});

it('bağlı değişim fişinde gerçek yeni ödemeyi iade karşılığından ayırır; kaydedilmiş hareketleri korur', async () => {
  m.ters(fis.id, 'Değişim senaryosu');
  const eski = (fis.ozet.satirlar as { urunId: string }[])[0];
  m.urunGuncelle(eski.urunId, { deger: '100' });
  const asil = m.satis({ cariId: fis.cariId, kalemler: [{ urunId: eski.urunId }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '100' }], kalanBirimi: 'TRY' });
  const yeni = m.urunEkle({ ad: 'Yeni yüzük', grupId: null, ayar: '22', gram: '1', yontem: 'sabit', deger: '150' }).urun;
  const degisim = m.degisim({ iade: { satisFisId: asil.id, kalemler: [{ urunId: eski.urunId, miktar: '1' }], aciklama: 'Değişim' },
    satis: { cariId: fis.cariId, kalemler: [{ urunId: yeni.id }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '50' }], kalanBirimi: 'TRY' } });
  fis = degisim.satis;
  expect((fis.ozet.odemeler as unknown[])).toHaveLength(2); expect(fis.ozet.odenen).toBe('150.00');
  await act(async () => root.render(createElement(FisCiktisi, { fis, onKapat: vi.fn() })));
  const kagit = document.querySelector('.fis-kagit')!;
  expect(kagit.querySelectorAll('.fis-odeme-satiri')).toHaveLength(2);
  expect(kagit.querySelectorAll('.fis-odeme-satiri')[0].textContent).toContain('50,00');
  expect(kagit.querySelectorAll('.fis-odeme-satiri')[0].textContent).not.toContain('100,00');
  expect([...kagit.querySelectorAll('.fis-odeme-satiri')].map(s => s.textContent)).toEqual(expect.arrayContaining([
    expect.stringContaining('Nakit'), expect.stringContaining('Değişimde kullanılan iade karşılığı'),
  ]));
  const toplamlar = [...kagit.querySelectorAll('.fis-toplam-satiri')];
  expect(toplamlar[0].textContent).toContain('150,00'); expect(toplamlar[1].textContent).toContain('50,00');
  expect(kagit.querySelectorAll('.fis-odeme-satiri')[1].textContent).toContain('100,00');
  await act(async () => root.render(createElement(SatisFisDetayi, { fis })));
  expect(host.querySelector('.fis-ozet-kartlari > div:nth-child(2)')?.textContent).toContain('50,00');
  expect(host.textContent).toContain('Değişimde kullanılan iade karşılığı');
  expect(m.fis(fis.id).ozet.odenen).toBe('150.00'); expect(m.bakiyeler().KASA).toEqual({ TRY: '150.00' });
});
