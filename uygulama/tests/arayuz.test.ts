// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { App } from '../src/web/App';
import { VARSAYILAN_AYARLAR } from '../src/shared/tipler';
import { Etiketler } from '../src/web/Etiket';
import { KimlikKapisi } from '../src/web/KimlikKapisi';
import type { UrunDurumlu } from '../src/shared/tipler';
import { HataSiniri } from '../src/web/HataSiniri';
import { TCMB_KAYNAK, TRUNCGIL_KAYNAK } from '../src/shared/kur';
import { KurSeridi } from '../src/web/KurSeridi';
import { DurumBaglam } from '../src/web/ortak';
import type { Durum } from '../src/web/api';

let root: Root;
let host: HTMLDivElement;
const urun: UrunDurumlu = { id: 'u1', tur: 'tekil', ad: 'Burgu bilezik', barkod: 'KY000001', gram: '12', ayar: '22', milyem: 916, grupId: 'bilezik', yontem: null, deger: null, birim: null, miktar: '1', olusturma: '' };
const hesaplar = [{ id: 'KASA', ad: 'Mağaza kasası', tur: 'kasa', aktif: true, birimler: ['TRY', 'USD'] }];
const durum = { ayarlar: VARSAYILAN_AYARLAR, kurlar: {}, kaynak: { sonDeneme: null, sonBasari: null, guncellenen: [], hata: null, satirlar: [] }, sunucuZamani: new Date().toISOString() };

it('canlı akış fiyatı beklemeden gösterir; gecikmiş HTTP yanıtı yeni kuru geri alamaz',async()=>{
  let akis:any;
  class SahteAkis {onmessage:any;close=vi.fn();constructor(public url:string){akis=this;}}
  vi.stubGlobal('EventSource',SahteAkis);
  const zaman=new Date().toISOString();
  const eski={...durum,sunucuZamani:zaman,kurlar:{HAS:{kod:'HAS',alis:'6600',satis:'6700',zaman,kaynak:'Test canlı'}}};
  vi.mocked(fetch).mockImplementation(async (url:any)=>new Response(JSON.stringify(url==='/api/oturum'?{gerekli:false,kullanici:null}:url==='/api/durum'?eski:[])));
  await git('kurlar');await ac();expect(akis.url).toBe('/api/kurlar');
  const yeni={...eski,sunucuZamani:new Date(Date.parse(zaman)+1000).toISOString(),kurlar:{HAS:{...eski.kurlar.HAS,satis:'6800'}}};
  await act(async()=>akis.onmessage({data:JSON.stringify(yeni)}));
  expect(host.querySelector('.kur-satis')?.textContent).toBe('6.800,00');
  await act(async()=>akis.onmessage({data:JSON.stringify(eski)}));expect(host.querySelector('.kur-satis')?.textContent).toBe('6.800,00');
  await act(async()=>{[...host.querySelectorAll('button')].find(b=>b.textContent==='Kurları yenile')!.click();});
  expect(host.querySelector('.kur-satis')?.textContent).toBe('6.800,00');
  await act(async()=>root.unmount());expect(akis.close).toHaveBeenCalledTimes(1);
});

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('crypto', webcrypto);
  window.location.hash = '#/urunler';
  host = document.createElement('div'); document.body.append(host);
  root = createRoot(host);
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(
    url === '/api/oturum' ? { gerekli: false, kurulum: false, kullanici: null } :
    url === '/api/durum' ? durum : url === '/api/urunler' ? [urun] : url.startsWith('/api/gunsonu?') ? { tarih: new URL(url, 'http://test').searchParams.get('tarih'), tarihSonuKasa: {}, tarihSonuBanka: {}, satisToplam: '0.00', fisAdedi: 0 } : []
  ), { status: 200 })));
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); sessionStorage.clear(); });

async function hazir() { await vi.waitFor(async () => { await act(async () => {}); expect(host.querySelector('.sayfa h1, .bingol-tek-tablo table')).not.toBeNull(); expect(host.querySelector('.sayfa-yukleniyor')).toBeNull(); }); }
async function ac() { await act(async () => { root.render(createElement(App)); }); if (host.querySelector(".sayfa")) await hazir(); }
async function git(yol: string) { await act(async () => { window.location.hash = '#/' + yol; window.dispatchEvent(new Event('hashchange')); }); if (host.querySelector('.sayfa')) await hazir(); }
async function yaz(input: HTMLInputElement, deger: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, deger);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

