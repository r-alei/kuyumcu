import { useEffect, useState } from 'react';
import { api } from './api';
import { Alan, useBildirim } from './ortak';
import { NesneGorseli } from './SayfaGorseli';
import {
  istemciBaglantiKaydet,
  istemciBaglantiOku,
  istemciBaglantiSifirla,
} from '../shared/istemciBaglanti';

export type LisansPaketi = 'standart' | 'profesyonel' | 'kurumsal';

export interface LisansVerisi {
  surum: 1;
  magazaKodu: string;
  magazaAdi: string;
  paket: LisansPaketi;
  bitisTarihi: string;
  cihazSiniri: number;
  semaAdi: string;
  olusturma: string;
}

export interface LisansDurumuOzeti {
  etkin: boolean;
  gecerli: boolean;
  suresiDoldu: boolean;
  kalanGun: number | null;
  magazaKodu: string | null;
  magazaAdi: string | null;
  paket: LisansPaketi | null;
  bitisTarihi: string | null;
  cihazSiniri: number | null;
  semaAdi: string | null;
  mesaj: string;
}

export interface UygulamaBilgisi {
  surum: string;
  minUyumluSurum: string;
  semaSurumu: number;
  sadeceApi: boolean;
  anahtarKorumali: boolean;
  lisans: LisansDurumuOzeti;
}

const VARSAYILAN_LISANS_DURUMU: LisansDurumuOzeti = {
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
  mesaj: 'Yerel geliştirme / varsayılan mağaza modu etkin.',
};

const VARSAYILAN_UYGULAMA_BILGISI: UygulamaBilgisi = {
  surum: '0.2.0',
  minUyumluSurum: '0.1.0',
  semaSurumu: 15,
  sadeceApi: false,
  anahtarKorumali: false,
  lisans: VARSAYILAN_LISANS_DURUMU,
};

function gecerliLisansDurumuMu(deger: unknown): deger is LisansDurumuOzeti {
  return (
    typeof deger === 'object' &&
    deger !== null &&
    !Array.isArray(deger) &&
    typeof (deger as LisansDurumuOzeti).gecerli === 'boolean' &&
    typeof (deger as LisansDurumuOzeti).suresiDoldu === 'boolean'
  );
}

function gecerliUygulamaBilgisiMi(deger: unknown): deger is UygulamaBilgisi {
  return (
    typeof deger === 'object' &&
    deger !== null &&
    !Array.isArray(deger) &&
    typeof (deger as UygulamaBilgisi).surum === 'string' &&
    typeof (deger as UygulamaBilgisi).semaSurumu === 'number'
  );
}

