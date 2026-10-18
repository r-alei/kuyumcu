// @vitest-environment happy-dom
import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Cariler } from '../src/web/sayfalar/Cariler';
import { Kasa } from '../src/web/sayfalar/Kasa';
import { Fisler } from '../src/web/sayfalar/Fisler';
import { DonemKapanisi, Muhasebe, ParaHesaplari } from '../src/web/sayfalar/Muhasebe';
import { BildirimSaglayici, DurumBaglam } from '../src/web/ortak';
import type { Durum } from '../src/web/api';

let m: Magaza, app: ReturnType<typeof uygulamaKur>, host: HTMLDivElement, root: Root, cariId: string;
const bugun = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('crypto', webcrypto);
  sessionStorage.clear();
  m = new Magaza(':memory:');
  cariId = m.cariEkle({ ad: 'Deniz Müşteri', tur: 'ikisi', telefon: '5551234' }).id;
  app = uygulamaKur(m);
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: RequestInit) => {
    const r = await app.inject({ method: options?.method as any ?? 'GET', url, headers: options?.headers as any, payload: options?.body as string | undefined });
    return new Response(new Uint8Array(r.rawPayload), { status: r.statusCode });
  }));
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount()); host.remove();
  await app.close(); m.kapat(); vi.restoreAllMocks(); vi.unstubAllGlobals(); sessionStorage.clear();
});
async function render(element: ReactElement) {
  const durum: Durum = { ayarlar: m.ayarlar(), kurlar: m.kurlar(), kaynak: { sonDeneme: null, sonBasari: null, hata: null, satirlar: [], guncellenen: [] }, sunucuZamani: new Date().toISOString() };
  await act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum, yenile: async () => {} }, children: createElement(BildirimSaglayici, { children: element }) })));
}
async function tikla(element: HTMLElement) { await act(async () => element.click()); }
async function yaz(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function sec(select: HTMLSelectElement, value: string) { await act(async () => { select.value = value; select.dispatchEvent(new Event('change', { bubbles: true })); }); }
async function gonder(form: HTMLFormElement) { await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))); }
function alan<T extends HTMLElement>(etiket: string) {
  return [...host.querySelectorAll('.alan')].find(a => a.querySelector('.alan-etiket')?.textContent === etiket)!.querySelector('input,select')! as T;
}
async function cariyiAc() {
  await render(createElement(Cariler));
  await tikla(host.querySelector<HTMLButtonElement>('.cari-listesi button')!);
  await vi.waitFor(async () => { await act(async () => {}); expect(host.querySelector('.cari-odeme-formu')).not.toBeNull(); expect(host.textContent).not.toContain('Açık kalemler yükleniyor'); });
}
/** Cari tahsilat/ödeme formunun gönder düğmesi (metni yöne göre değişir). */
const kaydetDugmesi = () => host.querySelector<HTMLButtonElement>('.cari-odeme-formu button[type="submit"]')!;
const odemeIstekleri = () => vi.mocked(fetch).mock.calls.filter(([url, o]) => url === '/api/fis/cari' && o?.method === 'POST').map(([, o]) => JSON.parse(o!.body as string));

