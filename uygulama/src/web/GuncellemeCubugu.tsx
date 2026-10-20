import { useEffect, useState } from 'react';
import { istemciBaglantiOku, VARSAYILAN_BULUT_SUNUCU_ADRESI } from '../shared/istemciBaglanti';
import { surumKarsilastir, UYGULAMA_SURUMU } from '../shared/uygulamaKapisi';
import { api } from './api';
import { Dugme, DugmeGrubu } from './kit';
import { MobilGuncelleme, mobilUygulama } from './mobilOkuyucu';
export type MasaustuGuncellemeEvresi =
  | 'beklemede'
  | 'denetleniyor'
  | 'yeni-surum-var'
  | 'indiriliyor'
  | 'indirildi'
  | 'guncel'
  | 'hata';

export interface MasaustuGuncellemeDurumu {
  mevcutSurum: string;
  otomatikYedekAktif: boolean;
  durum: MasaustuGuncellemeEvresi;
  yeniSurum: string | null;
  indirilenYuzde: number;
  sonYedekDosyasi: string | null;
  hata: string | null;
}

export interface MasaustuKoprusu {
  masaustuMu: boolean;
  platform: string;
  oturumBilgisiAl: () => Promise<{ adres: string | null; port: number | null; surum: string }>;
  guncellemeDurumuAl: () => Promise<MasaustuGuncellemeDurumu>;
  guncellemeDenetle?: () => Promise<MasaustuGuncellemeDurumu>;
  guncellemeIndir?: () => Promise<MasaustuGuncellemeDurumu>;
  guncellemeUygula?: () => Promise<{ baslatildi: boolean }>;
  guncellemeDinle?: (geriCagir: (durum: MasaustuGuncellemeDurumu) => void) => () => void;
}

declare global {
  interface Window {
    kuyumcuMasaustu?: MasaustuKoprusu;
  }
}

export function masaustuKoprusuAl(): MasaustuKoprusu | null {
  if (typeof window === 'undefined') return null;
  const aday = window.kuyumcuMasaustu;
  if (!aday || typeof aday !== 'object' || !aday.masaustuMu) return null;
  return aday;
}
export interface MobilGuncellemeBilgisi {
  guncellemeVar: boolean;
  mevcutSurum: string;
  yeniSurum: string;
  paketOzeti?: string;
  apkIndirmeAdresi: string;
}

const MOBIL_PAKET_DEPO_ANAHTARI = 'kuyumcu-mobil-paket-ozeti';

export function iosTamEkranUygulamaMi(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav?.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(display-mode: standalone)').matches) return true;
    } catch {
      /* matchMedia desteklenmiyor */
    }
  }
  return false;
}

export function iosSafariTarayiciMi(): boolean {
  if (typeof window === 'undefined' || mobilUygulama() || iosTamEkranUygulamaMi()) return false;
  const ua = window.navigator?.userAgent || '';
  return /iPhone|iPad|iPod/i.test(ua);
}
export function apkIndirmeAdresiUret(surum: string): string {
  const temiz = surum.trim().replace(/^v/i, '');
  return `https://github.com/r-alei/kuyumcu/releases/download/v${temiz}/Kuyumcu-Yonetim-${temiz}.apk`;
}

export async function mobilGuncellemeDenetle(): Promise<MobilGuncellemeBilgisi> {
  try {
    const [bilgi, paket] = await Promise.all([
      api<{ surum?: string }>('/uygulama/bilgi').catch(() => null),
      api<{ surum?: string; paketOzeti?: string }>('/uygulama/arayuz-paketi').catch(() => null),
    ]);
    const sunucuSurumu =
      typeof paket?.surum === 'string' && paket.surum.trim()
        ? paket.surum.trim()
        : typeof bilgi?.surum === 'string'
          ? bilgi.surum.trim()
          : '';
    const paketOzeti = typeof paket?.paketOzeti === 'string' ? paket.paketOzeti.trim() : '';
    let yerelPaketOzeti = '';
    try {
      yerelPaketOzeti = localStorage.getItem(MOBIL_PAKET_DEPO_ANAHTARI) ?? '';
    } catch {
      /* depo kapalı */
    }

    const surumFarkli = Boolean(sunucuSurumu && surumKarsilastir(sunucuSurumu, UYGULAMA_SURUMU) > 0);
    const paketFarkli = Boolean(paketOzeti && yerelPaketOzeti && paketOzeti !== yerelPaketOzeti);

    if (!surumFarkli && paketOzeti && !yerelPaketOzeti) {
      try {
        localStorage.setItem(MOBIL_PAKET_DEPO_ANAHTARI, paketOzeti);
      } catch {
        /* depo kapalı */
      }
    }

    if (surumFarkli || paketFarkli) {
      const gorunenSurum = sunucuSurumu || UYGULAMA_SURUMU;
      return {
        guncellemeVar: true,
        mevcutSurum: UYGULAMA_SURUMU,
        yeniSurum: paketFarkli && !surumFarkli ? `${gorunenSurum} · ${paketOzeti.slice(0, 6)}` : gorunenSurum,
        ...(paketOzeti ? { paketOzeti } : {}),
        apkIndirmeAdresi: apkIndirmeAdresiUret(gorunenSurum),
      };
    }
  } catch {
    // Sunucu erişilemezse GitHub Releases yedek kontrolüne geçilir.
  }
  try {
    const yanit = await fetch('https://api.github.com/repos/r-alei/kuyumcu/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (yanit.ok) {
      const veri: unknown = await yanit.json();
      if (veri && typeof veri === 'object' && 'tag_name' in veri && typeof veri.tag_name === 'string') {
        const etiketSurumu = veri.tag_name.trim().replace(/^v/i, '');
        if (surumKarsilastir(etiketSurumu, UYGULAMA_SURUMU) > 0) {
          let ozelApkAdresi = apkIndirmeAdresiUret(etiketSurumu);
          if ('assets' in veri && Array.isArray(veri.assets)) {
            for (const varlik of veri.assets) {
              if (
                varlik &&
                typeof varlik === 'object' &&
                'browser_download_url' in varlik &&
                typeof varlik.browser_download_url === 'string' &&
                varlik.browser_download_url.endsWith('.apk')
              ) {
                ozelApkAdresi = varlik.browser_download_url;
                break;
              }
            }
          }
          return {
            guncellemeVar: true,
            mevcutSurum: UYGULAMA_SURUMU,
            yeniSurum: etiketSurumu,
            apkIndirmeAdresi: ozelApkAdresi,
          };
        }
      }
    }
  } catch {
    // Çevrimdışıysa mevcut sürümle devam edilir.
  }
  return {
    guncellemeVar: false,
    mevcutSurum: UYGULAMA_SURUMU,
    yeniSurum: UYGULAMA_SURUMU,
    apkIndirmeAdresi: apkIndirmeAdresiUret(UYGULAMA_SURUMU),
  };
}

