// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { App } from '../src/web/App';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { EtiketKuyruguSaglayici, etiketKuyrugunuHazirla, useEtiketKuyrugu } from '../src/web/EtiketKuyrugu';

let m:Magaza,app:ReturnType<typeof uygulamaKur>,root:Root,host:HTMLDivElement;
let basilacak:string[][];
beforeEach(()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubGlobal('crypto',webcrypto);
  m=new Magaza(':memory:');app=uygulamaKur(m);
  m.urunEkle({ad:'Bilezik',ayar:'22',gram:'10',grupId:null,yontem:'sabit',deger:'100'});
  m.urunEkle({ad:'Yüzük',ayar:'14',gram:'3',grupId:null,yontem:'sabit',deger:'100'});
  vi.stubGlobal('fetch',vi.fn(async(url:string,o?:RequestInit)=>{const r=await app.inject({method:(o?.method??'GET') as any,url,headers:o?.headers as any,payload:o?.body as string|undefined});return new Response(r.body,{status:r.statusCode});}));
  basilacak=[];
  vi.stubGlobal('print',vi.fn(()=>{basilacak.push([...document.querySelectorAll('body > .etiket-alani .etiket-kod')].map(e=>e.textContent!));}));
  window.location.hash='#/etiketler';host=document.createElement('div');document.body.append(host);root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();await app.close();m.kapat();sessionStorage.clear();vi.restoreAllMocks();vi.unstubAllGlobals();});
const hazir=()=>vi.waitFor(async()=>{await act(async()=>{});expect(host.querySelector('.sayfa h1')).not.toBeNull();expect(host.querySelector('.sayfa-yukleniyor')).toBeNull();});
const ac=async()=>{await act(async()=>root.render(createElement(App)));await hazir();};
const tikla=async(s:string)=>act(async()=>{(host.querySelector(s) as HTMLElement).click();});
const git=async(yol:string)=>{await act(async()=>{window.location.hash='#/'+yol;window.dispatchEvent(new Event('hashchange'));});await hazir();};
const yaz=async(s:string,v:string)=>act(async()=>{const e=host.querySelector<HTMLInputElement>(s)!;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}));});
const onizleme=()=>[...host.querySelectorAll('.etiket-onizleme .etiket-kod')].map(e=>e.textContent);
const baski=()=>host.querySelector<HTMLButtonElement>('.etiket-hazirlik > button')!;

it('ürün başına adet, seçim sırası ve filtre/menü devamı; önizleme ile baskıda aynı beş barkod',async()=>{
  await ac();await tikla('[aria-label="Yüzük etiketini seç"]');await tikla('[aria-label="Bilezik etiketini seç"]');
  await yaz('[aria-label="Yüzük etiket adedi"]','2');await yaz('[aria-label="Bilezik etiket adedi"]','3');
  const y=m.urunler().find(u=>u.ad==='Yüzük')!,b=m.urunler().find(u=>u.ad==='Bilezik')!;
  const beklenen=[y.barkod,y.barkod,b.barkod,b.barkod,b.barkod];
  expect(onizleme()).toEqual(beklenen);expect(baski().textContent).toBe('5 etiketi yazdır');
  await yaz('[aria-label="Ürün veya barkod ara"]','Bilezik');expect(host.querySelectorAll('.urun-listesi tbody tr')).toHaveLength(1);expect(onizleme()).toEqual(beklenen);
  await git('kurlar');await git('etiketler');expect(onizleme()).toEqual(beklenen);
  await act(async()=>{baski().click();baski().click();});
  await act(async()=>vi.waitFor(()=>expect(basilacak).toEqual([beklenen])));
  expect(onizleme()).toEqual(beklenen); // İptal/basıldı ayrımını tarayıcı bildirmez; kuyruk korunur.
  expect(m.fisler()).toHaveLength(2); // Baskı stok/para fişi yazmaz.
  await tikla('[aria-label="Yüzük etiketini kuyruktan çıkar"]');expect(onizleme()).toEqual([b.barkod,b.barkod,b.barkod]);
  await act(async()=>{([...host.querySelectorAll('button')].find(e=>e.textContent==='Seçimi temizle') as HTMLButtonElement).click();});
  expect(onizleme()).toEqual([]);expect(baski().disabled).toBe(true);
});

