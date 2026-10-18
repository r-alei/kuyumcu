// Kalıcı pencere (modal): yerel <dialog> + showModal. 600 px altında tam ekran.
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type PencereOzellikleri = {
  /** false iken hiçbir şey çizilmez; içerik durumu (girilen değerler) üst bileşende tutulur. */
  acik: boolean;
  baslik: ReactNode;
  /** Başlığın altında tek satırlık kısa bilgi (ör. "3 ürün satırı"). */
  aciklama?: ReactNode;
  /** × düğmesi ve Escape bunu çağırır; arka plana tıklamak pencereyi kapatmaz. */
  onKapat: () => void;
  /** true iken (ör. gönderim sürerken) Escape ve × kapatmaz. */
  kilitli?: boolean;
  /** Alt işlem şeridi: genellikle <Dugme tur="birincil">. */
  alt?: ReactNode;
  genislik?: 'dar' | 'orta' | 'genis';
  rol?: 'dialog' | 'alertdialog';
  children: ReactNode;
  className?: string;
};

/** Kullanım: {acik && …} gerekmez — <Pencere acik={odemeAcik} baslik="Ödeme" onKapat={() => setOdemeAcik(false)} kilitli={gonderiliyor} alt={…}>…</Pencere>.
 *  Escape girilen bilgiyi silmez: yalnız onKapat çağrılır, değerler üst bileşende kalır. Kapanınca odak açan düğmeye döner. */
export function Pencere(ozellik: PencereOzellikleri) {
  return ozellik.acik ? <AcikPencere {...ozellik} /> : null;
}

function AcikPencere({ baslik, aciklama, onKapat, kilitli, alt, genislik = 'orta', rol, children, className }: PencereOzellikleri) {
  const pencere = useRef<HTMLDialogElement>(null);
  const baslikId = useId();
  useEffect(() => {
    const p = pencere.current;
    if (!p) return;
    const oncekiOdak = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const oncekiKaydirma = document.body.style.overflow;
    if (!p.open) p.showModal();
    document.body.style.overflow = 'hidden';
    return () => { if (p.open) p.close(); document.body.style.overflow = oncekiKaydirma; oncekiOdak?.focus(); };
  }, []);
  return createPortal(
    <dialog ref={pencere} role={rol} className={['kit-pencere', `kit-pencere-${genislik}`, className].filter(Boolean).join(' ')} aria-labelledby={baslikId}
      onCancel={e => { e.preventDefault(); if (!kilitli) onKapat(); }}>
      <div className="kit-pencere-duzeni">
        <header className="kit-pencere-basligi">
          <div><h2 id={baslikId}>{baslik}</h2>{aciklama && <span>{aciklama}</span>}</div>
          <button type="button" className="simge-dugme" aria-label="Pencereyi kapat" disabled={kilitli} onClick={onKapat}>×</button>
        </header>
        <div className="kit-pencere-govdesi">{children}</div>
        {alt && <footer className="kit-pencere-alti">{alt}</footer>}
      </div>
    </dialog>,
    document.body,
  );
}
