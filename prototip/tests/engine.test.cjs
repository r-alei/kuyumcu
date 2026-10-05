const {test}=require('node:test');
const assert=require('node:assert/strict');
const K=require('../engine.js');
const mixed=s=>({items:[{id:'P-001',price:3000000}],customer:'M-001',cash:3000,card:7000,wait:true,old:{name:'Eski altın',amount:18000,gross:6,metal:6,purity:750}});

test('Mağaza kurları birimlerini korur, stok ve satışları değiştirmez; hatalı fiyat atomik reddedilir',()=>{
 const initial=K.seed();let s=K.apply(initial,'shopRate',{rate:'bracelet22',buy:5100,sell:5400,note:'Bilezik'},'rate1');
 s=K.apply(s,'shopRate',{rate:'quarter',buy:8500,sell:8800},'rate2');
 assert.equal(s.shopRates.bracelet22.unit,'g');assert.equal(s.shopRates.quarter.unit,'adet');
 assert.equal(s.shopRates.bracelet22.sell,540000);assert.deepEqual(s.products,initial.products);assert.deepEqual(s.sales,initial.sales);
 assert.strictEqual(K.apply(s,'shopRate',{rate:'quarter',buy:1,sell:2},'rate2'),s);
 const before=structuredClone(s);assert.throws(()=>K.apply(s,'shopRate',{rate:'quarter',buy:9000,sell:8000}),/aşamaz/);
 assert.throws(()=>K.apply(s,'shopRate',{rate:'unknown',buy:1,sell:2}),/geçersiz/);assert.deepEqual(s,before);
 assert.equal(s.shopRateHistory.length,2);
});
test('Bir kayıt iki okutma: kur değişir, ürün/barkod/ilk fiyat değişmez; onaylı satış sabittir',()=>{
 const q=rate=>({rate,source:'XAUS',asOf:new Date().toISOString(),fetchedAt:new Date().toISOString(),currency:'TRY',unit:'gram'});
 let s=K.apply(K.seed(),'receipt',{name:'Dinamik yüzük',model:'MD-Y',barcode:'D001',source:'Mevcut stok',origin:'opening',category:'Yüzük',location:'Vitrin',stone:'Taş yok',gross:10,metal:10,purity:750,cost:null,pricingMode:'market',price:38700,labor:1200,quote:q(5000)});
 const p=s.products.at(-1),before=structuredClone(s),first=K.scanPrice(p,q(5000)),second=K.scanPrice(p,q(6000));assert.equal(first.price,3870000);assert.equal(second.price,4620000);assert.deepEqual(s,before);assert.equal(p.barcode,'D001');
 s=K.apply(s,'sale',{items:[{id:p.id,price:second.price,offer:second}],customer:'M-001',cash:0,card:0},'dynamic-sale');assert.equal(s.sales[0].total,4620000);assert.equal(s.sales[0].lines[0].pricing.quote.rate,6000);assert.equal(s.products.at(-1).price,3870000);
 assert.throws(()=>K.scanPrice(s.products.at(-1),q(7000)),/satışa uygun/);assert.equal(s.sales[0].total,4620000);
});
test('Dinamik satış eksik, eski veya kuralı değişen teklif ile tamamlanamaz',()=>{
 const q={rate:5000,source:'XAUS',asOf:new Date().toISOString(),fetchedAt:new Date().toISOString(),currency:'TRY',unit:'gram'};
 let s=K.apply(K.seed(),'receipt',{name:'Dinamik bilezik',model:'MD-B',barcode:'D001',source:'Mevcut stok',origin:'opening',category:'Bilezik',location:'Vitrin',stone:'Taş yok',gross:10,metal:10,purity:750,cost:null,pricingMode:'market',price:38700,labor:1200,quote:q});const p=s.products.at(-1),offer=K.scanPrice(p,q),sale={items:[{id:p.id,price:offer.price,offer}],customer:'M-001',cash:0,card:0};
 assert.throws(()=>K.apply(s,'sale',{...sale,items:[{id:p.id,price:p.price}]}),/teklif eksik/);
 assert.throws(()=>K.apply(s,'sale',{...sale,items:[{id:p.id,price:p.price,offer:{...offer,pricing:{...offer.pricing,quote:{...q,asOf:'2000-01-01T00:00:00Z'}}}}]}),/eski/);
 s=K.apply(s,'price',{product:p.id,price:38800,pricingMode:'market',labor:1300,quote:q});assert.throws(()=>K.apply(s,'sale',sale),/kuralı değişti/);assert.equal(s.sales.length,0);
});
test('Mevcut dükkân stoğu yeni tedarikçi borcu yaratmaz; otomatik kod benzersizdir',()=>{
 const data={name:'Bilezik',model:'MD-B',barcode:'MZ000001',source:'Mevcut stok',category:'Bilezik',location:'Vitrin',gross:10,metal:10,purity:750,price:10000,cost:8000,stone:'Taş yok',origin:'opening'};
 const s=K.apply(K.seed(),'receipt',data);assert.equal(s.supplierDebt.length,0);assert.equal(s.products.at(-1).cost,800000);assert.equal(K.stockCode(s),'MZ000002');assert.equal(s.movements[0].kind,'Mevcut dükkân stoğunu kaydet');
});
test('Gram ve güncel has kur farklı ağırlık temelleriyle hesaplanır; fiyat girdileri korunur',()=>{
 assert.equal(K.gramPrice(10,5000,1200),5120000);assert.equal(K.marketPrice(10,750,5000,1200),3870000);
 const q={rate:5000,source:'XAUS',asOf:new Date().toISOString(),fetchedAt:new Date().toISOString(),currency:'TRY',unit:'gram'};
 const data={name:'Yüzük',model:'MD-Y',barcode:'MZ000001',source:'Mevcut stok',category:'Yüzük',location:'Vitrin',gross:10,metal:10,purity:750,price:38700,cost:null,stone:'Taş yok',origin:'opening',pricingMode:'market',labor:1200,quote:q};
 let s=K.apply(K.seed(),'receipt',data);assert.equal(s.products.at(-1).pricing.quote.rate,5000);const p=s.products.at(-1);s=K.apply(s,'sale',{items:[{id:p.id,price:p.price,offer:K.scanPrice(p,q)}],customer:'M-001',cash:0,card:0},'market-sale');assert.equal(s.sales[0].total,3870000);
 assert.throws(()=>K.apply(K.seed(),'receipt',{...data,quote:{...q,asOf:'2000-01-01T00:00:00Z'}}),/eski/);assert.throws(()=>K.apply(K.seed(),'receipt',{...data,price:40000}),/uyuşmuyor/);
});
test('Gösterge kur: birim, fiyat zamanı ve döviz bayatlık kontrolü',()=>{
 const now=new Date().toISOString(),data={xau:{currency:'TRY',unit:'gram',price:5000},updated_at:now,price_as_of:now,data_state:{status:'fresh'},stale:false,fx_stale:false,price_source:'test',fx_source:'test'};
 assert.equal(K.readQuote(data).rate,5000);assert.throws(()=>K.readQuote({...data,fx_stale:true}),/eski/);assert.throws(()=>K.readQuote({...data,xau:{...data.xau,unit:'oz'}}),/birimi/);assert.throws(()=>K.readQuote({...data,price_as_of:'2000-01-01T00:00:00Z'}),/eski/);
});
test('Karma satış: stok, dört hesap hareketi, teslim ve tekrar isteği',()=>{
 const initial=K.seed(),s=K.apply(initial,'sale',mixed(initial),'sale-a');
 assert.equal(K.balance(s,'M-001'),200000);assert.equal(K.summary(s).cash,300000);assert.equal(K.summary(s).card,700000);
 assert.equal(s.ledger.length,4);assert.equal(s.products.length,5);assert.equal(s.products.find(p=>p.id==='P-001').location,'Atölye');assert.equal(s.products.find(p=>p.id==='P-001').owner,'M-001');
 assert.equal(s.products.find(p=>p.id==='H-001').status,'Kontrol bekliyor');assert.equal(s.sales[0].total,3000000);assert.deepEqual(K.apply(s,'sale',mixed(s),'sale-a'),s);
 assert.throws(()=>K.apply(s,'sale',mixed(s),'sale-b'),/satışa uygun/);assert.equal(initial.sales.length,0);
});
test('Kısmi iade: ilk satış korunur, yalnız ilgili satır ve ödeme ters yönde etkilenir',()=>{
 let s=K.apply(K.seed(),'sale',{items:[{id:'P-002',price:1200000},{id:'P-003',price:800000}],customer:'M-002',cash:20000,card:0,wait:false},'sale-c');
 s=K.apply(s,'return',{sale:'sale-c',product:'P-003',refund:8000,method:'Nakit',reason:'Örnek fiziksel kontrol'},'return-c');
 assert.equal(s.sales[0].total,2000000);assert.equal(K.summary(s).gross-K.summary(s).returns,1200000);assert.equal(K.summary(s).cash,1200000);assert.equal(K.balance(s,'M-002'),0);
 assert.equal(s.products.find(p=>p.id==='P-002').location,'Müşteri');assert.equal(s.products.find(p=>p.id==='P-003').status,'Kontrol bekliyor');
 assert.deepEqual(K.apply(s,'return',{},'return-c'),s);assert.throws(()=>K.apply(s,'return',{sale:'sale-c',product:'P-003',refund:8000,method:'Nakit',reason:'Tekrar'}),/zaten iade/);
});
test('Karma satış iadesi: eski altın korunur, açık hesap azalır ve müşteri alacağı oluşur',()=>{
 let s=K.apply(K.seed(),'sale',mixed(),'mixed');
 assert.throws(()=>K.apply(s,'return',{sale:'mixed',product:'P-001',refund:30000,method:'Nakit',reason:'Deneme'}),/aşamaz/);
 s=K.apply(s,'return',{sale:'mixed',product:'P-001',refund:0,method:'Nakit',reason:'Deneme'});
 assert.equal(K.balance(s,'M-001'),-2800000);assert.equal(s.products.find(p=>p.id==='H-001').cost,1800000);assert.equal(s.products.find(p=>p.id==='H-001').owner,'İşletme');
});
test('Sayım: ikinci okuma ve etiket stok yaratmaz; bilinmeyen kod ayrı tutulur',()=>{
 let s=K.apply(K.seed(),'countStart',{},'count-a');s=K.apply(s,'label',{product:'P-001'});s=K.apply(s,'countScan',{code:'K001'});s=K.apply(s,'countScan',{code:'K001'});s=K.apply(s,'countScan',{code:'XYZ'});
 const r=K.countResult(s,s.counts[0]);assert.equal(r.found.length,1);assert.equal(r.repeat,1);assert.deepEqual(r.unknown,['XYZ']);assert.equal(s.products.length,4);
 s=K.apply(s,'countClose');const frozen=structuredClone(s.counts[0].result);s=K.apply(s,'sale',{items:[{id:'P-002',price:1200000}],customer:'M-001',cash:0,card:0,wait:false});assert.deepEqual(s.counts[0].result,frozen);
});
test('Sayım esnasında satış: önce veya sonra okutulan çıkış sahte eksik oluşturmaz',()=>{
 for(const before of [true,false]){let s=K.apply(K.seed(),'countStart');for(const code of ['K001','K002','K004'])s=K.apply(s,'countScan',{code});if(before)s=K.apply(s,'countScan',{code:'K003'});
 s=K.apply(s,'sale',{items:[{id:'P-003',price:800000}],customer:'M-001',cash:8000,card:0,wait:false});const r=K.countResult(s,s.counts[0]);assert.equal(r.expected.length,3);assert.equal(r.missing.length,0);assert.equal(r.found.length,3)}
});
test('Mal kabul: benzersiz barkod, gram kontrolü, bilinmeyen maliyet ve idempotent giriş',()=>{
 const data={name:'Yeni yüzük',model:'MD-Y01',barcode:'K005',source:'Örnek tedarikçi',category:'Yüzük',location:'Vitrin',gross:10,metal:9,purity:750,price:1000,cost:null,stone:'Bilinmiyor'};
 let s=K.apply(K.seed(),'receipt',data,'receipt-a');assert.equal(s.products.at(-1).cost,null);assert.equal(s.supplierDebt.length,0);assert.equal(s.products.at(-1).metal*s.products.at(-1).purity/1000,6.75);
 assert.deepEqual(K.apply(s,'receipt',data,'receipt-a'),s);assert.throws(()=>K.apply(s,'receipt',data),/zaten kayıtlı/);assert.throws(()=>K.apply(K.seed(),'receipt',{...data,metal:11}),/aşamaz/);
 s=K.apply(s,'receipt',{...data,barcode:'K006',cost:500});assert.equal(s.supplierDebt[0].amount,50000);
});
test('Geçmiş fiyat sabittir, eski fiyatlı taslak reddedilir, maliyet null korunur',()=>{
 let s=K.apply(K.seed(),'sale',{items:[{id:'P-001',price:3000000}],customer:'M-001',cash:0,card:0,wait:false});s=K.apply(s,'price',{product:'P-004',price:35000});assert.equal(s.sales[0].total,3000000);assert.equal(s.sales[0].lines[0].cost,null);
 assert.throws(()=>K.apply(s,'sale',{items:[{id:'P-004',price:3300000}],customer:'M-001',cash:0,card:0}),/Fiyat değişti/);
});
test('Teslim hesabı değiştirmez; doğrulama bütün işlemi durdurur',()=>{
 let s=K.apply(K.seed(),'sale',mixed(),'delivery-sale');const bal=K.balance(s,'M-001');s=K.apply(s,'delivery',{sale:'delivery-sale'});assert.equal(K.balance(s,'M-001'),bal);assert.equal(s.products.find(p=>p.id==='P-001').location,'Müşteri');
 const initial=K.seed();assert.throws(()=>K.apply(initial,'sale',{...mixed(),cash:40000}),/aşamaz/);assert.equal(initial.ledger.length,0);assert.equal(initial.products.length,4);
 assert.throws(()=>K.apply(initial,'sale',{...mixed(),card:NaN}),/Tutar/);
});
