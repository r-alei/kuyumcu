// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { Kimlik } from '../src/server/kimlik';
import { uygulamaKur } from '../src/server/app';
import { guvenliTelefonAdresi } from '../src/shared/yerelAg';
import { BulutPaneli } from '../src/web/BulutPaneli';
import { BildirimSaglayici, DurumBaglam } from '../src/web/ortak';
import { VARSAYILAN_AYARLAR } from '../src/shared/tipler';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('bulut API uçları ve yetki denetimi', () => {
  const parola = 'Test-Bulut-Parola-123';

  it('kasiyer ve muhasebeyi 403 ile reddeder; yönetici /api/bulut/* uçlarını ve canlı veri sürümünü kullanır', async () => {
    const m = new Magaza(':memory:');
    const k = new Kimlik(m.db);
    const yonetici = k.ekle({ ad: 'Yönetici', giris: 'admin', parola, rol: 'yonetici' }, null, true);
    k.ekle({ ad: 'Muhasebe', giris: 'muhasebe', parola, rol: 'muhasebe' }, yonetici);
    k.ekle({ ad: 'Kasiyer', giris: 'kasiyer', parola, rol: 'kasiyer' }, yonetici);
    const app = uygulamaKur(m, { kimlik: true });
    const cerez = (giris: string) => ({ cookie: 'kuyumcu-oturum=' + k.giris(giris, parola, '127.0.0.1').token });

    try {
      for (const rol of ['kasiyer', 'muhasebe']) {
        const headers = cerez(rol);
        expect((await app.inject({ method: 'GET', url: '/api/bulut/durum', headers })).statusCode).toBe(403);
        expect((await app.inject({ method: 'PUT', url: '/api/bulut/ayarlar', headers, payload: { url: 'https://ornek.supabase.co', anahtar: 'gizli-anahtar', otomatikSenkron: false } })).statusCode).toBe(403);
        expect((await app.inject({ method: 'POST', url: '/api/bulut/baglanti-testi', headers, payload: {} })).statusCode).toBe(403);
        expect((await app.inject({ method: 'POST', url: '/api/bulut/senkronize', headers, payload: { yon: 'gonder' } })).statusCode).toBe(403);
        expect((await app.inject({ method: 'GET', url: '/api/bulut/sema-sql', headers })).statusCode).toBe(403);
      }

      const adminHeaders = cerez('admin');
      const durumIlk = await app.inject({ method: 'GET', url: '/api/bulut/durum', headers: adminHeaders });
      expect(durumIlk.statusCode).toBe(200);
      expect(durumIlk.json()).toMatchObject({ etkin: false, tabloSayisi: 36 });

      const semaYaniti = await app.inject({ method: 'GET', url: '/api/bulut/sema-sql', headers: adminHeaders });
      expect(semaYaniti.statusCode).toBe(200);
      expect(semaYaniti.json().tabloSayisi).toBe(36);
      expect(semaYaniti.json().sql).toContain('CREATE TABLE IF NOT EXISTS fis');

      const genelOnce = (await app.inject({ method: 'GET', url: '/api/durum', headers: adminHeaders })).json();
      const ayarKayit = await app.inject({
        method: 'PUT',
        url: '/api/bulut/ayarlar',
        headers: adminHeaders,
        payload: { url: 'https://ornek.supabase.co', anahtar: 'service-role-key-12345', otomatikSenkron: false },
      });
      expect(ayarKayit.statusCode).toBe(200);
      expect(ayarKayit.json()).toMatchObject({ etkin: true, url: 'https://ornek.supabase.co', otomatikSenkron: false });

      const genelSonra = (await app.inject({ method: 'GET', url: '/api/durum', headers: adminHeaders })).json();
      expect(genelSonra.bulut.etkin).toBe(true);
      expect(genelSonra.bulut.veriSurumu).toBeGreaterThan(genelOnce.bulut.veriSurumu);

      vi.stubGlobal('fetch', vi.fn(async (input: string | URL) => {
        const hedef = String(input);
        if (hedef.includes('/rest/v1/sema')) return new Response(JSON.stringify([{ surum: 15 }]), { status: 200 });
        return new Response(JSON.stringify([]), { status: 200 });
      }));

      const baglanti = await app.inject({ method: 'POST', url: '/api/bulut/baglanti-testi', headers: adminHeaders, payload: {} });
      expect(baglanti.statusCode).toBe(200);
      expect(baglanti.json()).toMatchObject({ tamam: true, uzakSemaSurumu: 15 });

      const senkron = await app.inject({ method: 'POST', url: '/api/bulut/senkronize', headers: adminHeaders, payload: { yon: 'gonder' } });
      expect(senkron.statusCode).toBe(200);
      expect(senkron.json()).toMatchObject({ tamam: true, tabloSayisi: 36 });
    } finally {
      await app.close();
      m.kapat();
    }
  });
});

