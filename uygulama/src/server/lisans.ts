import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  LISANS_PAKETLERI,
  gecerliSemaAdiMi,
  izoleSemaAdiUret,
  type LisansDurumuOzeti,
  type LisansPaketi,
  type LisansVerisi,
} from '../shared/lisans';
import { hata } from '../shared/sayi';
import type { Magaza } from './magaza';

export const VARSAYILAN_LISANS_SIRRI = 'kuyumcu-varsayilan-lisans-imza-anahtari-2026';

const VARSAYILAN_CIHAZ_SINIRLARI: Record<LisansPaketi, number> = {
  standart: 3,
  profesyonel: 10,
  kurumsal: 50,
};

function bitisZamanDamgasiCoz(bitisTarihi: string): number {
  const temiz = bitisTarihi.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(temiz)) {
    return Date.parse(`${temiz}T23:59:59.999Z`);
  }
  return Date.parse(temiz);
}

export function lisansAnahtariUret(
  girdi: {
    magazaKodu: string;
    magazaAdi: string;
    paket: LisansPaketi;
    bitisTarihi: string;
    cihazSiniri?: number;
  },
  sir?: string,
): { anahtar: string; veri: LisansVerisi } {
  if (!girdi || typeof girdi !== 'object') {
    return hata('Lisans bilgileri gerekli.');
  }
  const magazaKodu = String(girdi.magazaKodu ?? '').trim();
  const magazaAdi = String(girdi.magazaAdi ?? '').trim();
  if (!magazaAdi) {
    return hata('Mağaza adı gerekli.');
  }
  if (!(LISANS_PAKETLERI as readonly string[]).includes(girdi.paket)) {
    return hata('Geçersiz lisans paketi.');
  }
  const bitisTarihi = String(girdi.bitisTarihi ?? '').trim();
  const bitisMs = bitisZamanDamgasiCoz(bitisTarihi);
  if (!bitisTarihi || Number.isNaN(bitisMs)) {
    return hata('Geçerli bir bitiş tarihi gerekli.');
  }
  const cihazSiniri =
    girdi.cihazSiniri !== undefined
      ? Number(girdi.cihazSiniri)
      : VARSAYILAN_CIHAZ_SINIRLARI[girdi.paket];
  if (!Number.isInteger(cihazSiniri) || cihazSiniri < 1) {
    return hata('Cihaz sınırı en az 1 tam sayı olmalıdır.');
  }

  const semaAdi = izoleSemaAdiUret(magazaKodu);
  const veri: LisansVerisi = {
    surum: 1,
    magazaKodu,
    magazaAdi,
    paket: girdi.paket,
    bitisTarihi,
    cihazSiniri,
    semaAdi,
    olusturma: new Date().toISOString(),
  };

  const gizliSir =
    sir?.trim() || process.env.KUYUMCU_LISANS_SIRRI?.trim() || VARSAYILAN_LISANS_SIRRI;
  const govdeB64 = Buffer.from(JSON.stringify(veri), 'utf8').toString('base64url');
  const imzaHex = createHmac('sha256', gizliSir).update(`KYM1.${govdeB64}`).digest('hex');
  return {
    anahtar: `KYM1.${govdeB64}.${imzaHex}`,
    veri,
  };
}

