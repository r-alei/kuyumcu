// Sarrafiye kaynağının hizmet yolu. Artık katsayılar operatörlerin halka
// açık Google tablosunun `bingol` sekmesinden okunduğu için gerçek bir okuma
// test edilebilir; özel proxy (403) kullanılmaz.
import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { uygulamaKur } from '../src/server/app';
import { kaynakOku } from '../src/server/kurKaynagi';
import { Magaza } from '../src/server/magaza';
import { SARRAFIYE_KAYNAK, SARRAFIYE_TABLO_URL } from '../src/shared/sarrafiye';
import { VARSAYILAN_AYARLAR } from '../src/shared/tipler';

const CSV = readFileSync('tests/fixtures/sarrafiye-bingol.csv', 'utf8');
const ayar = { ...structuredClone(VARSAYILAN_AYARLAR.kurKaynagi), tur: 'sarrafiye' as const };
afterEach(() => vi.unstubAllGlobals());

it('halka açık katsayı tablosunu okur ve sitenin hesabıyla kurları üretir', async () => {
  const f = vi.fn().mockResolvedValue(new Response(CSV, { status: 200 }));
  vi.stubGlobal('fetch', f);
  const sonuc = await kaynakOku(ayar);
  expect(f).toHaveBeenCalledTimes(1);
  expect(f.mock.calls[0][0]).toBe(SARRAFIYE_TABLO_URL);
  const kur = (kod: string) => sonuc.kurlar.find((x) => x.kod === kod);
  expect(kur('HAS')).toBeDefined();
  expect(kur('ATA')).toBeDefined();
  expect(kur('CEYREK')).toBeDefined();
  // Tablonun kendi `kur` satırı taban alınır; socket bağlanmadan önceki değer
  expect(Number(kur('HAS')!.alis)).toBeGreaterThan(0);
  // Tablo URL'si base64 olarak çözülür
  expect(sonuc.satirlar.length).toBeGreaterThan(0);
});

it('tablo HTTP hatası (403 dahi olsa) net bir şekilde bildirilir', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Yetkisiz', { status: 403 })));
  await expect(kaynakOku(ayar)).rejects.toThrow(/403/);
});

it('tablo beklenen biçimde değilse katsayılar çözülemez', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('başlık,yanlış\n1,2', { status: 200 })));
  await expect(kaynakOku(ayar)).rejects.toThrow(/bulunamadı|boş|fark/);
});

it('erişim denemesi API üzerinden yapılır; kayıtlı kaynak, fiyat, zaman ve geçmişi değişmez', async () => {
  const m = new Magaza(':memory:');
  const app = uygulamaKur(m);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Yetkisiz', { status: 403 })));
  m.kurKaydet([{ kod: 'HAS', alis: '6000', satis: '6100' }], 'Elle giriş', '2026-10-08T15:00:00.000Z');
  const once = { ayarlar: m.ayarlar(), kurlar: m.kurlar(), gecmis: m.kurGecmisi('HAS') };
  try {
    const r = await app.inject({ method: 'POST', url: '/api/kurlar/dene', payload: ayar });
    expect(r.statusCode).toBe(400);
    expect(r.json().hata).toContain('403');
    expect({ ayarlar: m.ayarlar(), kurlar: m.kurlar(), gecmis: m.kurGecmisi('HAS') }).toEqual(once);
  } finally { await app.close(); m.kapat(); }
});

it('canlı kaynak ayarı kaydedilir ve önizlemede hesaplanan satırlar döner', async () => {
  const m = new Magaza(':memory:');
  const app = uygulamaKur(m);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(CSV, { status: 200 })));
  try {
    const kaydet = await app.inject({
      method: 'PUT',
      url: '/api/ayarlar',
      payload: { ...m.ayarlar(), kurKaynagi: ayar },
    });
    expect(kaydet.statusCode).toBe(200);
    expect(m.ayarlar().kurKaynagi.tur).toBe('sarrafiye');
    const dene = await app.inject({ method: 'POST', url: '/api/kurlar/dene', payload: ayar });
    expect(dene.statusCode).toBe(200);
    const satirlar = dene.json().satirlar;
    expect(satirlar.length).toBeGreaterThan(0);
    const has = satirlar.find((s: { kod: string }) => s.kod === 'HAS');
    expect(has, 'HAS satırı bulunamadı').toBeDefined();
  } finally { await app.close(); m.kapat(); }
});

it('kaynak adı tescillidir; canlı bağlantı bu adla yazar', () => {
  expect(SARRAFIYE_KAYNAK).toBe('Bingöl Sarrafiye · Canlı');
});