it('iki TL alacağına kullanıcı seçimiyle kısmi tahsis yapar; avansı gösterip tek transaction kaydeder', async () => {
  const a = m.cariAcilis({ cariId, birim: 'TRY', yon: 'alacak', miktar: '100', aciklama: 'İlk borç' });
  const b = m.cariAcilis({ cariId, birim: 'TRY', yon: 'alacak', miktar: '80', aciklama: 'İkinci borç' });
  m.cariAcilis({ cariId, birim: 'USD', yon: 'alacak', miktar: '40', aciklama: 'Dolar borcu' });
  await cariyiAc();
  expect(host.querySelectorAll('.cari-tahsis input[type="checkbox"]')).toHaveLength(2);
  await yaz(alan('Miktar'), '150');
  expect(host.querySelectorAll('.cari-tahsis input:checked')).toHaveLength(0);
  await tikla(host.querySelector<HTMLInputElement>(`input[aria-label="Fiş #${a.no} seç"]`)!);
  await tikla(host.querySelector<HTMLInputElement>(`input[aria-label="Fiş #${b.no} seç"]`)!);
  await yaz(host.querySelector<HTMLInputElement>(`input[aria-label="Fiş #${b.no} kapatılacak miktar"]`)!, '30');
  expect(host.querySelector('.cari-odeme-onizleme')?.textContent).toContain('Borçlara dağıtılan130,00 ₺');
  expect(host.querySelector('.cari-odeme-onizleme')?.textContent).toContain('Eşleşmemiş ödeme / avans20,00 ₺');
  await gonder(host.querySelector('.cari-odeme-formu')!);
  await vi.waitFor(async () => { await act(async () => {}); expect(m.rapor().kasa.TRY).toBe('150.00'); });
  expect(odemeIstekleri()).toHaveLength(1);
  expect(odemeIstekleri()[0].tahsisler).toEqual([{ fisId: a.id, miktar: '100' }, { fisId: b.id, miktar: '30' }]);
  expect(m.cariMutabakat(cariId).kalemler.filter(k => k.birim === 'TRY').map(k => k.kalan)).toEqual(['0.00', '50.00', '-20.00']);
  expect(m.cariEkstre(cariId).bakiye).toEqual({ TRY: '30.00', USD: '40.00' });
  expect(m.rapor().kasa.TRY).toBe('150.00');
  expect(vi.mocked(fetch).mock.calls.some(([url]) => url === '/api/fis/mahsup')).toBe(false);
});

it('tedarikçiye ödeme yönünde yalnız bizim borcumuzu gösterir ve kısmen kapatır', async () => {
  const a = m.cariAcilis({ cariId, birim: 'TRY', yon: 'borc', miktar: '200', aciklama: 'Tedarikçi borcu' });
  m.cariAcilis({ cariId, birim: 'TRY', yon: 'alacak', miktar: '10', aciklama: 'Ters yöndeki alacak' });
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '1000', aciklama: 'Başlangıç' });
  await cariyiAc();
  await tikla(host.querySelectorAll<HTMLInputElement>('input[name="cari-yon"]')[1]);
  await yaz(alan('Miktar'), '75');
  expect(host.querySelectorAll('.cari-tahsis input[type="checkbox"]')).toHaveLength(1);
  await tikla(host.querySelector<HTMLInputElement>(`input[aria-label="Fiş #${a.no} seç"]`)!);
  await gonder(host.querySelector('.cari-odeme-formu')!);
  await vi.waitFor(async () => { await act(async () => {}); expect(m.rapor().kasa.TRY).toBe('925.00'); });
  expect(odemeIstekleri()[0]).toMatchObject({ yon: 'ver', miktar: '75', tahsisler: [{ fisId: a.id, miktar: '75' }] });
  expect(m.cariMutabakat(cariId).kalemler[0].kalan).toBe('-125.00');
  expect(m.rapor().kasa.TRY).toBe('925.00');
});

it('tahsissiz tahsilatı avans bırakır; net sıfırı açık borç kapandı diye sunmaz', async () => {
  m.cariAcilis({ cariId, birim: 'TRY', yon: 'alacak', miktar: '100', aciklama: 'Bakiye' });
  await cariyiAc(); await yaz(alan('Miktar'), '100');
  expect(host.querySelector('.cari-odeme-onizleme')?.textContent).toContain('Eşleşmemiş ödeme / avans100,00 ₺');
  await gonder(host.querySelector('.cari-odeme-formu')!);
  await vi.waitFor(async () => { await act(async () => {}); expect(host.querySelector('.cari-ozet')?.textContent).toContain('Net bakiye yok'); });
  expect(odemeIstekleri()[0].tahsisler).toEqual([]);
  expect(m.cariMutabakat(cariId).kalemler.map(a => a.kalan)).toEqual(['100.00', '-100.00']);
  const ozet = host.querySelector('.cari-odeme-ozeti')!;
  expect(ozet.textContent).toContain('Kişiden tahsil edilen');
  expect(ozet.querySelector('.cari-sonraki-para tbody tr')?.children[1].textContent).toBe('100,00 ₺');
  expect(ozet.querySelector('.cari-kalan-borclar tbody tr')?.children[1].textContent).toBe('100,00 ₺');
  expect(ozet.textContent).toContain('Sonraki tahsilatlar ve iadeler bu tutara eklenmez');
});

