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
import { SARRAFIYE_URL, SARRAFIYE_KAYNAK, SARRAFIYE_KAPANIS_KAYNAK } from '../src/shared/sarrafiye';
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

// Kaynak seçimi tek düğmeden iki açık etiketli seçeneğe ("Bingöl Sarrafiye (canlı)" / "Elle") geçti.
it('eski kaynak seçeneklerini kaldırır; iki kaynak seçeneği sunar ve seçimi kaydedilene kadar uygulamaz', async () => {
  await render(Ayarlar);
  expect(host.querySelector('option[value="bingolder"]')).toBeNull();
  expect(host.querySelector('option[value="truncgil"]')).toBeNull();
  const radyolar = [...host.querySelectorAll<HTMLInputElement>('input[name="kur-kaynagi"]')];
  expect(radyolar.map(r => r.parentElement!.textContent)).toEqual(['Bingöl Sarrafiye (canlı)', 'Elle']);
  // Kayıtlı ayar eski Bingöl Derneği tablosu: iki seçenek de işaretli değil, açıklama gösterilir.
  expect(radyolar.some(r => r.checked)).toBe(false);
  expect(host.textContent).toContain('eski kaynak ayarı artık seçilemiyor');
  await act(async () => radyolar[0].click());
  expect(host.querySelector<HTMLInputElement>('input[name="kur-kaynagi"]')!.checked).toBe(true);
  expect(host.querySelector('a[href="https://bingol.sarrafiye.net/"]')).not.toBeNull();
  expect(host.textContent).toContain('Dükkân makası');
  await act(async () => [...host.querySelectorAll<HTMLInputElement>('input[name="kur-kaynagi"]')][1].click());
  expect([...host.querySelectorAll<HTMLInputElement>('input[name="kur-kaynagi"]')][1].checked).toBe(true);
  expect(vi.mocked(fetch).mock.calls.some(([url]) => url === '/api/ayarlar')).toBe(false);
});

it('kur bandı ve tablo altın kaynağı ile döviz kaynağını ayırır; eski kaydı yeni site diye sunmaz', async () => {
  await act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum, yenile: async () => {} }, children: createElement(KurSeridi, { baglanti: true }) })));
  expect(host.querySelector('.piyasa-meta')?.textContent).toContain('Altın: Bingöl Derneği · eski tablo · Kaynak okunamadı');
  expect(host.querySelector('.piyasa-meta')?.textContent).toContain('Döviz: TCMB');
  await render(Kurlar);
  expect(host.querySelector('.kur-kaynak-satiri')?.textContent).toContain('Bingöl Derneği');
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('Son kayıtlı değerler ve tarihleri');
  expect(host.querySelector('.kur-kaynak-hucre')?.textContent).toContain('Eski kaynak');
});

it('canlı kaynak beklenirken eski finansal fiyatları Bingöl fiyatı olarak göstermez', async () => {
  const canli: Durum = { ...durum, ayarlar: { ...durum.ayarlar, kurKaynagi: { ...durum.ayarlar.kurKaynagi, tur: 'sarrafiye' } } };
  await act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum: canli, yenile: async () => {} }, children: createElement(KurSeridi, { baglanti: true }) })));
  expect(host.textContent).toContain('Canlı fiyatlar bekleniyor');
  expect(host.textContent).not.toContain('6.100');
  await act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum: canli, yenile: async () => {} }, children: createElement(Kurlar) })));
  expect(host.textContent).toContain('Canlı fiyatlar bekleniyor');
  expect(host.querySelector('.kur-piyasa-tablosu')).toBeNull();
  // Elle düzeltme artık her modda var: düğme işlem kurlarını düzenleme modunda açar.
  const duzenle = [...host.querySelectorAll('button')].find(b => b.textContent === 'Kurları düzenle')!;
  expect(duzenle).toBeTruthy();
  await act(async () => duzenle.click());
  expect(host.querySelector('.kur-piyasa-tablosu')).not.toBeNull();
  // Bu durumda döviz ayrı TCMB kaynağından gelir; yalnız altın satırları (6 × alış/satış) düzenlenir.
  expect(host.querySelectorAll('.kur-piyasa-tablosu input').length).toBe(12);
  expect(host.querySelector('.kur-duzenleme-notu')!.textContent).toContain('daha yeni zamanlı canlı fiyat gelene kadar');
  const don = [...host.querySelectorAll('button')].find(b => b.textContent === 'Canlı tabloya dön')!;
  await act(async () => don.click());
  expect(host.querySelector('.kur-piyasa-tablosu')).toBeNull();
});

