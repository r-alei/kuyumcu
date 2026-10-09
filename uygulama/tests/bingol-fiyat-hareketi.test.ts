// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BingolPiyasasi, BingolSeridi } from '../src/web/BingolPiyasasi';
import { DurumBaglam } from '../src/web/ortak';
import type { Durum } from '../src/web/api';
import { VARSAYILAN_AYARLAR } from '../src/shared/tipler';
import type { KaynakSatiri } from '../src/shared/kurCsv';
let host:HTMLDivElement,root:Root;
const zaman='2026-10-09T09:00:00Z';
const gram:KaynakSatiri={id:'gram',kod:'GRAMALTIN',ad:'24 Ayar Gram Altın',alis:'6500',satis:'6600',hane:0,para:'TRY',grup:'Sarrafiye',zaman};
const usd:KaynakSatiri={id:'usd',kod:'USD',ad:'Dolar',alis:'49.100',satis:'50.100',hane:3,para:'TRY',grup:'Piyasa',zaman};
const temel:Durum={ayarlar:structuredClone(VARSAYILAN_AYARLAR),kurlar:{},kaynak:{sonDeneme:zaman,sonBasari:zaman,hata:null,baglanti:'bagli',satirlar:[],guncellenen:[]},sunucuZamani:zaman};
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});
async function render(satirlar:KaynakSatiri[],liste=false){
 const durum={...temel,kaynak:{...temel.kaynak,satirlar}};
 await act(async()=>root.render(createElement(DurumBaglam.Provider,{value:{durum,yenile:async()=>{}},children:liste?createElement(BingolPiyasasi):createElement(BingolSeridi,{baglanti:true})})));
}
const fiyat=(yon:'alis'|'satis')=>host.querySelector<HTMLElement>(`.bingol-serit-cift > span:${yon==='alis'?'first':'last'}-child strong`)!;
it('alış/satış yönünü ayrı gösterir; aynı fiyat tekrar yanmaz, peş peşe artış yeniden yanar',async()=>{
 await render([gram]);expect(fiyat('alis').className).toBe('canli-fiyat');
 await render([{...gram,alis:'6505',satis:'6595'}]);
 expect(fiyat('alis').classList.contains('fiyat-artis')).toBe(true);
 expect(fiyat('satis').classList.contains('fiyat-azalis')).toBe(true);
 const alis=fiyat('alis'),satis=fiyat('satis');
 await render([{...gram,alis:'6505',satis:'6595',zaman:'2026-10-09T09:00:01Z'}]);
 expect(fiyat('alis')).toBe(alis);expect(fiyat('satis')).toBe(satis);
 await render([{...gram,alis:'6510',satis:'6595'}]);
 expect(fiyat('alis')).not.toBe(alis);expect(fiyat('alis').dataset.degisim).toBe('2');
 expect(fiyat('alis').classList.contains('fiyat-artis')).toBe(true);expect(fiyat('satis')).toBe(satis);
 expect(host.querySelectorAll('time')).toHaveLength(1);expect(host.querySelector('time')!.textContent).toBe('12:00:00');expect(host.querySelector('h1,h2,h3')).toBeNull();
});
it('görünen fiyat aynıysa alt hassasiyetteki değişim ve eksik veri sahte yön üretmez',async()=>{
 await render([{...gram,alis:null}]);await render([gram]);expect(fiyat('alis').className).toBe('canli-fiyat');
 const once=fiyat('alis');await render([{...gram,alis:'6500.01'}]);expect(fiyat('alis')).toBe(once);
 await render([{...gram,alis:null}]);expect(fiyat('alis').className).toBe('canli-fiyat');expect(fiyat('alis').textContent).toBe('— ₺');
});
it('seçenek eklemeden bütün kalemleri aynı tabloda gösterir; tablo fiyatı da yön değiştirir',async()=>{
 await render([gram,usd],true);
 expect(host.querySelectorAll('table')).toHaveLength(1);expect(host.querySelectorAll('[data-kalem]')).toHaveLength(2);
 expect(host.querySelectorAll('input,select,button')).toHaveLength(0);
 await render([{...gram,satis:'6605'},usd],true);
 expect(host.querySelector('strong[aria-label="24 Ayar Gram Altın satış yükseldi"]')!.classList.contains('fiyat-artis')).toBe(true);
});
it('daralan alanda 3/2/1 bloğa geçerken hiçbir kalemi düşürmez ve gözlemi temizler',async()=>{
 let olc:(entries:any[])=>void=()=>{};const disconnect=vi.fn();
 class Gozlemci {constructor(callback:any){olc=callback;}observe(){}disconnect=disconnect;}
 vi.stubGlobal('ResizeObserver',Gozlemci);
 const satirlar=Array.from({length:24},(_,i)=>({...gram,id:'p'+i,ad:'Kalem '+i}));
 await render(satirlar,true);
 for(const [width,blok,row] of [[1000,3,24],[800,2,12],[400,1,24]]){
  await act(async()=>olc([{contentRect:{width}}]));
  expect(host.querySelector('table')!.getAttribute('data-blok')).toBe(String(blok));
  expect(host.querySelectorAll('[data-kalem]')).toHaveLength(24);expect(host.querySelectorAll('tbody tr')).toHaveLength(row);
 }
 await act(async()=>root.unmount());expect(disconnect).toHaveBeenCalledTimes(1);
});
