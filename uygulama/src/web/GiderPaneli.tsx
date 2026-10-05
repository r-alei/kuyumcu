import { SabitGiderPaneli } from './SabitGiderPaneli';
import { useState } from 'react';
import type { GiderKategori } from '../shared/gider';
import type { Cari } from '../shared/tipler';
import { trSayiMetni } from '../shared/sayi';
import { api } from './api';
import { Alan, useBildirim, useVeri } from './ortak';
import { HesapSecimi } from './HesapSecimi';
import { useKimlik } from './KimlikKapisi';
const bugun=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});
const yeni=()=>({kategoriId:'KIRA',yontem:'kasa',hesapId:undefined as string|undefined,cariId:'',birim:'TRY',miktar:'',tlKuru:'',belgeNo:'',belgeTarihi:bugun(),aciklama:''});
export function GiderPaneli({surum,onDegisti}:{surum:number;onDegisti:()=>void}){
 const bildir=useBildirim(),k=useKimlik(),yonetici=!k||k.rol==='yonetici';const kategoriler=useVeri(()=>api<GiderKategori[]>('/gider-kategorileri'),[surum]),cariler=useVeri(()=>api<Cari[]>('/cariler'),[]);
 const [f,setF]=useState(yeni),[mesgul,setMesgul]=useState(false),[kategori,setKategori]=useState<(GiderKategori&{yeni?:boolean})|null>(null);
 async function kaydet(e:React.FormEvent){e.preventDefault();if(mesgul)return;setMesgul(true);try{await api('/fis/gelir-gider',{govde:{kategoriId:f.kategoriId,...(f.yontem==='cari'?{cariId:f.cariId}:{hesapId:f.hesapId??(f.yontem==='kasa'?'KASA':'BANKA')}),birim:f.birim,miktar:trSayiMetni(f.miktar),...(f.tlKuru?{tlKuru:trSayiMetni(f.tlKuru)}:{}),belgeNo:f.belgeNo,belgeTarihi:f.belgeTarihi,aciklama:f.aciklama}});setF({...f,miktar:'',belgeNo:'',aciklama:''});onDegisti();bildir('Gelir/gider kaydı kesinleşti.');}catch(e){bildir((e as Error).message,'hata');}finally{setMesgul(false);}}
 async function kategoriKaydet(e:React.FormEvent){e.preventDefault();if(!kategori||mesgul)return;setMesgul(true);try{const {id,yeni,...g}=kategori;await api('/gider-kategorileri'+(yeni?'':'/'+id),{method:yeni?'POST':'PUT',govde:g});setKategori(null);onDegisti();bildir('Kategori kaydedildi.');}catch(e){bildir((e as Error).message,'hata');}finally{setMesgul(false);}}
 return <section className="panel"><div className="bolum-baslik"><div><h2>İşletme gelirleri ve giderleri</h2><p className="aciklama">Kayıt bugüne yazılır. Mal alışı masrafını Mal alışı ekranında girin; satış maliyetine dahil olan masraf burada tekrar gider yapılmaz. POS komisyonu yatışta ayrıca kaydedilir.</p></div>{yonetici&&<button onClick={()=>setKategori({id:'',ad:'',tur:'gider',aktif:true,yeni:true})}>Kategori ekle</button>}</div>
 {kategoriler.hata&&<p role="alert">{kategoriler.hata}</p>}
 {kategori&&<form onSubmit={kategoriKaydet}><div className="satir-form"><input aria-label="Kategori adı" required maxLength={100} value={kategori.ad} onChange={e=>setKategori({...kategori,ad:e.target.value})}/><select disabled={!kategori.yeni} value={kategori.tur} onChange={e=>setKategori({...kategori,tur:e.target.value as 'gelir'|'gider'})}><option value="gider">Gider</option><option value="gelir">Gelir</option></select><label><input type="checkbox" checked={kategori.aktif} onChange={e=>setKategori({...kategori,aktif:e.target.checked})}/>Etkin</label><button disabled={mesgul}>Kaydet</button><button type="button" onClick={()=>setKategori(null)}>Vazgeç</button></div></form>}
 <form onSubmit={kaydet}><div className="form-grid"><Alan etiket="Kategori"><select required value={kategoriler.veri?.some(k=>k.aktif&&k.id===f.kategoriId)?f.kategoriId:''} onChange={e=>setF({...f,kategoriId:e.target.value})}><option value="">Kategori seçin</option>{kategoriler.veri?.filter(k=>k.aktif).map(k=><option key={k.id} value={k.id}>{k.tur==='gider'?'Gider':'Gelir'} · {k.ad}</option>)}</select></Alan>
 <Alan etiket="Ödeme / tahakkuk"><select value={f.yontem} onChange={e=>setF({...f,yontem:e.target.value,hesapId:undefined,cariId:''})}><option value="kasa">Kasa · şimdi</option><option value="banka">Banka · şimdi</option><option value="cari">Vadeli cari · sonra</option></select></Alan>
 <Alan etiket="Birim"><select value={f.birim} onChange={e=>setF({...f,birim:e.target.value,hesapId:undefined,tlKuru:''})}>{['TRY','USD','EUR'].map(b=><option key={b}>{b}</option>)}</select></Alan>
 <Alan etiket="Hesap / cari">{f.yontem==='cari'?<select required value={f.cariId} onChange={e=>setF({...f,cariId:e.target.value})}><option value="">Cari seçin</option>{cariler.veri?.map(c=><option key={c.id} value={c.id}>{c.ad}</option>)}</select>:<HesapSecimi tur={f.yontem==='banka'?'banka':'kasa'} birim={f.birim} value={f.hesapId} onChange={hesapId=>setF({...f,hesapId})}/>}</Alan>
 <Alan etiket="Tutar"><input required inputMode="decimal" value={f.miktar} onChange={e=>setF({...f,miktar:e.target.value})}/></Alan>
 {f.birim!=='TRY'&&<Alan etiket="Belge TL kuru (boşsa güncel kur)"><input inputMode="decimal" value={f.tlKuru} onChange={e=>setF({...f,tlKuru:e.target.value})}/></Alan>}
 <Alan etiket="Belge no / referans"><input maxLength={100} value={f.belgeNo} onChange={e=>setF({...f,belgeNo:e.target.value})}/></Alan><Alan etiket="Belge tarihi"><input required type="date" max={bugun()} value={f.belgeTarihi} onChange={e=>setF({...f,belgeTarihi:e.target.value})}/></Alan><Alan etiket="Açıklama"><input required maxLength={500} value={f.aciklama} onChange={e=>setF({...f,aciklama:e.target.value})}/></Alan></div>
 {f.yontem==='cari'&&<p>Gider borcu / gelir alacağı bu cariye yazılır. Sonraki Al/Ver ödemesi gideri veya geliri ikinci kez oluşturmaz.</p>}
 <button disabled={mesgul} className="birincil">Kaydı kesinleştir</button></form>
 {yonetici&&<details><summary>Kategorileri düzenle</summary><div className="dugmeler">{kategoriler.veri?.map(k=><button key={k.id} onClick={()=>setKategori(k)}>{k.ad}{!k.aktif?' · kapalı':''}</button>)}</div></details>}
 <SabitGiderPaneli surum={surum} onDegisti={onDegisti}/>
 </section>;
}
