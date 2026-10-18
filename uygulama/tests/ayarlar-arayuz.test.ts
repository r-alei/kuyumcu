// @vitest-environment happy-dom
// Ayarlar bölümleri (belgeler/58 madde 3): Genel · Kullanıcılar · Yedek · Cihazlar · Gelişmiş.
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Ayarlar } from '../src/web/sayfalar/Ayarlar';
import { BildirimSaglayici, DurumBaglam } from '../src/web/ortak';
import type { Durum } from '../src/web/api';
import { VARSAYILAN_AYARLAR } from '../src/shared/tipler';

let root: Root, host: HTMLDivElement;
const durum: Durum = {
  ayarlar: structuredClone(VARSAYILAN_AYARLAR),
  kurlar: {},
  kaynak: { sonDeneme: null, sonBasari: null, hata: null, satirlar: [], guncellenen: [] },
  sunucuZamani: '2026-10-18T09:00:00.000Z',
};
const gonderilen: { url: string; govde: any }[] = [];
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  gonderilen.length = 0;
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  vi.stubGlobal('fetch', vi.fn(async (url: string, secenek?: RequestInit) => {
    if (secenek?.body) gonderilen.push({ url, govde: JSON.parse(String(secenek.body)) });
    const govde = url === '/api/yedekler' ? { liste: [] } : url === '/api/telefon/baglanti' ? { adres: null, parmakIzi: null }
      : url === '/api/ayarlar' ? gonderilen.at(-1)?.govde : url === '/api/bulut/durum' ? { etkin: false, url: null, otomatikSenkron: false, tabloSayisi: 0, sonSenkronZaman: null, sonSenkronYonu: null, sonHata: null, yerelKayitSayisi: 0 } : [];
    return new Response(JSON.stringify(govde));
  }));
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

const ac = () => act(async () => root.render(createElement(BildirimSaglayici, null, createElement(DurumBaglam.Provider, { value: { durum, yenile: async () => {} }, children: createElement(Ayarlar) }))));
const sekmeler = () => [...host.querySelectorAll<HTMLButtonElement>('[role="tablist"][aria-label="Ayar bölümleri"] [role="tab"]')];
const sec = (ad: string) => act(async () => sekmeler().find(s => s.textContent === ad)!.click());
const istendi = (yol: string) => vi.mocked(fetch).mock.calls.some(([url]) => url === yol);
const alan = (etiket: string) => [...host.querySelectorAll('label.alan')].find(l => l.querySelector('.alan-etiket')?.textContent === etiket)!.querySelector<HTMLInputElement>('input, select')!;
const yaz = (girdi: HTMLInputElement, deger: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(girdi, deger);
  girdi.dispatchEvent(new Event('input', { bubbles: true }));
});

it('bölümleri günlük ayarlar önde sıralar; yalnız seçili bölümün paneli yüklenir', async () => {
  await ac();
  expect(sekmeler().map(s => s.textContent)).toEqual(['Genel', 'Kullanıcılar', 'Yedek', 'Cihazlar', 'Gelişmiş']);
  expect(sekmeler()[0].getAttribute('aria-selected')).toBe('true');
  expect(host.querySelectorAll('input[name="kur-kaynagi"]')).toHaveLength(2);
  expect(host.textContent).toContain('Dükkân makası');
  expect(istendi('/api/kullanicilar')).toBe(false);
  expect(istendi('/api/yedekler')).toBe(false);
  // Milyem satırındaki her girdi görünür etiketli alanda.
  expect(alan('Satış milyemi').value).toBe(String(VARSAYILAN_AYARLAR.ayarlar[0].satisMilyem));
  await sec('Kullanıcılar');
  expect(host.textContent).toContain('Kullanıcılar ve işlem geçmişi');
  expect(istendi('/api/kullanicilar')).toBe(true);
  expect(host.querySelector('input[name="kur-kaynagi"]')).toBeNull();
  // Kullanıcı ve yedek bölümleri ayar taslağını kaydetmez; kaydet düğmesi görünmez.
  expect([...host.querySelectorAll('button')].some(b => b.textContent === 'Ayarları kaydet')).toBe(false);
  await sec('Yedek');
  expect(host.textContent).toContain('Yedek ve kurtarma');
});

it('Cihazlar etiket ölçüsünü ve USB testini taşır; taslak bölüm değişince korunur ve Genel ile birlikte kaydedilir', async () => {
  await ac();
  await sec('Cihazlar');
  expect(host.textContent).toContain('USB okuyucuyu dene');
  await vi.waitFor(() => expect(host.textContent).toContain('Telefonla okutma şu an kapalı'));
  await yaz(alan('Etiket genişliği'), '45');
  await yaz(alan('Etiket genişliği'), '4a');
  expect(alan('Etiket genişliği').value).toBe('45');
  await sec('Genel');
  await yaz(alan('Dükkân adı'), 'Altın Sarayı');
  await sec('Cihazlar');
  expect(alan('Etiket genişliği').value).toBe('45');
  await act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === 'Ayarları kaydet')!.click());
  const kayit = gonderilen.find(g => g.url === '/api/ayarlar')!;
  expect(kayit.govde.etiket.genislikMm).toBe(45);
  expect(kayit.govde.dukkanAdi).toBe('Altın Sarayı');
});

it('Gelişmiş varsayılan kapalıdır; açılınca lisans riskini anahtar alanının yanında gösterir', async () => {
  await ac();
  await sec('Gelişmiş');
  expect(host.textContent).toContain('Tek mağaza için gerekmez');
  expect(host.querySelector('input[aria-label="Mağaza Lisans Anahtarı"]')).toBeNull();
  expect(istendi('/api/lisans/durum')).toBe(false);
  expect(istendi('/api/bulut/durum')).toBe(false);
  const goster = [...host.querySelectorAll('button')].find(b => b.textContent === 'Göster')!;
  expect(goster.getAttribute('aria-expanded')).toBe('false');
  await act(async () => goster.click());
  const anahtar = host.querySelector('input[aria-label="Mağaza Lisans Anahtarı"]')!;
  expect(anahtar.closest('fieldset')!.querySelector('.kit-uyari-dikkat')!.textContent).toContain('bütün kayıt işlemlerini durdurur');
  expect(host.textContent).toContain('Bulut veritabanı (Supabase / PostgreSQL)');
});
