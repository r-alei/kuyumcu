// @vitest-environment happy-dom
import { act,createElement } from 'react';
import { createRoot,type Root } from 'react-dom/client';
import { afterEach,beforeEach,expect,it,vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { App } from '../src/web/App';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { csvYaz,URUN_SUTUNLARI } from '../src/shared/urunAktarim';
let m:Magaza,app:ReturnType<typeof uygulamaKur>,root:Root,host:HTMLDivElement,kayip:boolean;
let gonderimler:string[];
beforeEach(()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubGlobal('crypto',webcrypto);
  m=new Magaza(':memory:');app=uygulamaKur(m);kayip=false;gonderimler=[];
  vi.stubGlobal('fetch',vi.fn(async(url:string,o?:RequestInit)=>{
    const r=await app.inject({method:(o?.method??'GET') as any,url,headers:o?.headers as any,payload:o?.body as string|undefined});
    if(url==='/api/urunler/toplu-aktar'){gonderimler.push((o?.headers as Record<string,string>)['Idempotency-Key']);if(kayip){kayip=false;throw new TypeError('Yanıt kayboldu');}}
    return new Response(r.body,{status:r.statusCode});
  }));
  window.location.hash='#/urunler';host=document.createElement('div');document.body.append(host);root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();await app.close();m.kapat();sessionStorage.clear();vi.unstubAllGlobals();});
const ac=()=>act(async()=>root.render(createElement(App)));
// Görünür etiketiyle (Alan) bağlı girdiyi bulur: erişilebilir ad = etiket metni.
const alanGirdisi=(etiket:string)=>[...host.querySelectorAll('label')].find(l=>l.querySelector('.alan-etiket')?.textContent===etiket)!.querySelector<HTMLInputElement>('input')!;
const satir=['','Önizlenen bilezik','bilezik','22','12,345','sabit','1500','1'];
async function yukle(s:string[][]) {
  await act(async()=>{
    const input=alanGirdisi('Ürün dosyası');
    Object.defineProperty(input,'files',{value:[new File([csvYaz([URUN_SUTUNLARI,...s])],'urunler.csv',{type:'text/csv'})],configurable:true});
    input.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise<void>(resolve=>setTimeout(resolve,50));
  });
}
async function onayla() {
  await act(async()=>{
    const i=alanGirdisi('Aktarım açıklaması');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(i,'Vitrin açılışı');i.dispatchEvent(new Event('input',{bubbles:true}));
    (host.querySelector('.urun-aktarim input[type="checkbox"]') as HTMLInputElement).click();
  });
}
const dugme=()=>[...host.querySelectorAll<HTMLButtonElement>('.urun-aktarim button')].find(b=>b.textContent?.startsWith('Onaylanan'))!;
it('dosya önizlemesi yazmaz; açılış onayı/açıklama ve çift tıklama tek kayıt verir',async()=>{
  await ac();await yukle([satir]);expect(host.querySelector('.aktarim-onizleme')!.textContent).toContain('Önizlenen bilezik');expect(host.querySelector('.aktarim-onizleme')!.textContent).toContain('sabit1500');expect(m.fisler()).toEqual([]);expect(dugme().disabled).toBe(true);
  await onayla();expect(dugme().disabled,host.textContent??'').toBe(false);await act(async()=>{dugme().click();dugme().click();});
  await act(async()=>vi.waitFor(()=>expect(m.fisler(),host.textContent??'').toHaveLength(1)));
  expect(m.fisler()).toHaveLength(1);expect(gonderimler).toHaveLength(1);expect(host.textContent).toContain('1 ürün açılış stoğuna eklendi');
});
it('hatalı dosya kaydı engeller; cevap kaybı ve yenileme aynı anahtarla yalnız bir fişi doğrular',async()=>{
  await ac();await yukle([[...satir.slice(0,4),'0',...satir.slice(5)]]);expect(dugme().disabled).toBe(true);expect(host.querySelector('.aktarim-onizleme')!.textContent).toContain('sıfırdan büyük');
  await yukle([satir]);await onayla();kayip=true;await act(async()=>dugme().click());await act(async()=>vi.waitFor(()=>expect(m.fisler(),host.textContent??'').toHaveLength(1)));
  await act(async()=>root.unmount());root=createRoot(host);await ac();expect(host.textContent).toContain('Önceki aktarımın sonucu');
  await act(async()=>{([...host.querySelectorAll('button')].find(b=>b.textContent==='Önceki aktarımın sonucunu kontrol et') as HTMLButtonElement).click();});
  await act(async()=>vi.waitFor(()=>expect(gonderimler).toHaveLength(2)));
  expect(gonderimler[0]).toBe(gonderimler[1]);expect(m.fisler()).toHaveLength(1);expect(host.textContent).toContain('1 ürün açılış stoğuna eklendi');
});
