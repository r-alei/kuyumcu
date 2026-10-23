// @vitest-environment happy-dom
// Gelir/gider, POS ve rapor panelleri bileşen kitiyle: etiketli alanlar, tablo kabı ve kayıt akışı.
import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Giderler, PosIslemleri } from '../src/web/sayfalar/Muhasebe';
import { Raporlar } from '../src/web/sayfalar/Raporlar';
import { BildirimSaglayici, DurumBaglam } from '../src/web/ortak';
import type { Durum } from '../src/web/api';

let m: Magaza, app: ReturnType<typeof uygulamaKur>, host: HTMLDivElement, root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('crypto', webcrypto);
  sessionStorage.clear();
  m = new Magaza(':memory:');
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
async function bekle(kosul: () => void) { await vi.waitFor(async () => { await act(async () => {}); kosul(); }); }
async function yaz(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function sec(select: HTMLSelectElement, value: string) { await act(async () => { select.value = value; select.dispatchEvent(new Event('change', { bubbles: true })); }); }
function alan<T extends HTMLElement>(etiket: string) {
  return [...document.querySelectorAll('.alan')].find(a => a.querySelector('.alan-etiket')?.textContent === etiket)!.querySelector('input,select')! as T;
}
const tablolarKapta = () => [...host.querySelectorAll('table')].every(t => t.parentElement?.classList.contains('tablo-kaydir'));

it('gelir/gider formu pencerede etiketli alanlarla kaydı kasadan düşer; sekmeler ve dönem seçici çalışır', async () => {
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '500', aciklama: 'Devir' });
  await render(createElement(Giderler));
  expect(host.querySelector<HTMLInputElement>('input[aria-label="Dönem (ay)"]')?.type).toBe('month');
  await act(async () => [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === 'Yeni kayıt')!.click());
  await bekle(() => expect(alan<HTMLSelectElement>('Kategori').querySelector('option[value="KIRA"]')).not.toBeNull());
  await sec(alan('Kategori'), 'KIRA');
  await yaz(alan('Tutar'), '120,50');
  expect(alan<HTMLInputElement>('Tutar').getAttribute('inputmode')).toBe('decimal');
  await yaz(alan('Açıklama'), 'Ekim kirası');
  await act(async () => document.querySelector<HTMLButtonElement>('dialog button[type="submit"].birincil')!.click());
  await bekle(() => expect(m.rapor().kasa.TRY).toBe('379.50'));
  expect(document.querySelector('dialog')).toBeNull();
  expect(host.textContent).toContain('Kira');
});

it('POS bölümü tamamlanan taksit seçeneğini etiketli onay kutusuyla gösterir; terminal formu etiketli alan açar', async () => {
  await render(createElement(PosIslemleri));
  const onay = [...host.querySelectorAll('label.onay')].find(l => l.textContent === 'Tamamlanan taksitleri de göster')!;
  expect(onay.querySelector('input[type="checkbox"]')).not.toBeNull();
  await act(async () => [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === 'Terminal ekle')!.click());
  expect(alan<HTMLInputElement>('Beklenen komisyon (%)').getAttribute('inputmode')).toBe('decimal');
  expect(alan<HTMLInputElement>('İlk yatış için bloke (takvim günü)').type).toBe('number');
  expect(host.textContent).toContain('Bekleyen POS tahsilatı yok');
});

it('raporlar sayfasında her tablo kendi kaydırma kabında; tarih süzgeçleri etiketli şeritte', async () => {
  await render(createElement(Raporlar));
  await bekle(() => expect(host.querySelector('[aria-label="Maliyet raporu dönemi"]')).not.toBeNull());
  await bekle(() => expect(host.textContent).toContain('Kategori dökümü'));
  expect(host.querySelector('[role="group"][aria-label="Faaliyet sonucu dönemi"]')).not.toBeNull();
  expect(host.querySelectorAll('table').length).toBeGreaterThan(1);
  expect(tablolarKapta()).toBe(true);
});
