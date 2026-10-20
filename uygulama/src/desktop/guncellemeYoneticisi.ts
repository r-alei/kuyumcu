import { createHash, timingSafeEqual } from 'node:crypto';
import type { Magaza } from '../server/magaza';
import { GUNCEL_SEMA_SURUMU } from '../server/sema';
import type { Yedekler } from '../server/yedek';
import { IsHatasi } from '../shared/sayi';
import { surumKarsilastir, surumParcala } from '../shared/uygulamaKapisi';

export interface SurumManifesti {
  surum: string;
  minUyumluSurum: string;
  semaSurumu: number;
  yayinTarihi: string;
  paketUrl: string;
  sha256: string;
  zorunlu: boolean;
  degisiklikler: string[];
}

export interface GuncellemeKontrolSonucu {
  guncellemeVar: boolean;
  zorunlu: boolean;
  mevcutSurum: string;
  yeniSurum: string;
  semaYukseltmeGerekli: boolean;
  degisiklikler: string[];
}

export class GuncellemeYoneticisi {
  manifestDogrula(ham: unknown): SurumManifesti {
    if (!ham || typeof ham !== 'object' || Array.isArray(ham)) {
      throw new IsHatasi('Güncelleme manifesti geçerli bir nesne olmalıdır.');
    }

    const aday = ham as Record<string, unknown>;
    if (typeof aday.surum !== 'string' || !aday.surum.trim()) {
      throw new IsHatasi('Manifest sürüm alanı geçersiz.');
    }
    if (typeof aday.minUyumluSurum !== 'string' || !aday.minUyumluSurum.trim()) {
      throw new IsHatasi('Manifest minimum uyumlu sürüm alanı geçersiz.');
    }

    const surum = aday.surum.trim();
    const minUyumluSurum = aday.minUyumluSurum.trim();
    surumParcala(surum);
    surumParcala(minUyumluSurum);

    if (surumKarsilastir(minUyumluSurum, surum) > 0) {
      throw new IsHatasi('Minimum uyumlu sürüm paket sürümünden büyük olamaz.');
    }

    if (
      typeof aday.semaSurumu !== 'number' ||
      !Number.isInteger(aday.semaSurumu) ||
      aday.semaSurumu < 1
    ) {
      throw new IsHatasi('Manifest şema sürümü pozitif bir tam sayı olmalıdır.');
    }

    if (
      typeof aday.yayinTarihi !== 'string' ||
      !aday.yayinTarihi.trim() ||
      Number.isNaN(Date.parse(aday.yayinTarihi))
    ) {
      throw new IsHatasi('Manifest yayın tarihi geçersiz.');
    }

    if (typeof aday.paketUrl !== 'string' || !aday.paketUrl.trim()) {
      throw new IsHatasi('Manifest paket URL alanı boş olamaz.');
    }
    let url: URL;
    try {
      url = new URL(aday.paketUrl.trim());
    } catch {
      throw new IsHatasi('Manifest paket URL biçimi geçersiz.');
    }
    if (url.protocol !== 'https:' || !url.hostname) {
      throw new IsHatasi('Güncelleme paketi yalnızca güvenli https:// adresi üzerinden indirilebilir.');
    }

    if (typeof aday.sha256 !== 'string' || !/^[a-fA-F0-9]{64}$/.test(aday.sha256.trim())) {
      throw new IsHatasi('Manifest SHA-256 özeti 64 haneli hex biçiminde olmalıdır.');
    }

    if (typeof aday.zorunlu !== 'boolean') {
      throw new IsHatasi('Manifest zorunlu alanı mantıksal (boolean) değer olmalıdır.');
    }

    if (
      !Array.isArray(aday.degisiklikler) ||
      !aday.degisiklikler.every(satir => typeof satir === 'string' && satir.trim().length > 0)
    ) {
      throw new IsHatasi('Manifest değişiklikler listesi geçersiz.');
    }

    return {
      surum,
      minUyumluSurum,
      semaSurumu: aday.semaSurumu,
      yayinTarihi: aday.yayinTarihi.trim(),
      paketUrl: url.toString(),
      sha256: aday.sha256.trim().toLowerCase(),
      zorunlu: aday.zorunlu,
      degisiklikler: aday.degisiklikler.map(satir => satir.trim()),
    };
  }

