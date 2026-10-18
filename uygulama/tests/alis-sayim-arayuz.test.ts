// @vitest-environment happy-dom
import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { MalAlisi } from '../src/web/sayfalar/MalAlisi';
import { Sayim } from '../src/web/sayfalar/Sayim';
import { BildirimSaglayici, DurumBaglam } from '../src/web/ortak';
import type { Durum } from '../src/web/api';

let m: Magaza, app: ReturnType<typeof uygulamaKur>, host: HTMLDivElement, root: Root, telefonAdresi: string | null;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('crypto', webcrypto);
  sessionStorage.clear(); telefonAdresi = null;
  m = new Magaza(':memory:');
  app = uygulamaKur(m);
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: RequestInit) => {
    if (url === '/api/telefon/baglanti') return new Response(JSON.stringify({ adres: telefonAdresi, parmakIzi: null }), { status: 200 });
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
  await bekle(() => true);
}
async function bekle(kosul: () => boolean) {
  for (let i = 0; i < 50; i++) { await act(async () => { await new Promise(r => setTimeout(r, 10)); }); if (kosul()) return; }
  throw new Error('Beklenen arayüz durumu oluşmadı.');
}
const etiketliAlan = <T extends Element>(etiket: string) => {
  const kap = [...host.querySelectorAll('label.alan')].find(l => l.querySelector('.alan-etiket')?.firstChild?.textContent === etiket);
  if (!kap) throw new Error(`${etiket} alanı yok`);
  return kap.querySelector('input, select, textarea') as unknown as T;
};
async function yaz(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function sec(select: HTMLSelectElement, value: string) { await act(async () => { select.value = value; select.dispatchEvent(new Event('change', { bubbles: true })); }); }
const dugme = (ad: string) => [...host.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === ad) as HTMLButtonElement | undefined;

it('mal alışı kitle kaydedilir; kayıt sonucu tablosu kendi kaydırma kabındadır, kaydet şeridi toplamı gösterir', async () => {
  const toptanci = m.cariEkle({ ad: 'Toptancı A', tur: 'toptanci' });
  await render(createElement(MalAlisi));
  await bekle(() => !!host.querySelector(`option[value="${toptanci.id}"]`));
  expect(host.querySelector('[role="radiogroup"][aria-label="Alış ve borç birimi"]')).toBeTruthy();
  await sec(etiketliAlan<HTMLSelectElement>('Tedarikçi'), toptanci.id);
  await yaz(etiketliAlan<HTMLInputElement>('Açıklama'), 'Ekim alışı');
  await yaz(etiketliAlan<HTMLInputElement>('Ürün adı'), 'Burma bilezik');
  const gram = etiketliAlan<HTMLInputElement>('Gram');
  expect(gram.inputMode).toBe('decimal');
  await yaz(gram, '10');
  await yaz(etiketliAlan<HTMLInputElement>('Mal bedeli'), '30000');
  expect(host.querySelector('.alis-serit')?.textContent).toContain('Kalan borç');
  const kaydet = dugme('Mal alışını kaydet')!;
  expect(kaydet.type).toBe('submit');
  await act(async () => kaydet.click());
  await bekle(() => /Mal alışı #\d+ kaydedildi/.test(host.textContent ?? ''));
  const sonucTablosu = host.querySelector('[role="status"] table')!;
  expect(sonucTablosu.closest('.tablo-kaydir')).toBeTruthy();
  expect(sonucTablosu.textContent).toContain('Burma bilezik');
  expect(m.urunler().some(u => u.ad === 'Burma bilezik')).toBe(true);
  expect(etiketliAlan<HTMLInputElement>('Açıklama').value).toBe('');
});

it('sayım: telefon düğmesi yalnız dinleyici adresi varken, kamera yalnız dokunmatik/dar ekranda; okutulan tablo kaydırma kabında', async () => {
  const urun = m.urunEkle({ ad: 'Bilezik S', grupId: null, ayar: '22', gram: '5' }).urun;
  vi.stubGlobal('matchMedia', undefined);
  await render(createElement(Sayim));
  await act(async () => (dugme('Sayımı başlat')!).click());
  await bekle(() => !!host.querySelector('input[aria-label="Sayım barkodu"]'));
  expect(dugme('Telefonu okuyucu olarak bağla')).toBeUndefined();
  expect(dugme('Kamerayla okut')).toBeUndefined();
  await yaz(host.querySelector<HTMLInputElement>('input[aria-label="Sayım barkodu"]')!, urun.barkod);
  await act(async () => host.querySelector<HTMLFormElement>('form.barkod-formu')!.requestSubmit());
  await bekle(() => (host.querySelector('.okutma-sonuc')?.textContent ?? '').includes('sayıldı'));
  const okutulan = [...host.querySelectorAll('table')].find(t => t.textContent?.includes(urun.barkod))!;
  expect(okutulan.closest('.tablo-kaydir')).toBeTruthy();
  for (const t of host.querySelectorAll('table')) expect(t.closest('.tablo-kaydir')).toBeTruthy();

  await act(async () => root.unmount()); root = createRoot(host);
  telefonAdresi = 'https://192.168.1.20:8443';
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('pointer: coarse'), media: q, addEventListener() {}, removeEventListener() {} }));
  await render(createElement(Sayim));
  await bekle(() => !!dugme('Telefonu okuyucu olarak bağla'));
  expect(dugme('Kamerayla okut')).toBeTruthy();
});
