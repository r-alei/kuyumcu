import { useRef, useState } from 'react';
import { api, ApiHatasi } from './api';
import type { AktarimOnizleme } from '../shared/urunAktarim';
import { useKimlik } from './KimlikKapisi';
import { hasYaz } from './ortak';
interface Aktarim {satirlar:string[][];beklenenOzet:string;aciklama:string;acilisOnayi:true}
function bekleyeniOku(anahtar:string):Aktarim|null {
  try {const k=JSON.parse(sessionStorage.getItem(anahtar)??'null');if(!k)return null;
    if(k.acilisOnayi!==true||typeof k.aciklama!=='string'||!/^\w{64}$/.test(k.beklenenOzet)||!Array.isArray(k.satirlar)||k.satirlar.length>500||!k.satirlar.length||!k.satirlar.every((s:any)=>Array.isArray(s)&&s.length===8&&s.every((x:any)=>typeof x==='string'&&x.length<=500)))throw new Error('Geçersiz aktarım');return k;
  }catch{return null;}
}
export function UrunAktarimPaneli({yenile}:{yenile:()=>void}) {
  const k=useKimlik(),anahtar='kuyumcu-bekleyen-urun-aktarimi-v1:'+(k?.id??'yerel');
  const [bekleyen,setBekleyen]=useState(()=>bekleyeniOku(anahtar));
  const [p,setP]=useState<{satirlar:string[][];onizleme:AktarimOnizleme}|null>(null);
  const [mesgul,setMesgul]=useState(false),[hata,setHata]=useState(''),[sonuc,setSonuc]=useState('');
  const [aciklama,setAciklama]=useState(''),[onay,setOnay]=useState(false);
  const kilit=useRef(false);
  async function dosyaOku(dosya:File) {
    if(kilit.current||bekleyen)return;kilit.current=true;setMesgul(true);setHata('');setSonuc('');setP(null);setOnay(false);
    try {
      const bicim=dosya.name.toLowerCase().endsWith('.xlsx')?'xlsx':dosya.name.toLowerCase().endsWith('.csv')?'csv':null;
      if(!bicim)throw new Error('CSV veya XLSX dosyası seçin.');if(dosya.size>1_000_000)throw new Error('Dosya en fazla 1 MB olabilir.');
      const base64=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(new Error('Dosya okunamadı.'));r.readAsDataURL(dosya);});
      setP(await api('/urunler/aktarim-onizle',{govde:{bicim,base64}}));
    }catch(e){setHata((e as Error).message);}finally{kilit.current=false;setMesgul(false);}
  }
  async function kaydet(g:Aktarim) {
    if(kilit.current)return;kilit.current=true;setMesgul(true);setHata('');
    try {
      // Yanıt kaybında aynı gövde ve tekrar anahtarıyla devam edebilmek için önce sakla.
      try{sessionStorage.setItem(anahtar,JSON.stringify(g));}catch{throw new Error('Aktarım sonucunu güvenli korumak için tarayıcı deposuna erişim gerekiyor.');}
      setBekleyen(g);
      const r=await api<{adet:number;toplamHas:string}>('/urunler/toplu-aktar',{govde:g});
      sessionStorage.removeItem(anahtar);setBekleyen(null);setP(null);setOnay(false);setAciklama('');
      setSonuc(`${r.adet} ürün açılış stoğuna eklendi · ${hasYaz(r.toplamHas)}.`);yenile();
    }catch(e){if(e instanceof ApiHatasi&&e.status&&e.status<500&&![401,403].includes(e.status)){try{sessionStorage.removeItem(anahtar);}catch{/* tekrar aynı gövdeyle güvenlidir */}setBekleyen(null);}setHata((e as Error).message);}
    finally{kilit.current=false;setMesgul(false);}
  }
  async function indir(bicim:'csv'|'xlsx',sablon=false) {
    if(kilit.current)return;kilit.current=true;setMesgul(true);setHata('');
    try {
      const r=await fetch(`/api/urunler/disa-aktar?bicim=${bicim}&sablon=${sablon?'1':'0'}`);
      if(!r.ok){if(r.status===401)window.dispatchEvent(new Event('kuyumcu-oturum-bitti'));throw new Error((await r.json()).hata??'Dosya indirilemedi.');}
      const url=URL.createObjectURL(await r.blob()),a=document.createElement('a');a.href=url;a.download=`urunler${sablon?'-sablon':''}.${bicim}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10_000);
    }catch(e){setHata((e as Error).message);}finally{kilit.current=false;setMesgul(false);}
  }
  return <details className="panel urun-aktarim" open={bekleyen?true:undefined}>
    <summary>Excel / CSV aktarımı</summary>
    <p>Dükkânda zaten bulunan tekil ürünleri açılış stoğuna ekleyin. Her satır bir parçadır; alış maliyeti bilinmiyor olarak kalır. Toptancı alışlarını Mal alışı ekranından kaydedin.</p>
    <div className="dugmeler"><button disabled={mesgul} onClick={()=>void indir('xlsx',true)}>Excel şablonu</button><button disabled={mesgul} onClick={()=>void indir('csv',true)}>CSV şablonu</button><button disabled={mesgul} onClick={()=>void indir('xlsx')}>Tüm tekil ürünler · Excel</button><button disabled={mesgul} onClick={()=>void indir('csv')}>Tüm tekil ürünler · CSV</button></div>
    {hata&&<p className="uyari" role="alert">{hata}</p>}{sonuc&&<p role="status">{sonuc}</p>}
    {bekleyen?<div className="uyari" role="alert">Önceki aktarımın sonucu henüz doğrulanamadı. <button disabled={mesgul} onClick={()=>void kaydet(bekleyen)}>Önceki aktarımın sonucunu kontrol et</button></div>:<>
      <label className="aktarim-dosya">Ürün dosyası<input aria-label="Ürün aktarım dosyası" type="file" accept=".csv,.xlsx" disabled={mesgul} onChange={e=>{const f=e.target.files?.[0];if(f)void dosyaOku(f);e.target.value='';}} /></label>
      <small>UTF-8 CSV veya tek sayfalı XLSX · En fazla 500 ürün / 1 MB · Boş barkod otomatik atanır.</small>
      {p&&<>
        <p>{p.onizleme.satirlar.length} ürün · {p.onizleme.satirlar.filter(s=>s.hatalar.length).length} hatalı satır{p.onizleme.hazir?` · ${hasYaz(p.onizleme.toplamHas)}`:''}</p>
        <div className="aktarim-onizleme"><table className="tablo"><thead><tr><th>Satır</th><th>Barkod / ürün</th><th>Grup</th><th>Gram / ayar</th><th>Fiyat yöntemi / değer</th><th>Has</th><th>Kontrol</th></tr></thead><tbody>{p.onizleme.satirlar.map(s=><tr key={s.satir}><td>{s.satir}</td><td>{s.barkod}<small>{s.ad}</small></td><td>{s.grupId??'Grupsuz'}</td><td>{s.gram} g · {s.ayar}</td><td>{s.yontem??'Grup varsayılanı'}<small>{s.deger??'Varsayılan'}</small></td><td>{s.has?hasYaz(s.has):'—'}</td><td>{s.hatalar.length?s.hatalar.join(' '):'Hazır'}</td></tr>)}</tbody></table></div>
        <label>Aktarım açıklaması<input aria-label="Aktarım açıklaması" maxLength={500} value={aciklama} disabled={mesgul} onChange={e=>setAciklama(e.target.value)} /></label>
        <label className="secenek"><input type="checkbox" checked={onay} disabled={mesgul||!p.onizleme.hazir} onChange={e=>setOnay(e.target.checked)} /> Bu ürünler dükkânda mevcut; birer adet açılış stoğu olarak eklenmesini onaylıyorum.</label>
        <button className="birincil" disabled={mesgul||!p.onizleme.hazir||!onay||!aciklama.trim()} onClick={()=>void kaydet({satirlar:p.satirlar,beklenenOzet:p.onizleme.beklenenOzet,aciklama,acilisOnayi:true})}>Onaylanan {p.onizleme.satirlar.length} ürünü kaydet</button>
      </>}
    </>}{mesgul&&<p role="status">İşleniyor…</p>}
  </details>;
}
