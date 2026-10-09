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
import { SARRAFIYE_URL, SARRAFIYE_KAYNAK } from '../src/shared/sarrafiye';
import { TCMB_KAYNAK } from '../src/shared/kur';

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

it('canlı kaynak seçilince bağlantı salt okunur olur ve önizleme kaydetmeden gönderilir', async () => {
  const gonderilen: { url: string; body: any }[] = [];
  vi.mocked(fetch).mockImplementation(async (url: any, opt?: any) => {
    if (url === '/api/kurlar/dene') {
      gonderilen.push({ url, body: JSON.parse(opt.body) });
      return new Response(JSON.stringify({ satirlar: [{ ad: 'Tam Ata Lira', alis: '43525', satis: '45180', kod: 'ATA' }] }), { status: 200 });
    }
    return new Response(JSON.stringify(url === '/api/yedekler' ? { liste: [] } : []));
  });
  await render(Ayarlar);
  const turSelect = host.querySelector('select option[value="sarrafiye"]')!.parentElement as HTMLSelectElement;
  await act(async () => { turSelect.value = 'sarrafiye'; turSelect.dispatchEvent(new Event('change', { bubbles: true })); });
  // Seçilince URL alanı salt okunur olur ve bizim taban adresimizi gösterir
  const urlInput = [...host.querySelectorAll('input')].find(i => i.value.startsWith('https://'))!;
  expect(urlInput.readOnly).toBe(true);
  expect(urlInput.value).toBe(SARRAFIYE_URL);
  const button = [...host.querySelectorAll('button')].find(b => b.textContent === 'Tablo önizlemesi')!;
  await act(async () => button.click());
  expect(gonderilen).toEqual([{ url: '/api/kurlar/dene', body: { ...durum.ayarlar.kurKaynagi, tur: 'sarrafiye', url: SARRAFIYE_URL } }]);
  // Önizleme tablosu hesaplanan satırları gösterir; ayar henüz kaydedilmedi
  const tablolar = [...host.querySelectorAll('.tablo')];
  const onizleme = tablolar.find(t => t.textContent?.includes('Kaynak satırı'))!;
  expect(onizleme.querySelector('tbody')!.textContent).toContain('Tam Ata Lira');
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

it('canlı kaynak seçiliyken kur bandı ve tablo canlı socket der', async () => {
  const canli: Durum = { ...durum, ayarlar: { ...durum.ayarlar, kurKaynagi: { ...durum.ayarlar.kurKaynagi, tur: 'sarrafiye' } } };
  await act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum: canli, yenile: async () => {} }, children: createElement(KurSeridi, { baglanti: true }) })));
  expect(host.querySelector('.piyasa-meta')?.textContent).toContain('Bingöl Sarrafiye · canlı');
  await act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum: canli, yenile: async () => {} }, children: createElement(Kurlar) })));
  expect(host.querySelector('.kur-kaynak-ozeti')?.textContent).toContain('canlı socket');
  const ortakKaynak: Durum={...canli,ayarlar:{...canli.ayarlar,kurKaynagi:{...canli.ayarlar.kurKaynagi,doviz:'elle'}}};
  await act(async()=>root.render(createElement(DurumBaglam.Provider,{value:{durum:ortakKaynak,yenile:async()=>{}},children:createElement(KurSeridi,{baglanti:true})})));
  expect(host.querySelector('.piyasa-meta')?.textContent).toContain('Döviz: Bingöl Sarrafiye · canlı');
  await act(async()=>root.render(createElement(DurumBaglam.Provider,{value:{durum:ortakKaynak,yenile:async()=>{}},children:createElement(Ayarlar)})));
  const dovizSecimi=[...host.querySelectorAll('select')].find(s=>s.querySelector('option[value="truncgil"]'))!;
  expect(dovizSecimi.querySelector('option[value="elle"]')!.textContent).toBe('Bingöl Sarrafiye · Canlı');
});

const tabloAc = async (d: Durum) => act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum:d, yenile:async()=>{} }, children:createElement(Kurlar) })));
it('alış ve satışı öne alır; eski, geçersiz ve eksik zamanları güncel saymaz',async()=>{
  const kur={...durum.kurlar.HAS!, kaynak:SARRAFIYE_KAYNAK};
  await tabloAc({...durum,kurlar:{HAS:kur,ATA:{...kur,kod:'ATA',zaman:'gecersiz'},CEYREK:{...kur,kod:'CEYREK',zaman:'2026-10-10T09:00:00Z'}}});
  const basliklar=[...host.querySelectorAll('.kur-piyasa-tablosu thead th')].map(t=>t.textContent);
  expect(basliklar.slice(0,3)).toEqual(['Kalem ↕','Alış (₺) ↕','Satış (₺) ↕']);
  expect(host.querySelectorAll('.kur-durum-etiketi.uyari')).toHaveLength(3);
  expect(host.querySelectorAll('.kur-durum-etiketi.bekliyor')).toHaveLength(5);
  expect(host.querySelector('.kur-saglik-ozeti strong')!.textContent).toBe('0 / 8 kalem');
});
it('TCMB bülten süresini korur ve yeni kaynağa geçişte eski kaydı işaretler',async()=>{
  const kur={...durum.kurlar.HAS!,zaman:durum.sunucuZamani};
  await tabloAc({...durum,ayarlar:{...durum.ayarlar,kurKaynagi:{...durum.ayarlar.kurKaynagi,tur:'sarrafiye'}},kurlar:{HAS:kur,USD:{...kur,kod:'USD',kaynak:TCMB_KAYNAK,zaman:'2026-10-04T09:00:00Z'}}});
  expect(host.querySelectorAll('.kur-durum-etiketi.guncel')).toHaveLength(1);
  expect(host.textContent).toContain('Önceki kaynak');
});
it('yalnız fiyat zamanı yenilenince geçmişi yeniden indirmez',async()=>{
  const d={...durum,kurlar:{HAS:{...durum.kurlar.HAS!,zaman:durum.sunucuZamani}}};
  await tabloAc(d); const istekSayisi=vi.mocked(fetch).mock.calls.length;
  await tabloAc({...d,kurlar:{HAS:{...d.kurlar.HAS,zaman:'2026-10-09T09:00:01Z'}}});
  expect(vi.mocked(fetch).mock.calls.length).toBe(istekSayisi);
});
it('değişimi tekrar okunan aynı fiyata değil son farklı satış fiyatına göre gösterir',async()=>{
  const kur={...durum.kurlar.HAS!,alis:'6000',satis:'6200',zaman:durum.sunucuZamani};
  await tabloAc({...durum,kurlar:{HAS:kur},kurOncekiFiyatlar:{HAS:{...kur,satis:'6100',zaman:'2026-10-09T08:59:00Z'}}});
  expect(host.querySelector('.kur-degisim')!.textContent).toContain('+100,00');
  expect(host.textContent).toContain('günlük değişim değildir');
});
