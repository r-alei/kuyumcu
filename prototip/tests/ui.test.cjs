// Yazılım testi: gerçek tarayıcı/cihaz testi değildir. Yalnız yerel dosyaların DOM bağlantılarını sınar.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM,VirtualConsole}=require('jsdom');
const {randomUUID}=require('node:crypto');
function setup(){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').replace(/<script[\s\S]*?<\/script>/g,'');
 const dom=new JSDOM(html,{url:'http://localhost.test/',runScripts:'outside-only',virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;w.crypto.randomUUID=randomUUID;w.scrollTo=()=>{};w.print=()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.confirm=()=>true;w.prompt=()=>null;
 w.eval(['pricing.js','engine.js','vendor/JsBarcode.all.min.js','inventory.js','app.js'].map(name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8')).join('\n;\n'));
 const doc=w.document,click=s=>{assert.ok(doc.querySelector(s),s);doc.querySelector(s).click()},fill=(s,value)=>{const e=doc.querySelector(s);assert.ok(e,s);e.value=value;e.dispatchEvent(new w.Event('input',{bubbles:true}))},submit=s=>{doc.querySelector(s).dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}))},read=()=>JSON.parse(w.localStorage.getItem('mizan-prototip-v1'));
 return {dom,w,doc,click,fill,submit,read,errors};
}
test('Mağaza kuru: bir kez kayıt, kur değişince tekrar okutma, satış ve ilk kayıt korunur',async()=>{
 const u=setup();try{
 u.click('[data-view="rates"]');u.click('[data-rate-edit="bracelet22"]');u.fill('#rateBuy','5100');u.fill('#rateSell','5400');u.submit('#shopRateForm');
 u.click('[data-view="receipt"]');u.fill('#barcode','B01');u.fill('#name','Mağaza kuru bilezik');u.fill('#category','Bilezik');u.fill('#purity','916');u.fill('#pricingMode','shop');u.fill('#rateType','bracelet22');u.fill('#laborKind','metalGram');u.fill('#laborValue','120');
 assert.equal(u.doc.querySelector('#price').value,'55200.00');u.submit('#receipt');const saved=u.read(),p=saved.products.at(-1);assert.equal(p.pricing.mode,'shop');assert.equal(p.pricing.laborKind,'metalGram');
 u.click('[data-view="home"]');u.fill('#inventoryCode','B01');await u.doc.querySelector('#inventoryScan').onsubmit(new u.w.Event('submit'));assert.match(u.doc.querySelector('#scanResult').textContent,/55\.200,00/);assert.match(u.doc.querySelector('#scanResult').textContent,/Elle kur/);
 u.click('[data-view="rates"]');u.click('[data-rate-edit="bracelet22"]');u.fill('#rateSell','5600');u.submit('#shopRateForm');
 u.click('[data-view="home"]');u.fill('#inventoryCode','B01');await u.doc.querySelector('#inventoryScan').onsubmit(new u.w.Event('submit'));assert.match(u.doc.querySelector('#scanResult').textContent,/57\.200,00/);assert.equal(u.read().products.at(-1).price,5520000);
 u.click('[data-scan-add]');u.submit('#sale');assert.equal(u.read().sales[0].total,5720000);assert.equal(u.read().sales[0].lines[0].pricing.shopQuote.sell,560000);assert.equal(u.errors.length,0);
 }finally{u.dom.window.close()}
});

test('Arayüz: kur panosu alış/satış kaydı, kategori filtresi ve ana ekran bağlantısı',()=>{
 const u=setup();try{
 u.click('[data-view="rates"]');assert.equal(u.doc.querySelectorAll('[data-rate-row]').length,13);
 assert.match(u.doc.querySelector('[data-rate-row="quarter"]').textContent,/TL \/ adet/);
 u.click('[data-rate-edit="bracelet22"]');u.fill('#rateBuy','5100');u.fill('#rateSell','5400');u.fill('#rateNote','Tedarikçi <örnek>');u.submit('#shopRateForm');
 assert.equal(u.read().shopRates.bracelet22.sell,540000);assert.equal(u.read().products.length,4);
 assert.match(u.doc.querySelector('[data-rate-row="bracelet22"]').textContent,/5\.400,00/);assert.match(u.doc.querySelector('[data-rate-row="bracelet22"]').textContent,/Tedarikçi <örnek>/);
 u.click('[data-rate-group="Döviz"]');assert.equal([...u.doc.querySelectorAll('[data-rate-row]')].filter(x=>!x.hidden).length,2);
 u.click('[data-view="home"]');assert.match(u.doc.querySelector('.counter-rates').textContent,/5\.400,00/);assert.equal(u.doc.activeElement.id,'inventoryCode');
 u.click('[data-view="rates"]');u.click('[data-rate-edit="bracelet22"]');u.fill('#rateBuy','5500');u.submit('#shopRateForm');assert.match(u.doc.querySelector('#toast').textContent,/aşamaz/);assert.equal(u.read().shopRates.bracelet22.buy,510000);
 assert.equal(u.errors.length,0);
 }finally{u.dom.window.close()}
});

test('Arayüz: barkod sorgusu stok değiştirmez; örnek satış, sayım, hesap ve gün sonu bağlıdır',()=>{
 const u=setup();try{
 u.click('[data-view="products"]');u.fill('#lookupCode','K001');u.submit('#lookup');assert.ok(u.doc.querySelector('#detail').open);assert.equal(u.w.localStorage.length,0);u.click('[data-close]');
 u.click('[data-view="home"]');u.click('[data-scenario]');assert.match(u.doc.querySelector('#saleSummary').textContent,/2\.000,00/);u.submit('#sale');
 let s=u.read();assert.equal(s.sales.length,1);assert.equal(s.products.length,5);assert.equal(s.ledger.reduce((a,l)=>a+l.amount,0),200000);assert.match(u.doc.querySelector('#main').textContent,/Teslim bekliyor/);
 u.click('[data-view="accounts"]');assert.match(u.doc.querySelector('#main').textContent,/2\.000,00/);assert.match(u.doc.querySelector('#main').textContent,/Müşteriden alış/);
 u.click('[data-view="count"]');u.click('#startCount');for(const code of ['K001','K001','BILINMEYEN']){u.fill('#countCode',code);u.submit('#scan')}s=u.read();assert.equal(s.counts[0].seen.length,1);assert.equal(s.counts[0].repeat,1);assert.equal(s.counts[0].unknown.length,1);u.click('#closeCount');
 u.click('[data-view="day"]');const text=u.doc.querySelector('#main').textContent;for(const expected of ['3.000,00','7.000,00','2.000,00'])assert.ok(text.includes(expected));u.fill('#countedCash','3000');assert.match(u.doc.querySelector('#cashDiff').textContent,/Fark.*0,00/);
 assert.equal(u.errors.length,0);
 }finally{u.dom.window.close()}
});
test('Arayüz: mal kabul doğrulaması ve ilk satışa bağlı iade formu',()=>{
 const u=setup();try{
 u.click('[data-view="receipt"]');u.fill('#pricingMode','manual');u.fill('#name','Örnek yüzük');u.fill('#barcode','YENI01');u.fill('#price','15000');u.fill('#metal','11');u.submit('#receipt');assert.match(u.doc.querySelector('#toast').textContent,/aşamaz/);assert.equal(u.w.localStorage.length,0);
 u.fill('#metal','9');u.submit('#receipt');let s=u.read();assert.equal(s.products.length,5);assert.equal(s.products.at(-1).cost,null);
 u.click('[data-view="home"]');u.click('[data-scenario]');u.submit('#sale');u.click('[data-return]');u.fill('#reason','Örnek kontrol / vazgeçme');u.submit('#returnForm');s=u.read();assert.equal(s.returns.length,1);assert.equal(s.sales[0].total,3000000);assert.equal(s.products.find(p=>p.id==='P-001').status,'Kontrol bekliyor');assert.equal(s.ledger.filter(l=>l.customer==='M-001').reduce((a,l)=>a+l.amount,0),-2800000);assert.equal(s.products.find(p=>p.id==='H-001').owner,'İşletme');assert.equal(u.errors.length,0);
 }finally{u.dom.window.close()}
});
test('Arayüz: saklama hatası ve başka sekmedeki değişiklik yarım kayıt üretmez',()=>{
 const u=setup();try{
 u.click('[data-scenario]');const external=u.w.Kuyum.seed();external.revision=1;u.w.localStorage.setItem('mizan-prototip-v1',JSON.stringify(external));u.submit('#sale');assert.match(u.doc.querySelector('#toast').textContent,/Başka sekmede/);assert.equal(u.read().sales.length,0);
 }finally{u.dom.window.close()}
 const v=setup();try{
 v.click('[data-scenario]');v.w.Storage.prototype.setItem=function(){throw Error('QuotaExceededError')};v.submit('#sale');assert.match(v.doc.querySelector('#toast').textContent,/QuotaExceededError/);assert.equal(v.w.localStorage.length,0);assert.ok(v.doc.querySelector('#sale'));
 }finally{v.dom.window.close()}
});
test('Arayüz: tüm gezinme ekranları hatasız açılır ve sıfırlama ilk veriyi getirir',()=>{
 const u=setup();try{
 for(const name of ['home','rates','products','receipt','labels','sale','history','accounts','count','day','guide'])u.click('[data-view="'+name+'"]');
 u.click('#reset');assert.equal(u.read().products.length,4);assert.equal(u.read().sales.length,0);assert.equal(u.doc.querySelector('h1').textContent,'Fiyat sorgula');assert.equal(u.errors.length,0);
 }finally{u.dom.window.close()}
});
test('Arayüz: oluştur, gram fiyatlandır, mevcut stok kaydet, etiket yazdır ve yeniden okut',()=>{
 const u=setup();try{
 u.click('[data-go="receipt"]');u.click('#generateCode');assert.equal(u.doc.querySelector('#barcode').value,'MZ000001');assert.equal(u.w.localStorage.length,0);
 u.fill('#name','Örnek bilezik');u.fill('#cost','10000');u.fill('#pricingMode','gram');u.fill('#gramRate','5000');u.fill('#labor','1200');assert.equal(u.doc.querySelector('#price').value,'51200.00');u.submit('#receipt');
 let s=u.read();assert.equal(s.products.length,5);assert.equal(s.supplierDebt.length,0);assert.equal(s.products.at(-1).price,5120000);assert.ok(u.doc.querySelector('#labelPreview svg rect'));assert.match(u.doc.querySelector('#labelPreview').textContent,/51\.200,00/);
 let calls=0;u.w.print=()=>calls++;u.click('#printLabel');u.click('#printLabel');assert.equal(calls,2);assert.equal(u.read().products.length,5);
 u.click('[data-view="home"]');u.fill('#inventoryCode','MZ000001');u.submit('#inventoryScan');assert.match(u.doc.querySelector('#scanResult').textContent,/51\.200,00/);assert.equal(u.read().products.length,5);assert.equal(u.errors.length,0);
 }finally{u.dom.window.close()}
});
test('Arayüz: bilinmeyen okutma yalnız form hazırlar; barkod Enter ürünü otomatik kaydetmez',()=>{
 const u=setup();try{u.fill('#inventoryCode','YENI99');u.submit('#inventoryScan');assert.equal(u.doc.querySelector('#barcode').value,'YENI99');assert.equal(u.w.localStorage.length,0);u.doc.querySelector('#barcode').dispatchEvent(new u.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.equal(u.w.localStorage.length,0);assert.equal(u.errors.length,0)}finally{u.dom.window.close()}
});
test('Arayüz: gösterge kurla saflık hesabı ve servis hatasında elle fiyata dönüş',async()=>{
 const u=setup();try{
 const now=new Date().toISOString();u.w.AbortSignal.timeout=()=>undefined;u.w.fetch=async()=>({ok:true,json:async()=>({xau:{currency:'TRY',unit:'gram',price:5000},price_as_of:now,updated_at:now,data_state:{status:'fresh'},stale:false,fx_stale:false})});
 u.click('[data-go="receipt"]');u.click('#generateCode');u.fill('#name','Kur örneği');u.fill('#pricingMode','market');await u.doc.querySelector('#fetchQuote').onclick();u.fill('#marketLabor','1200');assert.equal(u.doc.querySelector('#price').value,'38700.00');u.submit('#receipt');assert.equal(u.read().products.at(-1).pricing.quote.rate,5000);
 assert.equal(u.errors.length,0);
 }finally{u.dom.window.close()}
 const v=setup();try{v.w.AbortSignal.timeout=()=>undefined;v.w.fetch=async()=>{throw Error('Ağ yok')};v.click('[data-go="receipt"]');v.fill('#pricingMode','market');await v.doc.querySelector('#fetchQuote').onclick();assert.match(v.doc.querySelector('#quoteStatus').textContent,/Ağ yok/);v.fill('#pricingMode','manual');v.fill('#price','12000');assert.equal(v.doc.querySelector('#price').readOnly,false);assert.equal(v.errors.length,0)}finally{v.dom.window.close()}
});
test('Tek okutma otomatik güncel fiyat getirir; ikinci kur başka fiyat gösterir, stok değişmez',async()=>{
 const u=setup();try{let clock=Date.now(),rate=5000,calls=0;u.w.Date.now=()=>clock;u.w.AbortSignal.timeout=()=>undefined;u.w.fetch=async()=>{calls++;const time=new Date(clock).toISOString();return {ok:true,json:async()=>({xau:{currency:'TRY',unit:'gram',price:rate},price_as_of:time,updated_at:time,data_state:{status:'fresh'},stale:false,fx_stale:false})}};
 u.click('[data-go="receipt"]');assert.equal(u.doc.querySelector('#pricingMode').value,'market');u.click('#generateCode');u.fill('#name','Dinamik yüzük');await u.doc.querySelector('#fetchQuote').onclick();u.fill('#marketLabor','1200');u.submit('#receipt');assert.equal(u.doc.querySelector('#showPrice').checked,false);const before=JSON.stringify(u.read());
 u.click('[data-view="home"]');u.fill('#inventoryCode','MZ000001');await u.doc.querySelector('#inventoryScan').onsubmit({preventDefault(){}});assert.match(u.doc.querySelector('#scanResult').textContent,/38\.700,00/);
 clock+=61000;rate=6000;u.fill('#inventoryCode','MZ000001');await u.doc.querySelector('#inventoryScan').onsubmit({preventDefault(){}});assert.match(u.doc.querySelector('#scanResult').textContent,/46\.200,00/);assert.equal(JSON.stringify(u.read()),before);assert.equal(calls,2);assert.equal(u.doc.activeElement.id,'inventoryCode');assert.equal(u.errors.length,0);
 }finally{u.dom.window.close()}
});
test('Kur şeridi fiyat ve zamanı gösterir; bayat ağ verisini güncel göstermez, girişi bozmaz',async()=>{
 const u=setup();try{let clock=Date.now();const sourced=clock;u.w.Date.now=()=>clock;u.w.AbortSignal.timeout=()=>undefined;u.w.fetch=async()=>({ok:true,json:async()=>({xau:{currency:'TRY',unit:'gram',price:5000},price_as_of:new Date(sourced).toISOString(),updated_at:new Date(sourced).toISOString(),data_state:{status:'fresh'},stale:false,fx_stale:false})});u.fill('#inventoryCode','MZ000001');
 await u.doc.querySelector('#refreshRate').onclick();assert.match(u.doc.querySelector('#rateValue').textContent,/5\.000,00/);assert.match(u.doc.querySelector('#rateTime').textContent,/XAUS/);assert.equal(u.doc.querySelector('#inventoryCode').value,'MZ000001');assert.equal(u.w.localStorage.length,0);
 clock+=360000;await u.doc.querySelector('#refreshRate').onclick();assert.equal(u.doc.querySelector('#rateValue').textContent,'—');assert.match(u.doc.querySelector('#rateTime').textContent,/Kur alınamadı/);assert.ok(u.doc.querySelector('#rateDot').classList.contains('offline'));assert.equal(u.w.localStorage.length,0);assert.equal(u.errors.length,0);
 }finally{u.dom.window.close()}
});