export function lisansAnahtariDogrula(
  anahtar: string,
  sir?: string,
  simdi: Date = new Date(),
): {
  gecerli: boolean;
  suresiDoldu: boolean;
  kalanGun: number;
  veri?: LisansVerisi;
  hata?: string;
} {
  if (typeof anahtar !== 'string' || !anahtar.trim()) {
    return {
      gecerli: false,
      suresiDoldu: false,
      kalanGun: 0,
      hata: 'Lisans anahtarı boş olamaz.',
    };
  }

  const parcalar = anahtar.trim().split('.');
  if (parcalar.length !== 3 || parcalar[0] !== 'KYM1' || !parcalar[1] || !parcalar[2]) {
    return {
      gecerli: false,
      suresiDoldu: false,
      kalanGun: 0,
      hata: 'Geçersiz lisans anahtarı biçimi.',
    };
  }

  const [, govdeB64, gelenImzaHex] = parcalar;
  const gizliSir =
    sir?.trim() || process.env.KUYUMCU_LISANS_SIRRI?.trim() || VARSAYILAN_LISANS_SIRRI;
  const beklenenImzaHex = createHmac('sha256', gizliSir).update(`KYM1.${govdeB64}`).digest('hex');

  const gelenBuf = Buffer.from(gelenImzaHex, 'utf8');
  const beklenenBuf = Buffer.from(beklenenImzaHex, 'utf8');
  if (gelenBuf.length !== beklenenBuf.length || !timingSafeEqual(gelenBuf, beklenenBuf)) {
    return {
      gecerli: false,
      suresiDoldu: false,
      kalanGun: 0,
      hata: 'Lisans anahtarı imzası geçersiz.',
    };
  }

  let aday: unknown;
  try {
    const jsonMetin = Buffer.from(govdeB64, 'base64url').toString('utf8');
    aday = JSON.parse(jsonMetin);
  } catch {
    return {
      gecerli: false,
      suresiDoldu: false,
      kalanGun: 0,
      hata: 'Lisans verisi çözümlenemedi.',
    };
  }

  if (!aday || typeof aday !== 'object') {
    return {
      gecerli: false,
      suresiDoldu: false,
      kalanGun: 0,
      hata: 'Lisans verisi geçersiz.',
    };
  }

  const v = aday as Partial<LisansVerisi>;
  if (
    v.surum !== 1 ||
    typeof v.magazaKodu !== 'string' ||
    !v.magazaKodu.trim() ||
    typeof v.magazaAdi !== 'string' ||
    !v.magazaAdi.trim() ||
    typeof v.paket !== 'string' ||
    !(LISANS_PAKETLERI as readonly string[]).includes(v.paket) ||
    typeof v.bitisTarihi !== 'string' ||
    !v.bitisTarihi.trim() ||
    typeof v.cihazSiniri !== 'number' ||
    !Number.isInteger(v.cihazSiniri) ||
    v.cihazSiniri < 1 ||
    typeof v.semaAdi !== 'string' ||
    v.semaAdi === 'public' ||
    !gecerliSemaAdiMi(v.semaAdi) ||
    typeof v.olusturma !== 'string' ||
    !v.olusturma.trim()
  ) {
    return {
      gecerli: false,
      suresiDoldu: false,
      kalanGun: 0,
      hata: 'Lisans alanları eksik veya geçersiz.',
    };
  }

  const bitisMs = bitisZamanDamgasiCoz(v.bitisTarihi);
  if (Number.isNaN(bitisMs)) {
    return {
      gecerli: false,
      suresiDoldu: false,
      kalanGun: 0,
      hata: 'Lisans bitiş tarihi geçersiz.',
    };
  }

  const veri: LisansVerisi = {
    surum: 1,
    magazaKodu: v.magazaKodu,
    magazaAdi: v.magazaAdi,
    paket: v.paket as LisansPaketi,
    bitisTarihi: v.bitisTarihi,
    cihazSiniri: v.cihazSiniri,
    semaAdi: v.semaAdi,
    olusturma: v.olusturma,
  };

  const farkMs = bitisMs - simdi.getTime();
  if (farkMs < 0) {
    return {
      gecerli: false,
      suresiDoldu: true,
      kalanGun: 0,
      veri,
      hata: 'Mağaza abonelik süresi sona ermiştir.',
    };
  }

  const kalanGun = Math.max(1, Math.ceil(farkMs / 86_400_000));
  return {
    gecerli: true,
    suresiDoldu: false,
    kalanGun,
    veri,
  };
}

export class LisansYoneticisi {
  constructor(
    private readonly magaza: Magaza,
    private readonly sir?: string,
  ) {}

