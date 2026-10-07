import type { ParaHesabi } from '../shared/paraHesabi';
import { api } from './api';
import { useVeri } from './ortak';
export function HesapSecimi({tur,birim,value,onChange,required=true}:{tur:'kasa'|'banka';birim:string;value?:string;onChange:(id:string)=>void;required?:boolean}){
  const veri=useVeri(()=>api<ParaHesabi[]>('/para-hesaplari'),[]);
  const uygun=(veri.veri??[]).filter(k=>k.aktif&&k.tur===tur&&k.birimler.includes(birim as any));
  const varsayilan=tur==='kasa'?'KASA':'BANKA';const secim=value||(uygun.some(k=>k.id===varsayilan)?varsayilan:'');
  return <><select required={required} value={secim} onChange={e=>onChange(e.target.value)} aria-label={`${tur==='kasa'?'Kasa':'Banka'} hesabı`}><option value="">Hesap seçin</option>{secim&&!uygun.some(k=>k.id===secim)&&<option value={secim}>Seçili hesap bu ödeme için uygun değil</option>}{uygun.map(k=><option key={k.id} value={k.id}>{k.ad}</option>)}</select>{veri.hata&&<small className="kirmizi-yazi">{veri.hata}</small>}</>;
}
