// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  istemciBaglantiKaydet,
  istemciBaglantiOku,
  istemciBaglantiSifirla,
  sunucuAdresiniTemizle,
} from '../src/shared/istemciBaglanti';
import { IsHatasi } from '../src/shared/sayi';
import { api } from '../src/web/api';
import { BildirimSaglayici } from '../src/web/ortak';
import { UygulamaVeLisansPaneli } from '../src/web/UygulamaVeLisansPaneli';
import {
  apkIndirmeAdresiUret,
  GuncellemeCubugu,
  mobilGuncellemeDenetle,
  type MasaustuGuncellemeDurumu,
} from '../src/web/GuncellemeCubugu';

describe('sunucuAdresiniTemizle ve istemciBaglanti', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('boş adresi korur, HTTPS ve localhost kabul eder, dış HTTP adresini IsHatasi ile reddeder', () => {
    expect(sunucuAdresiniTemizle('')).toBe('');
    expect(sunucuAdresiniTemizle('   ')).toBe('');
    expect(sunucuAdresiniTemizle('https://kuyumcu.ornek.com/')).toBe('https://kuyumcu.ornek.com');
    expect(sunucuAdresiniTemizle('https://api.kuyumcu.com:8443/v1/')).toBe('https://api.kuyumcu.com:8443/v1');
    expect(sunucuAdresiniTemizle('http://127.0.0.1:8787/')).toBe('http://127.0.0.1:8787');
    expect(sunucuAdresiniTemizle('http://localhost:8787/')).toBe('http://localhost:8787');

    expect(() => sunucuAdresiniTemizle('http://kuyumcu.ornek.com')).toThrow(IsHatasi);
    expect(() => sunucuAdresiniTemizle('http://192.168.1.20:8787')).toThrow(IsHatasi);
    expect(() => sunucuAdresiniTemizle('https://kullanici:parola@kuyumcu.ornek.com')).toThrow(IsHatasi);
    expect(() => sunucuAdresiniTemizle('gecersiz-adres')).toThrow(IsHatasi);
  });

  it('istemciBaglantiKaydet / istemciBaglantiOku ayarları saklar ve api() başlık ile URL davranışını günceller', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ tamam: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    expect(istemciBaglantiOku()).toEqual({
      sunucuAdresi: '',
      uygulamaAnahtari: '',
      lisansAnahtari: '',
      mobilMod: 'magaza',
    });

    await api('/durum');
    expect(fetchMock).toHaveBeenLastCalledWith('/api/durum', {
      method: 'GET',
      headers: {},
      body: undefined,
    });

    const kaydedilen = istemciBaglantiKaydet({
      sunucuAdresi: 'https://magaza.kuyumcu.com/',
      uygulamaAnahtari: 'gizli-uygulama-anahtari-123456',
      lisansAnahtari: 'KYM1.ornek.imza',
      mobilMod: 'okuyucu',
    });

    expect(kaydedilen).toEqual({
      sunucuAdresi: 'https://magaza.kuyumcu.com',
      uygulamaAnahtari: 'gizli-uygulama-anahtari-123456',
      lisansAnahtari: 'KYM1.ornek.imza',
      mobilMod: 'okuyucu',
    });
    expect(istemciBaglantiOku()).toEqual(kaydedilen);

    await api('/durum');
    expect(fetchMock).toHaveBeenLastCalledWith('https://magaza.kuyumcu.com/api/durum', {
      method: 'GET',
      headers: {
        'X-Kuyumcu-Uygulama-Anahtari': 'gizli-uygulama-anahtari-123456',
        'X-Kuyumcu-Lisans': 'KYM1.ornek.imza',
      },
      body: undefined,
    });

    istemciBaglantiSifirla();
    expect(istemciBaglantiOku().sunucuAdresi).toBe('');
  });
});