  durum(simdi: Date = new Date()): LisansDurumuOzeti {
    const satir = this.magaza.db
      .prepare("SELECT deger FROM ayar WHERE anahtar = 'lisans_anahtari'")
      .get() as { deger?: string } | undefined;

    if (!satir?.deger) {
      return {
        etkin: false,
        gecerli: true,
        suresiDoldu: false,
        kalanGun: null,
        magazaKodu: null,
        magazaAdi: null,
        paket: null,
        bitisTarihi: null,
        cihazSiniri: null,
        semaAdi: null,
        mesaj: 'Yerel geliştirme / varsayılan mağaza modu etkin.',
      };
    }

    let kayitliAnahtar = '';
    try {
      const cozulmus = JSON.parse(String(satir.deger)) as unknown;
      if (typeof cozulmus === 'string') {
        kayitliAnahtar = cozulmus.trim();
      } else if (
        cozulmus &&
        typeof cozulmus === 'object' &&
        'anahtar' in cozulmus &&
        typeof cozulmus.anahtar === 'string'
      ) {
        kayitliAnahtar = cozulmus.anahtar.trim();
      }
    } catch {
      kayitliAnahtar = String(satir.deger).trim();
    }

    if (!kayitliAnahtar) {
      return {
        etkin: false,
        gecerli: true,
        suresiDoldu: false,
        kalanGun: null,
        magazaKodu: null,
        magazaAdi: null,
        paket: null,
        bitisTarihi: null,
        cihazSiniri: null,
        semaAdi: null,
        mesaj: 'Yerel geliştirme / varsayılan mağaza modu etkin.',
      };
    }

    const sonuc = lisansAnahtariDogrula(kayitliAnahtar, this.sir, simdi);
    if (sonuc.gecerli && sonuc.veri) {
      return {
        etkin: true,
        gecerli: true,
        suresiDoldu: false,
        kalanGun: sonuc.kalanGun,
        magazaKodu: sonuc.veri.magazaKodu,
        magazaAdi: sonuc.veri.magazaAdi,
        paket: sonuc.veri.paket,
        bitisTarihi: sonuc.veri.bitisTarihi,
        cihazSiniri: sonuc.veri.cihazSiniri,
        semaAdi: sonuc.veri.semaAdi,
        mesaj: `Lisans etkin (${sonuc.veri.magazaAdi}, ${sonuc.kalanGun} gün kaldı).`,
      };
    }

    if (sonuc.suresiDoldu && sonuc.veri) {
      return {
        etkin: true,
        gecerli: false,
        suresiDoldu: true,
        kalanGun: 0,
        magazaKodu: sonuc.veri.magazaKodu,
        magazaAdi: sonuc.veri.magazaAdi,
        paket: sonuc.veri.paket,
        bitisTarihi: sonuc.veri.bitisTarihi,
        cihazSiniri: sonuc.veri.cihazSiniri,
        semaAdi: sonuc.veri.semaAdi,
        mesaj:
          'Mağaza abonelik süresi sona ermiştir. Verilerinizi görüntüleyebilirsiniz ancak yeni işlem kaydetmek için lisansınızı yenileyin.',
      };
    }

    return {
      etkin: true,
      gecerli: false,
      suresiDoldu: false,
      kalanGun: null,
      magazaKodu: sonuc.veri?.magazaKodu ?? null,
      magazaAdi: sonuc.veri?.magazaAdi ?? null,
      paket: sonuc.veri?.paket ?? null,
      bitisTarihi: sonuc.veri?.bitisTarihi ?? null,
      cihazSiniri: sonuc.veri?.cihazSiniri ?? null,
      semaAdi: sonuc.veri?.semaAdi ?? null,
      mesaj: sonuc.hata ?? 'Lisans anahtarı geçersiz.',
    };
  }

  anahtarKaydet(anahtar: string, simdi: Date = new Date()): LisansDurumuOzeti {
    const temizAnahtar = String(anahtar ?? '').trim();
    if (!temizAnahtar) {
      hata('Lisans anahtarı gerekli.');
    }
    const sonuc = lisansAnahtariDogrula(temizAnahtar, this.sir, simdi);
    if (sonuc.suresiDoldu) {
      hata('Lisans anahtarının süresi dolmuş. Lütfen güncel bir lisans anahtarı girin.');
    }
    if (!sonuc.gecerli || !sonuc.veri) {
      hata(sonuc.hata ?? 'Geçersiz lisans anahtarı.');
    }

    this.magaza.db
      .prepare(
        "INSERT INTO ayar (anahtar, deger) VALUES ('lisans_anahtari', ?) ON CONFLICT(anahtar) DO UPDATE SET deger = excluded.deger",
      )
      .run(JSON.stringify({ anahtar: temizAnahtar }));

    return this.durum(simdi);
  }

  yazmaIzniniDenetle(simdi: Date = new Date()): void {
    const ozet = this.durum(simdi);
    if (ozet.etkin && (ozet.suresiDoldu || !ozet.gecerli)) {
      hata(
        'Mağaza abonelik süresi sona ermiştir. Verilerinizi görüntüleyebilirsiniz ancak yeni işlem kaydetmek için lisansınızı yenileyin.',
      );
    }
  }
}
