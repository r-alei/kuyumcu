import { useVeri } from './ortak';
import { api } from './api';
import { Dugme, Secim } from './kit';
import type { PosTerminal } from '../shared/pos';

/** Etkin POS terminali seçimi. <Alan etiket="POS terminali"> içinde kullanılır; uyarılar alanın altında kalır. */
export function PosSecimi({ value, onChange, required = false }: { value?: string; onChange: (v: string) => void; required?: boolean }) {
  const p = useVeri(() => api<PosTerminal[]>('/pos/terminaller'), []), aktif = p.veri?.filter(t => t.aktif) ?? [];
  return <>
    <Secim required={required} aria-label="POS terminali" value={aktif.some(t => t.id === value) ? value : ''} onChange={e => onChange(e.target.value)}
      bos={p.veri === null ? 'Terminaller yükleniyor…' : aktif.length ? 'POS terminali seçin' : 'Etkin POS terminali yok'}
      secenekler={aktif.map(t => ({ deger: t.id, ad: t.ad }))} />
    {p.hata ? <span className="alan-hata" role="alert">{p.hata} <Dugme tur="metin" onClick={p.yenile}>Tekrar dene</Dugme></span>
      : p.veri !== null && !aktif.length && <span className="alan-ipucu">POS ve taksitler sayfasında bir terminal tanımlayın.</span>}
  </>;
}
