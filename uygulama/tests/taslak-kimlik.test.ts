// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { App } from '../src/web/App';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Kimlik } from '../src/server/kimlik';

it('kullanıcı değişince başka kullanıcının taslağı açılmaz; açık çıkış kendi taslağını siler',async()=>{
  const m=new Magaza(':memory:'),k=new Kimlik(m.db),a=k.ekle({ad:'Birinci',giris:'birinci',parola:'Test-Parola-123456',rol:'yonetici'},null,true);
  k.ekle({ad:'İkinci',giris:'ikinci',parola:'Test-Parola-123456',rol:'kasiyer'},a);
  const tokenA=k.giris('birinci','Test-Parola-123456','127.0.0.1').token,tokenB=k.giris('ikinci','Test-Parola-123456','127.0.0.1').token;
  const u=m.urunEkle({ad:'Özel taslak ürünü',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'100'}).urun;
  const app=uygulamaKur(m,{kimlik:true}),host=document.createElement('div');document.body.append(host);let root=createRoot(host),token=tokenA;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubGlobal('crypto',webcrypto);
  vi.stubGlobal('fetch',vi.fn(async(url:string,o?:RequestInit)=>{const r=await app.inject({method:(o?.method??'GET') as any,url,headers:{...(o?.headers as Record<string,string>),cookie:'kuyumcu-oturum='+token},payload:o?.body as string|undefined});return new Response(r.body,{status:r.statusCode});}));
  const ac=async()=>{window.location.hash='#/tezgah';await act(async()=>root.render(createElement(App)));await vi.waitFor(async()=>{await act(async()=>{});expect(host.querySelector('input[aria-label="Barkod"]')).not.toBeNull();});};
  const yenile=async()=>{await act(async()=>root.unmount());root=createRoot(host);await ac();};
  try{
    await ac();await act(async()=>{const input=host.querySelector<HTMLInputElement>('input[aria-label="Barkod"]')!;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,u.barkod);input.dispatchEvent(new Event('input',{bubbles:true}));});
    await act(async()=>host.querySelector('form.barkod-formu')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
    expect(host.querySelectorAll('.satis-urun-satiri')).toHaveLength(1);
    token=tokenB;await yenile();expect(host.querySelectorAll('.satis-urun-satiri')).toHaveLength(0);expect(host.querySelector('.satis-urun-satiri')?.textContent).toBeUndefined();
    token=tokenA;await yenile();expect(host.querySelectorAll('.satis-urun-satiri')).toHaveLength(1);
    await act(async()=>{[...host.querySelectorAll('button')].find(b=>b.textContent==='Oturumu kapat')!.click();});
    await vi.waitFor(()=>expect(sessionStorage.getItem('kuyumcu-satis-taslagi-v1:'+a.id)).toBeNull());
  }finally{await act(async()=>root.unmount());await app.close();m.kapat();host.remove();sessionStorage.clear();vi.unstubAllGlobals();}
});

it('bozuk veya eski sürümlü taslak uygulamayı çökertmez ve satışa gönderilmez',async()=>{
  const host=document.createElement('div');document.body.append(host);let root=createRoot(host);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubGlobal('crypto',webcrypto);
  const m=new Magaza(':memory:'),app=uygulamaKur(m);
  vi.stubGlobal('fetch',vi.fn(async(url:string,o?:RequestInit)=>{const r=await app.inject({method:(o?.method??'GET') as any,url,headers:o?.headers as any,payload:o?.body as string|undefined});return new Response(r.body,{status:r.statusCode});}));
  try{
    for(const veri of ['bozuk-json',JSON.stringify({surum:99,zaman:Date.now(),taslak:{sepet:[{}]}}),JSON.stringify({surum:1,zaman:Date.now(),taslak:{sepet:[{}],hurdalar:[],odemeler:[],cariId:'',kalanBirimi:'TRY'}})]){
      sessionStorage.setItem('kuyumcu-satis-taslagi-v1:yerel',veri);window.location.hash='#/tezgah';await act(async()=>root.render(createElement(App)));
      await vi.waitFor(async()=>{await act(async()=>{});expect(host.querySelector('input[aria-label="Barkod"]')).not.toBeNull();});expect(host.querySelectorAll('.satis-urun-satiri')).toHaveLength(0);
      await act(async()=>root.unmount());root=createRoot(host);
    }
    expect(m.fisler()).toEqual([]);
  }finally{await act(async()=>root.unmount());await app.close();m.kapat();host.remove();sessionStorage.clear();vi.unstubAllGlobals();}
});