  guncellemeKontrolEt(mevcutSurum: string, manifest: SurumManifesti): GuncellemeKontrolSonucu {
    if (typeof mevcutSurum !== 'string' || !mevcutSurum.trim()) {
      throw new IsHatasi('Mevcut uygulama sürümü geçersiz.');
    }
    const temizMevcut = mevcutSurum.trim();
    surumParcala(temizMevcut);
    const dogrulanmis = this.manifestDogrula(manifest);

    const guncellemeVar = surumKarsilastir(dogrulanmis.surum, temizMevcut) > 0;
    const eskiKaldi = surumKarsilastir(temizMevcut, dogrulanmis.minUyumluSurum) < 0;

    return {
      guncellemeVar,
      zorunlu: guncellemeVar ? dogrulanmis.zorunlu || eskiKaldi : false,
      mevcutSurum: temizMevcut,
      yeniSurum: dogrulanmis.surum,
      semaYukseltmeGerekli: dogrulanmis.semaSurumu > GUNCEL_SEMA_SURUMU,
      degisiklikler: [...dogrulanmis.degisiklikler],
    };
  }

  paketButunlugunuDogrula(paketIcerik: Buffer | Uint8Array, beklenenSha256: string): boolean {
    if (!(paketIcerik instanceof Uint8Array) || paketIcerik.byteLength === 0) {
      throw new IsHatasi('Güncelleme paketi içeriği boş olamaz.');
    }
    if (typeof beklenenSha256 !== 'string' || !/^[a-fA-F0-9]{64}$/.test(beklenenSha256.trim())) {
      throw new IsHatasi('Beklenen SHA-256 özeti 64 haneli hex olmalıdır.');
    }

    const hesaplananHex = createHash('sha256').update(paketIcerik).digest('hex').toLowerCase();
    const beklenenHex = beklenenSha256.trim().toLowerCase();

    const hesaplananTampon = Buffer.from(hesaplananHex, 'hex');
    const beklenenTampon = Buffer.from(beklenenHex, 'hex');

    if (
      hesaplananTampon.length !== beklenenTampon.length ||
      !timingSafeEqual(hesaplananTampon, beklenenTampon)
    ) {
      throw new IsHatasi('Güncelleme paketi doğrulaması başarısız (SHA-256 uyuşmazlığı).');
    }

    return true;
  }

  guncellemeOncesiGuvenliHazirlik(
    magaza: Magaza,
    yedekler: Yedekler,
    yeniManifest: SurumManifesti,
    paketIcerik: Buffer | Uint8Array,
  ): { yedekDosyasi: string; dogrulananSurum: string } {
    const dogrulanmis = this.manifestDogrula(yeniManifest);
    this.paketButunlugunuDogrula(paketIcerik, dogrulanmis.sha256);

    const semaSatiri = magaza.db.prepare('SELECT surum FROM sema').get() as
      | { surum?: number }
      | undefined;
    if (!semaSatiri || typeof semaSatiri.surum !== 'number') {
      throw new IsHatasi('Güncelleme öncesi mağaza veritabanı bütünlüğü doğrulanamadı.');
    }

    const yedekKaydi = yedekler.olustur('elle');
    const yedekDosyasi = yedekler.dosyaYolu(yedekKaydi.ad);

    return {
      yedekDosyasi,
      dogrulananSurum: dogrulanmis.surum,
    };
  }

  guncellemeOncesiYedekAl(
    magaza: Magaza,
    yedekler: Yedekler,
    hedefSurum: string,
  ): { yedekDosyasi: string; hedefSurum: string } {
    if (typeof hedefSurum !== 'string' || !hedefSurum.trim()) {
      throw new IsHatasi('Hedef güncelleme sürümü geçersiz.');
    }
    const temizSurum = hedefSurum.trim();
    surumParcala(temizSurum);

    const semaSatiri = magaza.db.prepare('SELECT surum FROM sema').get() as
      | { surum?: number }
      | undefined;
    if (!semaSatiri || typeof semaSatiri.surum !== 'number') {
      throw new IsHatasi('Güncelleme öncesi mağaza veritabanı bütünlüğü doğrulanamadı.');
    }

    const yedekKaydi = yedekler.olustur('elle');
    const yedekDosyasi = yedekler.dosyaYolu(yedekKaydi.ad);
    return { yedekDosyasi, hedefSurum: temizSurum };
  }
}