it('kur bandı açılışta kayıtlı USD/EUR farkını gösterir; tekrar okumada ve yeniden açılışta renk yönünü korur', async () => {
  const usd = { kod: 'USD' as const, alis: '49.1000', satis: '49.1802', zaman: '2026-10-07T12:30:00.000Z', kaynak: TCMB_KAYNAK };
  const eur = { ...usd, kod: 'EUR' as const, alis: '54.9000', satis: '55.0000' };
  let d: Durum = { ...durum, sunucuZamani: '2026-10-07T16:00:00.000Z', kurlar: { USD: usd, EUR: eur }, kurOncekiFiyatlar: { USD: { ...usd, satis: '49.1801', zaman: '2026-10-06T12:30:00.000Z' }, EUR: { ...eur, satis: '55.5000', zaman: '2026-10-06T12:30:00.000Z' } } };
  const render = async (key = 'ilk') => act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum: d, yenile: async () => {} }, children: createElement(KurSeridi, { baglanti: true, key }) })));
  const dolar = () => [...host.querySelectorAll('.serit-kur')].find(e => e.querySelector('.kur-ad')?.textContent === 'DOLAR')!;
  const euro = () => [...host.querySelectorAll('.serit-kur')].find(e => e.querySelector('.kur-ad')?.textContent === 'EURO')!;
  await render();
  expect(dolar().classList.contains('degisim-artis')).toBe(true);
  expect(dolar().textContent).toContain('+0,0001 ₺');
  expect(dolar().textContent).toContain('TCMB ·');
  expect(euro().classList.contains('degisim-azalis')).toBe(true);
  expect(euro().textContent).toContain('-0,5000 ₺');
  expect(host.querySelector('.kur-yanip')).toBeNull();
  d = { ...d, sunucuZamani: '2026-10-07T16:01:00.000Z' };
  await render(); await render('yeniden');
  expect(dolar().classList.contains('degisim-artis')).toBe(true);
  expect(euro().classList.contains('degisim-azalis')).toBe(true);
  d = { ...d, kurlar: { ...d.kurlar, USD: { ...usd, satis: '49.1700', zaman: '2026-10-07T12:31:00.000Z' } }, kurOncekiFiyatlar: { ...d.kurOncekiFiyatlar, USD: usd } };
  await render();
  expect(dolar().classList.contains('degisim-azalis')).toBe(true);
  expect(dolar().textContent).toContain('-0,0102 ₺');
});

it('kur bandı karşılaştırma kaydı olmayan veya farklı kaynaklı fiyat için yön uydurmaz', async () => {
  const usd = { kod: 'USD' as const, alis: '49', satis: '50', zaman: new Date().toISOString(), kaynak: TCMB_KAYNAK };
  const d: Durum = { ...durum, kurlar: { USD: usd }, kurOncekiFiyatlar: { USD: { ...usd, kaynak: 'CSV', satis: '40' } } };
  await act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum: d, yenile: async () => {} }, children: createElement(KurSeridi, { baglanti: true }) })));
  expect(host.querySelector('.serit-kur.degisim-artis')).toBeNull();
  expect(host.querySelector('.serit-kur.degisim-azalis')).toBeNull();
  expect(host.textContent).toContain('Önceki farklı fiyat yok');
});

it('periyodik ekran yenilemesi yeni dolar ve euro kaydını on saniyede kur bandına yansıtır', async () => {
  vi.useFakeTimers();
  const usd = { kod: 'USD', alis: '49', satis: '50', zaman: new Date().toISOString(), kaynak: TCMB_KAYNAK };
  const eur = { ...usd, kod: 'EUR', alis: '54', satis: '55' };
  let d = { ...durum, kurlar: { USD: usd, EUR: eur }, kurOncekiFiyatlar: { USD: { ...usd, satis: '49' }, EUR: { ...eur, satis: '56' } } };
  vi.mocked(fetch).mockImplementation(async (url: any) => new Response(JSON.stringify(url === '/api/oturum' ? { gerekli: false, kullanici: null } : url === '/api/durum' ? d : [])));
  try {
    await ac();
    expect(host.querySelector('.piyasa-fiyatlar')?.textContent).toContain('50,0000 ₺');
    d = { ...d, kurlar: { USD: { ...usd, satis: '50.1' }, EUR: { ...eur, satis: '54.9' } }, kurOncekiFiyatlar: { USD: usd, EUR: eur } };
    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    expect(host.querySelector('.piyasa-fiyatlar')?.textContent).toContain('50,1000 ₺');
    expect(host.querySelector('.piyasa-fiyatlar')?.textContent).toContain('54,9000 ₺');
    expect(host.querySelectorAll('.serit-kur.degisim-artis')).toHaveLength(1);
    expect(host.querySelectorAll('.serit-kur.degisim-azalis')).toHaveLength(1);
  } finally { vi.useRealTimers(); }
});