describe('guvenliTelefonAdresi', () => {
  it('uzakHttpsIzin acikken HTTPS alan adlarini kabul eder; HTTP, kullanici bilgisi ve yolu reddeder', () => {
    expect(guvenliTelefonAdresi('https://magaza.ornek.com', true)).toBe('https://magaza.ornek.com');
    expect(guvenliTelefonAdresi('https://192.168.1.25:8787', false)).toBe('https://192.168.1.25:8787');
    expect(() => guvenliTelefonAdresi('https://magaza.ornek.com', false)).toThrow();
    for (const gecersiz of [
      'http://magaza.ornek.com',
      'https://kullanici:sifre@magaza.ornek.com',
      'https://magaza.ornek.com/alt-yol',
      'https://magaza.ornek.com?x=1',
      'https://magaza.ornek.com#ek',
    ]) {
      expect(() => guvenliTelefonAdresi(gecersiz, true)).toThrow();
    }
  });

  it('ters vekil (X-Forwarded-Proto: https) alt alan adinda giris ve telefon baglantisini kabul eder, ilk kurulumu reddeder', async () => {
    const bos = new Magaza(':memory:');
    const bosApp = uygulamaKur(bos, { kimlik: true });
    try {
      const kurulum = await bosApp.inject({
        method: 'POST',
        url: '/api/oturum/kurulum',
        headers: { host: 'localhost:8787', 'x-forwarded-proto': 'https' },
        payload: { ad: 'Yönetici', giris: 'admin', parola: 'Test-Bulut-Parola-123' },
      });
      expect(kurulum.statusCode).toBe(403);
    } finally {
      await bosApp.close();
      bos.kapat();
    }

    const m = new Magaza(':memory:');
    const k = new Kimlik(m.db);
    k.ekle({ ad: 'Yönetici', giris: 'admin', parola: 'Test-Bulut-Parola-123', rol: 'yonetici' }, null, true);
    const app = uygulamaKur(m, { kimlik: true });
    try {
      const giris = await app.inject({
        method: 'POST',
        url: '/api/oturum/giris',
        headers: {
          host: 'kuyumcu.ornek.com',
          origin: 'https://kuyumcu.ornek.com',
          'x-forwarded-proto': 'https',
        },
        payload: { giris: 'admin', parola: 'Test-Bulut-Parola-123' },
      });
      expect(giris.statusCode).toBe(200);
      const setCookie = String(giris.headers['set-cookie']);
      expect(setCookie).toContain('; Secure');

      const baglanti = await app.inject({
        method: 'GET',
        url: '/api/telefon/baglanti',
        headers: {
          cookie: setCookie.split(';')[0],
          host: 'kuyumcu.ornek.com',
          'x-forwarded-proto': 'https',
        },
      });
      expect(baglanti.statusCode).toBe(200);
      expect(baglanti.json().adres).toBe('https://kuyumcu.ornek.com');
      const bulutApp = uygulamaKur(m, { kimlik: true, bulutSunucu: true });
      try {
        const bulutGiris = await bulutApp.inject({
          method: 'POST',
          url: '/api/oturum/giris',
          remoteAddress: '10.0.0.5',
          headers: {
            host: 'kuyumcu.ornek.com',
            origin: 'https://kuyumcu.ornek.com',
            'x-forwarded-proto': 'https',
          },
          payload: { giris: 'admin', parola: 'Test-Bulut-Parola-123' },
        });
        expect(bulutGiris.statusCode).toBe(200);
        expect(String(bulutGiris.headers['set-cookie'])).toContain('; Secure');
      } finally {
        await bulutApp.close();
      }
    } finally {
      await app.close();
      m.kapat();
    }
  });
});

describe('BulutPaneli arayüzü', () => {
  it('bulut durumunu ve yapılandırma düğmelerini gösterir', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL) => {
      const yol = String(input);
      if (yol === '/api/bulut/durum') {
        return new Response(JSON.stringify({
          etkin: true,
          url: 'https://magaza.supabase.co',
          otomatikSenkron: true,
          tabloSayisi: 36,
          sonSenkronZaman: '2026-10-16T10:00:00.000Z',
          sonSenkronYonu: 'gonder',
          sonHata: null,
          yerelKayitSayisi: 48,
        }), { status: 200 });
      }
      return new Response(JSON.stringify({ sql: '-- SQL', tabloSayisi: 36 }), { status: 200 });
    }));

    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const sahteDurum = {
      ayarlar: VARSAYILAN_AYARLAR,
      kurlar: {},
      kaynak: { sonDeneme: null, sonBasari: null, hata: null, satirlar: [], guncellenen: [] },
      sunucuZamani: '2026-10-16T10:00:00.000Z',
    };

    try {
      await act(async () => {
        root.render(
          createElement(
            BildirimSaglayici,
            null,
            createElement(
              DurumBaglam.Provider,
              { value: { durum: sahteDurum, yenile: async () => {} } },
              createElement(BulutPaneli),
            ),
          ),
        );
      });
      await vi.waitFor(() => {
        expect(host.textContent).toContain('Bulut veritabanı (Supabase / PostgreSQL)');
        expect(host.textContent).toContain('Veritabanı Parolası veya Service Role Anahtarı');
        expect(host.textContent).toContain('Tablo sayısı: 36');
        expect(host.textContent).toContain('Yerel kayıt sayısı: 48');
      });
      const dugmeler = [...host.querySelectorAll('button')].map(b => b.textContent);
      expect(dugmeler).toContain('Bulut ayarlarını kaydet');
      expect(dugmeler).toContain('Bağlantıyı test et');
      expect(dugmeler).toContain('Yerel veriyi buluta gönder (Push)');
      expect(dugmeler).toContain('Buluttan yerel veritabanına çek (Pull)');
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  });
});