describe('UygulamaVeLisansPaneli arayüzü', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    localStorage.clear();
    sessionStorage.clear();
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    localStorage.clear();
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  async function yaz(etiket: string, deger: string) {
    await act(async () => {
      const input = host.querySelector<HTMLInputElement>(`input[aria-label="${etiket}"]`);
      expect(input).not.toBeNull();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input!, deger);
      input!.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  async function sec(etiket: string, deger: string) {
    await act(async () => {
      const select = host.querySelector<HTMLSelectElement>(`select[aria-label="${etiket}"]`);
      expect(select).not.toBeNull();
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(select!, deger);
      select!.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  async function tikla(metin: string) {
    await act(async () => {
      const dugme = [...host.querySelectorAll('button')].find((b) => b.textContent === metin);
      expect(dugme).toBeDefined();
      dugme!.click();
    });
  }

  it('uygulama sürümü, lisans durumu, lisans etkinleştirme, yeni mağaza lisansı üretme ve bağlantı ayarlarını çalıştırır', async () => {
    const istekler: Array<{ url: string; method: string; body?: unknown }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        istekler.push({ url, method, body });

        if (url === '/api/uygulama/bilgi') {
          return new Response(
            JSON.stringify({
              surum: '0.2.0',
              minUyumluSurum: '0.1.0',
              semaSurumu: 15,
              sadeceApi: true,
              anahtarKorumali: true,
              lisans: {
                etkin: false,
                gecerli: true,
                suresiDoldu: false,
                kalanGun: null,
                magazaKodu: null,
                magazaAdi: null,
                paket: null,
                bitisTarihi: null,
                cihazSiniri: null,
                semaAdi: 'public',
                mesaj: 'Yerel mağaza modu.',
              },
            }),
            { status: 200 },
          );
        }

        if (url === '/api/lisans/durum') {
          return new Response(
            JSON.stringify({
              etkin: false,
              gecerli: true,
              suresiDoldu: false,
              kalanGun: null,
              magazaKodu: null,
              magazaAdi: null,
              paket: null,
              bitisTarihi: null,
              cihazSiniri: null,
              semaAdi: 'public',
              mesaj: 'Yerel mağaza modu.',
            }),
            { status: 200 },
          );
        }

        if (url === '/api/lisans/anahtar' && method === 'PUT') {
          return new Response(
            JSON.stringify({
              etkin: true,
              gecerli: true,
              suresiDoldu: false,
              kalanGun: 365,
              magazaKodu: 'altinbas_merkez',
              magazaAdi: 'Altınbaş Kuyumculuk',
              paket: 'kurumsal',
              bitisTarihi: '2027-12-31',
              cihazSiniri: 10,
              semaAdi: 'magaza_altinbas_merkez',
              mesaj: 'Lisans etkin (365 gün kaldı).',
            }),
            { status: 200 },
          );
        }

        if (url === '/api/lisans/uret' && method === 'POST') {
          return new Response(
            JSON.stringify({
              anahtar: 'KYM1.eyJtYWdhemFLb2R1IjoiYWx0aW5iYXNfbWVya2V6In0.imza123',
              veri: {
                surum: 1,
                magazaKodu: body.magazaKodu,
                magazaAdi: body.magazaAdi,
                paket: body.paket,
                bitisTarihi: body.bitisTarihi,
                cihazSiniri: 5,
                semaAdi: `magaza_${body.magazaKodu}`,
                olusturma: '2026-10-17T10:00:00.000Z',
              },
            }),
            { status: 200 },
          );
        }

        return new Response(JSON.stringify({}), { status: 200 });
      }),
    );

    await act(async () => {
      root.render(createElement(BildirimSaglayici, null, createElement(UygulamaVeLisansPaneli)));
    });

    await vi.waitFor(() => {
      expect(host.textContent).toContain('v0.2.0');
      expect(host.textContent).toContain('Şema 15');
      expect(host.textContent).toContain('Kapalı API (Sadece Uygulama)');
    });

    // 1. Yeni mağaza lisansı üretme
    await yaz('Mağaza Kodu', 'altinbas_merkez');
    await yaz('Mağaza Adı', 'Altınbaş Kuyumculuk');
    await sec('Abonelik Paketi', 'kurumsal');
    await yaz('Abonelik Bitiş Tarihi', '2027-12-31');
    await tikla('Yeni mağaza lisansı üret');

    await vi.waitFor(() => {
      expect(host.textContent).toContain('KYM1.eyJtYWdhemFLb2R1IjoiYWx0aW5iYXNfbWVya2V6In0.imza123');
      expect(host.textContent).toContain('magaza_altinbas_merkez');
    });

    expect(istekler.some((i) => i.url === '/api/lisans/uret' && i.method === 'POST')).toBe(true);

    // 2. Lisans anahtarını etkinleştirme
    await yaz('Mağaza Lisans Anahtarı', 'KYM1.eyJtYWdhemFLb2R1IjoiYWx0aW5iYXNfbWVya2V6In0.imza123');
    await tikla('Lisans anahtarını etkinleştir');

    await vi.waitFor(() => {
      expect(host.textContent).toContain('Aktif Mağaza Aboneliği');
      expect(host.textContent).toContain('Altınbaş Kuyumculuk (altinbas_merkez)');
      expect(host.textContent).toContain('365 gün');
    });

    // 3. Uygulama sunucu ve cihaz bağlantı ayarlarını kaydetme
    await yaz('Uygulama Sunucu Adresi', 'https://sunucu.kuyumcu.com/');
    await yaz('Uygulama Kapı Anahtarı', 'kapali-api-anahtari-2026');
    await sec('Mobil Uygulama Modu', 'okuyucu');
    await tikla('Uygulama bağlantı ayarlarını kaydet');

    expect(istemciBaglantiOku()).toEqual({
      sunucuAdresi: 'https://sunucu.kuyumcu.com',
      uygulamaAnahtari: 'kapali-api-anahtari-2026',
      lisansAnahtari: 'KYM1.eyJtYWdhemFLb2R1IjoiYWx0aW5iYXNfbWVya2V6In0.imza123',
      mobilMod: 'okuyucu',
    });
  });

  it('GuncellemeCubugu yeni sürüm algılandığında bildirim gösterir, indirir ve yeniden başlatır', async () => {
    let dinleyici: ((durum: MasaustuGuncellemeDurumu) => void) | null = null;
    const guncellemeIndir = vi.fn(async (): Promise<MasaustuGuncellemeDurumu> => ({
      mevcutSurum: '0.2.0',
      otomatikYedekAktif: true,
      durum: 'indiriliyor',
      yeniSurum: '0.3.0',
      indirilenYuzde: 45,
      sonYedekDosyasi: 'C:/yedek/elle-test.db',
      hata: null,
    }));
    const guncellemeUygula = vi.fn(async () => ({ baslatildi: true }));

    window.kuyumcuMasaustu = {
      masaustuMu: true,
      platform: 'win32',
      oturumBilgisiAl: async () => ({ adres: 'http://127.0.0.1:8787', port: 8787, surum: '0.2.0' }),
      guncellemeDurumuAl: async () => ({
        mevcutSurum: '0.2.0',
        otomatikYedekAktif: true,
        durum: 'yeni-surum-var',
        yeniSurum: '0.3.0',
        indirilenYuzde: 0,
        sonYedekDosyasi: null,
        hata: null,
      }),
      guncellemeIndir,
      guncellemeUygula,
      guncellemeDinle: (cb) => {
        dinleyici = cb;
        return () => {
          dinleyici = null;
        };
      },
    };

    try {
      await act(async () => {
        root.render(createElement(GuncellemeCubugu));
      });

      await vi.waitFor(() => {
        expect(host.textContent).toContain('Yeni güncelleme var (v0.3.0), indirilsin mi?');
      });

      await tikla('Evet, İndir');
      expect(guncellemeIndir).toHaveBeenCalledTimes(1);
      expect(host.textContent).toContain('Yeni sürüm indiriliyor... %45');

      await act(async () => {
        dinleyici?.({
          mevcutSurum: '0.2.0',
          otomatikYedekAktif: true,
          durum: 'indirildi',
          yeniSurum: '0.3.0',
          indirilenYuzde: 100,
          sonYedekDosyasi: 'C:/yedek/elle-test.db',
          hata: null,
        });
      });

      expect(host.textContent).toContain('Yeni sürüm (v0.3.0) hazır!');
      await tikla('Şimdi Yeniden Başlat ve Kur');
      expect(guncellemeUygula).toHaveBeenCalledTimes(1);
    } finally {
      delete window.kuyumcuMasaustu;
    }
  });

  it('mobilGuncellemeDenetle sunucu veya GitHub üzerinden yeni telefon sürümünü algılar ve APK bağlantısını üretir', async () => {
    expect(apkIndirmeAdresiUret('0.3.0')).toBe(
      'https://github.com/r-alei/kuyumcu/releases/download/v0.3.0/Kuyumcu-Yonetim-0.3.0.apk',
    );

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.endsWith('/api/uygulama/bilgi')) {
          return new Response(
            JSON.stringify({
              surum: '0.3.0',
              minUyumluSurum: '0.1.0',
              semaSurumu: 15,
              sadeceApi: false,
              anahtarKorumali: false,
              lisans: { etkin: false, gecerli: true, suresiDoldu: false, kalanGun: null, magazaKodu: null, magazaAdi: null, paket: null, bitisTarihi: null, cihazSiniri: null, semaAdi: 'public', mesaj: '' },
            }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );

    const sonuc = await mobilGuncellemeDenetle();
    expect(sonuc).toEqual({
      guncellemeVar: true,
      mevcutSurum: '0.2.0',
      yeniSurum: '0.3.0',
      apkIndirmeAdresi: 'https://github.com/r-alei/kuyumcu/releases/download/v0.3.0/Kuyumcu-Yonetim-0.3.0.apk',
    });
  });
});