it('piyasa kapalıyken Kurlar ekranı kapanış etiketini gösterir; satırları eski fiyat saymaz', async () => {
  const { readFileSync } = await import('node:fs');
  const { fiyatHesapla, tabloAyristir } = await import('../src/shared/sarrafiyeHesap');
  const kapanis = '2026-10-17T10:39:00.000Z', pazar = '2026-10-18T03:32:00.000Z';
  const hesap = fiyatHesapla(tabloAyristir(readFileSync('tests/fixtures/sarrafiye-bingol.csv','utf8')),
    {altinAlis:'6600',altinSatis:'6700',usd:{alis:'49',satis:'50'},eur:null,ons:null}, durum.ayarlar.kurKaynagi, kapanis, {ALTIN:kapanis,USDTRY:kapanis});
  const kapali: Durum = { ...durum, sunucuZamani: pazar, ayarlar: { ...durum.ayarlar, kurKaynagi: { ...durum.ayarlar.kurKaynagi, tur: 'sarrafiye', doviz: 'elle' } },
    kurlar: { HAS: { kod: 'HAS', alis: '6600.00', satis: '6700.00', kaynak: SARRAFIYE_KAPANIS_KAYNAK, zaman: kapanis } },
    kaynak: { ...durum.kaynak, hata: null, baglanti: 'bagli', satirlar: hesap.satirlar, piyasa: { kapali: true, kapanis } } };
  await tabloAc(kapali);
  expect(host.querySelector('[role="status"]')!.textContent).toBe('Piyasa kapalı · son kapanış Cmt 13:39');
  expect(host.textContent).not.toContain('Eski fiyat');
  expect(host.textContent).toContain('Kapanış fiyatı');
  const duzenle = [...host.querySelectorAll('button')].find(b => b.textContent === 'Kurları düzenle')!;
  await act(async () => duzenle.click());
  expect(host.querySelector('.kur-kaynak-satiri')!.textContent).toContain('Piyasa kapalı · son kapanış Cmt 13:39');
  expect(host.querySelector('.kur-kaynak-hucre .kur-durum-etiketi')!.textContent).toBe('Kapanış fiyatı');
  expect(host.querySelector('.kur-kaynak-hucre .kur-durum-etiketi')!.className).toContain('guncel');
});

const tabloAc = async (d: Durum) => act(async () => root.render(createElement(DurumBaglam.Provider, { value: { durum:d, yenile:async()=>{} }, children:createElement(Kurlar) })));
it('alış ve satışı öne alır; eski, geçersiz ve eksik zamanları güncel saymaz',async()=>{
  const kur={...durum.kurlar.HAS!, kaynak:SARRAFIYE_KAYNAK};
  await tabloAc({...durum,kurlar:{HAS:kur,ATA:{...kur,kod:'ATA',zaman:'gecersiz'},CEYREK:{...kur,kod:'CEYREK',zaman:'2026-10-10T09:00:00Z'}}});
  const basliklar=[...host.querySelectorAll('.kur-piyasa-tablosu thead th')].map(t=>t.textContent);
  expect(basliklar.slice(0,3)).toEqual(['Kalem ↕','Alış (₺) ↕','Satış (₺) ↕']);
  expect(host.querySelectorAll('.kur-durum-etiketi.uyari')).toHaveLength(3);
  expect(host.querySelectorAll('.kur-durum-etiketi.bekliyor')).toHaveLength(5);
  expect(host.querySelector('.kur-kaynak-satiri')!.textContent).toContain('0/8 kalem işlem süresinde');
});
it('TCMB bülten süresini korur ve yeni kaynağa geçişte eski kaydı işaretler',async()=>{
  const kur={...durum.kurlar.HAS!,zaman:durum.sunucuZamani};
  await tabloAc({...durum,ayarlar:{...durum.ayarlar,kurKaynagi:{...durum.ayarlar.kurKaynagi,tur:'bingolder'}},kurlar:{HAS:kur,USD:{...kur,kod:'USD',kaynak:TCMB_KAYNAK,zaman:'2026-10-04T09:00:00Z'}}});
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
  expect(host.querySelector('.kur-degisim')!.textContent).toContain('1,64%');
});

