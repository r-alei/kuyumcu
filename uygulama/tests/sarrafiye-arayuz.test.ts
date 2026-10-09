// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Ayarlar } from '../src/web/sayfalar/Ayarlar';
import { Kurlar } from '../src/web/sayfalar/Kurlar';
import { KurSeridi } from '../src/web/KurSeridi';
import { DurumBaglam } from '../src/web/ortak';
import type { Durum } from '../src/web/api';
import { VARSAYILAN_AYARLAR } from '../src/shared/tipler';
import { SARRAFIYE_URL } from '../src/shared/sarrafiye';

let root: Root, host: HTMLDivElement;
const durum: Durum = {
  ayarlar: { ...structuredClone(VARSAYILAN_AYARLAR), kurKaynagi: { ...structuredClone(VARSAYILAN_AYARLAR.kurKaynagi), tur: 'bingolder' } },
  kurlar: { HAS: { kod: 'HAS', alis: '6000', satis: '6100', kaynak: 'Eski kaynak', zaman: '2026-10-08T15:00:00.000Z' } },
  kaynak: { sonDeneme: '2026-10-09T09:00:00.000Z', sonBasari: '2026-10-08T15:00:00.000Z', hata: 'Altın kaynağına ulaşılamadı.', satirlar: [], guncellenen: [] },
  sunucuZamani: '2026-10-09T09:00:00.000Z',
};
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(url === '/api/yedekler' ? { liste: [] } : []))));
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });
const render = async (component: typeof Ayarlar | typeof Kurlar) => act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum, yenile: async () => {} }, children: createElement(component) })));

it('ayarlar Sarrafiye denemesini mevcut kaynak seçimini kaydetmeden gönderir ve erişim engelini kalıcı gösterir', async () => {
  const gonderilen: { url: string; body: any }[] = [];
  vi.mocked(fetch).mockImplementation(async (url: any, opt?: any) => {
    if (url === '/api/kurlar/dene') {
      gonderilen.push({ url, body: JSON.parse(opt.body) });
      return new Response(JSON.stringify({ hata: 'Bingöl Sarrafiye veri erişimini reddetti (403).' }), { status: 400 });
    }
    return new Response(JSON.stringify(url === '/api/yedekler' ? { liste: [] } : []));
  });
  await render(Ayarlar);
  const button = [...host.querySelectorAll('button')].find(b => b.textContent === 'Sarrafiye veri erişimini dene')!;
  await act(async () => button.click());
  expect(gonderilen).toEqual([{ url: '/api/kurlar/dene', body: { ...durum.ayarlar.kurKaynagi, tur: 'sarrafiye', url: SARRAFIYE_URL } }]);
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('erişimini reddetti (403)');
  expect((host.querySelector('select option[value="bingolder"]')!.parentElement as HTMLSelectElement).value).toBe('bingolder');
  expect(vi.mocked(fetch).mock.calls.some(([url, opt]) => url === '/api/ayarlar' && opt?.method === 'PUT')).toBe(false);
});

it('kur bandı ve tablo altın kaynağı ile döviz kaynağını ayırır; eski kaydı yeni site diye sunmaz', async () => {
  await act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum, yenile: async () => {} }, children: createElement(KurSeridi, { baglanti: true }) })));
  expect(host.querySelector('.piyasa-meta')?.textContent).toContain('Altın: Bingöl Derneği · eski tablo · Kaynak okunamadı');
  expect(host.querySelector('.piyasa-meta')?.textContent).toContain('Döviz: TCMB');
  await render(Kurlar);
  expect(host.querySelector('.kur-kaynak-ozeti')?.textContent).toContain('eski Google tablo kaynağı');
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('Son kayıtlı değerler ve tarihleri');
  expect(host.querySelector('.kur-kaynak-hucre')?.textContent).toContain('Eski kaynak');
});
