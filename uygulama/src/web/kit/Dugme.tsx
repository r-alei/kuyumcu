// Düğme ve düğme sırası. Görünüm temel.css (button.*) + kit.css.
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { Simge } from '../Simge';

export type DugmeTuru = 'birincil' | 'ikincil' | 'metin' | 'tehlike' | 'simge';
const SINIF: Record<DugmeTuru, string> = { birincil: 'birincil', ikincil: 'ikincil', metin: 'metin', tehlike: 'ikincil tehlike', simge: 'simge-islem' };

/** Düğme. Kullanım: <Dugme tur="birincil" yukleniyor={gonderiliyor} onClick={…}>Kaydet</Dugme>.
 *  `simge` (Simge adı) metnin soluna simge koyar; tur="simge" yalnız simge çizer ve `etiket` zorunlu erişilebilir addır.
 *  Varsayılan type="button"; form gönderimi için type="submit" verin. */
export function Dugme({ tur = 'ikincil', yukleniyor, simge, etiket, className, children, disabled, type = 'button', ref, ...dugme }: ButtonHTMLAttributes<HTMLButtonElement> & {
  tur?: DugmeTuru; yukleniyor?: boolean; simge?: string; etiket?: string; ref?: Ref<HTMLButtonElement>;
}) {
  const sinif = [SINIF[tur], yukleniyor && 'kit-yukleniyor', className].filter(Boolean).join(' ');
  return (
    <button ref={ref} type={type} className={sinif} disabled={disabled || yukleniyor} aria-busy={yukleniyor || undefined}
      aria-label={tur === 'simge' ? etiket : dugme['aria-label']} title={tur === 'simge' ? etiket : dugme.title} {...dugme}>
      {simge && <Simge ad={simge} />}
      {tur !== 'simge' && children}
    </button>
  );
}

/** Yan yana düğmeler; dar ekranda alta kayar. hiza: 'bas' (sol, varsayılan), 'son' (sağ), 'yay' (iki uca). */
export function DugmeGrubu({ hiza = 'bas', children, className }: { hiza?: 'bas' | 'son' | 'yay'; children: ReactNode; className?: string }) {
  return <div className={['dugmeler', hiza !== 'bas' && `kit-hiza-${hiza}`, className].filter(Boolean).join(' ')}>{children}</div>;
}