it('boş, sıfır, kesirli ve büyük adet baskıya gönderilmez; bir işte 500 sınırı vardır',async()=>{
  await ac();await tikla('[aria-label="Bilezik etiketini seç"]');
  for(const v of ['','0','1.5','100']) {await yaz('[aria-label="Bilezik etiket adedi"]',v);expect(baski().disabled).toBe(true);expect(onizleme()).toEqual([]);}
  expect(basilacak).toEqual([]);
  const u=m.urunler()[0],liste=Array.from({length:6},(_,i)=>({...u,id:String(i)}));
  const q=etiketKuyrugunuHazirla(new Set(liste.map(u=>u.id)),Object.fromEntries(liste.map(u=>[u.id,'99'])),liste);
  expect(q.hatalar).toContain('Tek baskıda en fazla 500 etiket hazırlanabilir. Kuyruğu küçültün.');expect(q.etiketler).toEqual([]);
  await yaz('[aria-label="Bilezik etiket adedi"]','1');expect(baski().disabled).toBe(false);
});

it('başka işlem ürünü değiştirirse eski gram/ad ile basmaz; güncel önizlemeyi tekrar onaylatır',async()=>{
  await ac();await tikla('[aria-label="Bilezik etiketini seç"]');
  const u=m.urunler().find(u=>u.ad==='Bilezik')!;m.urunGuncelle(u.id,{ad:'Yeni bilezik'});
  await act(async()=>baski().click());expect(basilacak).toEqual([]);
  await act(async()=>vi.waitFor(()=>expect(host.querySelector('.etiket-onizleme .etiket-ad')?.textContent).toBe('Yeni bilezik')));
  expect(host.textContent).toContain('Güncel önizlemeyi kontrol edip tekrar yazdırın.');
  await act(async()=>baski().click());await act(async()=>vi.waitFor(()=>expect(basilacak).toHaveLength(1)));
});

it('silinen ürün kuyrukta görünür ve baskıyı engeller; çıkarma ve baskı hatası kuyruğu güvenli tutar',async()=>{
  await ac();await tikla('[aria-label="Bilezik etiketini seç"]');const u=m.urunler().find(u=>u.ad==='Bilezik')!;m.urunSil(u.id);
  await git('kurlar');await git('etiketler');expect(host.textContent).toContain('Listede olmayan ürün');expect(baski().disabled).toBe(true);
  await tikla(`[aria-label="${u.id} etiketini kuyruktan çıkar"]`);await tikla('[aria-label="Yüzük etiketini seç"]');
  vi.mocked(window.print).mockImplementation(()=>{throw new Error('Yazıcı yok');});
  await act(async()=>baski().click());await act(async()=>vi.waitFor(()=>expect(window.print).toHaveBeenCalled()));
  expect(host.textContent).toContain('Baskı penceresi açılamadı.');
  expect(onizleme()).toHaveLength(1);expect(baski().disabled).toBe(false);
});

// Filtreler görünür etiketli alanlardır (kit Alan): girdiyi etiket metniyle bulur.
const alan=(etiket:string)=>[...host.querySelectorAll('label')].find(l=>l.querySelector('.alan-etiket')?.textContent===etiket)!.querySelector<HTMLInputElement&HTMLSelectElement>('input,select')!;
const sec=async(etiket:string,v:string)=>act(async()=>{const e=alan(etiket);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));});
const alanaYaz=async(etiket:string,v:string)=>act(async()=>{const e=alan(etiket);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}));});
it('grup/ayar/ondalık gram aralığını birleştirir; sıralama, hata ve filtre temizleme seçimi korur',async()=>{
  m.urunEkle({ad:'İnce bilezik',ayar:'22',gram:'2.125',grupId:'bilezik',yontem:'sabit',deger:'100'});
  m.urunEkle({ad:'Kalın bilezik',ayar:'22',gram:'4.25',grupId:'bilezik',yontem:'sabit',deger:'100'});
  m.urunEkle({ad:'Başka yüzük',ayar:'14',gram:'3',grupId:'yuzuk',yontem:'sabit',deger:'100'});
  await ac();await tikla('[aria-label="Yüzük etiketini seç"]');
  await sec('Grup','bilezik');await sec('Ayar','22');
  await alanaYaz('En az gram','2,125');await alanaYaz('En çok gram','4,250');
  await sec('Sıralama','gramAzalan');
  expect([...host.querySelectorAll('.urun-listesi tbody strong')].map(e=>e.textContent)).toEqual(['Kalın bilezik','İnce bilezik']);
  expect(onizleme()).toHaveLength(1);
  await alanaYaz('En az gram','5');expect(host.textContent).toContain('En az gram, en çok gramdan büyük olamaz.');expect(onizleme()).toHaveLength(1);
  await act(async()=>{([...host.querySelectorAll('button')].find(b=>b.textContent==='Filtreleri temizle') as HTMLButtonElement).click();});
  expect(host.querySelectorAll('.urun-listesi tbody tr')).toHaveLength(5);
  expect(host.querySelector<HTMLInputElement>('[aria-label="Yüzük etiketini seç"]')!.checked).toBe(true);
});

