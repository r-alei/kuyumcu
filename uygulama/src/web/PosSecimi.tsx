import { useVeri } from './ortak';
import { api } from './api';
import type { PosTerminal } from '../shared/pos';
export function PosSecimi({value,onChange,required=false}:{value?:string;onChange:(v:string)=>void;required?:boolean}){
 const p=useVeri(()=>api<PosTerminal[]>('/pos/terminaller'),[]),aktif=p.veri?.filter(t=>t.aktif)??[];
 return <><select required={required} aria-label="POS terminali" value={aktif.some(t=>t.id===value)?value:''} onChange={e=>onChange(e.target.value)}><option value="">{p.veri===null?'Terminaller yükleniyor…':aktif.length?'POS terminali seçin':'Etkin POS terminali yok'}</option>{aktif.map(t=><option key={t.id} value={t.id}>{t.ad}</option>)}</select>
   {p.hata ? <small className="kirmizi-yazi" role="alert">{p.hata}<button type="button" className="metin" onClick={p.yenile}>Tekrar dene</button></small> : p.veri!==null && !aktif.length && <small>POS ve taksitler sayfasında bir terminal tanımlayın.</small>}
 </>;
}
