import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { UrunDurumlu } from '../shared/tipler';

const Baglam = createContext<{
  secili: Set<string>; setSecili: Dispatch<SetStateAction<Set<string>>>;
  adetler: Record<string,string>; setAdetler: Dispatch<SetStateAction<Record<string,string>>>;
  depoHatasi:boolean;
} | null>(null);

const depoAnahtari=(id:string)=>'kuyumcu-etiket-kuyrugu-v1:'+id;
function kuyruguOku(id:string) {
  const bos={secili:new Set<string>(),adetler:{} as Record<string,string>,depoHatasi:false};
  try {
    const ham=sessionStorage.getItem(depoAnahtari(id));if(!ham)return bos;
    if(ham.length>1_000_000)throw new Error('Kuyruk çok büyük');
    const k=JSON.parse(ham);
    if(k.surum!==1||!Number.isFinite(k.zaman)||k.zaman>Date.now()||Date.now()-k.zaman>8*3600_000||!Array.isArray(k.satirlar)||k.satirlar.length>5000||
      !k.satirlar.every((s:unknown)=>Array.isArray(s)&&s.length===2&&typeof s[0]==='string'&&s[0].length>0&&s[0].length<=100&&typeof s[1]==='string'&&s[1].length<=30))throw new Error('Geçersiz kuyruk');
    return {secili:new Set<string>(k.satirlar.map((s:string[])=>s[0])),adetler:Object.fromEntries(k.satirlar),depoHatasi:false};
  } catch {try{sessionStorage.removeItem(depoAnahtari(id));}catch{/* bellek devam eder */}return {...bos,depoHatasi:true};}
}
/** Kullanıcı ve sekme kapsamındaki kuyruk; açık çıkış temizler, yenileme korur. */
export function EtiketKuyruguSaglayici({ children,kullaniciId }: { children: ReactNode;kullaniciId:string }) {
  const [ilk]=useState(()=>kuyruguOku(kullaniciId));
  const [secili,setSecili] = useState(ilk.secili);
  const [adetler,setAdetler] = useState(ilk.adetler);
  const [depoHatasi,setDepoHatasi]=useState(ilk.depoHatasi);
  useEffect(()=>{
    try {if(secili.size)sessionStorage.setItem(depoAnahtari(kullaniciId),JSON.stringify({surum:1,zaman:Date.now(),satirlar:[...secili].map(id=>[id,adetler[id]??'1'])}));else sessionStorage.removeItem(depoAnahtari(kullaniciId));setDepoHatasi(false);}
    catch{setDepoHatasi(true);}
  },[secili,adetler,kullaniciId]);
  useEffect(()=>{const cikis=()=>{try{sessionStorage.removeItem(depoAnahtari(kullaniciId));}catch{/* depo kapalı */}setSecili(new Set());setAdetler({});};window.addEventListener('kuyumcu-acik-cikis',cikis);return()=>window.removeEventListener('kuyumcu-acik-cikis',cikis);},[kullaniciId]);
  return <Baglam.Provider value={{secili,setSecili,adetler,setAdetler,depoHatasi}}>{children}</Baglam.Provider>;
}
export function useEtiketKuyrugu() {
  const b=useContext(Baglam);
  if(!b)throw new Error('Etiket kuyruğu bağlamı gerekli.');
  return b;
}

/** Ürün başına 1–99, tek işte en çok 500 etiket: hatalı adetle kısmi baskı yok. */
export function etiketKuyrugunuHazirla(secili: Set<string>, adetler: Record<string,string>, urunler: UrunDurumlu[]) {
  const kayitlar=new Map(urunler.filter(u=>u.tur==='tekil').map(u=>[u.id,u]));
  const satirlar=[...secili].map(id=>({id,urun:kayitlar.get(id),adet:adetler[id]??'1'}));
  const hatalar:string[]=[];
  let toplam=0;
  for(const s of satirlar) {
    if(!s.urun)hatalar.push('Kuyruktaki bir ürün artık listede yok. Ürünü kuyruktan çıkarın.');
    if(!/^[1-9]\d?$/.test(s.adet))hatalar.push(`${s.urun?.ad??'Ürün'}: etiket adedi 1–99 arasında tam sayı olmalı.`);
    else toplam+=Number(s.adet);
  }
  if(toplam>500)hatalar.push('Tek baskıda en fazla 500 etiket hazırlanabilir. Kuyruğu küçültün.');
  return {satirlar,toplam,hatalar,etiketler:hatalar.length?[]:satirlar.flatMap(s=>Array.from({length:Number(s.adet)},()=>s.urun!))};
}
