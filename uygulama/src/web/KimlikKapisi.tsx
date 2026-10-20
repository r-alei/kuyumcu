import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Kullanici, OturumDurumu } from '../shared/kimlik';
import { istemciBaglantiKaydet, istemciBaglantiOku, VARSAYILAN_BULUT_SUNUCU_ADRESI } from '../shared/istemciBaglanti';
import { api, tekrarDeposunuTemizle } from './api';
import { mobilUygulama } from './mobilOkuyucu';
import { Alan } from './ortak';
import marka from './assets/mizan-isaret.svg';
import { SayfaGorseli } from './SayfaGorseli';
const KimlikBaglam=createContext<Kullanici|null>(null);
export const useKimlik=()=>useContext(KimlikBaglam);
export function KimlikKapisi({children}:{children:(k:Kullanici|null,cikis:()=>Promise<void>)=>ReactNode}){
  const [d,setD]=useState<OturumDurumu|null>(null);const [hata,setHata]=useState('');
  const [baglantiHatasi,setBaglantiHatasi]=useState('');
  const [sunucuPanelAcik,setSunucuPanelAcik]=useState(false);
  const [sunucuAdresi,setSunucuAdresi]=useState(()=>istemciBaglantiOku().sunucuAdresi||(mobilUygulama()?VARSAYILAN_BULUT_SUNUCU_ADRESI:''));
  const [uygulamaAnahtari,setUygulamaAnahtari]=useState(()=>istemciBaglantiOku().uygulamaAnahtari);
  const sorguSirasi=useRef(0);const isleniyor=useRef(false);
  const [f,setF]=useState({ad:'',giris:'',parola:'',tekrar:''});const [mesgul,setMesgul]=useState(false);
  async function yenile(){const sira=++sorguSirasi.current;try{const sonuc=await api<OturumDurumu>('/oturum');if(sira===sorguSirasi.current){setD(sonuc);setBaglantiHatasi('');}return sonuc;}catch(e){if(sira===sorguSirasi.current)setBaglantiHatasi((e as Error).message);}}
  useEffect(()=>{void yenile();const son=()=>{sorguSirasi.current++;setD(x=>x?{...x,kullanici:null}:x);setF({ad:'',giris:'',parola:'',tekrar:''});};window.addEventListener('kuyumcu-oturum-bitti',son);const t=setInterval(()=>{if(!isleniyor.current)void yenile();},30_000);return()=>{sorguSirasi.current++;window.removeEventListener('kuyumcu-oturum-bitti',son);clearInterval(t);};},[]);
  async function cikis(){await api('/oturum/cikis',{govde:{}});window.dispatchEvent(new Event('kuyumcu-acik-cikis'));tekrarDeposunuTemizle();setF({ad:'',giris:'',parola:'',tekrar:''});await yenile();}
  if(d&&(!d.gerekli||d.kullanici))return <KimlikBaglam.Provider value={d.kullanici}>{children(d.kullanici,cikis)}</KimlikBaglam.Provider>;
  return <main className="giris-sayfasi"><div className="giris-duzeni"><SayfaGorseli sayfa="giris" className="giris-gorseli" /><section className="giris-paneli"><img src={marka} alt=""/><h1>{d?.kurulum?'Mağazanızı hazırlayalım':'Mağazaya giriş'}</h1>
    {!d?<><p role={baglantiHatasi?'alert':undefined} className={baglantiHatasi?'kirmizi-yazi':undefined}>{baglantiHatasi||'Bağlanıyor…'}</p><div style={{display:'flex',gap:'8px',flexWrap:'wrap',marginTop:'12px'}}><button className="birincil" onClick={()=>void yenile()}>Tekrar dene</button><button type="button" onClick={()=>setSunucuPanelAcik(a=>!a)}>Sunucu bağlantı ayarları</button></div>{sunucuPanelAcik&&<form style={{marginTop:'16px'}} onSubmit={e=>{e.preventDefault();try{istemciBaglantiKaydet({sunucuAdresi,uygulamaAnahtari});setSunucuPanelAcik(false);void yenile();}catch(err){setBaglantiHatasi((err as Error).message);}}}><Alan etiket="Mağaza Sunucu Adresi (HTTPS)"><input type="url" placeholder="https://kuyumcu-j7t6.onrender.com" value={sunucuAdresi} onChange={e=>setSunucuAdresi(e.target.value)}/></Alan><Alan etiket="Uygulama Anahtarı (varsa)"><input type="password" value={uygulamaAnahtari} onChange={e=>setUygulamaAnahtari(e.target.value)}/></Alan><button className="birincil tam">Kaydet ve Bağlan</button></form>}</>:<form onSubmit={async e=>{e.preventDefault();if(isleniyor.current)return;isleniyor.current=true;setMesgul(true);setHata('');try{if(d.kurulum&&f.parola!==f.tekrar)throw new Error('Parolalar aynı olmalı.');await api(d.kurulum?'/oturum/kurulum':'/oturum/giris',{govde:d.kurulum?{ad:f.ad,giris:f.giris,parola:f.parola}:{giris:f.giris,parola:f.parola}});setF({ad:'',giris:'',parola:'',tekrar:''});const oturum=await yenile();if(oturum?.gerekli&&!oturum.kullanici)throw new Error('Giriş yanıtı alındı ancak oturum korunamadı. Tarayıcının bu adres için çerez iznini kontrol edin.');}catch(e){setHata((e as Error).message);}finally{isleniyor.current=false;setMesgul(false);}}}>
      {d.kurulum&&<p className="aciklama">İlk yönetici hesabını bu bilgisayarda oluşturun. Diğer kullanıcıları Ayarlar bölümünden ekleyebilirsiniz.</p>}
      <fieldset disabled={mesgul} style={{border:0,padding:0}}>{d.kurulum&&<Alan etiket="Adınız"><input required maxLength={100} autoComplete="name" value={f.ad} onChange={e=>setF({...f,ad:e.target.value})}/></Alan>}
      <Alan etiket="Giriş adı"><input required autoFocus autoComplete="username" minLength={3} maxLength={40} pattern="[a-zA-Z0-9._-]+" value={f.giris} onChange={e=>setF({...f,giris:e.target.value})}/></Alan>
      <Alan etiket={d.kurulum?'Parola · en az 12 karakter':'Parola'}><input required type="password" autoComplete={d.kurulum?'new-password':'current-password'} minLength={d.kurulum?12:1} maxLength={128} value={f.parola} onChange={e=>setF({...f,parola:e.target.value})}/></Alan>
      {d.kurulum&&<Alan etiket="Parolayı tekrar yazın"><input required type="password" autoComplete="new-password" minLength={12} maxLength={128} value={f.tekrar} onChange={e=>setF({...f,tekrar:e.target.value})}/></Alan>}
      {(hata||baglantiHatasi)&&<p className="kirmizi-yazi" role="alert">{hata||baglantiHatasi}</p>}<button className="birincil tam" disabled={mesgul}>{mesgul?'İşleniyor…':d.kurulum?'Yönetici hesabını oluştur':'Oturum aç'}</button></fieldset>
    </form>}
  </section></div></main>;
}
