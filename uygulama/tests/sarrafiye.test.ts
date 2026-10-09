import { afterEach, expect, it, vi } from 'vitest';
import { uygulamaKur } from '../src/server/app';
import { kaynakOku } from '../src/server/kurKaynagi';
import { Magaza } from '../src/server/magaza';
import { SARRAFIYE_AYAR_URL, SARRAFIYE_URL } from '../src/shared/sarrafiye';
import { VARSAYILAN_AYARLAR } from '../src/shared/tipler';

const ayar = { ...structuredClone(VARSAYILAN_AYARLAR.kurKaynagi), tur: 'sarrafiye' as const, url: SARRAFIYE_URL };
afterEach(() => vi.unstubAllGlobals());

it('Sarrafiye erişim engelini fiyat veya başarı üretmeden açıkça bildirir', async () => {
  const f = vi.fn().mockResolvedValue(new Response('{"error":"Erişim engellendi: Yetkisiz Origin veya IP"}', { status: 403 }));
  vi.stubGlobal('fetch', f);
  await expect(kaynakOku(ayar)).rejects.toThrow(/veri erişimini reddetti \(403\).*API erişimi/);
  expect(f).toHaveBeenCalledTimes(1);
  expect(f.mock.calls[0][0]).toBe(SARRAFIYE_AYAR_URL);
  expect(f.mock.calls[0][1]).toMatchObject({ redirect: 'error', headers: { Accept: 'application/json' } });
});

it('sadece katsayı HTTP başarısını doğrulanmış canlı altın fiyatı gibi sunmaz', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"values":[]}')));
  await expect(kaynakOku(ayar)).rejects.toThrow(/HTTP erişimi sağlandı.*henüz doğrulanmadı.*kullanıma hazır değil/);
});

it('erişim denemesi API üzerinden yapılır; kayıtlı kaynak, fiyat, zaman ve geçmişi değişmez', async () => {
  const m = new Magaza(':memory:');
  const app = uygulamaKur(m);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Erişim yok', { status: 403 })));
  m.kurKaydet([{ kod: 'HAS', alis: '6000', satis: '6100' }], 'Elle giriş', '2026-10-08T15:00:00.000Z');
  const once = { ayarlar: m.ayarlar(), kurlar: m.kurlar(), gecmis: m.kurGecmisi('HAS') };
  try {
    const r = await app.inject({ method: 'POST', url: '/api/kurlar/dene', payload: ayar });
    expect(r.statusCode).toBe(400);
    expect(r.json().hata).toContain('veri erişimini reddetti (403)');
    expect({ ayarlar: m.ayarlar(), kurlar: m.kurlar(), gecmis: m.kurGecmisi('HAS') }).toEqual(once);
    vi.mocked(fetch).mockResolvedValue(new Response('{"values":[]}'));
    const erisildi = await app.inject({ method: 'POST', url: '/api/kurlar/dene', payload: ayar });
    expect(erisildi.statusCode).toBe(400);
    expect(erisildi.json().hata).toContain('otomatik kaynak kullanıma hazır değil');
    expect({ ayarlar: m.ayarlar(), kurlar: m.kurlar(), gecmis: m.kurGecmisi('HAS') }).toEqual(once);
    const kaydet = await app.inject({ method: 'PUT', url: '/api/ayarlar', payload: { ...once.ayarlar, kurKaynagi: ayar } });
    expect(kaydet.statusCode).toBe(400);
    expect(m.ayarlar()).toEqual(once.ayarlar);
  } finally { await app.close(); m.kapat(); }
});
