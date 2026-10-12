// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { UsbOkuyucuTesti } from '../src/web/UsbOkuyucuTesti';
it('USB tanı formu etiket/Enter eşleşmesini kontrol eder, yanlış kodu bildirir ve API çalıştırmaz',async()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
  const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
  const yaz=async(label:string,value:string)=>act(async()=>{const e=host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));});
  const gonder=async()=>act(async()=>host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
  try{
    await act(async()=>root.render(createElement(UsbOkuyucuTesti)));
    await yaz('USB test beklenen barkod','KY-123');await yaz('USB test okutma alanı','KY-123');await gonder();
    expect(host.textContent).toContain('birebir eşleşti');expect(host.textContent).toContain('Enter alındı');
    await yaz('USB test okutma alanı','KY/123');await gonder();expect(host.textContent).toContain('uyuşmuyor');
    await yaz('USB test okutma alanı','a'.repeat(33));await gonder();expect(host.textContent).toContain('1–32');
    expect(fetch).not.toHaveBeenCalled();
  }finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});