it('kişinin satışta peşin ödediğini, sonraki tahsilatını ve kalanını ayrı gösterir; altını parayla toplamaz', async () => {
  const u = m.urunEkle({ ad: 'Yüzük', grupId: null, ayar: '22', gram: '1', yontem: 'sabit', deger: '1000' }).urun;
  const s = m.satis({ cariId, kalemler: [{ urunId: u.id, beklenenTutar: '1000.00' }], odemeler: [{ yontem: 'banka', birim: 'TRY', miktar: '300' }], hurdalar: [], kalanBirimi: 'TRY' });
  m.cariIslem({ cariId, yon: 'al', tur: 'para', birim: 'TRY', miktar: '100', yontem: 'banka', tahsisler: [{ fisId: s.id, miktar: '100' }] });
  m.cariIslem({ cariId, yon: 'al', tur: 'altin', birim: 'HAS', miktar: '0.1' });
  await cariyiAc();
  const ozet = host.querySelector('.cari-odeme-ozeti')!;
  expect(ozet.querySelector('.cari-pesin-ozet strong')?.textContent).toBe('300,00 ₺');
  expect(ozet.querySelector('.cari-sonraki-para tbody tr')?.children[1].textContent).toBe('100,00 ₺');
  expect(ozet.querySelector('.cari-sonraki-altin tbody tr')?.children[1].textContent).toBe('0,100 has gr');
  const tl = [...ozet.querySelectorAll('.cari-kalan-borclar tbody tr')].find(r => r.children[0].textContent === 'Türk lirası')!;
  expect(tl.children[1].textContent).toBe('600,00 ₺');
  expect(tl.children[3].textContent).toBe('100,00 ₺');
  expect(ozet.textContent).toContain('Birimler ayrı izlenir');
});

it('tahsis hassasiyetini ve işlem sınırını doğrular; birim değişince eski tahsis seçimini temizler', async () => {
  const a = m.cariAcilis({ cariId, birim: 'TRY', yon: 'alacak', miktar: '100', aciklama: 'TL borcu' });
  const dolar = m.cariAcilis({ cariId, birim: 'USD', yon: 'alacak', miktar: '40', aciklama: 'USD borcu' });
  await cariyiAc(); await yaz(alan('Miktar'), '50');
  await tikla(host.querySelector<HTMLInputElement>(`input[aria-label="Fiş #${a.no} seç"]`)!);
  await yaz(host.querySelector<HTMLInputElement>(`input[aria-label="Fiş #${a.no} kapatılacak miktar"]`)!, '50.001');
  expect(host.querySelector('.cari-tahsis [role="alert"]')?.textContent).toContain('en fazla 2');
  expect(kaydetDugmesi().disabled).toBe(true);
  await gonder(host.querySelector('.cari-odeme-formu')!); expect(odemeIstekleri()).toHaveLength(0);
  await yaz(host.querySelector<HTMLInputElement>(`input[aria-label="Fiş #${a.no} kapatılacak miktar"]`)!, '70');
  expect(host.querySelector('.cari-tahsis [role="alert"]')?.textContent).toContain('işlem miktarını aşıyor');
  await sec(alan('Birim'), 'USD');
  expect(host.querySelectorAll('.cari-tahsis input:checked')).toHaveLength(0);
  expect(host.querySelector(`input[aria-label="Fiş #${a.no} seç"]`)).toBeNull();
  expect(host.querySelector(`input[aria-label="Fiş #${dolar.no} seç"]`)).not.toBeNull();
});

