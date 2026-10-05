(function(root){
'use strict';
const P=typeof module!=='undefined'?require('./pricing.js'):root.MizanPricing;
const day=()=>new Date().toLocaleDateString('sv-SE');
const id=()=>globalThis.crypto.randomUUID();
const fail=m=>{throw new Error(m)};
const money=n=>{if(!Number.isFinite(n)||n<0||n>1e10)fail('Tutar geçerli ve negatif olmayan bir sayı olmalı.');return Math.round(n*100)};
const physical=p=>p.location!=='Müşteri';
const available=p=>p.owner==='İşletme'&&p.status==='Satılabilir';
function seed(){return {version:1,revision:0,products:[
{id:'P-001',model:'MD-K01',barcode:'K001',name:'Burgu kolye',category:'Kolye',gross:10,metal:10,purity:750,puritySource:'Örnek damga beyanı',stone:'Taş yok',price:3000000,cost:null,owner:'İşletme',location:'Vitrin',status:'Satılabilir',source:'Örnek açılış'},
{id:'P-002',model:'MD-Y01',barcode:'K002',name:'Tektaş yüzük',category:'Yüzük',gross:4.2,metal:4,purity:585,puritySource:'Örnek tedarikçi beyanı',stone:'Laboratuvar üretimi',price:1200000,cost:850000,owner:'İşletme',location:'Vitrin',status:'Satılabilir',source:'Örnek açılış'},
{id:'P-003',model:'MD-B01',barcode:'K003',name:'İnce bilezik',category:'Bilezik',gross:8,metal:8,purity:916,puritySource:'Örnek damga beyanı',stone:'Taş yok',price:800000,cost:620000,owner:'İşletme',location:'Vitrin',status:'Satılabilir',source:'Örnek açılış'},
{id:'P-004',model:'MD-K01',barcode:'K004',name:'Burgu kolye',category:'Kolye',gross:11,metal:11,purity:750,puritySource:'Örnek damga beyanı',stone:'Taş yok',price:3300000,cost:null,owner:'İşletme',location:'Kasa',status:'Satılabilir',source:'Örnek açılış'}
],customers:[{id:'M-001',name:'Deniz Örnek'},{id:'M-002',name:'Ece Örnek'}],sales:[],returns:[],ledger:[],payments:[],movements:[],receipts:[],counts:[],commands:[],supplierDebt:[]}}
function balance(s,customer){return s.ledger.filter(l=>l.customer===customer).reduce((a,l)=>a+l.amount,0)}
function stockCode(s){let n=1;while(s.products.some(p=>p.barcode==='MZ'+String(n).padStart(6,'0')))n++;return 'MZ'+String(n).padStart(6,'0')}
function gramPrice(metal,rate,labor){if(!Number.isFinite(metal)||metal<=0||metal>1e6)fail('Metal ağırlığı pozitif gram olmalı.');money(rate);money(labor);if(rate<=0)fail('Bu ayara ait gram satış fiyatı pozitif olmalı.');return money(metal*rate+labor)}
function marketPrice(metal,purity,rate,labor){if(!Number.isFinite(purity)||purity<=0||purity>1000)fail('Milyem geçersiz.');return gramPrice(metal*purity/1000,rate,labor)}
function dynamicPrice(p){return ['market','shop'].includes(p.pricing?.mode)||!!p.pricing?.quote}
function recipeKey(p){return JSON.stringify({metal:p.metal,purity:p.purity,dynamic:dynamicPrice(p),labor:p.pricing?.labor??null,policy:p.pricing?.mode==='shop'?{rateType:p.pricing.rateType,laborKind:p.pricing.laborKind,laborValue:p.pricing.laborValue}:null,metalType:p.metalType||'gold',category:p.category,price:dynamicPrice(p)?null:p.price})}
function validQuote(q){const a=Date.now()-Date.parse(q?.asOf),f=Date.now()-Date.parse(q?.fetchedAt);if(!q||q.source!=='XAUS'||q.currency!=='TRY'||q.unit!=='gram'||!Number.isFinite(a)||!Number.isFinite(f)||a< -60000||f< -60000||a>300000||f>300000)fail('Güncel kur eski veya eksik.');money(q.rate);if(q.rate<=0)fail('Kur pozitif olmalı.')}
function scanPrice(p,q){if(!available(p))fail('Ürün satışa uygun değil.');let price=p.price,pricing=p.pricing?structuredClone(p.pricing):null;if(p.pricing?.mode==='shop'){pricing=P.shopPrice(p,p.pricing,q);price=pricing.amount}else if(dynamicPrice(p)){validQuote(q);if(!Number.isSafeInteger(p.pricing.labor)||p.pricing.labor<0)fail('Ürünün işçilik kuralı eksik. Bir kez fiyat kuralını tanımla.');price=marketPrice(p.metal,p.purity,q.rate,p.pricing.labor/100);pricing={mode:'market',method:'Saf metal gramı × gösterge has TL/g + sabit işçilik',metal:p.metal,purity:p.purity,labor:p.pricing.labor,amount:price,time:new Date().toISOString(),quote:structuredClone(q)}}return {product:p.id,price,pricing,recipe:recipeKey(p),time:new Date().toISOString()}}
function readQuote(d){const time=d.price_as_of||d.data_state?.as_of,age=Date.now()-Date.parse(time),responseAge=Date.now()-Date.parse(d.updated_at);if(d.xau?.currency!=='TRY'||d.xau?.unit!=='gram'||!Number.isFinite(d.xau.price)||d.xau.price<=0)fail('Kur birimi veya tutarı geçersiz.');if(d.data_state?.status!=='fresh'||d.stale||d.fx_stale!==false||!Number.isFinite(age)||age>300000||age< -60000||!Number.isFinite(responseAge)||responseAge>300000||responseAge< -60000)fail('Kur servisi eski/belirsiz veri döndürdü.');return {rate:d.xau.price,asOf:time,fetchedAt:new Date().toISOString(),source:'XAUS',priceSource:d.price_source||'Belirtilmedi',fxSource:d.fx_source||'Belirtilmedi',currency:'TRY',unit:'gram',fxCache:'12 saate kadar'}}
function pricingMeta(data,metal,purity,time,s,product){const metalType=product?.metalType||data.metalType||'gold';if(!['gold','silver'].includes(metalType))fail('Metal türü geçersiz.');if(data.pricingMode==='market'&&metalType!=='gold')fail('Altın göstergesi gümüş için kullanılamaz.');if(data.pricingMode==='shop'){const policy={rateType:data.rateType,laborKind:data.laborKind,laborValue:data.laborValue};const pricing=P.shopPrice(product||{metal,purity,metalType:data.metalType||'gold',category:data.category},policy,s.shopRates?.[data.rateType]);if(pricing.amount!==money(data.price))fail('Mağaza kur hesabı ile tutar uyuşmuyor.');return pricing}let pricing={mode:'manual',method:'Elle sabit satış tutarı',amount:money(data.price),time};if(data.pricingMode==='gram'){const price=gramPrice(metal,data.gramRate,data.labor);if(price!==money(data.price))fail('Gram hesabı ile satış tutarı uyuşmuyor.');pricing={mode:'gram',method:'Metal gramı × bu milyeme ait TL/g + sabit işçilik',metal,purity,gramRate:data.gramRate,labor:money(data.labor),amount:price,time,source:'Kullanıcının gram fiyatı'}}else if(data.pricingMode==='market'){const q=data.quote;if(!q||q.source!=='XAUS'||q.currency!=='TRY'||q.unit!=='gram'||!Number.isFinite(Date.parse(q.asOf))||Date.now()-Date.parse(q.asOf)>300000||!Number.isFinite(Date.parse(q.fetchedAt))||Date.now()-Date.parse(q.fetchedAt)>300000)fail('Güncel kur eski veya eksik.');const price=marketPrice(metal,purity,q.rate,data.labor);if(price!==money(data.price))fail('Kur hesabı ile satış tutarı uyuşmuyor.');pricing={mode:'market',method:'Saf metal gramı × gösterge has TL/g + sabit işçilik',metal,purity,labor:money(data.labor),amount:price,time,quote:structuredClone(q)}}return pricing}
function weights(x){for(const k of ['gross','metal'])if(!Number.isFinite(x[k])||x[k]<=0||x[k]>1e6)fail('Brüt ve metal ağırlıkları pozitif gram olmalı.');if(x.metal>x.gross)fail('Metal ağırlığı brüt ağırlığı aşamaz.');if(!Number.isFinite(x.purity)||x.purity<=0||x.purity>1000)fail('Milyem 0’dan büyük, en fazla 1000 olmalı.')}
function countResult(s,c){const expected=s.products.filter(p=>physical(p)&&c.scope.includes(p.location)).map(p=>p.id);const found=c.seen.filter(x=>expected.includes(x));return {expected,found,missing:expected.filter(x=>!found.includes(x)),outside:c.seen.filter(x=>!expected.includes(x)&&physical(s.products.find(p=>p.id===x))),departed:c.seen.filter(x=>!physical(s.products.find(p=>p.id===x))),unknown:c.unknown,repeat:c.repeat,newSinceStart:expected.filter(x=>!c.start.includes(x))}}
const rateTypes=[
 {id:'has',name:'Has altın',unit:'g',group:'Metal'},
 {id:'gold24',name:'24 ayar altın',unit:'g',group:'Metal'},
 {id:'bracelet22',name:'22 ayar bilezik',unit:'g',group:'Metal'},
 {id:'gold18',name:'18 ayar altın',unit:'g',group:'Metal'},
 {id:'gold14',name:'14 ayar altın',unit:'g',group:'Metal'},
 {id:'gram995',name:'1 gram altın · 995',unit:'adet',group:'Ziynet'},
 {id:'quarter',name:'Çeyrek ziynet',unit:'adet',group:'Ziynet'},
 {id:'half',name:'Yarım ziynet',unit:'adet',group:'Ziynet'},
 {id:'full',name:'Tam ziynet',unit:'adet',group:'Ziynet'},
 {id:'ata',name:'Cumhuriyet · sikke',unit:'adet',group:'Ziynet'},
 {id:'silver',name:'Has gümüş',unit:'g',group:'Metal'},
 {id:'usd',name:'ABD doları',unit:'USD',group:'Döviz'},
 {id:'eur',name:'Euro',unit:'EUR',group:'Döviz'}
];
function apply(state,type,data={},key=id()){
if(state.commands.includes(key))return state;
const s=structuredClone(state),time=new Date().toISOString(),date=day();
const move=(product,kind,from,to,ref)=>s.movements.push({id:id(),product,kind,from,to,ref,time});
const entry=(customer,amount,kind,ref)=>s.ledger.push({id:id(),customer,amount,kind,ref,time,date});
const pay=(customer,amount,method,ref,direction)=>{if(amount){s.payments.push({id:id(),customer,amount,method,ref,direction,time,date,status:'Örnek doğrulandı'});entry(customer,direction==='in'?-amount:amount,direction==='in'?'Tahsilat':'Geri ödeme',ref)}};
if(type==='sale'){
 if(!s.customers.some(c=>c.id===data.customer))fail('Örnek müşteri seçin.');
 if(!data.items?.length||new Set(data.items.map(x=>x.id)).size!==data.items.length)fail('Sepette benzersiz ürünler olmalı.');
 const lines=data.items.map(x=>{const p=s.products.find(p=>p.id===x.id);if(!p||!available(p))fail('Ürün artık satışa uygun değil.');let price=p.price,pricing=p.pricing?structuredClone(p.pricing):null;if(dynamicPrice(p)){if(!x.offer||x.offer.recipe!==recipeKey(p))fail('Fiyat kuralı değişti veya güncel teklif eksik. Ürünü yeniden okut.');const checked=scanPrice(p,p.pricing?.mode==='shop'?s.shopRates?.[p.pricing.rateType]:x.offer.pricing?.quote);if(p.pricing?.mode==='shop'&&P.quoteKey(checked.pricing.shopQuote)!==P.quoteKey(x.offer.pricing?.shopQuote))fail('Mağaza kuru değişti. Ürünü yeniden okut.');if(checked.price!==x.price||x.offer.price!==x.price)fail('Güncel fiyat hesabı uyuşmuyor.');price=x.price;pricing=checked.pricing}else if(p.price!==x.price)fail('Fiyat değişti. Ürünü sepetten çıkarıp yeniden ekleyin.');return {product:p.id,name:p.name,price,cost:p.cost,barcode:p.barcode,model:p.model,metal:p.metal,purity:p.purity,pricing}});
 const total=lines.reduce((a,l)=>a+l.price,0),cash=money(data.cash),card=money(data.card),old=data.old?money(data.old.amount):0;
 if(data.old){weights(data.old);if(!data.old.name?.trim()||old<=0)fail('Alınan altının tanımı ve pozitif alış bedeli gerekli.');}
 if(cash+card+old>total)fail('Alış ve tahsilat toplamı satış tutarını aşamaz.');
 const sale={id:key,number:'S-'+String(s.sales.length+1).padStart(3,'0'),customer:data.customer,lines,total,old,cash,card,remaining:total-old-cash-card,time,date,delivery:data.wait?'Teslim bekliyor':'Teslim edildi',service:data.wait?'Kısaltma · satışa dahil (örnek)':'Yok',document:'Örnek işlem özeti · resmî belge değil',rule:'Onaylanan satır fiyatı ve kur anlık görüntüsü · v0.2'};
 s.sales.push(sale);entry(data.customer,total,'Satış',key);
 for(const l of lines){const p=s.products.find(p=>p.id===l.product),from=p.location;p.owner=data.customer;p.status='Satılmış';p.location=data.wait?'Atölye':'Müşteri';p.sale=key;move(p.id,'Satış',from,p.location,key)}
 if(data.old){const pid='H-'+String(s.products.filter(p=>p.id.startsWith('H-')).length+1).padStart(3,'0');s.products.push({id:pid,model:'MD-HURDA',barcode:pid,name:data.old.name,category:'Eski altın',gross:data.old.gross,metal:data.old.metal,purity:data.old.purity,puritySource:'Örnek müşteri beyanı · analiz yapılmadı',stone:'Bilinmiyor',price:0,cost:old,owner:'İşletme',location:'Kasa',status:'Kontrol bekliyor',source:key});sale.oldProduct=pid;entry(data.customer,-old,'Müşteriden alış / mahsup',key);move(pid,'Müşteriden alış',data.customer,'Kasa',key)}
 pay(data.customer,cash,'Nakit',key,'in');pay(data.customer,card,'Kart',key,'in');
}else if(type==='receipt'){
 weights(data);if(!data.name?.trim()||!data.model?.trim()||!data.barcode?.trim()||!data.source?.trim())fail('Tanım, model, barkod ve tedarikçi gerekli.');
 if(s.products.some(p=>p.barcode===data.barcode.trim().toUpperCase()))fail('Bu barkod zaten kayıtlı; ikinci ürün yaratılamaz.');
 const origin=data.origin||'supplier';if(!['supplier','opening'].includes(origin))fail('Stok giriş türü geçersiz.');
 const pricing=pricingMeta(data,data.metal,data.purity,time,s);
 const price=pricing.amount,cost=data.cost===null?null:money(data.cost);if(price<=0)fail('Sabit satış fiyatı pozitif olmalı.');
 const p={id:'P-'+id().slice(0,8),model:data.model.trim(),barcode:data.barcode.trim().toUpperCase(),name:data.name.trim(),category:data.category,metalType:data.metalType||'gold',gross:data.gross,metal:data.metal,purity:data.purity,puritySource:'Örnek kullanıcı beyanı',stone:data.stone,price,cost,owner:'İşletme',location:data.location,status:data.check?'Kontrol bekliyor':'Satılabilir',source:data.source,origin,pricing};s.products.push(p);s.receipts.push({id:key,product:p.id,supplier:data.source,cost,origin,pricing:structuredClone(pricing),time,date});if(origin==='supplier'&&cost!==null)s.supplierDebt.push({supplier:data.source,amount:cost,ref:key,time,date});move(p.id,origin==='opening'?'Mevcut dükkân stoğunu kaydet':'Mal kabul',data.source,p.location,key);
}else if(type==='return'){
 const sale=s.sales.find(x=>x.id===data.sale),line=sale?.lines.find(x=>x.product===data.product);if(!line)fail('İlk satışın ürün satırını seçin.');if(s.returns.some(r=>r.sale===sale.id&&r.product===line.product))fail('Bu satış satırı zaten iade edildi.');if(!data.reason?.trim())fail('İade gerekçesi gerekli.');
 const refund=money(data.refund);if(!['Nakit','Kart'].includes(data.method))fail('Geri ödeme yöntemi geçersiz.');const credit=Math.max(0,line.price-balance(s,sale.customer));if(refund>credit)fail('Geri ödeme, iade sonrası müşteri alacağını aşamaz.');
 const p=s.products.find(p=>p.id===line.product);if(p.sale!==sale.id)fail('Ürünün güncel satış bağlantısı uyuşmuyor.');const from=p.location;p.owner='İşletme';p.location='Kasa';p.status='Kontrol bekliyor';delete p.sale;
 s.returns.push({id:key,sale:sale.id,product:p.id,amount:line.price,refund,method:data.method,reason:data.reason,time,date});entry(sale.customer,-line.price,'İade',key);pay(sale.customer,refund,data.method,key,'out');move(p.id,'İade',from,'Kasa',key);
}else if(type==='delivery'){
 const sale=s.sales.find(x=>x.id===data.sale);if(!sale||sale.delivery!=='Teslim bekliyor')fail('Bekleyen teslim bulunamadı.');for(const l of sale.lines){const p=s.products.find(p=>p.id===l.product);if(p.sale===sale.id){move(p.id,'Kısaltma tamamlandı / teslim',p.location,'Müşteri',key);p.location='Müşteri'}}sale.delivery='Teslim edildi';sale.deliveredAt=time;
}else if(type==='check'){
 const p=s.products.find(p=>p.id===data.product);if(!p||p.owner!=='İşletme'||p.status!=='Kontrol bekliyor')fail('Kontrol bekleyen ürün seçin.');if(!data.reason?.trim())fail('Kontrol notu gerekli.');p.status='Satılabilir';move(p.id,'Kontrol onayı: '+data.reason,p.location,p.location,key);
}else if(type==='label'){
 const p=s.products.find(p=>p.id===data.product);if(!p)fail('Ürün bulunamadı.');move(p.id,'Etiket yazdırma isteği · baskı sonucu doğrulanmadı',p.location,p.location,key);
}else if(type==='price'){
 const p=s.products.find(p=>p.id===data.product);if(!p||!available(p))fail('Satışa açık ürün seçin.');p.pricing=pricingMeta(data,p.metal,p.purity,time,s,p);p.price=p.pricing.amount;if(!p.price)fail('Fiyat pozitif olmalı.');move(p.id,'Örnek satış fiyatı güncelleme',p.location,p.location,key);
}else if(type==='shopRate'){
 const spec=rateTypes.find(x=>x.id===data.rate);if(!spec)fail('Kur türü geçersiz.');
 const buy=money(data.buy),sell=money(data.sell);if(!buy||!sell)fail('Alış ve satış pozitif olmalı.');if(buy>sell)fail('Alış, satış fiyatını aşamaz.');
 const note=String(data.note||'').trim();if(note.length>120)fail('Kur notu en fazla 120 karakter olabilir.');
 s.shopRates??={};s.shopRateHistory??=[];
 const quote={id:spec.id,buy,sell,unit:spec.unit,time,source:'Elle mağaza kuru',note};
 s.shopRates[spec.id]=quote;s.shopRateHistory.push({...quote,command:key});
}else if(type==='countStart'){
 if(s.counts.some(c=>!c.closed))fail('Önce mevcut sayımı kapatın.');const scope=['Vitrin','Kasa','Atölye'];s.counts.push({id:key,time,date,scope,start:s.products.filter(p=>physical(p)).map(p=>p.id),seen:[],unknown:[],repeat:0});
}else if(type==='countScan'){
 const c=s.counts.find(c=>!c.closed);if(!c)fail('Önce sayım başlatın.');const code=data.code.trim().toUpperCase();if(!code)fail('Barkod girin.');const p=s.products.find(p=>p.barcode===code);if(!p){if(!c.unknown.includes(code))c.unknown.push(code)}else if(c.seen.includes(p.id)){c.repeat++}else{c.seen.push(p.id)}
}else if(type==='countClose'){
 const c=s.counts.find(c=>!c.closed);if(!c)fail('Açık sayım yok.');c.result=countResult(s,c);c.closed=time;
}else fail('Bilinmeyen işlem.');
s.commands.push(key);s.revision++;return s;
}
function summary(s,date=day()){
const sales=s.sales.filter(x=>x.date===date),returns=s.returns.filter(x=>x.date===date),payments=s.payments.filter(x=>x.date===date);
const cash=payments.filter(x=>x.method==='Nakit').reduce((a,p)=>a+(p.direction==='in'?p.amount:-p.amount),0),card=payments.filter(x=>x.method==='Kart').reduce((a,p)=>a+(p.direction==='in'?p.amount:-p.amount),0);
return {gross:sales.reduce((a,x)=>a+x.total,0),returns:returns.reduce((a,x)=>a+x.amount,0),old:sales.reduce((a,x)=>a+x.old,0),cash,card,receivable:s.customers.reduce((a,c)=>a+Math.max(0,balance(s,c.id)),0),credit:s.customers.reduce((a,c)=>a+Math.max(0,-balance(s,c.id)),0),owned:s.products.filter(p=>p.owner==='İşletme').length,physical:s.products.filter(physical).length,available:s.products.filter(available).length};
}
const api={seed,apply,balance,summary,countResult,available,physical,day,money,stockCode,gramPrice,marketPrice,readQuote,dynamicPrice,scanPrice,recipeKey,rateTypes,...P};if(typeof module!=='undefined')module.exports=api;else root.Kuyum=api;
})(globalThis);
