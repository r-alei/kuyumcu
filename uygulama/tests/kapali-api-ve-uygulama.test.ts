import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { Kimlik } from '../src/server/kimlik';
import { uygulamaKur } from '../src/server/app';
import { lisansAnahtariUret } from '../src/server/lisans';
import {
  BASLIK_ISTEMCI_SURUMU,
  BASLIK_UYGULAMA_ANAHTARI,
  UYGULAMA_SURUMU,
} from '../src/shared/uygulamaKapisi';

describe('Kapalı API (Headless), Uygulama Anahtarı, Sürüm ve Abonelik Kapısı', () => {
  it('sadeceApi (Headless) modunda tarayıcı web sitesi isteklerini 403 ile reddeder, API uçlarını sunar', async () => {
    const magaza = new Magaza(':memory:');
    const app = uygulamaKur(magaza, { sadeceApi: true });
    try {
      const anaSayfa = await app.inject({ method: 'GET', url: '/' });
      expect(anaSayfa.statusCode).toBe(403);
      expect(anaSayfa.json().hata).toContain('web sitesi değildir');

      const altSayfa = await app.inject({ method: 'GET', url: '/index.html' });
      expect(altSayfa.statusCode).toBe(403);

      const bilgi = await app.inject({ method: 'GET', url: '/api/uygulama/bilgi' });
      expect(bilgi.statusCode).toBe(200);
      expect(bilgi.json()).toMatchObject({
        surum: UYGULAMA_SURUMU,
        sadeceApi: true,
        anahtarKorumali: false,
      });
    } finally {
      await app.close();
      magaza.kapat();
    }
  });

  it('uygulamaAnahtari tanımlı olduğunda anahtarsız veya hatalı anahtarlı istekleri 403 ile engeller', async () => {
    const magaza = new Magaza(':memory:');
    const gizliAnahtar = 'kuyumcu-masaustu-mobil-ozel-anahtar-2026';
    const app = uygulamaKur(magaza, {
      sadeceApi: true,
      uygulamaAnahtari: gizliAnahtar,
    });
    try {
      const anahtarsiz = await app.inject({ method: 'GET', url: '/api/durum' });
      expect(anahtarsiz.statusCode).toBe(403);
      expect(anahtarsiz.json().hata).toContain('yalnız yetkili Kuyumcu uygulaması');

      const yanlisAnahtar = await app.inject({
        method: 'GET',
        url: '/api/durum',
        headers: { [BASLIK_UYGULAMA_ANAHTARI]: 'yanlis-anahtar-1234567890' },
      });
      expect(yanlisAnahtar.statusCode).toBe(403);

      const dogruAnahtar = await app.inject({
        method: 'GET',
        url: '/api/durum',
        headers: { [BASLIK_UYGULAMA_ANAHTARI]: gizliAnahtar },
      });
      expect(dogruAnahtar.statusCode).toBe(200);
    } finally {
      await app.close();
      magaza.kapat();
    }
  });

  it('eski istemci sürümünü 426 Upgrade Required ile uyarır', async () => {
    const magaza = new Magaza(':memory:');
    const app = uygulamaKur(magaza);
    try {
      const eski = await app.inject({
        method: 'GET',
        url: '/api/durum',
        headers: { [BASLIK_ISTEMCI_SURUMU]: '0.0.1' },
      });
      expect(eski.statusCode).toBe(426);
      expect(eski.json().hata).toContain('uygulamayı güncelleyin');

      const guncel = await app.inject({
        method: 'GET',
        url: '/api/durum',
        headers: { [BASLIK_ISTEMCI_SURUMU]: UYGULAMA_SURUMU },
      });
      expect(guncel.statusCode).toBe(200);
    } finally {
      await app.close();
      magaza.kapat();
    }
  });

  it('yönetici lisans üretip etkinleştirebilir, kasiyer erişemez ve süresi dolmuş lisansta okuma korunup yazma engellenir', async () => {
    const magaza = new Magaza(':memory:');
    const lisansSirri = 'test-lisans-imza-anahtari-2026-guvenli';
    new Kimlik(magaza.db).ekle(
      { ad: 'Yönetici', giris: 'yonetici', parola: 'Guvenli-Parola-2026!', rol: 'yonetici' },
      null,
      true,
    );
    const app = uygulamaKur(magaza, { kimlik: true, lisansSirri });
    try {
      const yoneticiGiris = await app.inject({
        method: 'POST',
        url: '/api/oturum/giris',
        payload: {
          giris: 'yonetici',
          parola: 'Guvenli-Parola-2026!',
        },
      });
      expect(yoneticiGiris.statusCode).toBe(200);
      const yoneticiCerez = String(yoneticiGiris.headers['set-cookie']).split(';')[0];

      // Kasiyer oluştur ve lisans uçlarına erişemediğini doğrula
      const kasiyerEkle = await app.inject({
        method: 'POST',
        url: '/api/kullanicilar',
        headers: { cookie: yoneticiCerez, 'idempotency-key': 'a'.repeat(32) },
        payload: {
          ad: 'Kasiyer',
          giris: 'kasiyer',
          parola: 'Kasiyer-Parola-2026!',
          rol: 'kasiyer',
        },
      });
      expect(kasiyerEkle.statusCode).toBe(200);

      const kasiyerGiris = await app.inject({
        method: 'POST',
        url: '/api/oturum/giris',
        payload: { giris: 'kasiyer', parola: 'Kasiyer-Parola-2026!' },
      });
      const kasiyerCerez = String(kasiyerGiris.headers['set-cookie']).split(';')[0];

      const kasiyerLisans = await app.inject({
        method: 'GET',
        url: '/api/lisans/durum',
        headers: { cookie: kasiyerCerez },
      });
      expect(kasiyerLisans.statusCode).toBe(403);

      // Yönetici yeni abone mağaza lisansı üretir
      const uretim = await app.inject({
        method: 'POST',
        url: '/api/lisans/uret',
        headers: { cookie: yoneticiCerez },
        payload: {
          magazaKodu: 'ankara_merkez',
          magazaAdi: 'Ankara Merkez Kuyumculuk',
          paket: 'kurumsal',
          bitisTarihi: '2028-12-31',
        },
      });
      expect(uretim.statusCode).toBe(200);
      const uretilen = uretim.json() as { anahtar: string; veri: { semaAdi: string } };
      expect(uretilen.anahtar).toMatch(/^KYM1\./);
      expect(uretilen.veri.semaAdi).toBe('magaza_ankara_merkez');

      // Yönetici lisansı etkinleştirir
      const etkinlestir = await app.inject({
        method: 'PUT',
        url: '/api/lisans/anahtar',
        headers: { cookie: yoneticiCerez },
        payload: { anahtar: uretilen.anahtar },
      });
      expect(etkinlestir.statusCode).toBe(200);
      expect(etkinlestir.json()).toMatchObject({
        etkin: true,
        gecerli: true,
        suresiDoldu: false,
        magazaKodu: 'ankara_merkez',
        semaAdi: 'magaza_ankara_merkez',
      });

      // İzole şema SQL çıktısı kontrolü
      const semaSql = await app.inject({
        method: 'GET',
        url: '/api/bulut/sema-sql?semaAdi=magaza_ankara_merkez',
        headers: { cookie: yoneticiCerez },
      });
      expect(semaSql.statusCode).toBe(200);
      expect(semaSql.json().sql).toContain('CREATE SCHEMA IF NOT EXISTS "magaza_ankara_merkez"');

      // Süresi dolmuş bir lisans doğrudan veritabanına yazıldığında okuma açık, yazma kapalı olmalı
      const gecmisLisans = lisansAnahtariUret(
        {
          magazaKodu: 'ankara_merkez',
          magazaAdi: 'Ankara Merkez Kuyumculuk',
          paket: 'standart',
          bitisTarihi: '2020-01-01',
        },
        lisansSirri,
      );
      magaza.db
        .prepare("INSERT OR REPLACE INTO ayar (anahtar, deger) VALUES ('lisans_anahtari', ?)")
        .run(JSON.stringify(gecmisLisans.anahtar));

      const okuma = await app.inject({
        method: 'GET',
        url: '/api/urunler',
        headers: { cookie: yoneticiCerez },
      });
      expect(okuma.statusCode).toBe(200);

      const yazma = await app.inject({
        method: 'POST',
        url: '/api/cariler',
        headers: { cookie: yoneticiCerez, 'idempotency-key': 'b'.repeat(32) },
        payload: { ad: 'Yeni Cari', tur: 'musteri' },
      });
      expect(yazma.statusCode).toBe(400);
      expect(yazma.json().hata).toContain('abonelik süresi sona ermiştir');
    } finally {
      await app.close();
      magaza.kapat();
    }
  });

  it('sadeceApi modunda mobil uygulama içi güncelleme için arayüz manifestini ve dosyalarını SHA-256 ile sunar, dizin dışına çıkışı engeller', async () => {
    const geciciWeb = mkdtempSync(join(tmpdir(), 'kuyumcu-ota-test-'));
    mkdirSync(join(geciciWeb, 'assets'), { recursive: true });
    writeFileSync(join(geciciWeb, 'index.html'), '<!doctype html><title>Kuyumcu</title>');
    writeFileSync(join(geciciWeb, 'assets', 'app.js'), 'console.log("ota");');

    const magaza = new Magaza(':memory:');
    const app = uygulamaKur(magaza, { sadeceApi: true, webDizini: geciciWeb });
    try {
      const paket = await app.inject({ method: 'GET', url: '/api/uygulama/arayuz-paketi' });
      expect(paket.statusCode).toBe(200);
      const govde = paket.json() as { surum: string; dosyalar: Array<{ yol: string; sha256: string }> };
      expect(govde.surum).toBe(UYGULAMA_SURUMU);
      expect(govde.dosyalar.map((d) => d.yol).sort()).toEqual(['assets/app.js', 'index.html']);
      expect(govde.dosyalar[0].sha256).toMatch(/^[a-f0-9]{64}$/);

      const htmlYanit = await app.inject({ method: 'GET', url: '/api/uygulama/arayuz/index.html' });
      expect(htmlYanit.statusCode).toBe(200);
      expect(htmlYanit.body).toContain('<title>Kuyumcu</title>');


      const anaSayfa = await app.inject({ method: 'GET', url: '/' });
      expect(anaSayfa.statusCode).toBe(403);

      const iosSayfa = await app.inject({ method: 'GET', url: '/ios' });
      expect(iosSayfa.statusCode).toBe(200);
      expect(iosSayfa.body).toContain('<title>Kuyumcu</title>');
      const saldiri = await app.inject({ method: 'GET', url: '/api/uygulama/arayuz/../gizli.txt' });
      expect([400, 404]).toContain(saldiri.statusCode);
    } finally {
      await app.close();
      magaza.kapat();
      rmSync(geciciWeb, { recursive: true, force: true });
    }
  });
});
