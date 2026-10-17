import {
  SEHIR_KUR_PROFILLERI,
  oranDogrula,
  sehirKurlariniHesapla,
  sehirProfiliBul,
  type MagazaSehirKurAyari,
  type SehirKodu,
  type SehirKurProfili,
} from '../shared/sehirKurMimarisi';
import type { Kurlar } from '../shared/tipler';
import type { Magaza } from './magaza';

const SEHIR_KUR_AYAR_ANAHTARI = 'sehir_kur_profili';

const VARSAYILAN_SEHIR_AYARI: MagazaSehirKurAyari = {
  sehirKodu: 'bingol',
  ekAlisMakasOran: '0',
  ekSatisMakasOran: '0',
  otomatikYedekKaynak: true,
  guncelleme: new Date(0).toISOString(),
};

export class SehirKurMerkezi {
  constructor(private readonly magaza: Magaza) {}

  profiller(): readonly SehirKurProfili[] {
    return SEHIR_KUR_PROFILLERI;
  }

  ayarOku(): MagazaSehirKurAyari {
    const satir = this.magaza.db
      .prepare('SELECT deger FROM ayar WHERE anahtar = ?')
      .get(SEHIR_KUR_AYAR_ANAHTARI) as { deger?: string } | undefined;

    if (!satir?.deger) {
      return { ...VARSAYILAN_SEHIR_AYARI };
    }
    try {
      const kayitli = JSON.parse(satir.deger) as Partial<MagazaSehirKurAyari>;
      const profil = sehirProfiliBul(String(kayitli.sehirKodu ?? 'bingol'));
      const ekAlis = oranDogrula(String(kayitli.ekAlisMakasOran ?? '0'), 'Ek alış oranı').toString();
      const ekSatis = oranDogrula(String(kayitli.ekSatisMakasOran ?? '0'), 'Ek satış oranı').toString();
      return {
        sehirKodu: profil.kod,
        ekAlisMakasOran: ekAlis,
        ekSatisMakasOran: ekSatis,
        otomatikYedekKaynak: kayitli.otomatikYedekKaynak !== false,
        guncelleme: typeof kayitli.guncelleme === 'string' ? kayitli.guncelleme : VARSAYILAN_SEHIR_AYARI.guncelleme,
      };
    } catch {
      return { ...VARSAYILAN_SEHIR_AYARI };
    }
  }

  ayarKaydet(girdi: {
    sehirKodu: SehirKodu;
    ekAlisMakasOran?: string;
    ekSatisMakasOran?: string;
    otomatikYedekKaynak?: boolean;
  }): { ayar: MagazaSehirKurAyari; profil: SehirKurProfili; onizlemeKurlar: Kurlar } {
    const profil = sehirProfiliBul(girdi.sehirKodu);
    const ekAlis = oranDogrula(girdi.ekAlisMakasOran ?? '0', 'Ek alış oranı').toString();
    const ekSatis = oranDogrula(girdi.ekSatisMakasOran ?? '0', 'Ek satış oranı').toString();

    const yeniAyar: MagazaSehirKurAyari = {
      sehirKodu: profil.kod,
      ekAlisMakasOran: ekAlis,
      ekSatisMakasOran: ekSatis,
      otomatikYedekKaynak: girdi.otomatikYedekKaynak !== false,
      guncelleme: new Date().toISOString(),
    };

    // Mevcut kurlar üzerinde şehir hesaplamasının geçerli olduğunu doğrula
    const mevcutKurlar = this.magaza.kurlar();
    const onizlemeKurlar = sehirKurlariniHesapla(
      mevcutKurlar,
      yeniAyar.sehirKodu,
      yeniAyar.ekAlisMakasOran,
      yeniAyar.ekSatisMakasOran,
    );

    this.magaza.db
      .prepare(
        'INSERT INTO ayar (anahtar, deger) VALUES (?, ?) ON CONFLICT(anahtar) DO UPDATE SET deger = excluded.deger',
      )
      .run(SEHIR_KUR_AYAR_ANAHTARI, JSON.stringify(yeniAyar));

    return {
      ayar: yeniAyar,
      profil,
      onizlemeKurlar,
    };
  }

  durum() {
    const ayar = this.ayarOku();
    const profil = sehirProfiliBul(ayar.sehirKodu);
    const onizlemeKurlar = sehirKurlariniHesapla(
      this.magaza.kurlar(),
      ayar.sehirKodu,
      ayar.ekAlisMakasOran,
      ayar.ekSatisMakasOran,
    );
    return {
      aktifAyar: ayar,
      aktifProfil: profil,
      profiller: SEHIR_KUR_PROFILLERI,
      sehirKurlari: onizlemeKurlar,
    };
  }
}
