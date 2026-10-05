import { useState } from 'react';
import { sayi, D } from '../shared/sayi';
import { urunFiyati } from '../shared/fiyat';
import type { Fis, UrunDurumlu } from '../shared/tipler';
import { api } from './api';
import { HesapSecimi } from './HesapSecimi';
import { Alan, tlYaz, useBildirim, useDurum, useVeri } from './ortak';

export function DegisimFormu({ fis, onDegisti }: { fis: Fis; onDegisti: () => void }) {
  const { durum } = useDurum(); const bildir = useBildirim(); const stok = useVeri(() => api<UrunDurumlu[]>('/urunler'),[fis.id]);
  const [miktarlar,setMiktarlar] = useState<Record<string,string>>({}); const [yeni,setYeni] = useState<{ urunId: string; miktar: string }[]>([{urunId:'',miktar:'1'}]);
  const [iadeHesapId,setIadeHesapId]=useState<string|undefined>();const [odemeHesapId,setOdemeHesapId]=useState<string|undefined>();
  const [odeme,setOdeme] = useState('0'); const [yontem,setYontem] = useState('nakit'); const [aciklama,setAciklama] = useState(''); const [mesgul,setMesgul] = useState(false);
  if (fis.tur!=='satis' || fis.tersFisId || !D(String(fis.ozet.kalan ?? '0')).isZero()) return null;
  const asil = fis.ozet.satirlar as { urunId:string;ad:string;miktar:string;tutar:string }[];
  const oku=(s:string)=>{try{return sayi(s,'Miktar');}catch{return D(0);}};
  const iadeTL=asil.reduce((t,k)=>t.plus(D(k.tutar).times(oku(miktarlar[k.urunId]||'0')).div(k.miktar)),D(0));
  const fiyat = (id:string)=>{try{const u=stok.veri?.find(u=>u.id===id);return u && durum ? urunFiyati(u,durum.ayarlar,durum.kurlar).tutar : null;}catch{return null;}};
  const yeniTL=yeni.reduce((t,k)=>t.plus(D(fiyat(k.urunId)||'0').times(oku(k.miktar))),D(0));
  async function kaydet(e:React.FormEvent){e.preventDefault();setMesgul(true);try{
    const r=await api<{iade:Fis;satis:Fis}>('/fis/degisim',{govde:{iade:{hesapId:iadeHesapId,satisFisId:fis.id,kalemler:Object.entries(miktarlar).filter(([,m])=>m && m!=='0').map(([urunId,miktar])=>({urunId,miktar})),aciklama},satis:{paraUstuHesapId:iadeHesapId,cariId:fis.cariId,kalemler:yeni.map(k=>({...k,beklenenTutar:fiyat(k.urunId)??undefined})),hurdalar:[],odemeler:oku(odeme).isZero()?[]:[{hesapId:odemeHesapId,yontem,birim:'TRY',miktar:odeme}],kalanBirimi:'TRY',aciklama}}});
    bildir(`Değişim kaydedildi: iade #${r.iade.no}, yeni satış #${r.satis.no}.`);setMiktarlar({});setYeni([{urunId:'',miktar:'1'}]);setOdeme('0');setAciklama('');stok.yenile();onDegisti();
  }catch(e){bildir((e as Error).message,'hata');}finally{setMesgul(false);}}
  return <details><summary>Ürün değişimi · iade ve yeni satış birlikte</summary><form onSubmit={kaydet}><fieldset disabled={mesgul} style={{border:0,padding:0}}>
    <p className="aciklama">Bedeli tamamen ödenmiş satışlarda TL farkı tahsil edilir; daha ucuz ürün seçilirse fark kasadan ödenir. Tüm değişim birlikte kaydedilir ve birlikte iptal edilir. Vadeli satışta cari iade ve yeni satış kullanın.</p>
    <h3>Geri alınan ürünler</h3>{asil.map(k=><Alan key={k.urunId} etiket={`${k.ad} · Satılan ${k.miktar}`}><input inputMode="decimal" placeholder="İade miktarı" value={miktarlar[k.urunId]??''} onChange={e=>setMiktarlar({...miktarlar,[k.urunId]:e.target.value})}/></Alan>)}
    <h3>Yeni ürünler</h3>{yeni.map((k,i)=><div className="izgara" key={i}><Alan etiket="Ürün"><select required value={k.urunId} onChange={e=>setYeni(yeni.map((s,j)=>j===i?{...s,urunId:e.target.value}:s))}><option value="">Seçin</option>{(stok.veri??[]).filter(u=>D(u.miktar).gt(0)||!!miktarlar[u.id]).map(u=><option key={u.id} value={u.id}>{u.barkod} · {u.ad} · {u.miktar}</option>)}</select></Alan><Alan etiket="Miktar"><input required inputMode="decimal" value={k.miktar} onChange={e=>setYeni(yeni.map((s,j)=>j===i?{...s,miktar:e.target.value}:s))}/></Alan><button type="button" disabled={yeni.length===1} onClick={()=>setYeni(yeni.filter((_,j)=>j!==i))}>Kaldır</button></div>)}
    <button type="button" disabled={yeni.length>=200} onClick={()=>setYeni([...yeni,{urunId:'',miktar:'1'}])}>+ Yeni ürün</button>
    <div className="liste-satir"><span>Tahmini yeni satış − iade</span><strong>{tlYaz(yeniTL.minus(iadeTL).toFixed(2))}</strong></div><p className="aciklama">Önizleme özgün fiyatı ve güncel satış fiyatlarını kullanır. Önceki kısmi iadeler ve kuruş dağılımı kayıtta kontrol edilir.</p>
    <div className="izgara"><Alan etiket="İade ve para üstü kasası"><HesapSecimi tur="kasa" birim="TRY" value={iadeHesapId} onChange={setIadeHesapId}/></Alan><Alan etiket="Ek tahsilat hesabı"><HesapSecimi tur={yontem==='banka'?'banka':'kasa'} birim="TRY" value={odemeHesapId} onChange={setOdemeHesapId}/></Alan><Alan etiket="Ek tahsilat (TL)"><input required inputMode="decimal" value={odeme} onChange={e=>setOdeme(e.target.value)}/></Alan><Alan etiket="Tahsilat yöntemi"><select value={yontem} onChange={e=>{setOdemeHesapId(undefined);setYontem(e.target.value);}}><option value="nakit">Kasa</option><option value="banka">Banka</option></select></Alan><Alan etiket="Değişim nedeni"><input required maxLength={500} value={aciklama} onChange={e=>setAciklama(e.target.value)}/></Alan></div>
    {stok.hata && <p className="kirmizi-yazi">{stok.hata}</p>}<button className="birincil">Değişimi birlikte kaydet</button>
  </fieldset></form></details>;
}