export function UygulamaVeLisansPaneli() {
  const bildir = useBildirim();
  const [bilgi, setBilgi] = useState<UygulamaBilgisi>(VARSAYILAN_UYGULAMA_BILGISI);
  const [lisans, setLisans] = useState<LisansDurumuOzeti>(VARSAYILAN_LISANS_DURUMU);
  const [mesgul, setMesgul] = useState(false);

  // Lisans etkinleştirme
  const [girilenLisansAnahtari, setGirilenLisansAnahtari] = useState(() => istemciBaglantiOku().lisansAnahtari);

  // Yeni mağaza lisansı üretme (Yönetici aracı)
  const [magazaKodu, setMagazaKodu] = useState('');
  const [magazaAdi, setMagazaAdi] = useState('');
  const [paket, setPaket] = useState<LisansPaketi>('profesyonel');
  const [bitisTarihi, setBitisTarihi] = useState('2027-12-31');
  const [uretilenLisans, setUretilenLisans] = useState<{
    anahtar: string;
    semaAdi: string;
    magazaKodu: string;
    magazaAdi: string;
    paket: LisansPaketi;
    bitisTarihi: string;
  } | null>(null);

  // İstemci bağlantı ayarları
  const [sunucuAdresi, setSunucuAdresi] = useState(() => istemciBaglantiOku().sunucuAdresi);
  const [uygulamaAnahtari, setUygulamaAnahtari] = useState(() => istemciBaglantiOku().uygulamaAnahtari);
  const [mobilMod, setMobilMod] = useState<'magaza' | 'okuyucu'>(() => istemciBaglantiOku().mobilMod);

  async function durumlariYukle() {
    const [gelenBilgi, gelenLisans] = await Promise.all([
      api<UygulamaBilgisi>('/uygulama/bilgi').catch(() => null),
      api<LisansDurumuOzeti>('/lisans/durum').catch(() => null),
    ]);
    const yeniBilgi = gecerliUygulamaBilgisiMi(gelenBilgi) ? gelenBilgi : VARSAYILAN_UYGULAMA_BILGISI;
    const yeniLisans = gecerliLisansDurumuMu(gelenLisans)
      ? gelenLisans
      : gecerliLisansDurumuMu(yeniBilgi.lisans)
        ? yeniBilgi.lisans
        : VARSAYILAN_LISANS_DURUMU;
    setBilgi(yeniBilgi);
    setLisans(yeniLisans);
  }

  useEffect(() => {
    void durumlariYukle();
  }, []);

  async function lisansEtkinlestir() {
    const temiz = girilenLisansAnahtari.trim();
    if (!temiz) {
      bildir('Etkinleştirmek için geçerli bir lisans anahtarı girin.', 'hata');
      return;
    }
    setMesgul(true);
    try {
      const sonuc = await api<LisansDurumuOzeti>('/lisans/anahtar', {
        method: 'PUT',
        govde: { anahtar: temiz },
      });
      istemciBaglantiKaydet({ lisansAnahtari: temiz });
      if (gecerliLisansDurumuMu(sonuc)) {
        setLisans(sonuc);
      } else {
        await durumlariYukle();
      }
      bildir('Mağaza lisans anahtarı etkinleştirildi.');
    } catch (e) {
      bildir((e as Error).message, 'hata');
    } finally {
      setMesgul(false);
    }
  }

  async function yeniLisansUret() {
    if (!magazaKodu.trim() || !magazaAdi.trim() || !bitisTarihi.trim()) {
      bildir('Mağaza kodu, mağaza adı ve bitiş tarihi zorunludur.', 'hata');
      return;
    }
    setMesgul(true);
    try {
      const sonuc = await api<{ anahtar: string; veri?: LisansVerisi; semaAdi?: string }>('/lisans/uret', {
        method: 'POST',
        govde: {
          magazaKodu: magazaKodu.trim(),
          magazaAdi: magazaAdi.trim(),
          paket,
          bitisTarihi: bitisTarihi.trim(),
        },
      });
      setUretilenLisans({
        anahtar: sonuc.anahtar,
        semaAdi: sonuc.veri?.semaAdi ?? sonuc.semaAdi ?? `magaza_${magazaKodu.trim().toLowerCase()}`,
        magazaKodu: sonuc.veri?.magazaKodu ?? magazaKodu.trim(),
        magazaAdi: sonuc.veri?.magazaAdi ?? magazaAdi.trim(),
        paket: sonuc.veri?.paket ?? paket,
        bitisTarihi: sonuc.veri?.bitisTarihi ?? bitisTarihi.trim(),
      });
      bildir('Yeni mağaza lisans anahtarı üretildi.');
    } catch (e) {
      bildir((e as Error).message, 'hata');
    } finally {
      setMesgul(false);
    }
  }

  function baglantiAyarlariniKaydet() {
    try {
      const yeni = istemciBaglantiKaydet({
        sunucuAdresi,
        uygulamaAnahtari,
        lisansAnahtari: girilenLisansAnahtari,
        mobilMod,
      });
      setSunucuAdresi(yeni.sunucuAdresi);
      setUygulamaAnahtari(yeni.uygulamaAnahtari);
      setMobilMod(yeni.mobilMod);
      bildir('Uygulama bağlantı ayarları kaydedildi.');
    } catch (e) {
      bildir((e as Error).message, 'hata');
    }
  }

  function baglantiAyarlariniSifirla() {
    istemciBaglantiSifirla();
    const varsayilan = istemciBaglantiOku();
    setSunucuAdresi(varsayilan.sunucuAdresi);
    setUygulamaAnahtari(varsayilan.uygulamaAnahtari);
    setGirilenLisansAnahtari(varsayilan.lisansAnahtari);
    setMobilMod(varsayilan.mobilMod);
    bildir('Uygulama bağlantı ayarları sıfırlandı.');
  }

  return (
    <section className="panel">
      <div className="bolum-baslik">
        <div>
          <h2 className="gorselli-alt-baslik">
            <NesneGorseli ad="durum-kilit" />
            Uygulama kapısı, abonelik lisansı ve cihaz bağlantısı
          </h2>
          <p className="aciklama">
            Masaüstü (.exe) ve mobil (iOS/Android) istemcilerin kapalı API kapısı, mağaza bazlı izole veritabanı şeması ve abonelik lisans yönetimi.
          </p>
        </div>
        <span className={lisans.suresiDoldu ? 'kirmizi-yazi' : 'yesil-yazi'}>
          {`v${bilgi.surum} · Şema ${bilgi.semaSurumu}`}
        </span>
      </div>

      <div role="status">
        <p>
          Uygulama sürümü: <strong>{`v${bilgi.surum}`}</strong>
          {` (Min. uyumlu: v${bilgi.minUyumluSurum})`}
          {` · Veritabanı: `}
          <strong>{`Şema ${bilgi.semaSurumu}`}</strong>
          {` · Kapı modu: `}
          <strong>{bilgi.sadeceApi ? 'Kapalı API (Sadece Uygulama)' : 'Web + Uygulama API'}</strong>
          {` · Anahtar koruması: `}
          <strong>{bilgi.anahtarKorumali ? 'Etkin' : 'Varsayılan'}</strong>
        </p>
        <p>
          Lisans durumu:{' '}
          <strong className={lisans.suresiDoldu ? 'kirmizi-yazi' : 'yesil-yazi'}>
            {lisans.suresiDoldu
              ? 'Süresi Doldu (Salt Okunur)'
              : lisans.etkin
                ? 'Aktif Mağaza Aboneliği'
                : 'Yerel / Varsayılan Mağaza'}
          </strong>
          {lisans.magazaAdi ? ` · Mağaza: ${lisans.magazaAdi} (${lisans.magazaKodu})` : ''}
          {lisans.paket ? ` · Paket: ${lisans.paket}` : ''}
          {lisans.bitisTarihi ? ` · Bitiş: ${lisans.bitisTarihi}` : ''}
          {lisans.kalanGun !== null ? ` (${lisans.kalanGun} gün)` : ''}
          {` · İzole Şema: ${lisans.semaAdi ?? 'public'}`}
        </p>
        {lisans.mesaj && (
          <p className={lisans.suresiDoldu ? 'kirmizi-yazi' : ''}>{lisans.mesaj}</p>
        )}
      </div>

      <div className="izgara" style={{ marginTop: 12 }}>
        <Alan etiket="Mağaza Lisans Anahtarı (KYM1...)" genis>
          <input
            type="text"
            aria-label="Mağaza Lisans Anahtarı"
            placeholder="KYM1..."
            value={girilenLisansAnahtari}
            onChange={(e) => setGirilenLisansAnahtari(e.target.value)}
          />
        </Alan>
      </div>
      <div className="dugmeler">
        <button type="button" className="birincil" disabled={mesgul} onClick={lisansEtkinlestir}>
          Lisans anahtarını etkinleştir
        </button>
      </div>

      <hr style={{ margin: '16px 0', opacity: 0.2 }} />

      <h3>Yeni Müşteri / Mağaza Lisansı Üretme (Yönetici Aracı)</h3>
      <div className="izgara">
        <Alan etiket="Mağaza Kodu">
          <input
            type="text"
            aria-label="Mağaza Kodu"
            placeholder="ornek_kuyumcu"
            value={magazaKodu}
            onChange={(e) => setMagazaKodu(e.target.value)}
          />
        </Alan>
        <Alan etiket="Mağaza Adı">
          <input
            type="text"
            aria-label="Mağaza Adı"
            placeholder="Örnek Kuyumculuk"
            value={magazaAdi}
            onChange={(e) => setMagazaAdi(e.target.value)}
          />
        </Alan>
        <Alan etiket="Abonelik Paketi">
          <select
            aria-label="Abonelik Paketi"
            value={paket}
            onChange={(e) => setPaket(e.target.value as LisansPaketi)}
          >
            <option value="standart">Standart</option>
            <option value="profesyonel">Profesyonel</option>
            <option value="kurumsal">Kurumsal</option>
          </select>
        </Alan>
        <Alan etiket="Abonelik Bitiş Tarihi">
          <input
            type="date"
            aria-label="Abonelik Bitiş Tarihi"
            value={bitisTarihi}
            onChange={(e) => setBitisTarihi(e.target.value)}
          />
        </Alan>
      </div>
      <div className="dugmeler">
        <button type="button" disabled={mesgul} onClick={yeniLisansUret}>
          Yeni mağaza lisansı üret
        </button>
      </div>

      {uretilenLisans && (
        <div role="region" aria-label="Üretilen Lisans Bilgisi" style={{ marginTop: 10 }}>
          <p>
            <strong>Üretilen Mağaza:</strong> {uretilenLisans.magazaAdi} ({uretilenLisans.magazaKodu}) ·{' '}
            <strong>İzole Şema:</strong> <code>{uretilenLisans.semaAdi}</code> ·{' '}
            <strong>Paket:</strong> {uretilenLisans.paket} ·{' '}
            <strong>Bitiş:</strong> {uretilenLisans.bitisTarihi}
          </p>
          <pre style={{ overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
            <code>{uretilenLisans.anahtar}</code>
          </pre>
        </div>
      )}

      <hr style={{ margin: '16px 0', opacity: 0.2 }} />

      <h3>Uygulama Sunucu ve Cihaz Anahtarı Bağlantısı</h3>
      <div className="izgara">
        <Alan etiket="Sunucu Adresi (HTTPS veya yerel)">
          <input
            type="url"
            aria-label="Uygulama Sunucu Adresi"
            placeholder="https://sunucu.ornek.com (boşsa aynı sunucu)"
            value={sunucuAdresi}
            onChange={(e) => setSunucuAdresi(e.target.value)}
          />
        </Alan>
        <Alan etiket="Uygulama Kapı Anahtarı">
          <input
            type="password"
            aria-label="Uygulama Kapı Anahtarı"
            autoComplete="new-password"
            placeholder="X-Kuyumcu-Uygulama-Anahtari"
            value={uygulamaAnahtari}
            onChange={(e) => setUygulamaAnahtari(e.target.value)}
          />
        </Alan>
        <Alan etiket="Mobil Uygulama Modu">
          <select
            aria-label="Mobil Uygulama Modu"
            value={mobilMod}
            onChange={(e) => setMobilMod(e.target.value as 'magaza' | 'okuyucu')}
          >
            <option value="magaza">Tam Mağaza Uygulaması (Tüm Ekranlar)</option>
            <option value="okuyucu">Sadece Barkod / QR Okuyucu</option>
          </select>
        </Alan>
      </div>
      <div className="dugmeler">
        <button type="button" onClick={baglantiAyarlariniKaydet}>
          Uygulama bağlantı ayarlarını kaydet
        </button>
        <button type="button" onClick={baglantiAyarlariniSifirla}>
          Bağlantı ayarlarını sıfırla
        </button>
      </div>
    </section>
  );
}