it('seçilen borç başka işlemde kapanırsa fazla tahsisi atomik reddeder; seçimi temizleyip formdan devam ettirir', async () => {
  const a = m.cariAcilis({ cariId, birim: 'TRY', yon: 'alacak', miktar: '100', aciklama: 'Açık borç' });
  await cariyiAc(); await yaz(alan('Miktar'), '50');
  await tikla(host.querySelector<HTMLInputElement>(`input[aria-label="Fiş #${a.no} seç"]`)!);
  m.cariIslem({ cariId, yon: 'al', tur: 'para', birim: 'TRY', miktar: '100', tahsisler: [{ fisId: a.id, miktar: '100' }] });
  const once = m.fisler().length;
  await gonder(host.querySelector('.cari-odeme-formu')!);
  await vi.waitFor(async () => { await act(async () => {}); expect(host.querySelector('.cari-tahsis [role="alert"]')?.textContent).toContain('artık uygun değil'); });
  expect(m.fisler()).toHaveLength(once); expect(m.rapor().kasa.TRY).toBe('100.00');
  expect(kaydetDugmesi().disabled).toBe(true);
  await tikla([...host.querySelectorAll<HTMLButtonElement>('.cari-tahsis button')].find(b => b.textContent === 'Seçimi temizle')!);
  expect(host.querySelector('.cari-tahsis [role="alert"]')).toBeNull();
  expect(host.querySelector('.cari-odeme-onizleme')?.textContent).toContain('Eşleşmemiş ödeme / avans50,00 ₺');
  expect(kaydetDugmesi().disabled).toBe(false);
});

it('sayım negatif veya fazla hassasiyetli tutarı reddeder; gerekçeyle doğru fark fişi yazar', async () => {
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '150', aciklama: 'Devir' });
  await render(createElement(Kasa));
  await yaz(alan('Sayılan nakit (TL)'), '-1');
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('negatif olamaz');
  await yaz(alan('Sayılan nakit (TL)'), '200.001');
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('en fazla 2');
  await yaz(alan('Sayılan nakit (TL)'), '200');
  expect(host.querySelector<HTMLButtonElement>('.kasa-sayim .muhasebe-form-alt button')!.disabled).toBe(true);
  await yaz(alan('Farkın gerekçesi'), 'Önceki kayıtta eksik devir');
  await gonder(host.querySelector('.kasa-sayim form')!);
  await vi.waitFor(async () => { await act(async () => {}); expect(m.rapor().kasa.TRY).toBe('200.00'); });
  expect(m.rapor().kasa.TRY).toBe('200.00');
  const writes = vi.mocked(fetch).mock.calls.filter(([url, options]) => url === '/api/fis/kasa' && options?.method === 'POST');
  expect(writes).toHaveLength(1);
  expect(JSON.parse(writes[0][1]!.body as string)).toMatchObject({ tur: 'duzeltme', miktar: '50.00', aciklama: `Kasa sayımı (${bugun()}) · Önceki kayıtta eksik devir` });
});

it('geçmiş rapor isteği hata verince bugünün eski rakamlarını o tarihe aitmiş gibi göstermez', async () => {
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '150', aciklama: 'Devir' });
  await render(createElement(Kasa));
  expect(host.querySelector('.muhasebe-ozet-grid')?.textContent).toContain('150,00 ₺');
  const gercek = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (...args) => args[0] === '/api/gunsonu?tarih=2020-01-01' ? new Response(JSON.stringify({ hata: 'Tarih raporu alınamadı' }), { status: 500 }) : gercek(...args));
  await yaz(host.querySelector<HTMLInputElement>('input[aria-label="Gün sonu tarihi"]')!, '2020-01-01');
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('Tarih raporu alınamadı');
  expect(host.querySelector('.muhasebe-ozet-grid')).toBeNull();
  expect(host.querySelector('.kasa-sayim')).toBeNull();
  expect(m.rapor().kasa.TRY).toBe('150.00');
});

it('muhasebe özetinde alacak ve borcu ayrı gösterir; altın borcunu TL toplamına katmaz', async () => {
  m.cariAcilis({ cariId, birim: 'TRY', yon: 'alacak', miktar: '100', aciklama: 'Müşteri' });
  m.cariAcilis({ cariId, birim: 'HAS', yon: 'alacak', miktar: '1', aciklama: 'Altın' });
  const tedarikci = m.cariEkle({ ad: 'Tedarikçi', tur: 'toptanci' }).id;
  m.cariAcilis({ cariId: tedarikci, birim: 'TRY', yon: 'borc', miktar: '200', aciklama: 'Alış' });
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '400', aciklama: 'Kasa' });
  await render(createElement(Muhasebe));
  const kartlar = host.querySelectorAll('.muhasebe-ozet-karti');
  expect(kartlar[0].querySelector('strong')?.textContent).toBe('100,00 ₺');
  expect(kartlar[1].querySelector('strong')?.textContent).toBe('200,00 ₺');
  expect(kartlar[2].querySelector('strong')?.textContent).toBe('400,00 ₺');
  expect(kartlar[0].textContent).toContain('1 kişide ayrıca altın / döviz bakiyesi');
  expect([...host.querySelectorAll('.muhasebe-hizli-islemler a')].map(a => a.getAttribute('href'))).toEqual(['#/kasa', '#/cariler', '#/fisler']);
});

