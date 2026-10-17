import { describe, expect, it } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import {
  SEHIR_KUR_PROFILLERI,
  sehirKurlariniHesapla,
  sehirProfiliBul,
} from '../src/shared/sehirKurMimarisi';

describe('Şehir / Bölge Bazlı Çoklu Kur Mimarisi', () => {
  it('farklı şehirlerdeki mağazalara aynı merkez kurdan kendi bölge profillerini ve ek makaslarını yansıtır', () => {
    const magaza = new Magaza(':memory:');
    try {
      const merkezKurlar = magaza.kurKaydet(
        [
          { kod: 'HAS', alis: '3500', satis: '3550' },
          { kod: 'GRAMALTIN', alis: '3500', satis: '3560' },
        ],
        'sarrafiye',
      );
      expect(SEHIR_KUR_PROFILLERI.length).toBeGreaterThanOrEqual(7);
      expect(sehirProfiliBul('bingol').birincilKaynak).toBe('sarrafiye');
      expect(sehirProfiliBul('ankara').bolge).toBe('İç Anadolu');

      const bingolKurlari = sehirKurlariniHesapla(merkezKurlar, 'bingol');
      const ankaraKurlari = sehirKurlariniHesapla(merkezKurlar, 'ankara');
      const diyarbakirOzel = sehirKurlariniHesapla(merkezKurlar, 'diyarbakir', '0', '0.005');

      expect(bingolKurlari.HAS?.satis).toBe(merkezKurlar.HAS?.satis);
      expect(Number(ankaraKurlari.HAS?.satis)).toBeGreaterThan(Number(bingolKurlari.HAS?.satis));
      expect(Number(diyarbakirOzel.GRAMALTIN?.satis)).toBeGreaterThan(Number(ankaraKurlari.GRAMALTIN?.satis));
      expect(ankaraKurlari.HAS?.kaynak).toContain(':ankara');

      expect(() => sehirKurlariniHesapla(merkezKurlar, 'ankara', '0.80', '0')).toThrow(/aralığında/);
    } finally {
      magaza.kapat();
    }
  });

  it('API üzerinden mağaza şehir kur profilini yalnız yönetici değiştirebilir ve önizleme kurlarını döndürür', async () => {
    const magaza = new Magaza(':memory:');
    magaza.kurKaydet(
      [
        { kod: 'HAS', alis: '3500', satis: '3550' },
        { kod: 'GRAMALTIN', alis: '3500', satis: '3560' },
      ],
      'sarrafiye',
    );
    const app = uygulamaKur(magaza, { kimlik: true });
    try {
      const kurulum = await app.inject({
        method: 'POST',
        url: '/api/oturum/kurulum',
        remoteAddress: '127.0.0.1',
        headers: { host: 'localhost:8787' },
        payload: {
          ad: 'Yönetici',
          giris: 'yonetici',
          parola: 'Guvenli-Parola-2026!',
        },
      });
      expect(kurulum.statusCode).toBe(200);
      const cerez = String(kurulum.headers['set-cookie']).split(';')[0];

      const durum = await app.inject({
        method: 'GET',
        url: '/api/kurlar/sehir-profilleri',
        headers: { cookie: cerez },
      });
      expect(durum.statusCode).toBe(200);
      expect(durum.json().aktifAyar.sehirKodu).toBe('bingol');

      const guncelle = await app.inject({
        method: 'PUT',
        url: '/api/kurlar/sehir-profili',
        headers: { cookie: cerez },
        payload: {
          sehirKodu: 'ankara',
          ekAlisMakasOran: '0',
          ekSatisMakasOran: '0.002',
          otomatikYedekKaynak: true,
        },
      });
      expect(guncelle.statusCode).toBe(200);
      expect(guncelle.json().ayar.sehirKodu).toBe('ankara');
      expect(guncelle.json().onizlemeKurlar.HAS.kaynak).toContain(':ankara');
    } finally {
      await app.close();
      magaza.kapat();
    }
  });
});
