import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { BirimKod, UrunDurumlu, Fis } from '../shared/tipler';
import type { FiyatSonucu } from '../shared/fiyat';
import { BIRIM_KODLARI } from '../shared/tipler';
import { D } from '../shared/sayi';
import type { SatisGirdisi } from '../shared/fis';

export interface SepetSatiri { urun: UrunDurumlu; fiyat: FiyatSonucu; miktar: number }
export interface HurdaSatiri { ayar: string; gram: string; milyem: string }
export interface OdemeSatiri { posTerminalId?: string; taksit?: number; hesapId?: string; yontem: 'nakit' | 'banka' | 'pos'; birim: BirimKod; miktar: string }
interface Taslak {
  sepet: SepetSatiri[]; hurdalar: HurdaSatiri[]; odemeler: OdemeSatiri[];
  cariId: string; kalanBirimi: 'TRY' | 'HAS'; paraUstuHesapId?: string;
  musteriAd: string; musteriTelefon: string; aciklama: string; hizliCari: boolean;
  bekleyenSatis?: SatisGirdisi;
}
const bos = (): Taslak => ({ sepet: [], hurdalar: [], odemeler: [], cariId: '', kalanBirimi: 'TRY', musteriAd: '', musteriTelefon: '', aciklama: '', hizliCari: false });
const dolu = (t: Taslak) => !!(t.sepet.length || t.hurdalar.length || t.odemeler.length || t.cariId || t.musteriAd || t.musteriTelefon || t.aciklama || t.hizliCari || t.bekleyenSatis);
const anahtar = (kullaniciId: string) => 'kuyumcu-satis-taslagi-v1:' + kullaniciId;
const metin = (s: unknown): s is string => typeof s === 'string' && s.length <= 500;
function oku(id: string): Taslak {
  try {
    const ham=sessionStorage.getItem(anahtar(id)) ?? 'null';if(ham.length>1_000_000)throw new Error('Taslak boyutu geçersiz');
    const kayit = JSON.parse(ham);
    if (!kayit) return bos();
    // Önceki taslaklar yeni isteğe bağlı müşteri/not alanları olmadan da sürer.
    const t = { ...bos(), ...kayit.taslak } as Taslak;
    if (kayit.surum !== 1 || !Number.isFinite(kayit.zaman) || kayit.zaman > Date.now() || !t || (Date.now()-kayit.zaman > 8*3600_000 && !t.bekleyenSatis) ||
      !['TRY','HAS'].includes(t.kalanBirimi) || !metin(t.cariId) || (t.paraUstuHesapId !== undefined && !metin(t.paraUstuHesapId)) ||
      !metin(t.musteriAd) || t.musteriAd.length > 100 || !metin(t.musteriTelefon) || t.musteriTelefon.length > 50 || !metin(t.aciklama) || typeof t.hizliCari !== 'boolean' ||
      ![t.sepet,t.hurdalar,t.odemeler].every(a=>Array.isArray(a)&&a.length<=200) ||
      !t.sepet.every(s=>s?.urun && metin(s.urun.id) && metin(s.urun.barkod) && metin(s.urun.ad) && ['tekil','adet','gram'].includes(s.urun.tur) && D(s.urun.miktar).gte(0) && s.fiyat && metin(s.fiyat.tutar) && D(s.fiyat.tutar).gt(0) && Number.isFinite(s.miktar) && s.miktar>0) ||
      !t.hurdalar.every(h=>h&&[h.ayar,h.gram,h.milyem].every(metin)) ||
      !t.odemeler.every(o=>o&&['nakit','banka','pos'].includes(o.yontem)&&BIRIM_KODLARI.includes(o.birim)&&metin(o.miktar)&&(o.hesapId===undefined||metin(o.hesapId))&&(o.posTerminalId===undefined||metin(o.posTerminalId))&&(o.taksit===undefined||(Number.isInteger(o.taksit)&&o.taksit>=1&&o.taksit<=36))) ||
      (t.bekleyenSatis!==undefined&&(!t.bekleyenSatis||!Array.isArray(t.bekleyenSatis.kalemler)||!t.bekleyenSatis.kalemler.length||t.bekleyenSatis.kalemler.length>200||!['TRY','HAS'].includes(t.bekleyenSatis.kalanBirimi)))) throw new Error('Geçersiz taslak');
    return t;
  } catch { try { sessionStorage.removeItem(anahtar(id)); } catch { /* bellek devam eder */ } return bos(); }
}
const Baglam = createContext<{ taslak: Taslak; setTaslak: Dispatch<SetStateAction<Taslak>>; depoHatasi: boolean; isleniyor: boolean; setIsleniyor: Dispatch<SetStateAction<boolean>>; sonFis: Fis|null; setSonFis: Dispatch<SetStateAction<Fis|null>> } | null>(null);
export function SatisTaslagiSaglayici({ kullaniciId, children }: { kullaniciId: string; children: ReactNode }) {
  const [taslak,setTaslak]=useState(()=>oku(kullaniciId));
  const [sonFis,setSonFis]=useState<Fis|null>(null);
  const [depoHatasi,setDepoHatasi]=useState(false);
  const [isleniyor,setIsleniyor]=useState(false);
  useEffect(()=>{
    try { if(dolu(taslak))sessionStorage.setItem(anahtar(kullaniciId),JSON.stringify({surum:1,zaman:Date.now(),taslak}));else sessionStorage.removeItem(anahtar(kullaniciId)); setDepoHatasi(false); }
    catch { setDepoHatasi(true); }
  },[taslak,kullaniciId]);
  useEffect(()=>{
    const cikis=()=>{try{sessionStorage.removeItem(anahtar(kullaniciId));sessionStorage.removeItem('kuyumcu-bekleyen-islemler');}catch{/* depo kapalı */}setTaslak(bos());};
    const ayrilma=(e:BeforeUnloadEvent)=>{if(dolu(taslak)||isleniyor){e.preventDefault();e.returnValue='';}};
    window.addEventListener('kuyumcu-acik-cikis',cikis);window.addEventListener('beforeunload',ayrilma);
    return()=>{window.removeEventListener('kuyumcu-acik-cikis',cikis);window.removeEventListener('beforeunload',ayrilma);};
  },[taslak,isleniyor,kullaniciId]);
  return <Baglam.Provider value={{taslak,setTaslak,depoHatasi,isleniyor,setIsleniyor,sonFis,setSonFis}}>{children}</Baglam.Provider>;
}
export function useSatisTaslagi() {
  const b=useContext(Baglam);if(!b)throw new Error('Satış taslağı bağlamı gerekli.');
  function alan<K extends keyof Taslak>(k:K): [Taslak[K],Dispatch<SetStateAction<Taslak[K]>>] {
    return [b!.taslak[k],(v)=>b!.setTaslak(t=>({...t,[k]:typeof v==='function'?(v as (once:Taslak[K])=>Taslak[K])(t[k]):v}))];
  }
  return {...b,alan};
}
