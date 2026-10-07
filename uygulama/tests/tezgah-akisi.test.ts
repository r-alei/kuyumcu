// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { App } from '../src/web/App';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import type { UrunDurumlu } from '../src/shared/tipler';

let m: Magaza, app: ReturnType<typeof uygulamaKur>, host: HTMLDivElement, root: Root, urun: UrunDurumlu;
let satisIstekleri: Record<string, any>[];

beforeEach(async () => {
  m = new Magaza(':memory:'); app = uygulamaKur(m); satisIstekleri = [];
  m.kurKaydet([{ kod: 'HAS', alis: '3950', satis: '4000' }, { kod: 'USD', alis: '40', satis: '41' }], 'Test');
  urun = m.urunEkle({ ad: 'Deneme yüzük', grupId: 'yuzuk', ayar: '22', gram: '1.234', yontem: 'sabit', deger: '100' }).urun;
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubGlobal('crypto', webcrypto);
  vi.stubGlobal('fetch', vi.fn(async (url: string, secenek?: RequestInit) => {
    if (url === '/api/fis/satis') satisIstekleri.push(JSON.parse(secenek!.body as string));
    const r = await app.inject({ method: (secenek?.method ?? 'GET') as any, url, headers: secenek?.headers as any, payload: secenek?.body as string | undefined });
    return new Response(r.body, { status: r.statusCode });
  }));
  window.location.hash = '#/tezgah';
  await act(async () => root.render(createElement(App)));
  await bekle(() => expect(document.body.querySelector('input[aria-label="Barkod"]')).not.toBeNull());
});
afterEach(async () => {
  await act(async () => root.unmount()); await app.close(); m.kapat(); host.remove(); sessionStorage.clear(); vi.unstubAllGlobals();
});
async function bekle(kontrol: () => void) { await vi.waitFor(async () => { await act(async () => {}); kontrol(); }); }
async function tikla(metin: string) {
  await act(async () => {
    const dugme = [...document.body.querySelectorAll('button')].find(b => b.textContent === metin);
    expect(dugme, metin).toBeDefined(); dugme!.click();
  });
}
async function yaz(secici: string, deger: string) {
  await act(async () => {
    const input = document.body.querySelector<HTMLInputElement>(secici)!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, deger);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function sec(secici: string, deger: string) {
  await act(async () => { const select = document.body.querySelector<HTMLSelectElement>(secici)!; select.value = deger; select.dispatchEvent(new Event('change', { bubbles: true })); });
}
async function okut(kod = urun.barkod) {
  await yaz('input[aria-label="Barkod"]', kod);
  await act(async () => document.body.querySelector('form.barkod-formu')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await bekle(() => expect(document.body.querySelector('.barkod-formu button')?.textContent).toContain('Satışa ekle'));
}
async function kaydedildi() {
  await bekle(() => expect(document.body.querySelector('.satis-sonucu')?.textContent ?? '', JSON.stringify({ istekler: satisIstekleri, metin: document.body.textContent, gecersiz: [...document.body.querySelectorAll('input,select')].filter(e => !(e as HTMLInputElement).validity.valid).map(e => e.outerHTML) })).toContain('kaydedildi'));
  expect(m.urun(urun.id).miktar).toBe('0');
}

async function git(yol:string){await act(async()=>{window.location.hash='#/'+yol;window.dispatchEvent(new Event('hashchange'));});}
async function yenidenAc(){await act(async()=>root.unmount());root=createRoot(host);await act(async()=>root.render(createElement(App)));await bekle(()=>expect(host.querySelector('input[aria-label="Barkod"]')).not.toBeNull());}

it('menü geçişinde ürün ve ödeme taslağını korur; dönüşte kontrol etmeden satış göndermez',async()=>{
  await okut();await tikla('Ödemeye geç');await tikla('Nakit');await yaz('input[placeholder="Miktar"]','120');await tikla('Ürünlere dön');
  await git('kurlar');await git('tezgah');expect(host.querySelectorAll('.satis-urun-satiri')).toHaveLength(1);
  await tikla('Ödemeye geç');expect(document.body.querySelector<HTMLInputElement>('input[placeholder="Miktar"]')?.value).toBe('120');await tikla('Satışı tamamla');expect(satisIstekleri).toHaveLength(0);
  await tikla('Ürünlere dön');await tikla('Taslağı kontrol et');await tikla('Ödemeye geç');await tikla('Satışı tamamla');await kaydedildi();
  expect(satisIstekleri).toHaveLength(1);expect(sessionStorage.getItem('kuyumcu-satis-taslagi-v1:yerel')).toBeNull();
});
it('yenilemede taslağı geri getirir; değişmiş fiyatı kontrol eder, ödeme girişini korur',async()=>{
  await okut();await tikla('Ödemeye geç');await tikla('Nakit');await yenidenAc();m.urunGuncelle(urun.id,{deger:'200'});
  expect(host.querySelectorAll('.satis-urun-satiri')).toHaveLength(1);await tikla('Taslağı kontrol et');
  expect(host.querySelector('.satis-urun-satiri .tutar')?.textContent).toContain('200,00');await tikla('Ödemeye geç');expect(document.body.querySelector<HTMLInputElement>('input[placeholder="Miktar"]')?.value).toBe('100.00');
  await tikla('Satışı tamamla');expect(satisIstekleri).toHaveLength(0);await tikla('Nakit');await tikla('Satışı tamamla');await kaydedildi();
});
it('stok başka işlemde tükenirse geri yüklenen taslağı satmaz ve girişleri silmez',async()=>{
  await okut();await yenidenAc();m.satis({cariId:null,hurdalar:[],kalemler:[{urunId:urun.id}],odemeler:[{yontem:'nakit',birim:'TRY',miktar:'100'}],kalanBirimi:'TRY'});
  await tikla('Taslağı kontrol et');expect(host.textContent).toContain('stok veya fiyat uygun değil');expect(host.querySelectorAll('.satis-urun-satiri')).toHaveLength(1);
  await tikla('Ödemeye geç');await tikla('Nakit');await tikla('Satışı tamamla');expect(satisIstekleri).toHaveLength(0);
});
it('sunucuda kaydedilip yanıtı kaybolan satışı yenileme sonrasında aynı anahtarla sonuçlandırır',async()=>{
  const fetchOnce=fetch;let kaybet=true;const anahtarlar:string[]=[];
  vi.stubGlobal('fetch',vi.fn(async(url:string,options?:RequestInit)=>{
    const r=await fetchOnce(url,options);if(url==='/api/fis/satis'){anahtarlar.push((options!.headers as Record<string,string>)['Idempotency-Key']);if(kaybet){kaybet=false;throw new TypeError('Yanıt alınamadan bağlantı kesildi');}}return r;
  }));
  await okut();await tikla('Ödemeye geç');await tikla('Nakit');await tikla('Satışı tamamla');await bekle(()=>expect(host.textContent).toContain('Önceki satışın sonucu'));
  expect(m.urun(urun.id).miktar).toBe('0');await yenidenAc();await tikla('Önceki satış sonucunu kontrol et');await kaydedildi();
  expect(anahtarlar).toHaveLength(2);expect(anahtarlar[1]).toBe(anahtarlar[0]);expect(m.fisler().filter(f=>f.tur==='satis')).toHaveLength(1);
  expect(sessionStorage.getItem('kuyumcu-satis-taslagi-v1:yerel')).toBeNull();
});

it('boş ekranda ayrıntıları kapalı tutar; nakit/para üstünü kaydeder ve çift tıklamayı tek satışa indirir', async () => {
  expect(document.body.querySelector('dialog')).toBeNull();
  expect((document.body.querySelector('.satis-odemeye-gec') as HTMLButtonElement).disabled).toBe(true);
  await okut();
  expect(satisIstekleri).toHaveLength(0); expect(m.urun(urun.id).miktar).toBe('1');
  expect(document.body.querySelector('.satis-urun-satiri')?.textContent).toContain('1,234 g');
  await tikla('Ödemeye geç');
  expect(document.body.querySelector('dialog')?.open).toBe(true);
  expect(document.body.querySelector('.satis-musteri')?.hasAttribute('open')).toBe(false);
  expect(document.body.querySelector('.satis-hurda')?.hasAttribute('open')).toBe(false);
  await tikla('Nakit');
  expect(document.body.querySelector<HTMLInputElement>('input[placeholder="Miktar"]')?.value).toBe('100.00');
  await yaz('input[placeholder="Miktar"]', '120');
  expect(document.body.querySelector('.satis-kalan')?.textContent).toContain('Para üstü20,00');
  await act(async () => { const b = document.body.querySelector<HTMLButtonElement>('.satis-tamamla')!; b.click(); b.click(); });
  await kaydedildi();
  expect(satisIstekleri).toHaveLength(1);
  expect(document.body.querySelector('.satis-sonucu')?.textContent ?? '', JSON.stringify({ istekler: satisIstekleri, metin: document.body.textContent, gecersiz: [...document.body.querySelectorAll('input,select')].filter(e => !(e as HTMLInputElement).validity.valid).map(e => e.outerHTML) })).toContain('Para üstü 20,00');
  expect(document.body.querySelector('.satis-urun-satiri')).toBeNull();
  expect(document.body.querySelector('input[placeholder="Miktar"]')).toBeNull();
});

it('POS terminali seçilmeden satış göndermez; terminal ve taksit seçildiğinde gerçek POS kaydı oluşturur', async () => {
  const banka = m.paraHesabiEkle({ ad: 'POS bankası', tur: 'banka', birimler: ['TRY'], negatifIzin: false });
  const terminal = m.posTerminalKaydet({ ad: 'Tezgâh POS', bankaId: banka.id, komisyon: '2', blokeGun: 1, aktif: true });
  await okut(); await tikla('Ödemeye geç'); await tikla('Kart');
  await tikla('Satışı tamamla'); expect(satisIstekleri).toHaveLength(0);
  expect(document.body.querySelector<HTMLSelectElement>('[aria-label="POS terminali"]')?.validity.valueMissing).toBe(true);
  await sec('[aria-label="POS terminali"]', terminal.id); await yaz('input[aria-label="Taksit sayısı"]', '3');
  await tikla('Satışı tamamla'); await kaydedildi();
  expect(satisIstekleri[0].odemeler[0]).toMatchObject({ yontem: 'pos', posTerminalId: terminal.id, taksit: 3, miktar: '100.00' });
  expect(m.posTaksitleri()).toHaveLength(3);
});

it('havale ve nakit arasında parçalı tahsilatı doğru tutarlarla tamamlar', async () => {
  await okut(); await tikla('Ödemeye geç'); await tikla('Havale'); await yaz('input[placeholder="Miktar"]', '30'); await tikla('Nakit');
  expect([...document.body.querySelectorAll<HTMLInputElement>('input[placeholder="Miktar"]')].map(i => i.value)).toEqual(['30', '70.00']);
  await tikla('Satışı tamamla'); await kaydedildi();
  expect(satisIstekleri[0].odemeler).toEqual([
    { yontem: 'banka', birim: 'TRY', miktar: '30', beklenenTutar: '30.00' },
    { yontem: 'nakit', birim: 'TRY', miktar: '70.00', beklenenTutar: '70.00' },
  ]);
});

it('işlemi temizlemekten vazgeçince girişleri korur; onaylayınca kayıt yapmadan temizler', async () => {
  await okut(); await tikla('Ödemeye geç'); await tikla('Nakit'); await tikla('Ürünlere dön'); await tikla('İşlemi temizle');
  await tikla('Vazgeç'); expect(document.body.querySelector('.satis-urun-satiri')).not.toBeNull();
  await tikla('Ödemeye geç');
  expect(document.body.querySelector<HTMLInputElement>('input[placeholder="Miktar"]')?.value).toBe('100.00');
  await tikla('Ürünlere dön');
  await tikla('İşlemi temizle'); await tikla('Temizlemeyi onayla');
  expect(document.body.querySelector('.satis-urun-satiri')).toBeNull(); expect(document.body.querySelector('input[placeholder="Miktar"]')).toBeNull();
  expect(m.urun(urun.id).miktar).toBe('1'); expect(satisIstekleri).toHaveLength(0);
});

it('birim değiştiğinde önceki tutarı yeni döviz miktarı gibi kullanmaz; döviz/nakit tahsilatını tamamlar', async () => {
  await okut(); await tikla('Ödemeye geç'); await tikla('Nakit');
  const birim = '.satis-odeme-karti .alan:nth-child(2) select';
  await sec(birim, 'USD');
  expect(document.body.querySelector<HTMLInputElement>('input[placeholder="Miktar"]')?.value).toBe('');
  await yaz('input[placeholder="Miktar"]', '2');
  expect(document.body.querySelector('.satis-donusum')?.textContent).toContain('80,00');
  await tikla('Nakit'); await tikla('Satışı tamamla'); await kaydedildi();
  expect(satisIstekleri[0].odemeler).toEqual([
    { yontem: 'nakit', birim: 'USD', miktar: '2', beklenenTutar: '80.00' },
    { yontem: 'nakit', birim: 'TRY', miktar: '20.00', beklenenTutar: '20.00' },
  ]);
});

it('sunucuda fiyat değişince girişleri korur ve hatayı ödeme alanında gösterir; tekrar okutmayla düzelir', async () => {
  await okut(); await tikla('Ödemeye geç'); await tikla('Nakit'); m.urunGuncelle(urun.id, { deger: '200' });
  await tikla('Satışı tamamla');
  await bekle(() => expect(document.body.querySelector('.odeme-bolumu [role="alert"]')?.textContent ?? '', JSON.stringify({ istekler: satisIstekleri, metin: document.body.textContent })).toContain('fiyatı değişti'));
  expect(m.urun(urun.id).miktar).toBe('1');
  expect(document.body.querySelector<HTMLInputElement>('input[placeholder="Miktar"]')?.value).toBe('100.00');
  await tikla('Ürünlere dön'); await okut(); expect(document.body.querySelectorAll('.satis-urun-satiri')).toHaveLength(1);
  expect(document.body.querySelector('.satis-urun-satiri .tutar')?.textContent).toContain('200,00');
  await tikla('Ödemeye geç'); await tikla('Nakit'); await tikla('Satışı tamamla'); await kaydedildi();
  expect(satisIstekleri).toHaveLength(2);
});

it('ödeme penceresini Escape ile kapatınca girişleri korur ve Enter ile kendiliğinden satış kaydetmez', async () => {
  await okut(); await tikla('Ödemeye geç'); await tikla('Nakit');
  await act(async () => document.body.querySelector('form.odeme-bolumu')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(satisIstekleri).toHaveLength(0);
  await act(async () => document.body.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true })));
  expect(document.body.querySelector('dialog')).toBeNull();
  expect(document.body.querySelectorAll('.satis-urun-satiri')).toHaveLength(1);
  await tikla('Ödemeye geç');
  expect(document.body.querySelector<HTMLInputElement>('input[placeholder="Miktar"]')?.value).toBe('100.00');
  await tikla('Satışı tamamla'); await kaydedildi();
  expect(satisIstekleri).toHaveLength(1);
});
