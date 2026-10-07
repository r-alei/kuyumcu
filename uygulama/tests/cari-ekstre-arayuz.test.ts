// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CariEkstrePaneli } from '../src/web/CariEkstrePaneli';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
let m:Magaza, app:ReturnType<typeof uygulamaKur>, host:HTMLDivElement, root:Root, id:string;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  m=new Magaza(':memory:'); id=m.cariEkle({ad:'Cari',tur:'musteri'}).id;
  m.cariAcilis({cariId:id,birim:'TRY',yon:'alacak',miktar:'100',aciklama:'Devir kanıtı'});
  app=uygulamaKur(m);
  vi.stubGlobal('fetch',vi.fn(async (url:string) => { const r=await app.inject(url); return new Response(new Uint8Array(r.rawPayload),{status:r.statusCode}); }));
  host=document.createElement('div'); document.body.append(host); root=createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); await app.close(); m.kapat(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
async function tarih(i:number,v:string) {
  await act(async () => {
    const input=host.querySelectorAll('input')[i];
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,v);
    input.dispatchEvent(new Event('input',{bubbles:true})); input.dispatchEvent(new Event('change',{bubbles:true}));
  });
}
it('filtre hatasında eski hareketleri göstermez; tüm tarihler geri gelir ve CSV aynı özetle indirilir',async () => {
  await act(async () => root.render(createElement(CariEkstrePaneli,{id,surum:'1'})));
  expect(host.textContent).toContain('Devir kanıtı');
  await tarih(0,'2026-10-05'); await tarih(1,'2026-10-01');
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('tarih aralığı');
  expect(host.textContent).not.toContain('Devir kanıtı');
  await act(async () => [...host.querySelectorAll('button')].find(b=>b.textContent==='Tüm tarihler')!.click());
  expect(host.textContent).toContain('Devir kanıtı');
  const create=vi.fn(()=> 'blob:ekstre'), revoke=vi.fn();
  vi.stubGlobal('URL',class extends URL { static createObjectURL=create; static revokeObjectURL=revoke; });
  vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  await act(async () => [...host.querySelectorAll('button')].find(b=>b.textContent==='CSV indir')!.click());
  expect(create).toHaveBeenCalledOnce(); expect(revoke).toHaveBeenCalledWith('blob:ekstre');
  const calls=vi.mocked(fetch).mock.calls.map(a=>String(a[0]));
  expect(calls.at(-1)).toContain(`beklenenOzet=${m.cariEkstre(id).ozetKimligi}`);
});
