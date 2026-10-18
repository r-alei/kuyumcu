import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { uygulamaKur } from '../server/app';
import { Magaza } from '../server/magaza';
import { Yedekler } from '../server/yedek';
import { kurAyariDegisti, kurZamanlayici, sarrafiyeCanliDurdur } from '../server/kurKaynagi';
import { IsHatasi } from '../shared/sayi';

export const MASAUSTU_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' http://127.0.0.1:* ws://127.0.0.1:*; object-src 'none'; frame-ancestors 'none'";

export interface MasaustuBaslatSecenekleri {
  veriDizini: string;
  yedekDizini?: string;
  webDizini?: string;
  uygulamaAnahtari?: string;
  /**
   * Açılışta kur çekme ve kaynak zamanlayıcısı (index.ts ile aynı). Varsayılan gerçek
   * `kurZamanlayici`; testler ağ isteği olmaması için `false` ya da sahte başlatıcı verir.
   */
  kurZamanlayici?: false | ((magaza: Magaza) => () => void);
}

export interface MasaustuOturumu {
  adres: string;
  port: number;
  uygulamaAnahtari: string;
  magaza: Magaza;
  yedekler: Yedekler;
}

export class MasaustuMotoru {
  private app: FastifyInstance | null = null;
  private magaza: Magaza | null = null;
  private yedekler: Yedekler | null = null;
  private yedekDurdur: (() => void) | null = null;
  private kurDurdur: (() => void) | null = null;
  private aktifOturum: MasaustuOturumu | null = null;

  guvenlikBasliklari(): Record<string, string> {
    return {
      'Content-Security-Policy': MASAUSTU_CSP,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
    };
  }

  hariciUrlIzniVarMi(hedefUrl: string, yerelAdres: string): boolean {
    if (typeof hedefUrl !== 'string' || typeof yerelAdres !== 'string') return false;
    const temizHedef = hedefUrl.trim();
    const temizYerel = yerelAdres.trim();
    if (!temizHedef || !temizYerel) return false;
    try {
      const yerel = new URL(temizYerel);
      const hedef = new URL(temizHedef);
      if (yerel.protocol !== 'http:' || yerel.hostname !== '127.0.0.1' || !yerel.port) {
        return false;
      }
      if (
        hedef.protocol !== 'http:' ||
        hedef.hostname !== '127.0.0.1' ||
        hedef.port !== yerel.port ||
        hedef.username !== '' ||
        hedef.password !== '' ||
        hedef.origin !== yerel.origin
      ) {
        return false;
      }
      return temizHedef.startsWith(yerel.origin);
    } catch {
      return false;
    }
  }

  async baslat(secenek: MasaustuBaslatSecenekleri): Promise<MasaustuOturumu> {
    if (this.app || this.magaza) {
      throw new IsHatasi('Masaüstü motoru zaten çalışıyor.');
    }
    if (!secenek?.veriDizini || !secenek.veriDizini.trim()) {
      throw new IsHatasi('Masaüstü veri dizini belirtilmelidir.');
    }

    const uygulamaAnahtari =
      secenek.uygulamaAnahtari !== undefined
        ? secenek.uygulamaAnahtari.trim()
        : randomBytes(32).toString('hex');

    if (uygulamaAnahtari.length < 16) {
      throw new IsHatasi('Masaüstü uygulama anahtarı en az 16 karakter olmalıdır.');
    }

    const veriDizini = resolve(secenek.veriDizini);
    mkdirSync(veriDizini, { recursive: true });

    const magaza = new Magaza(resolve(veriDizini, 'kuyumcu.db'));
    this.magaza = magaza;

    try {
      const yedekler = new Yedekler(
        magaza,
        secenek.yedekDizini ? { disDizin: resolve(secenek.yedekDizini) } : {},
      );
      this.yedekler = yedekler;
      this.yedekDurdur = yedekler.zamanlayici();

      const app = uygulamaKur(magaza, {
        webDizini: secenek.webDizini ? resolve(secenek.webDizini) : undefined,
        gunluk: false,
        yedekler,
        kimlik: true,
        // Ayarlar'da kur kaynağı değişince eski yayın bırakılır, yeni adaptör hemen başlar.
        kurAyariDegisti: () => kurAyariDegisti(magaza),
      });
      this.app = app;

      const basliklar = this.guvenlikBasliklari();
      app.addHook('onSend', async (_istek, yanit, payload) => {
        for (const [anahtar, deger] of Object.entries(basliklar)) {
          yanit.header(anahtar, deger);
        }
        return payload;
      });

      // Yalnızca yerel loopback (127.0.0.1) ve dinamik boş port (0) üzerinde dinler.
      await app.listen({ host: '127.0.0.1', port: 0 });
      const kurBaslat = secenek.kurZamanlayici ?? kurZamanlayici;
      if (kurBaslat) this.kurDurdur = kurBaslat(magaza);
      const adresBilgisi = app.server.address() as AddressInfo | null;
      if (!adresBilgisi || typeof adresBilgisi !== 'object' || !adresBilgisi.port) {
        throw new IsHatasi('Masaüstü yerel sunucu portu alınamadı.');
      }

      const port = adresBilgisi.port;
      const adres = `http://127.0.0.1:${port}`;
      const oturum: MasaustuOturumu = {
        adres,
        port,
        uygulamaAnahtari,
        magaza,
        yedekler,
      };
      this.aktifOturum = oturum;
      return oturum;
    } catch (hata) {
      await this.kapat();
      throw hata;
    }
  }

  async kapat(): Promise<void> {
    // Kur zamanlayıcısı ve canlı kur bağlantısı kapanan veritabanına yazmasın.
    if (this.kurDurdur) {
      const durdur = this.kurDurdur;
      this.kurDurdur = null;
      try { durdur(); } catch { /* Zamanlayıcı durdurma hatası kapatmayı kesmez */ }
    }
    if (this.magaza) sarrafiyeCanliDurdur();
    if (this.yedekDurdur) {
      const durdur = this.yedekDurdur;
      this.yedekDurdur = null;
      try {
        durdur();
      } catch {
        // Zamanlayıcı durdurma hatası kapatmayı kesmez
      }
    }
    if (this.app) {
      const app = this.app;
      this.app = null;
      await app.close();
    }
    if (this.magaza) {
      const magaza = this.magaza;
      this.magaza = null;
      magaza.kapat();
    }
    this.yedekler = null;
    this.aktifOturum = null;
  }
}