it('tüm 24 kalemi listeler; üst şeritte yalnız gram, dolar ve euro alış/satışı gösterir', async()=>{
  const { readFileSync } = await import('node:fs');
  const { fiyatHesapla, tabloAyristir } = await import('../src/shared/sarrafiyeHesap');
  const hesap = fiyatHesapla(tabloAyristir(readFileSync('tests/fixtures/sarrafiye-bingol.csv','utf8')),
    {altinAlis:'6600',altinSatis:'6700',usd:{alis:'49',satis:'50'},eur:{alis:'55',satis:'56'},ons:{alis:'4100.1',satis:'4101.2'}},
    durum.ayarlar.kurKaynagi,durum.sunucuZamani,{ALTIN:durum.sunucuZamani,USDTRY:durum.sunucuZamani,EURTRY:durum.sunucuZamani,ONS:durum.sunucuZamani});
  const canli:Durum={...durum,ayarlar:{...durum.ayarlar,kurKaynagi:{...durum.ayarlar.kurKaynagi,tur:'sarrafiye'}},kaynak:{...durum.kaynak,hata:null,baglanti:'bagli',satirlar:hesap.satirlar,duyuru:'<script>tehlike</script>'}};
  await tabloAc(canli);
  expect(host.querySelectorAll('[data-kalem]')).toHaveLength(24);
  expect(host.querySelectorAll('table')).toHaveLength(1);
  expect([...host.querySelectorAll('.bingol-grup-basliklari th:not(.bingol-aralik)')].map(h=>h.textContent)).toEqual(['Altın ve piyasa','Sarrafiye ve Reşat','Bilezik']);
  expect(host.querySelectorAll('colgroup col')).toHaveLength(11);
  expect(host.querySelectorAll('thead .bingol-aralik')).toHaveLength(4);
  expect(host.querySelectorAll('input,select')).toHaveLength(0);
  expect(host.querySelectorAll('.bingol-tek-tablo tbody tr')).toHaveLength(9);
  expect(host.querySelector('h1,h2,h3')).toBeNull();
  expect(host.textContent).toContain('USD / ons'); expect(host.textContent).toContain('40 gr Bilezik');
  expect(host.querySelector('.bingol-duyuru script')).toBeNull();
  expect(host.querySelector('.bingol-duyuru')!.textContent).toContain('<script>tehlike</script>');
  expect(host.textContent).not.toContain('Kaynağın diğer fiyatları');
  await act(async()=>root.render(createElement(DurumBaglam.Provider,{value:{durum:canli,yenile:async()=>{}},children:createElement(KurSeridi,{baglanti:true})})));
  expect(host.querySelectorAll('.serit-kur')).toHaveLength(3);
  expect([...host.querySelectorAll('.kur-ad')].map(s=>s.textContent)).toEqual(['Gram Altın','Dolar','Euro']);
  expect(host.querySelector('select')).toBeNull();
  expect(host.querySelectorAll('time')).toHaveLength(1);
  expect(host.querySelector('.piyasa-meta')!.textContent).not.toContain('Bingöl');
  expect([...host.querySelectorAll('.serit-kur strong')].map(s=>s.textContent)).toEqual(['6.545 ₺','6.845 ₺','48,599 ₺','50,401 ₺','54,599 ₺','56,401 ₺']);
});