it('kurları kutusuz tabloda dört hane, gerçek geçmiş ve döviz filtresiyle gösterir', async () => {
  const usd = { kod: 'USD', alis: '49.0918', satis: '49.1802', zaman: '2026-10-06T12:30:00.000Z', kaynak: TCMB_KAYNAK };
  const d = { ...durum, kurlar: { USD: usd, EUR: { ...usd, kod: 'EUR', alis: '55.1853', satis: '55.2847' } } };
  vi.mocked(fetch).mockImplementation(async (url: any) => new Response(JSON.stringify(
    url === '/api/oturum' ? { gerekli: false, kullanici: null } : url === '/api/durum' ? d : url === '/api/kurlar/gecmis/USD' ? [usd, { ...usd, satis: '49.0000', zaman: '2026-10-05T12:30:00.000Z' }] : []
  )));
  await git('kurlar'); await ac();
  expect(host.querySelector('.kur-piyasa-tablosu input')).toBeNull();
  expect(host.textContent).toContain('49,0918'); expect(host.textContent).toContain('55,2847');
  expect(host.querySelector('.kur-grafik[aria-label="ABD doları: kayıtlı 2 satış kuru"]')).not.toBeNull();
  await act(async () => { ([...host.querySelectorAll('[role="tablist"][aria-label="Kur türü"] [role="tab"]')].find(b => b.textContent === 'Döviz') as HTMLButtonElement).click(); });
  expect(host.querySelectorAll('.kur-piyasa-tablosu tbody tr')).toHaveLength(2);
  await act(async () => { ([...host.querySelectorAll('button')].find(b => b.textContent === 'Kurları düzenle') as HTMLButtonElement).click(); });
  expect(host.querySelector('input[aria-label="ABD doları alış fiyatı"]')).toBeNull();
});

it('piyasa dövizini kaynak zamanıyla gösterir, otomatik fiyatı elle düzenletmez ve kaynak hatasını görünür tutar', async () => {
  const usd = { kod: 'USD', alis: '49.1713', satis: '49.2019', zaman: new Date().toISOString(), kaynak: TRUNCGIL_KAYNAK };
  const d = { ...durum, ayarlar: { ...VARSAYILAN_AYARLAR, kurKaynagi: { ...VARSAYILAN_AYARLAR.kurKaynagi, doviz: 'truncgil' } }, kurlar: { USD: usd, EUR: { ...usd, kod: 'EUR', alis: '55.3564', satis: '55.4617' } }, dovizKaynak: { hata: 'Trunçgil: Kaynak okunamadı', sonBasari: usd.zaman } };
  vi.mocked(fetch).mockImplementation(async (url: any) => new Response(JSON.stringify(url === '/api/oturum' ? { gerekli: false, kullanici: null } : url === '/api/durum' ? d : [])));
  await git('kurlar'); await ac();
  expect(host.textContent).toContain('49,2019');
  expect(host.querySelector('.piyasa-meta')?.textContent).toContain('Trunçgil');
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('Trunçgil: Kaynak okunamadı');
  await act(async () => { ([...host.querySelectorAll('button')].find(b => b.textContent === 'Kurları düzenle')! as HTMLButtonElement).click(); });
  expect(host.querySelector('input[aria-label="ABD doları alış fiyatı"]')).toBeNull();
  expect(host.querySelector('input[aria-label="Euro satış fiyatı"]')).toBeNull();
});

