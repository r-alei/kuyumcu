import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Kullanici, OturumDurumu } from '../shared/kimlik';
import { api } from './api';
import { Alan } from './ortak';
import marka from './assets/mizan-isaret.svg';
const KimlikBaglam=createContext<Kullanici|null>(null);
export const useKimlik=()=>useContext(KimlikBaglam);
export function KimlikKapisi({children}:{children:(k:Kullanici|null,cikis:()=>Promise<void>)=>ReactNode}){
  const [d,setD]=useState<OturumDurumu|null>(null);const [hata,setHata]=useState('');
  const [f,setF]=useState({ad:'',giris:'',parola:'',tekrar:''});const [mesgul,setMesgul]=useState(false);
  async function yenile(){try{setD(await api<OturumDurumu>('/oturum'));setHata('');}catch(e){setHata((e as Error).message);}}
  useEffect(()=>{void yenile();const son=()=>{setD(x=>x?{...x,kullanici:null}:x);setF({ad:'',giris:'',parola:'',tekrar:''});};window.addEventListener('kuyumcu-oturum-bitti',son);const t=setInterval(()=>void yenile(),30_000);return()=>{window.removeEventListener('kuyumcu-oturum-bitti',son);clearInterval(t);};},[]);
  async function cikis(){await api('/oturum/cikis',{govde:{}});setF({ad:'',giris:'',parola:'',tekrar:''});await yenile();}
  if(d&&(!d.gerekli||d.kullanici))return <KimlikBaglam.Provider value={d.kullanici}>{children(d.kullanici,cikis)}</KimlikBaglam.Provider>;
  return <main className="giris-sayfasi"><section className="giris-paneli"><img src={marka} alt=""/><small>MİZAN · KUYUMCU YÖNETİMİ</small><h1>{d?.kurulum?'Mağazanızı hazırlayalım':'Mağazaya giriş'}</h1>
    {!d?<><p>{hata||'Bağlanıyor…'}</p><button onClick={()=>void yenile()}>Tekrar dene</button></>:<form onSubmit={async e=>{e.preventDefault();setMesgul(true);setHata('');try{if(d.kurulum&&f.parola!==f.tekrar)throw new Error('Parolalar aynı olmalı.');await api(d.kurulum?'/oturum/kurulum':'/oturum/giris',{govde:d.kurulum?{ad:f.ad,giris:f.giris,parola:f.parola}:{giris:f.giris,parola:f.parola}});setF({ad:'',giris:'',parola:'',tekrar:''});await yenile();}catch(e){setHata((e as Error).message);}finally{setMesgul(false);}}}>
      {d.kurulum&&<p className="aciklama">İlk yönetici hesabını bu bilgisayarda oluşturun. Diğer kullanıcıları Ayarlar bölümünden ekleyebilirsiniz.</p>}
      <fieldset disabled={mesgul} style={{border:0,padding:0}}>{d.kurulum&&<Alan etiket="Adınız"><input required maxLength={100} autoComplete="name" value={f.ad} onChange={e=>setF({...f,ad:e.target.value})}/></Alan>}
      <Alan etiket="Giriş adı"><input required autoFocus autoComplete="username" minLength={3} maxLength={40} pattern="[a-zA-Z0-9._-]+" value={f.giris} onChange={e=>setF({...f,giris:e.target.value})}/></Alan>
      <Alan etiket={d.kurulum?'Parola · en az 12 karakter':'Parola'}><input required type="password" autoComplete={d.kurulum?'new-password':'current-password'} minLength={d.kurulum?12:1} maxLength={128} value={f.parola} onChange={e=>setF({...f,parola:e.target.value})}/></Alan>
      {d.kurulum&&<Alan etiket="Parolayı tekrar yazın"><input required type="password" autoComplete="new-password" minLength={12} maxLength={128} value={f.tekrar} onChange={e=>setF({...f,tekrar:e.target.value})}/></Alan>}
      {hata&&<p className="kirmizi-yazi" role="alert">{hata}</p>}<button className="birincil tam" disabled={mesgul}>{mesgul?'İşleniyor…':d.kurulum?'Yönetici hesabını oluştur':'Oturum aç'}</button></fieldset>
    </form>}
  </section></main>;
}