export async function mobilOtomatikGuncelle(
  ilerlemeGeriCagir?: (yuzde: number) => void,
  hedefPaketOzeti?: string,
): Promise<void> {
  if (hedefPaketOzeti) {
    try {
      localStorage.setItem(MOBIL_PAKET_DEPO_ANAHTARI, hedefPaketOzeti);
    } catch {
      /* depo kapalı */
    }
  }
  if (!mobilUygulama()) {
    ilerlemeGeriCagir?.(100);
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
    return;
  }
  const baglanti = istemciBaglantiOku();
  const sunucuAdresi = baglanti.sunucuAdresi || VARSAYILAN_BULUT_SUNUCU_ADRESI;
  let abonelik: { remove: () => Promise<void> } | null = null;
  try {
    if (ilerlemeGeriCagir && typeof MobilGuncelleme.addListener === 'function') {
      abonelik = await MobilGuncelleme.addListener('ilerleme', (bilgi) => {
        if (typeof bilgi?.yuzde === 'number') {
          ilerlemeGeriCagir(bilgi.yuzde);
        }
      });
    }
    await MobilGuncelleme.guncelleVeYenidenBaslat({
      sunucuAdresi,
      uygulamaAnahtari: baglanti.uygulamaAnahtari,
    });
  } finally {
    await abonelik?.remove?.();
  }
}