it('dönem kapanışı ortak alt işlem alanıyla sayımı saklar; fiş veya ek para hareketi oluşturmaz', async () => {
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '150', aciklama: 'Devir' });
  await render(createElement(DonemKapanisi));
  expect(host.querySelector<HTMLFieldSetElement>('.kapanis-formu fieldset')?.disabled).toBe(false);
  await yaz(host.querySelector<HTMLInputElement>('input[aria-label="KASA TRY sayımı"]')!, '150');
  await yaz(alan('Kapanış açıklaması'), 'Gün sayımı tamamlandı');
  await gonder(host.querySelector('.kapanis-formu')!);
  await vi.waitFor(async () => { await act(async () => {}); expect(m.kapanislar()).toHaveLength(1); });
  expect(m.kapanislar()[0].snapshot.mutabakat[0].fark).toBe('0.00');
  expect(m.fisler()).toHaveLength(1); expect(m.rapor().kasa.TRY).toBe('150.00');
  expect(host.querySelector('.bolum-baslik .rozet')?.textContent).toContain('Seçilen tarih kapalı');
});

it('kapanışın tarih defteri yüklenemezse eski tarihin tutarıyla kayıt yapmayı engeller', async () => {
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '150', aciklama: 'Devir' });
  await render(createElement(DonemKapanisi));
  const gercek = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (...args) => args[0] === '/api/tarihli-defter?tarih=2020-01-01' ? new Response(JSON.stringify({ hata: 'Defter alınamadı' }), { status: 500 }) : gercek(...args));
  await yaz(host.querySelector<HTMLInputElement>('input[aria-label="Kapanış tarihi"]')!, '2020-01-01');
  expect(host.querySelector<HTMLFieldSetElement>('.kapanis-formu fieldset')?.disabled).toBe(true);
  expect(host.querySelector('.kapanis-formu .tablo')?.textContent).not.toContain('150,00 ₺');
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('Defter alınamadı');
  await gonder(host.querySelector('.kapanis-formu')!);
  expect(m.kapanislar()).toHaveLength(0);
});

it('tahsilat sonrası cari bakiye yenilemesi hata verirse eski bakiyeyi sessizce kullanmaz', async () => {
  m.cariAcilis({ cariId, birim: 'TRY', yon: 'alacak', miktar: '100', aciklama: 'İlk borç' });
  await cariyiAc();
  const gercek = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (...args) => args[0] === `/api/cariler/${cariId}` ? new Response(JSON.stringify({ hata: 'Bakiye servisi alınamadı' }), { status: 500 }) : gercek(...args));
  await yaz(alan('Miktar'), '100');
  await gonder(host.querySelector('.cari-odeme-formu')!);
  await vi.waitFor(async () => { await act(async () => {}); expect(host.querySelector('.cari-ozet [role="alert"]')?.textContent).toContain('Cari bakiye güncellenemedi'); });
  expect(m.cariEkstre(cariId).bakiye).toEqual({});
  expect(host.querySelector('.bakiye-kartlari')?.textContent).not.toContain('100,00 ₺');
  expect(host.querySelector('.bakiye-kartlari')?.textContent).not.toContain('Net bakiye yok');
  expect(kaydetDugmesi().disabled).toBe(true);
});

it('kapanış listesi alınamazsa seçilen tarihe açık diye kesin durum atamaz', async () => {
  const gercek = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (...args) => args[0] === '/api/kapanislar' ? new Response(JSON.stringify({ hata: 'Kapanış listesi alınamadı' }), { status: 500 }) : gercek(...args));
  await render(createElement(DonemKapanisi));
  expect(host.querySelector('.bolum-baslik .rozet')?.textContent).toBe('Tarih kilidi doğrulanamadı');
  expect(host.querySelector<HTMLFieldSetElement>('.kapanis-formu fieldset')!.disabled).toBe(true);
  expect(host.textContent).not.toContain('Seçilen tarih açık');
});