it('kur kaydı yalnız değiştirilen altın satırını gönderir; TCMB ve diğer satırların tarihini yenilemez', async () => {
  const gonderilen: any[] = [];
  const d = { ...durum, kurlar: { HAS: { kod: 'HAS', alis: '6000.00', satis: '6100.00', zaman: new Date().toISOString(), kaynak: 'Elle giriş' } } };
  vi.mocked(fetch).mockImplementation(async (url: any, secenek?: any) => {
    if (url === '/api/kurlar' && secenek?.method === 'PUT') gonderilen.push(JSON.parse(secenek.body));
    return new Response(JSON.stringify(url === '/api/oturum' ? { gerekli: false, kullanici: null } : url === '/api/durum' ? d : []));
  });
  await git('kurlar'); await ac();
  await act(async () => { ([...host.querySelectorAll('button')].find(b => b.textContent === 'Kurları düzenle') as HTMLButtonElement).click(); });
  await yaz(host.querySelector('input[aria-label="Has altın satış fiyatı"]')!, '6.200,00');
  await act(async () => { ([...host.querySelectorAll('button')].find(b => b.textContent === 'Değişiklikleri kaydet') as HTMLButtonElement).click(); });
  expect(gonderilen).toEqual([{ kurlar: [{ kod: 'HAS', alis: '6.000,00', satis: '6.200,00' }] }]);
});

it('ilk açılışta ürün listesini, ürün kaydını ve ayrı muhasebe görünümünü açar', async () => {
  await ac();
  expect(host.querySelector('h1')?.textContent).toBe('Ürün listesi');
  expect(host.textContent).toContain('Burgu bilezik');
  await git('urunekle');
  expect(host.querySelector('h1')?.textContent).toBe('Ürün ekle');
  expect(host.querySelector('input[placeholder="Otomatik"]')).not.toBeNull();
  await git('muhasebe');
  expect(host.querySelector('h1')?.textContent).toBe('Muhasebe');
  expect(host.querySelector('nav.yan a[href="#/giderler"]')).not.toBeNull();
  expect(host.querySelector('nav.yan a[href="#/urunekle"]')).toBeNull();
});

it('adres boşken Tezgâh açılır; dar ekran menü düğmesi çekmeceyi açar, menü seçimi kapatır', async () => {
  window.location.hash = '';
  await ac();
  expect(host.querySelector('h1')?.textContent).toBe('Tezgâh');
  expect(host.querySelector('.ust-sayfa')?.textContent).toBe('Tezgâh');
  const dugme = host.querySelector<HTMLButtonElement>('.menu-dugmesi')!;
  expect(dugme.getAttribute('aria-expanded')).toBe('false');
  await act(async () => dugme.click());
  expect(host.querySelector('.duzen')?.classList.contains('menu-acik')).toBe(true);
  expect(dugme.getAttribute('aria-expanded')).toBe('true');
  expect([...host.querySelectorAll('nav.yan button')].some(b => b.textContent === 'Oturumu kapat') || host.querySelector('nav.yan .yan-alt')).toBeTruthy();
  await git('urunler');
  expect(host.querySelector('.duzen')?.classList.contains('menu-acik')).toBe(false);
  expect(host.querySelector('.ust-sayfa')?.textContent).toBe('Ürün listesi');
});

it('listede seçilen ürünün barkodunu etiket adımında korur ve önizler', async () => {
  await ac();
  await act(async () => { (host.querySelector('input[aria-label="Burgu bilezik etiketini seç"]') as HTMLInputElement).click(); });
  await git('etiketler');
  expect(host.querySelector('h1')?.textContent).toBe('Barkod ve etiket');
  expect(host.querySelector('.etiket-onizleme .etiket-kod')?.textContent).toBe('KY000001');
  expect(host.querySelector('.etiket-barkod rect')).not.toBeNull();
  await git('urunler');
  expect((host.querySelector('input[aria-label="Burgu bilezik etiketini seç"]') as HTMLInputElement).checked).toBe(true);
});

it('tekil ve parti sekmelerinde sütun yerlerini korur; partiye geçince etiket seçimi kaybolmaz', async () => {
  const parti = { ...urun, id: 'p1', tur: 'gram', ad: 'Hurda partisi', barkod: 'PARTI-001', miktar: '25.123', grupId: null };
  vi.mocked(fetch).mockImplementation(async (url: any) => new Response(JSON.stringify(
    url === '/api/oturum' ? { gerekli: false, kullanici: null } : url === '/api/durum' ? durum : url === '/api/urunler' ? [urun, parti] : []
  )));
  await ac();
  await act(async () => { (host.querySelector('input[aria-label="Burgu bilezik etiketini seç"]') as HTMLInputElement).click(); });
  const sutunlar = () => [...host.querySelectorAll('.urun-listesi col')].map(c => c.className);
  const ilk = sutunlar();
  const tikla = async (metin: string) => act(async () => { ([...host.querySelectorAll('.sekmeler button')].find(b => b.textContent === metin) as HTMLButtonElement).click(); });
  await tikla('Ziynet ve hurda/has partileri');
  expect(sutunlar()).toEqual(ilk);
  expect(host.querySelector('.urun-listesi tbody tr')?.children).toHaveLength(5);
  expect(host.querySelector('.urun-listesi tbody input[type="checkbox"]')).toBeNull();
  expect(host.querySelector('.urun-listesi tbody')?.textContent).toContain('25,123 g');
  await tikla('Tekil ürünler');
  expect(sutunlar()).toEqual(ilk);
  expect((host.querySelector('input[aria-label="Burgu bilezik etiketini seç"]') as HTMLInputElement).checked).toBe(true);
  await git('etiketler');
  expect(host.querySelector('.etiket-onizleme .etiket-kod')?.textContent).toBe('KY000001');
});

