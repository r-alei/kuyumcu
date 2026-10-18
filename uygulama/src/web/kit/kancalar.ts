// Cihaz ve ekran durumu için ortak kancalar.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { telefonApi } from '../telefonApi';

const DOKUNMATIK_SORGU = '(pointer: coarse), (max-width: 960px)';
const LOOPBACK = /^(localhost|127\.0\.0\.1|\[::1\])$/;

const medyaSorgusu = () => {
  try { return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(DOKUNMATIK_SORGU) : null; }
  catch { return null; }
};

function dokunmatikAbone(degisti: () => void) {
  const m = medyaSorgusu();
  if (!m) return () => {};
  m.addEventListener?.('change', degisti);
  return () => m.removeEventListener?.('change', degisti);
}

/** Dokunmatik veya ≤960 px ekranlarda true; matchMedia olmayan ortamda (jsdom) false. */
export function useDokunmatikEkran(): boolean {
  return useSyncExternalStore(dokunmatikAbone, () => medyaSorgusu()?.matches ?? false, () => false);
}

/** Telefon okuyucunun bağlanabileceği yerel ağ durumunu (/api/telefon/baglanti) sorgular. */
export function useTelefonBaglantiDurumu(): { acik: boolean; adres: string | null } | null {
  const [durum, setDurum] = useState<{ acik: boolean; adres: string | null } | null>(null);
  useEffect(() => {
    let etkin = true;
    telefonApi<{ adres?: string | null } | null>('/baglanti')
      .then(r => {
        const adres = r?.adres ?? null;
        let acik = false;
        if (adres) {
          try { acik = !LOOPBACK.test(new URL(adres).hostname); } catch { acik = false; }
        }
        if (etkin) setDurum({ acik, adres });
      })
      .catch(() => { if (etkin) setDurum({ acik: false, adres: null }); });
    return () => { etkin = false; };
  }, []);
  return durum;
}

/** Telefon okuyucu için loopback dışı geçerli bir bağlantı adresi varsa true döner. */
export function useTelefonOkuyucuHazir(): boolean {
  return useTelefonBaglantiDurumu()?.acik ?? false;
}
