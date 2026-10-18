import type { ParaHesabi } from '../shared/paraHesabi';
import { api } from './api';
import { useVeri } from './ortak';
export function HesapSecimi({tur,birim,value,onChange,required=true,etiket}:{tur:'kasa'|'banka';birim:string;value?:string;onChange:(id:string)=>void;required?:boolean;etiket?:string}){
  const veri=useVeri(()=>api<ParaHesabi[]>('/para-hesaplari'),[]);
  const uygun=(veri.veri??[]).filter(k=>k.aktif&&k.tur===tur&&(k.birimler as readonly string[]).includes(birim));
  const varsayilan=tur==='kasa'?'KASA':'BANKA';const secim=value ? (uygun.some(k=>k.id===value)?value:'') : (uygun.some(k=>k.id===varsayilan)?varsayilan:'');
  return <><select required={required} value={secim} onChange={e=>onChange(e.target.value)} aria-label={etiket}><option value="">{veri.veri===null?'Hesaplar yükleniyor…':uygun.length?'Hesap seçin':'Uygun etkin hesap yok'}</option>{uygun.map(k=><option key={k.id} value={k.id}>{k.ad}</option>)}</select>
    {value && !uygun.some(k=>k.id===value) && veri.veri!==null && <small className="kirmizi-yazi">Önceki hesap bu ödeme için uygun değil; yeniden seçin.</small>}
    {veri.hata ? <small className="kirmizi-yazi" role="alert">{veri.hata}<button type="button" className="metin" onClick={veri.yenile}>Tekrar dene</button></small> : veri.veri!==null && !uygun.length && <small>Kasa ve banka hesaplarından {birim} için etkin {tur==='kasa'?'kasa':'banka'} hesabı tanımlayın.</small>}
  </>;
}