it('sunucuya bağlanamazsa boş sayfa yerine bağlantı hatası ve yeniden deneme gösterir', async () => {
  vi.mocked(fetch).mockRejectedValue(new Error('Bağlantı kurulamadı'));
  await ac();
  expect(host.textContent).toContain('Bağlantı kurulamadı');
  expect(host.textContent).toContain('Tekrar dene');
});

it('tekil parçayı tekrar okutunca fiyatını yeniler, miktarı bir tutar ve satışı yeni fiyatla gönderir', async () => {
  const gonderilen: any[] = []; let fiyat = '100.00';
  vi.mocked(fetch).mockImplementation(async (url: any, secenek?: any) => {
    if (url === '/api/barkod/KY000001') return new Response(JSON.stringify({ urun, fiyat: { tutar: fiyat, has: '0.916', yontem: 'sabit', aciklama: 'Sabit fiyat', kullanilanKurlar: [] }, fiyatHata: null }));
    if (url === '/api/fis/satis') { gonderilen.push(JSON.parse(secenek.body)); return new Response(JSON.stringify({ hata: 'Testte kayıt yapılmadı' }), { status: 400 }); }
    return new Response(JSON.stringify(url === '/api/oturum' ? { gerekli: false, kurulum: false, kullanici: null } : url === '/api/durum' ? durum : url === '/api/para-hesaplari' ? hesaplar : []));
  });
  await git('tezgah'); await ac();
  const okut = async () => {
    await yaz(document.body.querySelector('input[aria-label="Barkod"]')!, 'KY000001');
    await act(async () => { document.body.querySelector('form.barkod-formu')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  };
  await okut(); fiyat = '200.00'; await okut();
  expect(document.body.querySelectorAll('.satis-urun-satiri')).toHaveLength(1);
  expect(document.body.querySelector('.satis-urun-satiri .tutar')?.textContent).toContain('200,00');
  await act(async () => { ([...document.body.querySelectorAll('button')].find(b => b.textContent === 'Ödemeye geç')! as HTMLButtonElement).click(); });
  await act(async () => { ([...document.body.querySelectorAll('button')].find(b => b.textContent === 'Nakit')! as HTMLButtonElement).click(); });
  await act(async () => { ([...document.body.querySelectorAll('button')].find(b => b.textContent?.includes('Satışı tamamla'))! as HTMLButtonElement).click(); });
  expect(gonderilen).toHaveLength(1);
  expect(gonderilen[0].kalemler).toEqual([{ urunId: 'u1', miktar: '1', beklenenTutar: '200.00' }]);
});

it('etiket ürün gramının üç ondalığını korur', async () => {
  await act(async () => root.render(createElement(Etiketler, { urunler: [{ ...urun, gram: '12.345' }], genislikMm: 50, yukseklikMm: 10, dukkan: 'Test' })));
  expect(host.querySelector('.etiket-sag')?.textContent).toContain('12,345 g');
});

it('giriş ekranı ilk kurulumda dahi açık hesap oluşturma göstermez ve giriş hatası periyodik kontrolde silinmez', async () => {
  vi.useFakeTimers();
  vi.mocked(fetch).mockImplementation(async (url: string | URL | Request) => new Response(JSON.stringify(String(url) === '/api/oturum/giris' ? { hata: 'Giriş adı veya parola yanlış.' } : { gerekli: true, kurulum: true, kullanici: null }), { status: String(url) === '/api/oturum/giris' ? 400 : 200 }));
  try {
    await act(async () => root.render(createElement(KimlikKapisi, { children: () => createElement('p', null, 'Giriş başarılı') })));
    expect(host.textContent).toContain('Kullanıcı girişi');
    expect(host.textContent).toContain('Kullanıcı adı');
    expect(host.textContent).toContain('Şifre');
    expect(host.textContent).not.toContain('Yönetici hesabını oluştur');
    expect(host.textContent).not.toContain('Mağazanızı hazırlayalım');
    const sifreGirdisi = host.querySelector('input[autocomplete="current-password"]') as HTMLInputElement;
    expect(sifreGirdisi.type).toBe('password');
    await act(async () => { (host.querySelector('button[aria-label="Şifreyi göster"]') as HTMLButtonElement).click(); });
    expect(sifreGirdisi.type).toBe('text');
    await act(async () => { (host.querySelector('button[aria-label="Şifreyi gizle"]') as HTMLButtonElement).click(); });
    expect(sifreGirdisi.type).toBe('password');
    await yaz(host.querySelector('input[autocomplete="username"]')!, 'yonetici');
    await yaz(sifreGirdisi, 'Yanlis-parola-123');
    await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('parola yanlış');
    await act(async () => vi.advanceTimersByTimeAsync(30_000));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('parola yanlış');
  } finally { vi.useRealTimers(); }
});

it('bileşen çökerse beyaz ekran yerine hata görünümü sunar', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  function Bozuk(): never { throw new Error('Test bileşeni hatası'); }
  try {
    await act(async () => root.render(createElement(HataSiniri, { children: createElement(Bozuk) })));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Ekran yüklenemedi');
    expect(host.querySelector('button')?.textContent).toBe('Sayfayı yeniden yükle');
  } finally { log.mockRestore(); }
});

it.each(['fisler', 'cariler'])('%s veri hatasını kayıt yokmuş gibi göstermez ve yeniden dener', async yol => {
  let istek = 0;
  vi.mocked(fetch).mockImplementation(async (url: any) => {
    if (url.startsWith('/api/' + yol)) { istek++; return new Response(JSON.stringify({ hata: 'Veri servisi kullanılamıyor' }), { status: 500 }); }
    return new Response(JSON.stringify(url === '/api/oturum' ? { gerekli: false, kurulum: false, kullanici: null } : url === '/api/durum' ? durum : []));
  });
  await git(yol); await ac();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('Veri servisi kullanılamıyor');
  expect(host.textContent).not.toContain(yol === 'fisler' ? 'Fiş yok.' : 'Cari yok.');
  await act(async () => { ([...host.querySelectorAll('button')].find(b => b.textContent === 'Tekrar dene')! as HTMLButtonElement).click(); });
  expect(istek).toBe(2);
});

it('tezgâh boş satırları atarken hurda/döviz tutarı ve has dönüşüm kurunu doğru satırlarla gönderir', async () => {
  const simdi = new Date().toISOString(); const gonderilen: any[] = [];
  const canli = { ...durum, kurlar: { HAS: { kod: 'HAS', alis: '3950.00', satis: '4000.00', zaman: simdi, kaynak: 'Test' }, USD: { kod: 'USD', alis: '40.00', satis: '41.00', zaman: simdi, kaynak: 'Test' } } };
  vi.mocked(fetch).mockImplementation(async (url: any, secenek?: any) => {
    if (url === '/api/barkod/KY000001') return new Response(JSON.stringify({ urun, fiyat: { tutar: '10000.00', has: '0.916', yontem: 'sabit', aciklama: 'Sabit fiyat', kullanilanKurlar: [] }, fiyatHata: null }));
    if (url === '/api/fis/satis') { gonderilen.push(JSON.parse(secenek.body)); return new Response(JSON.stringify({ hata: 'Testte kayıt yapılmadı' }), { status: 400 }); }
    return new Response(JSON.stringify(url === '/api/oturum' ? { gerekli: false, kurulum: false, kullanici: null } : url === '/api/durum' ? canli : url === '/api/para-hesaplari' ? hesaplar : url === '/api/cariler' ? [{ id: 'c1', ad: 'Müşteri', tur: 'musteri', telefon: '', bakiye: {} }] : []));
  });
  const tikla = async (metin: string) => act(async () => { ([...document.body.querySelectorAll('button')].find(b => b.textContent === metin)! as HTMLButtonElement).click(); });
  const sec = async (input: HTMLSelectElement, value: string) => act(async () => { input.value = value; input.dispatchEvent(new Event('change', { bubbles: true })); });
  await git('tezgah'); await ac();
  await yaz(document.body.querySelector('input[aria-label="Barkod"]')!, 'KY000001');
  await act(async () => { document.body.querySelector('form.barkod-formu')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await tikla('Ödemeye geç');
  await act(async () => { (document.body.querySelector('.satis-hurda summary') as HTMLElement).click(); });
  await tikla('+ Hurda ekle'); await tikla('+ Hurda ekle');
  await yaz(document.body.querySelectorAll<HTMLInputElement>('input[placeholder="Gram"]')[1], '1');
  await yaz(document.body.querySelectorAll<HTMLInputElement>('input[placeholder^="Milyem"]')[1], '1000');
  await tikla('+ Ödeme satırı ekle'); await tikla('+ Ödeme satırı ekle');
  await yaz(document.body.querySelectorAll<HTMLInputElement>('input[placeholder="Miktar"]')[0], '');
  const odeme = document.body.querySelectorAll('.odeme-bolumu .satis-odeme-karti')[1];
  await sec(odeme.querySelectorAll('select')[0], 'nakit');
  await sec(odeme.querySelectorAll('select')[1], 'USD');
  await yaz(odeme.querySelector('input[placeholder="Miktar"]')!, '100');
  await act(async () => { (document.body.querySelector('.satis-musteri summary') as HTMLElement).click(); });
  const cari = [...document.body.querySelectorAll<HTMLSelectElement>('.odeme-bolumu select')].find(s => [...s.options].some(o => o.value === 'c1'))!;
  await sec(cari, 'c1');
  await act(async () => { (document.body.querySelectorAll('input[type="radio"]')[1] as HTMLInputElement).click(); });
  await act(async () => { ([...document.body.querySelectorAll('button')].find(b => b.textContent?.includes('Satışı tamamla'))! as HTMLButtonElement).click(); });
  expect(gonderilen).toHaveLength(1);
  expect(gonderilen[0].hurdalar).toEqual([{ ayar: '22', gram: '1', milyem: '1000', beklenenTutar: '3950.00' }]);
  expect(gonderilen[0].odemeler).toEqual([{ yontem: 'nakit', birim: 'USD', miktar: '100', beklenenTutar: '4000.00' }]);
  expect(gonderilen[0].beklenenHasSatis).toBe('4000.00'); expect(gonderilen[0].kalanBirimi).toBe('HAS');
});

it('Bingöl şeridi ve tam liste 100 ms arayla gelen olayları HTTP yenilemesi beklemeden gösterir',async()=>{
  let akis:any;
  class SahteAkis { onmessage:any; close=vi.fn(); constructor(){akis=this;} }
  vi.stubGlobal('EventSource',SahteAkis);
  const zaman=new Date().toISOString();
  const gram={id:'gram',ad:'24 Ayar Gram Altın',kod:'GRAMALTIN',alis:'6500',satis:'6600',hane:0,para:'TRY',grup:'Sarrafiye',zaman};
  const eski={...durum,sunucuZamani:zaman,ayarlar:{...durum.ayarlar,kurKaynagi:{...durum.ayarlar.kurKaynagi,tur:'sarrafiye'}},kaynak:{...durum.kaynak,hata:null,baglanti:'bagli',satirlar:[gram]}};
  vi.mocked(fetch).mockImplementation(async(url:any)=>new Response(JSON.stringify(url==='/api/oturum'?{gerekli:false,kullanici:null}:url==='/api/durum'?eski:[])));
  await git('kurlar');await ac();
  const sayi=vi.mocked(fetch).mock.calls.filter(([u])=>u==='/api/durum').length;
  for(const [ms,satis] of [[100,'6605'],[200,'6610']] as const){
    const yeni={...eski,sunucuZamani:new Date(Date.parse(zaman)+ms).toISOString(),kaynak:{...eski.kaynak,satirlar:[{...gram,satis}]}};
    await act(async()=>akis.onmessage({data:JSON.stringify(yeni)}));
    expect(host.querySelector('.bingol-serit-cift > span:last-child strong')!.textContent).toBe(Number(satis).toLocaleString('tr-TR')+' ₺');
    expect(host.querySelector('.bingol-satis')!.textContent).toBe(Number(satis).toLocaleString('tr-TR'));
  }
  expect(vi.mocked(fetch).mock.calls.filter(([u])=>u==='/api/durum')).toHaveLength(sayi);
});
