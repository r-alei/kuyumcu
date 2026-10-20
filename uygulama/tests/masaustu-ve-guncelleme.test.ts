import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuncellemeYoneticisi, type SurumManifesti } from '../src/desktop/guncellemeYoneticisi';
import { MASAUSTU_CSP, MasaustuMotoru } from '../src/desktop/masaustuMotoru';
import { Magaza } from '../src/server/magaza';
import { GUNCEL_SEMA_SURUMU } from '../src/server/sema';
import { Yedekler, yedekDogrula } from '../src/server/yedek';
import { IsHatasi } from '../src/shared/sayi';

const geciciDizinler: string[] = [];

function geciciKlasorOlustur(): string {
  const kok = mkdtempSync(join(tmpdir(), 'kuyumcu-masaustu-test-'));
  geciciDizinler.push(kok);
  return kok;
}

afterEach(() => {
  while (geciciDizinler.length > 0) {
    const dizin = geciciDizinler.pop()!;
    rmSync(dizin, { recursive: true, force: true });
  }
});

describe('MasaustuMotoru', () => {
  it('yalnızca 127.0.0.1 loopback ve dinamik port üzerinde başlar, CSP başlıklarını döner ve temiz kapanır', async () => {
    const kok = geciciKlasorOlustur();
    const veriDizini = join(kok, 'canli-veri');
    const yedekDizini = join(kok, 'dis-yedek');
    const motor = new MasaustuMotoru();

    const oturum = await motor.baslat({ veriDizini, yedekDizini, kurZamanlayici: false });
    try {
      expect(oturum.port).toBeGreaterThan(0);
      expect(oturum.adres).toBe(`http://127.0.0.1:${oturum.port}`);
      expect(oturum.uygulamaAnahtari).toMatch(/^[a-f0-9]{64}$/);
      expect(existsSync(join(veriDizini, 'kuyumcu.db'))).toBe(true);

      const basliklar = motor.guvenlikBasliklari();
      expect(basliklar['Content-Security-Policy']).toBe(MASAUSTU_CSP);
      expect(basliklar['Content-Security-Policy']).toContain("default-src 'self'");
      expect(basliklar['Content-Security-Policy']).toContain("frame-ancestors 'none'");

      const yanit = await fetch(`${oturum.adres}/api/oturum`);
      expect(yanit.status).toBe(200);
      expect(yanit.headers.get('content-security-policy')).toBe(MASAUSTU_CSP);
      expect(yanit.headers.get('x-frame-options')).toBe('DENY');
    } finally {
      await motor.kapat();
    }

    await expect(fetch(`${oturum.adres}/api/oturum`)).rejects.toThrow();
  });

  it('açılışta kur zamanlayıcısını mağazayla başlatır ve kapanışta durdurur', async () => {
    const kok = geciciKlasorOlustur();
    const motor = new MasaustuMotoru();
    const durdur = vi.fn();
    const baslat = vi.fn((_magaza: unknown) => durdur);
    const oturum = await motor.baslat({ veriDizini: join(kok, 'kur'), kurZamanlayici: baslat });
    expect(baslat).toHaveBeenCalledTimes(1);
    expect(baslat.mock.calls[0][0]).toBe(oturum.magaza);
    expect(durdur).not.toHaveBeenCalled();
    await motor.kapat();
    expect(durdur).toHaveBeenCalledTimes(1);
  });

  it('harici web sitelerine navigasyonu engeller ve yalnız yerel oturum adresine izin verir', () => {
    const motor = new MasaustuMotoru();
    const yerelAdres = 'http://127.0.0.1:54321';

    expect(motor.hariciUrlIzniVarMi('http://127.0.0.1:54321/', yerelAdres)).toBe(true);
    expect(motor.hariciUrlIzniVarMi('http://127.0.0.1:54321/#/ayarlar', yerelAdres)).toBe(true);
    expect(motor.hariciUrlIzniVarMi('http://127.0.0.1:54321/api/oturum', yerelAdres)).toBe(true);

    expect(motor.hariciUrlIzniVarMi('https://google.com', yerelAdres)).toBe(false);
    expect(motor.hariciUrlIzniVarMi('https://instagram.com', yerelAdres)).toBe(false);
    expect(motor.hariciUrlIzniVarMi('http://127.0.0.1:9999/', yerelAdres)).toBe(false);
    expect(motor.hariciUrlIzniVarMi('http://localhost:54321/', yerelAdres)).toBe(false);
    expect(motor.hariciUrlIzniVarMi('http://127.0.0.1:54321@evil.com/', yerelAdres)).toBe(false);
    expect(motor.hariciUrlIzniVarMi('file:///C:/Windows/System32/cmd.exe', yerelAdres)).toBe(false);
    expect(motor.hariciUrlIzniVarMi('javascript:alert(1)', yerelAdres)).toBe(false);
  });

  it('kısa uygulama anahtarını reddeder ve özel geçerli anahtarı kabul eder', async () => {
    const kok = geciciKlasorOlustur();
    const motor = new MasaustuMotoru();

    await expect(
      motor.baslat({ veriDizini: join(kok, 'v1'), uygulamaAnahtari: 'kisa-anahtar', kurZamanlayici: false }),
    ).rejects.toThrow(IsHatasi);

    const ozelAnahtar = 'masaustu-ozel-guvenli-anahtar-2026';
    const oturum = await motor.baslat({
      veriDizini: join(kok, 'v2'),
      uygulamaAnahtari: ozelAnahtar,
      kurZamanlayici: false,
    });
    try {
      expect(oturum.uygulamaAnahtari).toBe(ozelAnahtar);
    } finally {
      await motor.kapat();
    }
  });
});

