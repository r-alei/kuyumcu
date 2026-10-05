import { useVeri } from './ortak';
import { api } from './api';
import type { PosTerminal } from '../shared/pos';
export function PosSecimi({value,onChange}:{value?:string;onChange:(v:string)=>void}){
 const p=useVeri(()=>api<PosTerminal[]>('/pos/terminaller'),[]),aktif=p.veri?.filter(t=>t.aktif)??[];
 return <select aria-label="POS terminali" value={aktif.some(t=>t.id===value)?value:''} onChange={e=>onChange(e.target.value)}><option value="">POS terminali seçin</option>{aktif.map(t=><option key={t.id} value={t.id}>{t.ad}</option>)}</select>;
}
