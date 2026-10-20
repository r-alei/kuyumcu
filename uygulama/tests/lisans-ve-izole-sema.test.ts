import { describe, expect, it } from 'vitest';
import { BulutVeritabani } from '../src/server/bulutVeritabani';
import {
  LisansYoneticisi,
  lisansAnahtariDogrula,
  lisansAnahtariUret,
} from '../src/server/lisans';
import { Magaza } from '../src/server/magaza';
import { postgresSemaSql } from '../src/server/postgresSema';
import { gecerliSemaAdiMi, izoleSemaAdiUret } from '../src/shared/lisans';
import { IsHatasi } from '../src/shared/sayi';
import {
  BASLIK_ISTEMCI_SURUMU,
  BASLIK_ISTEMCI_TURU,
  BASLIK_UYGULAMA_ANAHTARI,
  MIN_UYUMLU_SURUM,
  UYGULAMA_SURUMU,
  surumKarsilastir,
  surumParcala,
  surumUyumluMu,
  uygulamaAnahtariDogrula,
} from '../src/shared/uygulamaKapisi';

describe('uygulamaKapisi: sürüm karşılaştırma ve uygulama anahtarı doğrulama', () => {
  it('sabit başlıkları ve sürümleri dışa aktarır', () => {
    expect(UYGULAMA_SURUMU).toBe('0.2.3');
    expect(MIN_UYUMLU_SURUM).toBe('0.1.0');
    expect(BASLIK_UYGULAMA_ANAHTARI).toBe('x-kuyumcu-uygulama-anahtari');
    expect(BASLIK_ISTEMCI_SURUMU).toBe('x-kuyumcu-istemci-surumu');
    expect(BASLIK_ISTEMCI_TURU).toBe('x-kuyumcu-istemci-turu');
  });

  it('surumParcala ve surumKarsilastir geçerli sürümleri karşılaştırır, geçersizleri reddeder', () => {
    expect(surumParcala('1.2.3')).toEqual([1, 2, 3]);
    expect(surumParcala('0.2.0')).toEqual([0, 2, 0]);
    expect(() => surumParcala('')).toThrow(IsHatasi);
    expect(() => surumParcala('1.2')).toThrow(IsHatasi);
    expect(() => surumParcala('1.2.x')).toThrow(IsHatasi);

    expect(surumKarsilastir('0.2.0', '0.1.0')).toBe(1);
    expect(surumKarsilastir('0.1.0', '0.2.0')).toBe(-1);
    expect(surumKarsilastir('1.2.3', '1.2.3')).toBe(0);
    expect(surumKarsilastir('2.0.0', '1.9.9')).toBe(1);

    expect(surumUyumluMu('0.2.0', '0.1.0')).toBe(true);
    expect(surumUyumluMu('0.1.0', '0.1.0')).toBe(true);
    expect(surumUyumluMu('0.0.9', '0.1.0')).toBe(false);
    expect(surumUyumluMu('bozuk-surum', '0.1.0')).toBe(false);
  });

  it('uygulamaAnahtariDogrula sabit zamanlı ve en az 16 karakter şartıyla doğrular', () => {
    expect(uygulamaAnahtariDogrula(undefined, undefined)).toBe(true);
    expect(uygulamaAnahtariDogrula(undefined, '')).toBe(true);
    expect(uygulamaAnahtariDogrula('herhangi', '   ')).toBe(true);

    // 16 karakterden kısa anahtarlar reddedilir
    expect(uygulamaAnahtariDogrula('kisa-anahtar', 'kisa-anahtar')).toBe(false);
    expect(uygulamaAnahtariDogrula(undefined, 'uzun-gizli-uygulama-anahtari-2026')).toBe(false);
    expect(
      uygulamaAnahtariDogrula(
        'yanlis-gizli-uygulama-anahtari-2026',
        'uzun-gizli-uygulama-anahtari-2026',
      ),
    ).toBe(false);
    expect(
      uygulamaAnahtariDogrula(
        'uzun-gizli-uygulama-anahtari-2026',
        'uzun-gizli-uygulama-anahtari-2026',
      ),
    ).toBe(true);
  });
});