describe('GuncellemeYoneticisi', () => {
  const ornekPaket = Buffer.from('kuyumcu-masaustu-imzali-paket-v0.3.0-icerigi', 'utf8');
  const ornekSha256 = createHash('sha256').update(ornekPaket).digest('hex');

  const gecerliManifest = (degisiklik: Partial<SurumManifesti> = {}): SurumManifesti => ({
    surum: '0.3.0',
    minUyumluSurum: '0.2.0',
    semaSurumu: GUNCEL_SEMA_SURUMU,
    yayinTarihi: '2026-10-17T12:00:00.000Z',
    paketUrl: 'https://guncelleme.kuyumcu.com.tr/surumler/kuyumcu-0.3.0.exe',
    sha256: ornekSha256,
    zorunlu: false,
    degisiklikler: ['Cari mutabakat hızlandırıldı', 'Yeni barkod etiketi şablonu eklendi'],
    ...degisiklik,
  });

  it('manifest doğrulaması HTTPS olmayan paket adreslerini ve bozuk alanları reddeder', () => {
    const yonetici = new GuncellemeYoneticisi();
    const temiz = yonetici.manifestDogrula(gecerliManifest({ sha256: ornekSha256.toUpperCase() }));
    expect(temiz.sha256).toBe(ornekSha256);
    expect(temiz.surum).toBe('0.3.0');

    expect(() =>
      yonetici.manifestDogrula(
        gecerliManifest({ paketUrl: 'http://guncelleme.kuyumcu.com.tr/kuyumcu-0.3.0.exe' }),
      ),
    ).toThrow(/https:\/\//i);

    expect(() =>
      yonetici.manifestDogrula(gecerliManifest({ sha256: '123456' })),
    ).toThrow(/SHA-256/);

    expect(() =>
      yonetici.manifestDogrula(gecerliManifest({ surum: '0.2.0', minUyumluSurum: '0.3.0' })),
    ).toThrow(IsHatasi);

    expect(() =>
      yonetici.manifestDogrula(gecerliManifest({ semaSurumu: 0 })),
    ).toThrow(IsHatasi);
  });

  it('yeni sürüm, zorunlu güncelleme ve şema yükseltme gereksinimini doğru tespit eder', () => {
    const yonetici = new GuncellemeYoneticisi();
    const manifest = gecerliManifest({
      surum: '0.3.0',
      minUyumluSurum: '0.2.0',
      semaSurumu: GUNCEL_SEMA_SURUMU + 1,
    });

    const guncelKontrol = yonetici.guncellemeKontrolEt('0.2.0', manifest);
    expect(guncelKontrol).toEqual({
      guncellemeVar: true,
      zorunlu: false,
      mevcutSurum: '0.2.0',
      yeniSurum: '0.3.0',
      semaYukseltmeGerekli: true,
      degisiklikler: manifest.degisiklikler,
    });

    const eskiIstemciKontrol = yonetici.guncellemeKontrolEt('0.1.0', manifest);
    expect(eskiIstemciKontrol.guncellemeVar).toBe(true);
    expect(eskiIstemciKontrol.zorunlu).toBe(true);

    const ayniSurumKontrol = yonetici.guncellemeKontrolEt('0.3.0', manifest);
    expect(ayniSurumKontrol.guncellemeVar).toBe(false);
    expect(ayniSurumKontrol.zorunlu).toBe(false);
  });

  it('SHA-256 paket bütünlüğünü doğrular ve kurcalanmış paketi reddeder', () => {
    const yonetici = new GuncellemeYoneticisi();
    expect(yonetici.paketButunlugunuDogrula(ornekPaket, ornekSha256)).toBe(true);

    const bozukPaket = Buffer.from('kurcalanmis-sahte-paket-icerigi', 'utf8');
    expect(() => yonetici.paketButunlugunuDogrula(bozukPaket, ornekSha256)).toThrow(
      'Güncelleme paketi doğrulaması başarısız (SHA-256 uyuşmazlığı).',
    );
  });

  it('güncelleme öncesi paketi doğrular ve veritabanının tam SQLite yedeğini alır', () => {
    const kok = geciciKlasorOlustur();
    const canliDizin = join(kok, 'canli');
    mkdirSync(canliDizin, { recursive: true });
    const magaza = new Magaza(join(canliDizin, 'kuyumcu.db'));
    const yedekler = new Yedekler(magaza);
    const yonetici = new GuncellemeYoneticisi();

    try {
      magaza.kasaIslem({
        tur: 'acilis',
        hesap: 'KASA',
        birim: 'TRY',
        miktar: '25000.00',
        aciklama: 'Güncelleme öncesi kasa devri',
      });

      const bozukPaket = Buffer.from('bozuk-paket', 'utf8');
      expect(() =>
        yonetici.guncellemeOncesiGuvenliHazirlik(
          magaza,
          yedekler,
          gecerliManifest(),
          bozukPaket,
        ),
      ).toThrow('Güncelleme paketi doğrulaması başarısız (SHA-256 uyuşmazlığı).');
      expect(yedekler.liste()).toHaveLength(0);

      const hazirlik = yonetici.guncellemeOncesiGuvenliHazirlik(
        magaza,
        yedekler,
        gecerliManifest(),
        ornekPaket,
      );
      expect(hazirlik.dogrulananSurum).toBe('0.3.0');
      expect(existsSync(hazirlik.yedekDosyasi)).toBe(true);

      const dogrulama = yedekDogrula(hazirlik.yedekDosyasi);
      expect(dogrulama.ozet.hesapBakiyeleri['KASA:TRY']).toBe('25000');
    } finally {
      magaza.kapat();
    }
  });

  it('guncellemeOncesiYedekAl electron-updater indirmesi öncesi tam SQLite yedeği alır', () => {
    const kok = geciciKlasorOlustur();
    const canliDizin = join(kok, 'canli-oto');
    mkdirSync(canliDizin, { recursive: true });
    const magaza = new Magaza(join(canliDizin, 'kuyumcu.db'));
    const yedekler = new Yedekler(magaza);
    const yonetici = new GuncellemeYoneticisi();

    try {
      magaza.kasaIslem({
        tur: 'acilis',
        hesap: 'KASA',
        birim: 'TRY',
        miktar: '42000.00',
        aciklama: 'Oto güncelleme testi',
      });

      expect(() => yonetici.guncellemeOncesiYedekAl(magaza, yedekler, 'bozuk-surum')).toThrow(
        'Geçersiz sürüm biçimi.',
      );

      const sonuc = yonetici.guncellemeOncesiYedekAl(magaza, yedekler, '0.3.0');
      expect(sonuc.hedefSurum).toBe('0.3.0');
      expect(existsSync(sonuc.yedekDosyasi)).toBe(true);
      const dogrulama = yedekDogrula(sonuc.yedekDosyasi);
      expect(dogrulama.ozet.hesapBakiyeleri['KASA:TRY']).toBe('42000');
    } finally {
      magaza.kapat();
    }
  });
});

describe('Electron kabuk güvenlik yapılandırması', () => {
  it('main.mjs ve preload.mjs izolasyon, sandbox ve dış navigasyon engellerini içerir', () => {
    const mainYolu = fileURLToPath(new URL('../electron/main.mjs', import.meta.url));
    const preloadYolu = fileURLToPath(new URL('../electron/preload.mjs', import.meta.url));
    const mainIcerik = readFileSync(mainYolu, 'utf8');
    const preloadIcerik = readFileSync(preloadYolu, 'utf8');

    expect(mainIcerik).toContain('contextIsolation: true');
    expect(mainIcerik).toContain('nodeIntegration: false');
    expect(mainIcerik).toContain('sandbox: true');
    expect(mainIcerik).toContain('will-navigate');
    expect(mainIcerik).toContain('setWindowOpenHandler');
    expect(preloadIcerik).toContain('contextBridge.exposeInMainWorld');
    expect(mainIcerik).toContain('autoUpdater');
    expect(mainIcerik).toContain('kuyumcu:guncelleme-indir');
    expect(mainIcerik).toContain('kuyumcu:guncelleme-uygula');
    expect(preloadIcerik).toContain('guncellemeIndir');
    expect(preloadIcerik).toContain('guncellemeUygula');
  });
});