it('fiş araçlarında numarayla filtreleme sayfayı başa alır; temizleme ve tarih filtresi birlikte çalışır', async () => {
  for (let i = 0; i < 55; i++) m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '1', aciklama: `Kayıt ${i}` });
  await render(createElement(Fisler));
  const sayfalama = () => host.querySelector('[aria-label="Fiş sayfaları"]')!;
  await tikla([...sayfalama().querySelectorAll('button')].find(b => b.textContent === 'Sonraki')!);
  expect(sayfalama().textContent).toContain('Sayfa 2 / 2');
  await yaz(host.querySelector<HTMLInputElement>('[aria-label="Fiş numarası"]')!, '0003');
  expect(sayfalama().textContent).toContain('1 fiş · Sayfa 1 / 1');
  expect(host.querySelector('.tablo tbody tr td')?.textContent).toContain('#3');
  await yaz(host.querySelector<HTMLInputElement>('[aria-label="Fiş başlangıç tarihi"]')!, '2099-01-01');
  expect(host.querySelector('.bos')?.textContent).toBe('Fiş yok.');
  await tikla([...host.querySelectorAll('button')].find(b => b.textContent === 'Filtreleri temizle')!);
  expect(sayfalama().textContent).toContain('55 fiş · Sayfa 1 / 2');
  expect(host.querySelector<HTMLInputElement>('[aria-label="Fiş numarası"]')?.value).toBe('');
  expect(host.querySelector<HTMLInputElement>('[aria-label="Fiş başlangıç tarihi"]')?.value).toBe('');
});

it('kapanış geçmişi saklanan stok ve ayrı birim bakiyelerini gösterir; sonraki kayıtları geçmişe katmaz', async () => {
  const u = m.urunEkle({ ad: 'Kapanıştaki yüzük', grupId: null, ayar: '22', gram: '1', yontem: 'sabit', deger: '1000' }).urun;
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '150', aciklama: 'Devir' });
  m.cariAcilis({ cariId, birim: 'USD', yon: 'alacak', miktar: '40', aciklama: 'Döviz alacağı' });
  m.cariAcilis({ cariId, birim: 'HAS', yon: 'borc', miktar: '0.5', aciklama: 'Altın borcu' });
  const kapanis = m.kapanisKaydet({ baslangic: bugun(), bitis: bugun(), sayim: [{ hesap: 'KASA', birim: 'TRY', miktar: '150' }], aciklama: 'Sayım', farkAciklama: '' });
  m.kapanisAc(kapanis.id, 'Sonraki kayıtların geçmiş kopyasını değiştirmediğini kontrol');
  m.urunGuncelle(u.id, { ad: 'Yeni ürün adı' });
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '50', aciklama: 'Sonraki hareket' });
  await render(createElement(DonemKapanisi));
  const kopya = host.querySelector('.kapanis-kopyasi')!;
  expect(kopya.textContent).toContain('Kapanıştaki yüzük');
  expect(kopya.textContent).not.toContain('Yeni ürün adı');
  expect(kopya.textContent).toContain(u.barkod);
  expect(kopya.textContent).toContain('150,00 ₺');
  expect(kopya.textContent).not.toContain('200,00 ₺');
  expect(kopya.textContent).toContain('40,00 USD');
  expect(kopya.textContent).toContain('-0,500 has gr');
  expect(kopya.querySelector('pre')).toBeNull();
  expect(kopya.querySelectorAll('tbody tr')).toHaveLength(4);
});


