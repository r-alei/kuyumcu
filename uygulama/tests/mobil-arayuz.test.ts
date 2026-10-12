// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
const native=vi.hoisted(()=>({configure:vi.fn(),request:vi.fn(),disconnect:vi.fn()}));
const scan=vi.hoisted(()=>vi.fn());
vi.mock('@capacitor/core',()=>({Capacitor:{isNativePlatform:()=>true},registerPlugin:()=>native}));
vi.mock('@capacitor/barcode-scanner',()=>({CapacitorBarcodeScanner:{scanBarcode:scan},CapacitorBarcodeScannerTypeHint:{QR_CODE:0,CODE_128:5}}));
import { TelefonOkuyucu } from '../src/web/sayfalar/TelefonOkuyucu';
import { mobilIstek } from '../src/web/mobilOkuyucu';
it('mobil QR önce pinli bağlantıyı kurar; native Code 128 sonucu yalnız sınırlı köprüden gönderilir',async()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubGlobal('crypto',webcrypto);const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
  const host=document.createElement('div');document.body.append(host);const root=createRoot(host);sessionStorage.clear();localStorage.clear();
  const bagli={durum:'bagli',hedef:{tur:'tezgah'},esleme:'1234',hazir:true,bitis:Date.now()+60000};
  native.configure.mockResolvedValue(undefined);native.disconnect.mockResolvedValue(undefined);native.request.mockImplementation(async v=>({status:200,body:JSON.stringify(v.yol==='/baglan'?{...bagli,token:'b'.repeat(64)}:v.yol==='/durum'?bagli:{bekliyor:true})}));
  scan.mockResolvedValueOnce({ScanResult:'KUYUMCU1:'+JSON.stringify({adres:'https://192.168.1.10:8788',kod:'12345678',parmakIzi:'a'.repeat(64)}),format:0});
  scan.mockResolvedValueOnce({ScanResult:'KY-123',format:5});
  const tikla=async(s:string)=>act(async()=>{const b=[...host.querySelectorAll('button')].find(b=>b.textContent===s);expect(b).toBeDefined();b!.click();});
  const bekle=async(fn:()=>void)=>vi.waitFor(async()=>{await act(async()=>{});fn();});
  try{
    await act(async()=>root.render(createElement(TelefonOkuyucu)));
    expect(host.textContent).not.toContain('sertifika');await tikla('Bilgisayarı eşleştir');
    await bekle(()=>expect(host.textContent).toContain('Okutmaya hazır'));
    expect(native.configure).toHaveBeenCalledWith({adres:'https://192.168.1.10:8788',parmakIzi:'a'.repeat(64)});
    expect(native.configure.mock.invocationCallOrder[0]).toBeLessThan(native.request.mock.invocationCallOrder[0]);
    await tikla('Kamerayla barkod oku');await bekle(()=>expect(host.querySelector<HTMLInputElement>('input[aria-label="Telefon barkodu"]')?.value).toBe('KY-123'));
    expect(scan.mock.calls[1][0].hint).toBe(5);await tikla('Bilgisayara gönder');
    await bekle(()=>expect(native.request.mock.calls.some(([r])=>r.yol==='/oku')).toBe(true));
    const req=native.request.mock.calls.find(([r])=>r.yol==='/oku')![0];expect(JSON.parse(req.body).barkod).toBe('KY-123');expect(req.token).toBe('b'.repeat(64));
    expect(fetch).not.toHaveBeenCalled();expect(sessionStorage.length).toBe(0);expect(localStorage.length).toBe(0);
    await expect(mobilIstek('/api/fis/satis',{})).rejects.toThrow(/yapamaz/);
  }finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});
