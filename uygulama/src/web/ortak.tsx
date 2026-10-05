// Biçimlendirme yardımcıları ve küçük ortak bileşenler.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { BIRIMLER, type BirimKod } from '../shared/tipler';
import type { Durum } from './api';
import atolyeGorseli from './assets/kuyumcu-atolyesi.png';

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

export function Baslik({ ust, baslik, aciklama, sag }: { ust?: string; baslik: string; aciklama?: ReactNode; sag?: ReactNode }) {
  return (
    <header className={`sayfa-baslik ${ust?.endsWith('SATIŞ') ? 'atolye-baslik' : ''}`}>
      {ust?.endsWith('SATIŞ') && <img className="atolye-gorseli" src={atolyeGorseli} alt="" />}
      <div className="baslik-metin">
        {ust && <div className="ust-baslik">{ust}</div>}
        <h1>{baslik}</h1>
        {aciklama && <p className="aciklama">{aciklama}</p>}
      </div>
      {sag && <div className="baslik-sag">{sag}</div>}
    </header>
  );
}

export function Kart({ etiket, deger, alt, vurgu }: { etiket: string; deger: ReactNode; alt?: ReactNode; vurgu?: boolean }) {
  return (
    <div className={`kart ${vurgu ? 'vurgu' : ''}`}>
      <div className="kart-etiket">{etiket}</div>
      <div className="kart-deger">{deger}</div>
      {alt && <div className="kart-alt">{alt}</div>}
    </div>
  );
}

export function Alan({ etiket, children, ipucu, istege, genis, etiketsiz }: { etiket: string; children: ReactNode; ipucu?: ReactNode; istege?: boolean; genis?: boolean; etiketsiz?: boolean }) {
  const Kap = etiketsiz ? 'div' : 'label';
  return (
    <Kap className={`alan${genis ? ' alan-genis' : ''}`}>
      <span className="alan-etiket">{etiket}{istege && <em className="alan-istege">isteğe bağlı</em>}</span>
      {children}
      {ipucu && <span className="alan-ipucu">{ipucu}</span>}
    </Kap>
  );
}

/** Girdinin sağına birim yazar: "₺", "g", "has" gibi. */
export function Ekli({ ek, children }: { ek: ReactNode; children: ReactNode }) {
  return <span className="girdi-ekli">{children}<span className="girdi-ek" aria-hidden="true">{ek}</span></span>;
}

/** Az sayıda seçenek için açılır liste yerine yan yana düğmeler. */
export function Secenekler<T extends string>({ deger, onChange, secenekler, etiket, kucuk }: { deger: T; onChange: (v: T) => void; secenekler: readonly { deger: T; ad: ReactNode; pasif?: boolean }[]; etiket: string; kucuk?: boolean }) {
  return (
    <div className={`secim-grubu${kucuk ? ' kucuk' : ''}`} role="radiogroup" aria-label={etiket}>
      {secenekler.map(s => (
        <button key={s.deger} type="button" role="radio" aria-checked={deger === s.deger} disabled={s.pasif} className={deger === s.deger ? 'secili' : ''} onClick={() => onChange(s.deger)}>{s.ad}</button>
      ))}
    </div>
  );
}

/** Numaralı form bölümü: solda başlık ve kısa açıklama, sağda alanlar. */
export function FormBolumu({ no, baslik, aciklama, children, sag }: { no?: number | string; baslik: string; aciklama?: ReactNode; children: ReactNode; sag?: ReactNode }) {
  return (
    <section className="form-bolumu">
      <header className="form-bolumu-baslik">
        {no !== undefined && <span className="form-no">{no}</span>}
        <div><h2>{baslik}</h2>{aciklama && <p>{aciklama}</p>}</div>
        {sag && <div className="form-bolumu-sag">{sag}</div>}
      </header>
      <div className="form-bolumu-govde">{children}</div>
    </section>
  );
}

export function Bos({ children }: { children: ReactNode }) {
  return <div className="bos">{children}</div>;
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