describe('lisansAnahtariUret, lisansAnahtariDogrula ve LisansYoneticisi', () => {
  const testSirri = 'test-ozel-hmac-lisans-sirri-2026-kuyumcu';

  it('geçerli lisans anahtarı üretir ve doğrular', () => {
    const simdi = new Date('2026-10-17T10:00:00.000Z');
    const { anahtar, veri } = lisansAnahtariUret(
      {
        magazaKodu: 'Kuyumcu-Ankara-01',
        magazaAdi: 'Ankara Merkez Kuyumculuk',
        paket: 'profesyonel',
        bitisTarihi: '2026-11-16',
        cihazSiniri: 8,
      },
      testSirri,
    );

    expect(anahtar.startsWith('KYM1.')).toBe(true);
    expect(veri.semaAdi).toBe('magaza_kuyumcu_ankara_01');
    expect(veri.cihazSiniri).toBe(8);

    const dogrulama = lisansAnahtariDogrula(anahtar, testSirri, simdi);
    expect(dogrulama.gecerli).toBe(true);
    expect(dogrulama.suresiDoldu).toBe(false);
    expect(dogrulama.kalanGun).toBeGreaterThanOrEqual(30);
    expect(dogrulama.veri).toEqual(veri);
  });

  it('kurcalanmış imzayı veya yanlış sırrı reddeder', () => {
    const { anahtar } = lisansAnahtariUret(
      {
        magazaKodu: 'istanbul_kapalicarsi',
        magazaAdi: 'Kapalıçarşı Altın',
        paket: 'kurumsal',
        bitisTarihi: '2027-12-31',
      },
      testSirri,
    );

    const yanlisSirSonucu = lisansAnahtariDogrula(anahtar, 'baska-bir-gizli-sir');
    expect(yanlisSirSonucu.gecerli).toBe(false);
    expect(yanlisSirSonucu.suresiDoldu).toBe(false);

    const parcalar = anahtar.split('.');
    const kurcalanmis = `${parcalar[0]}.${parcalar[1]}.${parcalar[2].slice(0, -2)}ff`;
    const kurcalanmisSonuc = lisansAnahtariDogrula(kurcalanmis, testSirri);
    expect(kurcalanmisSonuc.gecerli).toBe(false);
    expect(kurcalanmisSonuc.hata).toMatch(/imza/i);
  });

  it('süresi dolmuş lisansı tespit eder', () => {
    const { anahtar } = lisansAnahtariUret(
      {
        magazaKodu: 'izmir_alsancak',
        magazaAdi: 'Alsancak Kuyumculuk',
        paket: 'standart',
        bitisTarihi: '2026-05-01',
      },
      testSirri,
    );

    const simdi = new Date('2026-10-17T12:00:00.000Z');
    const sonuc = lisansAnahtariDogrula(anahtar, testSirri, simdi);
    expect(sonuc.gecerli).toBe(false);
    expect(sonuc.suresiDoldu).toBe(true);
    expect(sonuc.kalanGun).toBe(0);
    expect(sonuc.veri?.magazaKodu).toBe('izmir_alsancak');
  });

  it('LisansYoneticisi :memory: Magaza üzerinde kayıt, durum ve yazmaIzniniDenetle kurallarını uygular', () => {
    const magaza = new Magaza(':memory:');
    try {
      const yonetici = new LisansYoneticisi(magaza, testSirri);

      // Varsayılan (lisanssız yerel geliştirme) durumunda yazma izni açıktır
      const ilkDurum = yonetici.durum();
      expect(ilkDurum.etkin).toBe(false);
      expect(ilkDurum.gecerli).toBe(true);
      expect(ilkDurum.suresiDoldu).toBe(false);
      expect(() => yonetici.yazmaIzniniDenetle()).not.toThrow();

      // Geçerli lisans kaydetme
      const simdi = new Date('2026-10-17T10:00:00.000Z');
      const { anahtar } = lisansAnahtariUret(
        {
          magazaKodu: 'bursa_carsi',
          magazaAdi: 'Bursa Çarşı Kuyumculuk',
          paket: 'profesyonel',
          bitisTarihi: '2026-12-31',
          cihazSiniri: 10,
        },
        testSirri,
      );

      const kayitDurumu = yonetici.anahtarKaydet(anahtar, simdi);
      expect(kayitDurumu.etkin).toBe(true);
      expect(kayitDurumu.gecerli).toBe(true);
      expect(kayitDurumu.suresiDoldu).toBe(false);
      expect(kayitDurumu.magazaAdi).toBe('Bursa Çarşı Kuyumculuk');
      expect(kayitDurumu.semaAdi).toBe('magaza_bursa_carsi');
      expect(() => yonetici.yazmaIzniniDenetle(simdi)).not.toThrow();

      // Süresi zaten dolmuş anahtar kaydedilemez
      expect(() =>
        yonetici.anahtarKaydet(anahtar, new Date('2027-02-01T00:00:00.000Z')),
      ).toThrow(IsHatasi);

      // Zaman ilerleyip abonelik süresi dolduğunda yazmaIzniniDenetle IsHatasi fırlatır
      const gelecek = new Date('2027-01-15T12:00:00.000Z');
      const dolmusDurum = yonetici.durum(gelecek);
      expect(dolmusDurum.etkin).toBe(true);
      expect(dolmusDurum.gecerli).toBe(false);
      expect(dolmusDurum.suresiDoldu).toBe(true);
      expect(() => yonetici.yazmaIzniniDenetle(gelecek)).toThrow(
        'Mağaza abonelik süresi sona ermiştir. Verilerinizi görüntüleyebilirsiniz ancak yeni işlem kaydetmek için lisansınızı yenileyin.',
      );
    } finally {
      magaza.kapat();
    }
  });
});

