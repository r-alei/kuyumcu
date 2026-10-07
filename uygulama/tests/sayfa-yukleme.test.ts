// @vitest-environment happy-dom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { ertelenenSayfa } from '../src/web/SayfaYukleyici';
let root: Root, host: HTMLDivElement;
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); host=document.createElement('div'); document.body.append(host); root=createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
async function bekle(f: () => void) { await vi.waitFor(async () => { await act(async () => {}); f(); }); }

it('bekleyen ekran yüklemesi açık durum sunar; çözüldüğünde doğru props gelir', async () => {
  let bitir!: (m:{default:(p:{ad:string})=>ReturnType<typeof createElement>}) => void;
  const Ekran=ertelenenSayfa<{ad:string}>(()=>new Promise(r=>{bitir=r;}));
  await act(async () => root.render(createElement(Ekran,{ad:'Ürünler'})));
  expect(host.querySelector('[role="status"]')?.textContent).toBe('Ekran açılıyor…');
  await act(async () => bitir({default: p=>createElement('h1',null,p.ad)}));
  await bekle(()=>expect(host.querySelector('h1')?.textContent).toBe('Ürünler'));
});

it('reddedilen yükleme tekrar denenir; dıştaki kullanıcı durumu ve menü korunur', async () => {
  vi.spyOn(console,'error').mockImplementation(()=>{});
  const yukle=vi.fn<() => Promise<{default:()=>ReturnType<typeof createElement>}>>()
    .mockRejectedValueOnce(new Error('Geçici dosya yükleme hatası'))
    .mockResolvedValue({default:()=>createElement('h1',null,'Ekran hazır')});
  const Ekran=ertelenenSayfa<object>(yukle);
  function Yerlesim() {
    const [adet,setAdet]=useState(0);
    return createElement('div',null,createElement('button',{onClick:()=>setAdet(a=>a+1)},`Taslak ${adet}`),createElement(Ekran));
  }
  await act(async () => root.render(createElement(Yerlesim)));
  await bekle(()=>expect(host.querySelector('[role="alert"]')).not.toBeNull());
  await act(async () => host.querySelector('button')!.click());
  await act(async () => [...host.querySelectorAll('button')].find(b=>b.textContent==='Ekranı tekrar aç')!.click());
  await bekle(()=>expect(host.querySelector('h1')?.textContent).toBe('Ekran hazır'));
  expect(yukle).toHaveBeenCalledTimes(2); expect(host.querySelector('button')?.textContent).toBe('Taslak 1');
});

it('yeniden girişte başarılı modül paylaşılır; sayfanın kendi form durumu sıfırlanır', async () => {
  function Form() { const [n,setN]=useState(0); return createElement('button',{onClick:()=>setN(n+1)},`Form ${n}`); }
  const yukle=vi.fn(async()=>({default:Form})), Ekran=ertelenenSayfa<object>(yukle);
  await act(async () => root.render(createElement(Ekran)));
  await bekle(()=>expect(host.textContent).toBe('Form 0'));
  await act(async () => host.querySelector('button')!.click()); expect(host.textContent).toBe('Form 1');
  await act(async () => root.render(createElement('p',null,'Başka sayfa')));
  await act(async () => root.render(createElement(Ekran)));
  await bekle(()=>expect(host.textContent).toBe('Form 0')); expect(yukle).toHaveBeenCalledOnce();
});