it('cari dizininde tür, Türkçe arama ve çok birimli bakiye yönünü birlikte süzer; kişi listesinden detaya gidip döner', async () => {
  const t = m.cariEkle({ ad: 'Işıl Toptancı', tur: 'toptanci', telefon: '5559876' }).id;
  m.cariAcilis({ cariId: t, birim: 'HAS', yon: 'borc', miktar: '2', aciklama: 'Altın borcu' });
  m.cariAcilis({ cariId, birim: 'USD', yon: 'alacak', miktar: '40', aciklama: 'Döviz alacağı' });
  await render(createElement(Cariler));
  const kisiler = () => [...host.querySelectorAll('.cari-listesi tbody tr')].map(r => r.textContent);
  expect(kisiler()).toHaveLength(2);
  expect(host.querySelector('.cari-detay')?.hasAttribute('hidden')).toBe(true);
  await sec(alan<HTMLSelectElement>('Kişi türü'), 'toptanci');
  expect(kisiler()).toHaveLength(2); // ikisi türündeki kişi de toptancıdır
  await sec(alan<HTMLSelectElement>('Bakiye yönü'), 'borc');
  expect(kisiler()).toHaveLength(1);
  expect(kisiler()[0]).toContain('Işıl');
  expect(kisiler()[0]).toContain('2,000 has gr');
  await yaz(alan<HTMLInputElement>('Ad veya telefon'), 'ışıl');
  expect(kisiler()).toHaveLength(1);
  await tikla(host.querySelector('.cari-listesi button')!);
  await vi.waitFor(async () => { await act(async () => {}); expect(host.querySelector('.cari-odeme-formu')).not.toBeNull(); });
  await tikla([...host.querySelectorAll('button')].find(b => b.textContent === '← Kişiler')!);
  expect(host.querySelector('.cari-detay')?.hasAttribute('hidden')).toBe(true);
  expect(host.querySelector('.cari-odeme-formu')).toBeNull();
  expect(kisiler()).toHaveLength(1);
  await yaz(alan<HTMLInputElement>('Ad veya telefon'), '9876');
  expect(kisiler()).toHaveLength(1);
  await sec(alan<HTMLSelectElement>('Bakiye yönü'), 'alacak');
  expect(kisiler()).toHaveLength(0);
});

it('yeni cari penceresi Escape ile taslağı korur; kayıttan sonra kişiyi seçip çalışma alanını açar', async () => {
  await render(createElement(Cariler));
  const yeniCari = () => [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === 'Yeni cari')!;
  const adAlani = () => [...document.querySelectorAll('dialog .alan')].find(a => a.querySelector('.alan-etiket')?.textContent === 'Ad soyad / firma')!.querySelector('input')!;
  await tikla(yeniCari());
  await yaz(adAlani(), 'Pencere Kuyumcu');
  await act(async () => { document.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true })); });
  expect(document.querySelector('dialog')).toBeNull();
  await tikla(yeniCari());
  expect(adAlani().value).toBe('Pencere Kuyumcu');
  await gonder(document.querySelector<HTMLFormElement>('dialog form')!);
  await vi.waitFor(async () => { await act(async () => {}); expect(host.querySelector('.cari-ozet h2')?.textContent).toBe('Pencere Kuyumcu'); });
  expect(document.querySelector('dialog')).toBeNull();
  expect(m.cariler().map(c => c.ad)).toContain('Pencere Kuyumcu');
  expect(host.querySelector('.cari-detay')?.hasAttribute('hidden')).toBe(false);
  expect(host.querySelector('[role="tablist"][aria-label="Cari işlemleri"]')).not.toBeNull();
});

it('hesap kartlarında TL ve dövizi ayrı gösterir; düzenleme doğru hesabın politikasını açar', async () => {
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '150', aciklama: 'TL devir' });
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'USD', miktar: '40', aciklama: 'USD devir' });
  await render(createElement(ParaHesaplari));
  const kasa = [...host.querySelectorAll('.hesap-karti')].find(c => c.textContent?.includes('Nakit kasası'))!;
  expect(kasa).toBeDefined();
  expect(kasa.querySelector('.hesap-bakiyeleri')?.textContent).toContain('150,00 ₺');
  expect(kasa.querySelector('.hesap-bakiyeleri')?.textContent).toContain('40,00 USD');
  await tikla(kasa.querySelector('button')!);
  expect((alan('Ad') as HTMLInputElement).value).toBe(m.paraHesaplari().find(h => h.id === 'KASA')!.ad);
  expect((alan('Tür') as HTMLSelectElement).disabled).toBe(true);
  expect(host.textContent).toContain('Hesaplar arasında transfer');
});