it('50 satırlık sayfalarda seçim korunur; tümünü seç yalnız görünen sayfayı etkiler',async()=>{
  for(let i=0;i<51;i++)m.urunEkle({ad:'Parça '+i,ayar:'22',gram:'1',grupId:null,yontem:'sabit',deger:'100'});
  await ac();expect(host.querySelectorAll('.urun-listesi tbody tr')).toHaveLength(50);
  await tikla('[aria-label="Tümünü seç"]');expect(host.querySelectorAll('.etiket-kuyruk-satiri')).toHaveLength(50);
  await act(async()=>{([...host.querySelectorAll('.urun-sayfalama button')].find(b=>b.textContent==='Sonraki') as HTMLButtonElement).click();});
  expect(host.querySelectorAll('.urun-listesi tbody tr')).toHaveLength(3);
  await tikla('[aria-label="Tümünü seç"]');expect(host.querySelectorAll('.etiket-kuyruk-satiri')).toHaveLength(53);
  await tikla('[aria-label="Tümünü seç"]');expect(host.querySelectorAll('.etiket-kuyruk-satiri')).toHaveLength(50);
  await yaz('[aria-label="Ürün veya barkod ara"]','Yüzük');expect(host.querySelectorAll('.urun-listesi tbody tr')).toHaveLength(1);expect(host.querySelector('.urun-sayfalama')!.textContent).toContain('Sayfa 1 / 1');
  expect(host.querySelectorAll('.etiket-kuyruk-satiri')).toHaveLength(50);
});

it('yenileme kuyruğun sıra/adetlerini getirir; açık çıkış temizler ve eski kayıt geri gelmez',async()=>{
  await ac();await tikla('[aria-label="Yüzük etiketini seç"]');await tikla('[aria-label="Bilezik etiketini seç"]');await yaz('[aria-label="Yüzük etiket adedi"]','3');
  const beklenen=onizleme();await act(async()=>root.unmount());root=createRoot(host);await ac();expect(onizleme()).toEqual(beklenen);
  await act(async()=>window.dispatchEvent(new Event('kuyumcu-acik-cikis')));expect(onizleme()).toEqual([]);
  await act(async()=>root.unmount());root=createRoot(host);await ac();expect(onizleme()).toEqual([]);
});

it('başka kullanıcı kuyruğu göremez; bozuk/süresi dolmuş kayıt ve kapalı depo güvenli ele alınır',async()=>{
  const p='kuyumcu-etiket-kuyrugu-v1:';
  sessionStorage.setItem(p+'a',JSON.stringify({surum:1,zaman:Date.now(),satirlar:[['u1','2']]}));
  function Kontrol(){const q=useEtiketKuyrugu();return createElement('span',null,[...q.secili].join(',')+'|'+(q.adetler.u1??'')+'|'+q.depoHatasi);}
  const render=(id:string)=>act(async()=>root.render(createElement(EtiketKuyruguSaglayici,{key:id,kullaniciId:id,children:createElement(Kontrol)})));
  await render('a');expect(host.textContent).toBe('u1|2|false');await render('b');expect(host.textContent).toBe('||false');
  sessionStorage.setItem(p+'bozuk','{');await render('bozuk');expect(host.textContent).toBe('||false');
  sessionStorage.setItem(p+'eski',JSON.stringify({surum:1,zaman:Date.now()-9*3600_000,satirlar:[['u1','2']]}));await render('eski');expect(host.textContent).toBe('||false');
  const depo=sessionStorage;
  vi.stubGlobal('sessionStorage',{getItem:depo.getItem.bind(depo),removeItem:depo.removeItem.bind(depo),clear:depo.clear.bind(depo),setItem:()=>{throw new Error('Depo kapalı');}});
  await render('a');expect(host.textContent).toBe('u1|2|true');
});