describe('izoleSemaAdiUret, postgresSemaSql ve BulutVeritabani izole şema desteği', () => {
  it('izoleSemaAdiUret mağaza kodunu güvenli şema adına dönüştürür ve geçersizleri reddeder', () => {
    expect(izoleSemaAdiUret('kuyumcu_ankara')).toBe('magaza_kuyumcu_ankara');
    expect(izoleSemaAdiUret('Şahin Kuyumculuk - 01')).toBe('magaza_sahin_kuyumculuk_01');
    expect(izoleSemaAdiUret('magaza_kuyumcu_ankara')).toBe('magaza_kuyumcu_ankara');

    expect(gecerliSemaAdiMi('public')).toBe(true);
    expect(gecerliSemaAdiMi('magaza_kuyumcu_ankara')).toBe(true);
    expect(gecerliSemaAdiMi('ozel_sema')).toBe(false);
    expect(gecerliSemaAdiMi('magaza_ANKARA')).toBe(false);
    expect(gecerliSemaAdiMi('magaza_a; DROP TABLE urun;--')).toBe(false);

    expect(() => izoleSemaAdiUret('')).toThrow(IsHatasi);
    expect(() => izoleSemaAdiUret('   ')).toThrow(IsHatasi);
    expect(() => izoleSemaAdiUret('---')).toThrow(IsHatasi);
    expect(() => izoleSemaAdiUret('a'.repeat(45))).toThrow(IsHatasi);
  });

  it('postgresSemaSql varsayılan public davranışını korur, izole şema verildiğinde CREATE SCHEMA ve SET search_path ekler', () => {
    const publicSql = postgresSemaSql();
    expect(publicSql).not.toContain('CREATE SCHEMA IF NOT EXISTS');
    expect(publicSql).not.toContain('SET search_path TO');
    expect(publicSql).toContain('CREATE TABLE IF NOT EXISTS sema (');

    const izoleSql = postgresSemaSql('magaza_kuyumcu_ankara');
    expect(izoleSql).toContain('CREATE SCHEMA IF NOT EXISTS "magaza_kuyumcu_ankara";');
    expect(izoleSql).toContain('SET search_path TO "magaza_kuyumcu_ankara";');
    expect(izoleSql).toContain('CREATE TABLE IF NOT EXISTS sema (');

    expect(() => postgresSemaSql('gecersiz_sema')).toThrow(IsHatasi);
    expect(() => postgresSemaSql('magaza_kuyumcu"; DROP SCHEMA public CASCADE;--')).toThrow(
      IsHatasi,
    );
  });

  it('BulutVeritabani semaAdi ayarını okur, kaydeder ve geçersiz şema adını reddeder', () => {
    const magaza = new Magaza(':memory:');
    try {
      const bulut = new BulutVeritabani(magaza);
      expect(bulut.durum().semaAdi).toBe('public');
      expect(bulut.ayarlarOku().semaAdi).toBe('public');

      const durum = bulut.ayarlariKaydet({
        url: 'https://ornek.supabase.co',
        anahtar: 'service-role-secret-key',
        otomatikSenkron: true,
        semaAdi: 'magaza_kuyumcu_ankara',
      });
      expect(durum.semaAdi).toBe('magaza_kuyumcu_ankara');
      expect(bulut.ayarlarOku().semaAdi).toBe('magaza_kuyumcu_ankara');

      // Yeniden başlatıldığında (kalıcı ayar tablosundan) semaAdi korunur
      const yenidenBulut = new BulutVeritabani(magaza);
      expect(yenidenBulut.durum().semaAdi).toBe('magaza_kuyumcu_ankara');
      expect(yenidenBulut.ayarlarOku().semaAdi).toBe('magaza_kuyumcu_ankara');

      expect(() =>
        bulut.ayarlariKaydet({
          url: 'https://ornek.supabase.co',
          semaAdi: 'saldiri_semasi; DROP TABLE fis;',
        }),
      ).toThrow(IsHatasi);
    } finally {
      magaza.kapat();
    }
  });
});