export function GuncellemeCubugu() {
  const [durum, setDurum] = useState<MasaustuGuncellemeDurumu | null>(null);
  const [mobilDurum, setMobilDurum] = useState<MobilGuncellemeBilgisi | null>(null);
  const [mobilIndiriliyor, setMobilIndiriliyor] = useState(false);
  const [mobilYuzde, setMobilYuzde] = useState(0);
  const [mobilHata, setMobilHata] = useState<string | null>(null);
  const [gizlendi, setGizlendi] = useState(false);
  const [isleniyor, setIsleniyor] = useState(false);

  useEffect(() => {
    const kopru = masaustuKoprusuAl();
    if (kopru) {
      let aktif = true;
      void kopru.guncellemeDurumuAl().then((gelen) => {
        if (aktif && gelen) setDurum(gelen);
      }).catch(() => {});
      const ayril = kopru.guncellemeDinle?.((yeni) => {
        if (!aktif || !yeni) return;
        setDurum(yeni);
        if (yeni.durum === 'yeni-surum-var' || yeni.durum === 'indirildi') {
          setGizlendi(false);
        }
      });
      return () => {
        aktif = false;
        ayril?.();
      };
    }
    if (mobilUygulama() || iosTamEkranUygulamaMi() || iosSafariTarayiciMi()) {
      let aktif = true;
      const kontrolEt = () => {
        void mobilGuncellemeDenetle().then((sonuc) => {
          if (aktif && sonuc.guncellemeVar) {
            setMobilDurum(sonuc);
            setGizlendi(false);
          }
        });
      };
      kontrolEt();
      const zamanlayici = setInterval(kontrolEt, 30_000);
      return () => {
        aktif = false;
        clearInterval(zamanlayici);
      };
    }
    return undefined;
  }, []);

  if (gizlendi) return null;

  async function mobilGuncelleBaslat() {
    setMobilIndiriliyor(true);
    setMobilHata(null);
    setMobilYuzde(5);
    try {
      await mobilOtomatikGuncelle((yuzde) => setMobilYuzde(yuzde), mobilDurum?.paketOzeti);
    } catch (e) {
      setMobilIndiriliyor(false);
      setMobilHata((e as Error).message || 'Güncelleme sırasında hata oluştu.');
    }
  }

  if (mobilDurum?.guncellemeVar) {
    return (
      <div className="guncelleme-cubugu" role="region" aria-label="Mobil uygulama güncelleme bildirimi">
        <div className="guncelleme-metin">
          {mobilIndiriliyor ? (
            <>
              <strong>Yeni sürüm (v{mobilDurum.yeniSurum}) yükleniyor... %{mobilYuzde}</strong>
              <span>Lütfen bekleyin, güncelleme tamamlanınca uygulama kendiliğinden yenilenecek.</span>
            </>
          ) : (
            <>
              <strong>Yeni güncelleme var (v{mobilDurum.yeniSurum}), indirilsin mi?</strong>
              <span>{mobilHata || 'Ayarlarınız ve mağaza kayıtlarınız silinmeden uygulama içinde anında güncellenir.'}</span>
            </>
          )}
        </div>
        {!mobilIndiriliyor && (
          <DugmeGrubu>
            <Dugme tur="birincil" onClick={() => void mobilGuncelleBaslat()}>
              Evet, Güncelle
            </Dugme>
            <Dugme tur="ikincil" onClick={() => setGizlendi(true)}>
              Sonra
            </Dugme>
          </DugmeGrubu>
        )}
      </div>
    );
  }
  if (iosSafariTarayiciMi()) {
    return (
      <div className="guncelleme-cubugu" role="region" aria-label="iPhone uygulama kurulum bildirimi">
        <div className="guncelleme-metin">
          <strong>iPhone tam ekran uygulaması olarak kurun</strong>
          <span>
            Safari alt çubuğundaki Paylaş düğmesine basıp &ldquo;Ana Ekrana Ekle&rdquo; seçeneğine dokunun.
          </span>
        </div>
        <DugmeGrubu>
          <Dugme tur="ikincil" onClick={() => setGizlendi(true)}>
            Tamam
          </Dugme>
        </DugmeGrubu>
      </div>
    );
  }


  if (!durum) return null;
  if (
    durum.durum !== 'yeni-surum-var' &&
    durum.durum !== 'indiriliyor' &&
    durum.durum !== 'indirildi'
  ) {
    return null;
  }

  async function indir() {
    const kopru = masaustuKoprusuAl();
    if (!kopru?.guncellemeIndir) return;
    setIsleniyor(true);
    try {
      const yeni = await kopru.guncellemeIndir();
      if (yeni) setDurum(yeni);
    } finally {
      setIsleniyor(false);
    }
  }

  async function kurVeYenidenBaslat() {
    const kopru = masaustuKoprusuAl();
    if (!kopru?.guncellemeUygula) return;
    setIsleniyor(true);
    try {
      await kopru.guncellemeUygula();
    } finally {
      setIsleniyor(false);
    }
  }

  const surumMetni = durum.yeniSurum ? ` (v${durum.yeniSurum})` : '';

  return (
    <div className="guncelleme-cubugu" role="region" aria-label="Uygulama güncelleme bildirimi">
      <div className="guncelleme-metin">
        {durum.durum === 'yeni-surum-var' && (
          <>
            <strong>Yeni güncelleme var{surumMetni}, indirilsin mi?</strong>
            <span>Güncelleme öncesi tüm veritabanı yedeğiniz otomatik alınır, hiçbir kaydınız silinmez.</span>
          </>
        )}
        {durum.durum === 'indiriliyor' && (
          <>
            <strong>Yeni sürüm indiriliyor... %{durum.indirilenYuzde ?? 0}</strong>
            <span>Veritabanı yedeğiniz alındı. İndirme tamamlanınca tek tuşla yeniden başlatabilirsiniz.</span>
          </>
        )}
        {durum.durum === 'indirildi' && (
          <>
            <strong>Yeni sürüm{surumMetni} hazır!</strong>
            <span>Yedeğiniz güvende. Programı şimdi kapatıp yeni sürümle açmak ister misiniz?</span>
          </>
        )}
      </div>
      <DugmeGrubu>
        {durum.durum === 'yeni-surum-var' && (
          <>
            <Dugme tur="birincil" disabled={isleniyor} onClick={() => void indir()}>
              Evet, İndir
            </Dugme>
            <Dugme tur="ikincil" disabled={isleniyor} onClick={() => setGizlendi(true)}>
              Sonra
            </Dugme>
          </>
        )}
        {durum.durum === 'indirildi' && (
          <>
            <Dugme tur="birincil" disabled={isleniyor} onClick={() => void kurVeYenidenBaslat()}>
              Şimdi Yeniden Başlat ve Kur
            </Dugme>
            <Dugme tur="ikincil" disabled={isleniyor} onClick={() => setGizlendi(true)}>
              Sonra
            </Dugme>
          </>
        )}
      </DugmeGrubu>
    </div>
  );
}
