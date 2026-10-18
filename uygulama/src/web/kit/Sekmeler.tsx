// Sekme şeridi: seçili sekme lacivert. Sol/sağ ok, Home/End ile gezilir.
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

export type Sekme<T extends string> = { deger: T; ad: ReactNode; pasif?: boolean };

/** Kullanım: <Sekmeler etiket="Ürün görünümü" secenekler={[{ deger: 'stok', ad: 'Stokta' }]} deger={g} onChange={setG} sag={<Girdi…/>} />. */
export function Sekmeler<T extends string>({ secenekler, deger, onChange, etiket, panelId, sag }: {
  secenekler: readonly Sekme<T>[]; deger: T; onChange: (deger: T) => void; etiket: string; panelId?: string; sag?: ReactNode;
}) {
  const listeRef = useRef<HTMLDivElement>(null);
  const tabanId = useId();
  const onEk = panelId ?? tabanId;
  useEffect(() => {
    listeRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [deger]);
  function tus(e: KeyboardEvent<HTMLDivElement>) {
    const etkin = secenekler.filter(s => !s.pasif);
    const i = etkin.findIndex(s => s.deger === deger);
    const hedef = e.key === 'ArrowRight' ? etkin[(i + 1) % etkin.length] : e.key === 'ArrowLeft' ? etkin[(i - 1 + etkin.length) % etkin.length]
      : e.key === 'Home' ? etkin[0] : e.key === 'End' ? etkin[etkin.length - 1] : undefined;
    if (!hedef) return;
    e.preventDefault();
    const liste = e.currentTarget;
    onChange(hedef.deger);
    requestAnimationFrame(() => liste.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus());
  }
  return (
    <div className="sekmeler">
      <div ref={listeRef} className="kit-sekme-listesi" role="tablist" aria-label={etiket} onKeyDown={tus}>
        {secenekler.map(s => (
          <button key={s.deger} id={`${onEk}-sekme-${s.deger}`} type="button" role="tab" aria-selected={s.deger === deger}
            aria-controls={panelId} tabIndex={s.deger === deger ? 0 : -1}
            disabled={s.pasif} className={s.deger === deger ? 'aktif' : ''} onClick={() => onChange(s.deger)}>{s.ad}</button>
        ))}
      </div>
      {sag && <div className="kit-sekme-sag">{sag}</div>}
    </div>
  );
}
