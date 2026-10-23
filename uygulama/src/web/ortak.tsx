// Biçimlendirme yardımcıları ve küçük ortak bileşenler.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { BIRIMLER, type BirimKod } from '../shared/tipler';
import type { Durum } from './api';
import { NesneGorseli, SayfaGorseli, SayfaGorselBaglam } from './SayfaGorseli';

const sayiBicimi = (hane: number) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: hane, maximumFractionDigits: hane });

export const tlYaz = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : `${sayiBicimi(2).format(Number(v))} ₺`);

export const miktarYaz = (birim: BirimKod, v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === '') return '—';
  const b = BIRIMLER[birim];
  if (birim === 'TRY') return tlYaz(v);
  return `${sayiBicimi(b.ondalik).format(Number(v))} ${b.kisa}`;
};

export const gramYaz = (v: string | number | null | undefined, hane = 2) => (v === null || v === undefined || v === '' ? '—' : `${sayiBicimi(hane).format(Number(v))} g`);
export const hasYaz = (v: string | number | null | undefined) => (v === null || v === undefined ? '—' : `${sayiBicimi(3).format(Number(v))} has`);

export const zamanYaz = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
export const saatYaz = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : '—');

export function dakikaOnce(iso: string | null | undefined, simdi = Date.now()) {
  if (!iso) return null;
  return Math.floor((simdi - Date.parse(iso)) / 60_000);
}

/** Bakiye listesini "1.234,00 ₺ · 2,500 has" biçiminde yazar. */
export function bakiyeYaz(b: Partial<Record<BirimKod, string>> | undefined) {
  const girdiler = Object.entries(b ?? {}) as [BirimKod, string][];
  if (!girdiler.length) return '0';
  return girdiler.map(([k, v]) => miktarYaz(k, v)).join(' · ');
}

// --- Bildirim -----------------------------------------------------------------

type Bildirim = { mesaj: string; tur: 'basari' | 'hata' } | null;
const BildirimBaglam = createContext<(mesaj: string, tur?: 'basari' | 'hata') => void>(() => {});
export const useBildirim = () => useContext(BildirimBaglam);

export function BildirimSaglayici({ children }: { children: ReactNode }) {
  const [b, setB] = useState<Bildirim>(null);
  useEffect(() => {
    if (!b) return;
    const t = setTimeout(() => setB(null), b.tur === 'hata' ? 7000 : 3500);
    return () => clearTimeout(t);
  }, [b]);
  return (
    <BildirimBaglam.Provider value={(mesaj, tur = 'basari') => setB({ mesaj, tur })}>
      {children}
      {b && (
        <div className={`bildirim ${b.tur}`} role="status" onClick={() => setB(null)}>
          {b.mesaj}
        </div>
      )}
    </BildirimBaglam.Provider>
  );
}

// --- Genel durum (ayarlar + kurlar) --------------------------------------------

export const DurumBaglam = createContext<{ durum: Durum | null; yenile: () => Promise<void> }>({ durum: null, yenile: async () => {} });
export const useDurum = () => useContext(DurumBaglam);

// --- Küçük bileşenler ---------------------------------------------------------

export function Baslik({ baslik, sag }: { baslik: string; sag?: ReactNode }) {
  const sayfa = useContext(SayfaGorselBaglam);
  const bugun = new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <header className="sayfa-baslik">
      <div className="baslik-kimligi"><SayfaGorseli sayfa={sayfa} boyut={48} /><div className="baslik-metin">
        <h1>{baslik}</h1>
      </div></div>
      <div className="baslik-sag">
        <span className="baslik-tarih">{bugun}</span>
        {sag}
      </div>
    </header>
  );
}

export function Kart({ etiket, deger, alt, vurgu, simge }: { etiket: string; deger: ReactNode; alt?: ReactNode; vurgu?: boolean; simge?: ReactNode }) {
  return (
    <div className={`kart ${vurgu ? 'vurgu' : ''}`}>
      {simge}<div className="kart-etiket">{etiket}</div>
      <div className="kart-deger">{deger}</div>
      {alt && <div className="kart-alt">{alt}</div>}
    </div>
  );
}

// Alan ve Ekli bileşen kitinde (kit/Alan.tsx); eski içe aktarımlar kırılmasın diye buradan da verilir.
export { Alan, Ekli } from './kit';


export function Bos({ children, gorsel }: { children: ReactNode; gorsel?: string }) {
  return <div className="bos">{gorsel && <NesneGorseli ad={gorsel} />}{children}</div>;
}

/** Sunucudan veri yükler; hata ve yükleniyor durumunu yönetir. */
export function useVeri<T>(yukle: () => Promise<T>, bagimlilik: unknown[] = []) {
  const [veri, setVeri] = useState<T | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [sayac, setSayac] = useState(0);
  useEffect(() => {
    let iptal = false;
    yukle()
      .then((v) => !iptal && (setVeri(v), setHata(null)))
      .catch((e) => !iptal && setHata(e.message));
    return () => {
      iptal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...bagimlilik, sayac]);
  return { veri, hata, yenile: () => setSayac((s) => s + 1) };
}
