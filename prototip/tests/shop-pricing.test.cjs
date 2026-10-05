const {test}=require('node:test');
const assert=require('node:assert/strict');
const K=require('../engine.js');
const base={name:'Bilezik',model:'MD-B',barcode:'B01',category:'Bilezik',metalType:'gold',gross:10,metal:10,purity:916,stone:'Taş yok',location:'Vitrin',origin:'opening',source:'Mevcut stok',cost:null,pricingMode:'shop',rateType:'bracelet22',laborKind:'metalGram',laborValue:120,price:55200};
const rated=()=>K.apply(K.seed(),'shopRate',{rate:'bracelet22',buy:5100,sell:5400},'r1');
test('Mağaza gram kuru saflıkla tekrar çarpılmaz; gram işçilik ve geçmiş satış korunur',()=>{
 let s=K.apply(rated(),'receipt',base,'in1');const p=s.products.at(-1),first=K.scanPrice(p,s.shopRates.bracelet22);assert.equal(first.price,5520000);assert.equal(first.pricing.labor,120000);
 const original=structuredClone(s);K.scanPrice(p,s.shopRates.bracelet22);assert.deepEqual(s,original);
 s=K.apply(s,'shopRate',{rate:'bracelet22',buy:5300,sell:5600},'r2');const second=K.scanPrice(p,s.shopRates.bracelet22);assert.equal(second.price,5720000);
 assert.throws(()=>K.apply(s,'sale',{items:[{id:p.id,price:first.price,offer:first}],customer:'M-001',cash:0,card:0}),/kuru değişti/);
 s=K.apply(s,'sale',{items:[{id:p.id,price:second.price,offer:second}],customer:'M-001',cash:0,card:0},'sale1');
 s=K.apply(s,'shopRate',{rate:'bracelet22',buy:5500,sell:5800},'r3');assert.equal(s.sales[0].total,5720000);assert.equal(s.sales[0].lines[0].pricing.shopQuote.sell,560000);assert.equal(s.products.at(-1).price,5520000);
});
test('Has gram hesabı ve adet fiyatı ayrıdır; yanlış metal/ayar/birim reddedilir',()=>{
 const quote=(id,unit,sell)=>({id,unit,sell,source:'Elle mağaza kuru',time:new Date().toISOString()});
 const policy={rateType:'has',laborKind:'none',laborValue:0},p={...base,purity:750};assert.equal(K.shopPrice(p,policy,quote('has','g',500000)).amount,3750000);
 assert.equal(K.shopPrice({...p,category:'Ziynet'},{...policy,rateType:'quarter'},quote('quarter','adet',880000)).amount,880000);
 assert.throws(()=>K.shopPrice(p,{...policy,rateType:'quarter'},quote('quarter','adet',880000)),/Ürün türü/);
 assert.throws(()=>K.shopPrice({...base,purity:585},{...policy,rateType:'bracelet22'},quote('bracelet22','g',540000)),/Milyem/);
 assert.throws(()=>K.shopPrice({...p,metalType:'silver'},policy,quote('has','g',500000)),/Metal türü/);
 assert.throws(()=>K.shopPrice(p,policy,quote('has','adet',500000)),/birimi yanlış/);
 assert.throws(()=>K.shopPrice(p,policy,null),/eksik/);
 assert.throws(()=>K.shopPrice(p,{...policy,laborValue:100},quote('has','g',500000)),/ek tutar/);
});
test('Aynı fiyatla yenilenen kur notu/yönü ve değiştirilmiş işçilik eski sepeti geçersiz kılar',()=>{
 let s=K.apply(rated(),'receipt',base,'in1');const p=s.products.at(-1),offer=K.scanPrice(p,s.shopRates.bracelet22),sale={items:[{id:p.id,price:offer.price,offer}],customer:'M-001',cash:0,card:0};
 s=K.apply(s,'shopRate',{rate:'bracelet22',buy:5200,sell:5400,note:'Yeni kaynak'},'r2');assert.throws(()=>K.apply(s,'sale',sale),/kuru değişti/);
 const current=K.scanPrice(p,s.shopRates.bracelet22);s=K.apply(s,'price',{...base,product:p.id,laborValue:130,price:55300},'p1');assert.throws(()=>K.apply(s,'sale',{...sale,items:[{id:p.id,price:current.price,offer:current}]}),/kuralı değişti/);
 assert.equal(s.sales.length,0);
});
