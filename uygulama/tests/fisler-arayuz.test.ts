// @vitest-environment happy-dom
// Fişler sayfası kit düzeni: filtre şeridi, telefon kartı için hücre etiketleri, iade/değişim kümeleri ve fiş önizleme penceresi.
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Fisler } from '../src/web/sayfalar/Fisler';
import { BildirimSaglayici, DurumBaglam } from '../src/web/ortak';
import type { Durum } from '../src/web/api';
import type { Fis } from '../src/shared/tipler';

let m: Magaza, app: ReturnType<typeof uygulamaKur>, host: HTMLDivElement, root: Root, satis: Fis;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('crypto', webcrypto);
  m = new Magaza(':memory:');
  const u = m.urunEkle({ ad: 'Burgu yüzük', grupId: null, ayar: '22', gram: '1', yontem: 'sabit', deger: '1000' }).urun;
  satis = m.satis({ cariId: null, kalemler: [{ urunId: u.id }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '1000' }], kalanBirimi: 'TRY' });
  app = uygulamaKur(m);
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: RequestInit) => {
    const r = await app.inject({ method: options?.method as any ?? 'GET', url, headers: options?.headers as any, payload: options?.body as string | undefined });
    return new Response(new Uint8Array(r.rawPayload), { status: r.statusCode });
  }));
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount()); host.remove();
  await app.close(); m.kapat(); vi.restoreAllMocks(); vi.unstubAllGlobals();
});
async function render() {
  const durum: Durum = { ayarlar: m.ayarlar(), kurlar: m.kurlar(), kaynak: { sonDeneme: null, sonBasari: null, hata: null, satirlar: [], guncellenen: [] }, sunucuZamani: new Date().toISOString() };
  await act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum, yenile: async () => {} }, children: createElement(BildirimSaglayici, { children: createElement(Fisler) }) })));
  await vi.waitFor(async () => { await act(async () => {}); expect(host.querySelector('.fis-satiri')).not.toBeNull(); });
}
async function bekle(kontrol: () => void) { await vi.waitFor(async () => { await act(async () => {}); kontrol(); }); }
function alan<T extends HTMLElement>(etiket: string) {
  return [...host.querySelectorAll('.alan')].find(a => a.querySelector('.alan-etiket')?.textContent === etiket)!.querySelector('input,select')! as T;
}
async function yaz(input: HTMLInputElement, value: string) {
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); });
}
async function satiriAc() {
  await act(async () => host.querySelector<HTMLButtonElement>('.fis-satiri [aria-label="Ayrıntı"]')!.click());
  await bekle(() => expect(host.querySelector('.detay-satir')).not.toBeNull());
}

it('filtreleri etiketli kit alanlarıyla, satırları telefon kartı için hücre etiketleriyle çizer', async () => {
  await render();
  const serit = host.querySelector('[role="group"][aria-label="Fiş filtreleri"]')!;
  expect([...serit.querySelectorAll('.alan-etiket')].map(e => e.textContent)).toEqual(['Başlangıç', 'Bitiş', 'Fiş numarası']);
  expect(serit.querySelector<HTMLInputElement>('[aria-label="Fiş numarası"]')!.inputMode).toBe('numeric');
  expect(host.querySelector('[role="region"][aria-label="Fiş listesi"] table.fis-tablosu')).not.toBeNull();
  const satir = host.querySelector('.fis-satiri')!;
  expect(satir.querySelector('[data-etiket="Tutar"]')?.textContent).toContain('1.000,00');
  expect(satir.querySelector('[data-etiket="Ödeme · satış anı"]')?.textContent).toContain('alındı');
  expect(satir.querySelector('[aria-label="İptal et"]')).not.toBeNull();
});

it('iade formu çerçevesiz kümede kaydeder; değişim formu geri alınan ve yeni ürünleri ayrı kümelerde sorar', async () => {
  await render(); await satiriAc();
  const degisim = [...host.querySelectorAll('details')].find(d => d.querySelector('summary')?.textContent?.startsWith('Ürün değişimi'))!;
  expect([...degisim.querySelectorAll('legend')].map(l => l.textContent)).toEqual(['Geri alınan ürünler', 'Yeni ürünler']);
  const iade = [...host.querySelectorAll('details')].find(d => d.querySelector('summary')?.textContent === 'Kısmi / tam ürün iadesi')!;
  expect(iade.querySelector('form > fieldset.kume')).not.toBeNull();
  await yaz(alan('Burgu yüzük · Satılan: 1'), '1');
  await yaz(alan('İade nedeni'), 'Ölçü uymadı');
  await act(async () => iade.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await bekle(() => expect(m.fisler().some(f => f.tur === 'iade')).toBe(true));
  expect(m.fisler().find(f => f.tur === 'iade')!.aciklama).toBe('Ölçü uymadı');
});

it('satış fişini kitin penceresinde açar; Escape kapatır ve satış kaydını değiştirmez', async () => {
  await render();
  await act(async () => host.querySelector<HTMLButtonElement>('.fis-satiri [aria-label="Fişi göster"]')!.click());
  await bekle(() => expect(document.querySelector('dialog.kit-pencere.fis-cikti-penceresi')).not.toBeNull());
  const pencere = document.querySelector<HTMLDialogElement>('dialog.fis-cikti-penceresi')!;
  expect(pencere.open).toBe(true);
  expect(pencere.querySelector('h2')?.textContent).toBe(`İşlem fişi #${satis.no}`);
  expect(pencere.querySelector('.fis-kagit')?.textContent).toContain('1.000,00');
  expect([...pencere.querySelectorAll('.kit-pencere-alti button')].map(b => b.textContent)).toEqual(['Kapat', 'Yazdır / PDF kaydet']);
  await act(async () => { pencere.dispatchEvent(new Event('cancel', { cancelable: true })); });
  expect(document.querySelector('dialog.fis-cikti-penceresi')).toBeNull();
  expect(m.fis(satis.id).tersFisId).toBeNull();
});
