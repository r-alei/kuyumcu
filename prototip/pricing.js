(function(root){
'use strict';
const fail=m=>{throw Error(m)};
const specs=[
 {id:'has',name:'Has altın',metal:'gold',unit:'g',basis:'pure'},
 {id:'gold24',name:'24 ayar altın',metal:'gold',unit:'g',purity:999.9},
 {id:'bracelet22',name:'22 ayar bilezik',metal:'gold',unit:'g',purity:916,category:'Bilezik'},
 {id:'gold18',name:'18 ayar altın',metal:'gold',unit:'g',purity:750},
 {id:'gold14',name:'14 ayar altın',metal:'gold',unit:'g',purity:585},
 ...[['gram995','1 gram altın · 995'],['quarter','Çeyrek ziynet'],['half','Yarım ziynet'],['full','Tam ziynet'],['ata','Cumhuriyet · sikke']].map(([id,name])=>({id,name,metal:'gold',unit:'adet',category:'Ziynet'})),
 {id:'silver',name:'Has gümüş',metal:'silver',unit:'g',basis:'pure'}
];
const quoteKey=q=>JSON.stringify(q);
function shopPrice(p,policy,q){
 const spec=specs.find(x=>x.id===policy.rateType);if(!spec)fail('Ürün için kur türü geçersiz.');
 if((p.metalType||'gold')!==spec.metal)fail('Metal türü ile kur uyuşmuyor.');
 if(spec.category&&p.category!==spec.category)fail('Ürün türü ile kur uyuşmuyor.');
 if(spec.purity&&p.purity!==spec.purity)fail('Milyem ile seçilen kur uyuşmuyor. Has kuru veya uygun ayar kuru seç.');
 if(spec.id==='gram995'&&(p.purity!==995||p.metal!==1))fail('Bu kur 1 gram, 995 milyem ürün içindir.');
 if(!Number.isFinite(p.metal)||p.metal<=0||!Number.isFinite(p.purity)||p.purity<=0||p.purity>1000)fail('Gram veya milyem geçersiz.');
 if(!q||q.id!==spec.id||q.unit!==spec.unit||q.source!=='Elle mağaza kuru'||!Number.isSafeInteger(q.sell)||q.sell<=0||!Number.isFinite(Date.parse(q.time)))fail('Mağaza satış kuru eksik veya birimi yanlış.');
 const amount=Number(policy.laborValue),kind=policy.laborKind;if(!Number.isFinite(amount)||amount<0||amount>1e10)fail('İşçilik değeri geçersiz.');
 if(!['none','metalGram','fixed'].includes(kind))fail('İşçilik yöntemi geçersiz.');
 if(kind==='none'&&amount!==0)fail('İşçilik dahil seçiminde ek tutar 0 olmalı.');
 const quantity=spec.unit==='adet'?1:spec.basis==='pure'?p.metal*p.purity/1000:p.metal;
 const base=quantity*q.sell/100,labor=kind==='metalGram'?p.metal*amount:kind==='fixed'?amount:0,total=base+labor;
 if(!Number.isFinite(total)||total<=0||total>1e10)fail('Hesap tutarı geçersiz.');
 return {mode:'shop',method:'Mağaza satış kuru + seçilmiş işçilik',rateType:spec.id,laborKind:kind,laborValue:amount,metal:p.metal,purity:p.purity,metalType:p.metalType||'gold',quantity,unit:spec.unit,base:Math.round(base*100),labor:Math.round(labor*100),amount:Math.round(total*100),shopQuote:structuredClone(q),time:new Date().toISOString()};
}
const api={shopPrice,shopSpecs:specs,quoteKey};if(typeof module!=='undefined')module.exports=api;else root.MizanPricing=api;
})(globalThis);
