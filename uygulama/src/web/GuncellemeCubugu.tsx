import { useEffect, useState } from 'react';
import { Dugme, DugmeGrubu } from './kit';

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

export function GuncellemeCubugu() {
  const [durum, setDurum] = useState<MasaustuGuncellemeDurumu | null>(null);
  const [gizlendi, setGizlendi] = useState(false);
  const [isleniyor, setIsleniyor] = useState(false);

  useEffect(() => {
    const kopru = masaustuKoprusuAl();
    if (!kopru) return;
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
  }, []);

  if (!durum || gizlendi) return null;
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
