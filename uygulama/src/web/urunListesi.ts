import { D, sayi } from '../shared/sayi';
import type { UrunDurumlu } from '../shared/tipler';

export type UrunSirasi='kayit'|'ad'|'barkod'|'gramArtan'|'gramAzalan';
export function urunListesiniHazirla(urunler:UrunDurumlu[],f:{tekil:boolean;arama:string;sadeceStok:boolean;grup:string;ayar:string;gramMin:string;gramMax:string;sira:UrunSirasi}) {
  try {
    const min=f.tekil&&f.gramMin.trim()?sayi(f.gramMin,'En az gram'):null;
    const max=f.tekil&&f.gramMax.trim()?sayi(f.gramMax,'En çok gram'):null;
    if(min?.lt(0)||max?.lt(0))throw new Error('Gram sınırı negatif olamaz.');
    if(min&&max&&min.gt(max))throw new Error('En az gram, en çok gramdan büyük olamaz.');
    const q=f.arama.trim().toLocaleLowerCase('tr-TR');
    const liste=urunler.filter(u=>
      (f.tekil?u.tur==='tekil':u.tur!=='tekil')&&
      (!f.tekil||!f.sadeceStok||D(u.miktar).gt(0))&&
      (!q||u.ad.toLocaleLowerCase('tr-TR').includes(q)||u.barkod.toLocaleLowerCase('tr-TR').includes(q))&&
      (!f.tekil||((!f.grup||(f.grup==='grupsuz'?u.grupId===null:u.grupId===f.grup))&&(!f.ayar||u.ayar===f.ayar)&&(!min||D(u.gram!).gte(min))&&(!max||D(u.gram!).lte(max)))));
    const collator=new Intl.Collator('tr',{numeric:true,sensitivity:'base'});
    if(f.sira==='ad'||f.sira==='barkod')liste.sort((a,b)=>collator.compare(a[f.sira as 'ad'|'barkod'],b[f.sira as 'ad'|'barkod']));
    else if(f.tekil&&(f.sira==='gramArtan'||f.sira==='gramAzalan'))liste.sort((a,b)=>D(a.gram!).cmp(b.gram!)*(f.sira==='gramArtan'?1:-1));
    return {liste,hata:null};
  } catch(e) {return {liste:[],hata:(e as Error).message};}
}
