import { useEffect, useState } from 'react';
import type { ParaHesabi } from '../shared/paraHesabi';
import type { Kapanis, TarihliDefter } from '../shared/kapanis';
import { BIRIMLER, type BirimKod } from '../shared/tipler';
import { D, sayi } from '../shared/sayi';
import { api } from './api';
import { Alan, miktarYaz, useBildirim, useVeri, zamanYaz } from './ortak';
import { useKimlik } from './KimlikKapisi';

export function KapanisPaneli({ tarih, surum, onDegisti }: {tarih:string;surum:number;onDegisti:()=>void}) {
  const bildir=useBildirim();const k=useKimlik();const [tik,setTik]=useState(0);
  const liste=useVeri(()=>api<Kapanis[]>('/kapanislar'),[tik,surum]);
  const defter=useVeri(()=>api<TarihliDefter>(`/tarihli-defter?tarih=${tarih}`),[tarih,tik,surum]);
  const hesaplar=useVeri(()=>api<ParaHesabi[]>('/para-hesaplari'),[surum,tik]);
  const ayir=(key:string)=>[key.slice(0,key.lastIndexOf(':')),key.slice(key.lastIndexOf(':')+1)];
  const [baslangic,setBaslangic]=useState(tarih);const [sayim,setSayim]=useState<Record<string,string>>({});
  const [aciklama,setAciklama]=useState('');const [farkAciklama,setFarkAciklama]=useState('');const [mesgul,setMesgul]=useState(false);
  useEffect(()=>{setBaslangic(tarih);setSayim({});},[tarih]);
  const zorunlu=new Set(['KASA:TRY']);for(const hesap of (hesaplar.veri??[]).map(h=>h.id))for(const [birim,m] of Object.entries(defter.veri?.hesapBakiyeleri[hesap]??{}))if(!D(m!).isZero())zorunlu.add(hesap+':'+birim);
  const kapali=(liste.veri??[]).filter(g=>g.kapali&&g.baslangic<=tarih&&g.bitis>=tarih);
  const oku=(v:string)=>{try{return sayi(v,'Sayım');}catch{return null;}};
  async function kaydet(e:React.FormEvent){e.preventDefault();setMesgul(true);try{
    const r=await api<Kapanis>('/fis/kapanis',{govde:{baslangic,bitis:tarih,sayim:[...zorunlu].map(key=>{const [hesap,birim]=ayir(key);return{hesap,birim,miktar:sayim[key]??''};}),aciklama,farkAciklama}});
    bildir(`${r.baslangic} – ${r.bitis} kapatıldı.`);setTik(x=>x+1);setSayim({});setAciklama('');setFarkAciklama('');onDegisti();
  }catch(e){bildir((e as Error).message,'hata');}finally{setMesgul(false);}}
  async function ac(id:string){const neden=prompt('Kapalı dönemi yeniden açma gerekçesi:');if(neden===null)return;setMesgul(true);try{await api(`/fis/kapanis/${id}/ac`,{govde:{aciklama:neden}});setTik(x=>x+1);bildir('Kapanış yeniden açıldı. Başka bir kapanış bu tarihi kapsıyorsa tarih kilitli kalır.');onDegisti();}catch(e){bildir((e as Error).message,'hata');}finally{setMesgul(false);}}
  return <section className="panel"><div className="bolum-baslik"><h2>Gün / dönem kapanışı</h2><span className={`rozet ${kapali.length?'borc':'notr'}`}>{kapali.length?'Seçilen tarih kapalı':'Seçilen tarih açık'}</span></div>
    <p className="aciklama">Kasa sayımı ve banka ekstresini seçilen tarihin defteriyle karşılaştırın. Kapanış yeni mali işlemi kilitler; geçmiş rapor kopyası korunur. Sayım farkı otomatik para hareketi üretmez. Düzeltme gerekiyorsa kapanıştan önce kayıt girin.</p>
    {(defter.hata||liste.hata)&&<p className="kirmizi-yazi">{defter.hata||liste.hata}</p>}
    <form onSubmit={kaydet}><fieldset disabled={mesgul||!defter.veri} style={{border:0,padding:0}}><div className="izgara"><Alan etiket="Başlangıç"><input required type="date" max={tarih} value={baslangic} onChange={e=>setBaslangic(e.target.value)}/></Alan><Alan etiket="Bitiş"><input type="date" readOnly value={tarih}/></Alan></div>
      <table className="tablo"><thead><tr><th>Hesap</th><th className="sag">Beklenen</th><th className="sag">Sayılan / ekstre</th><th className="sag">Fark</th></tr></thead><tbody>{[...zorunlu].map(key=>{const [h,b]=ayir(key);const birim=b as BirimKod;const beklenen=defter.veri?.hesapBakiyeleri[h]?.[birim]??'0';const m=oku(sayim[key]??'');return<tr key={key}><td>{hesaplar.veri?.find(k=>k.id===h)?.ad??h} · {BIRIMLER[birim].ad}</td><td className="sag">{miktarYaz(birim,beklenen)}</td><td><input aria-label={`${h} ${b} sayımı`} required inputMode="decimal" className="sag" value={sayim[key]??''} onChange={e=>setSayim({...sayim,[key]:e.target.value})}/></td><td className="sag">{m?miktarYaz(birim,m.minus(beklenen).toString()):'—'}</td></tr>;})}</tbody></table>
      <div className="izgara"><Alan etiket="Kapanış açıklaması"><input required maxLength={500} value={aciklama} onChange={e=>setAciklama(e.target.value)}/></Alan><Alan etiket="Fark gerekçesi · fark varsa zorunlu"><input maxLength={500} value={farkAciklama} onChange={e=>setFarkAciklama(e.target.value)}/></Alan></div><button className="birincil">Sayımı sakla ve dönemi kapat</button>
    </fieldset></form>
    <details><summary>Kapanış geçmişi ({liste.veri?.length??0})</summary>{(liste.veri??[]).map(g=><div key={g.id} style={{padding:'16px 0',borderBottom:'1px solid #ddd'}}><div className="liste-satir"><span><strong>{g.baslangic} → {g.bitis}</strong><small>{g.kullaniciAd} · {zamanYaz(g.zaman)} · {g.kapali?'Kapalı':'Yeniden açıldı'}</small></span>{g.kapali&&(!k||k.rol==='yonetici')&&<button disabled={mesgul} onClick={()=>void ac(g.id)}>Gerekçeyle yeniden aç</button>}</div><p>{g.aciklama}</p><table className="tablo"><thead><tr><th>Hesap</th><th className="sag">Açılış</th><th className="sag">Dönem neti</th><th className="sag">Kapanış</th><th className="sag">Sayım farkı</th></tr></thead><tbody>{g.snapshot.mutabakat.map(s=><tr key={s.hesap+s.birim}><td>{s.hesapAd??s.hesap} · {s.birim}</td><td className="sag">{miktarYaz(s.birim,g.snapshot.acilisHesapBakiyeleri[s.hesap]?.[s.birim]??'0')}</td><td className="sag">{miktarYaz(s.birim,g.snapshot.donemHareketleri[s.hesap]?.[s.birim]??'0')}</td><td className="sag">{miktarYaz(s.birim,s.beklenen)}</td><td className="sag">{miktarYaz(s.birim,s.fark)}</td></tr>)}</tbody></table>{g.snapshot.farkAciklama&&<p>Fark: {g.snapshot.farkAciklama}</p>}<small>{g.snapshot.defter.fisAdedi} fiş · Son fiş #{g.snapshot.defter.sonFisNo}. Ürün ad/barkod bilgisi kopyanın alındığı zamana aittir; geçmiş metal değerlemesi değildir.</small><details><summary>Saklanan stok ve cari bakiyeleri</summary><pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify(g.snapshot.defter,null,2)}</pre></details>{g.olaylar.map((o,i)=><p key={i}>Yeniden açma: {o.kullaniciAd} · {zamanYaz(o.zaman)} · {o.aciklama}</p>)}</div>)}</details>
  </section>;
}
