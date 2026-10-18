// @vitest-environment happy-dom
import { act, createElement as h, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Alan, Dugme, Girdi, Onay, Pencere, Secim, Sekmeler, TabloKabi, Uyari } from '../src/web/kit';
import { Alan as EskiAlan } from '../src/web/ortak';

let host: HTMLDivElement, root: Root;
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });
const ciz = (e: Parameters<Root['render']>[0]) => act(async () => root.render(e));

it('ortak.tsx Alan kitteki Alan ile aynıdır; Girdi birimi ve sayısal klavyeyi ekler', async () => {
  expect(EskiAlan).toBe(Alan);
  await ciz(h(Alan, { etiket: 'Gram', hata: 'Gram gerekli', children: h(Girdi, { sayisal: 'ondalik', ek: 'g', 'aria-label': 'Gram' }) }));
  const girdi = host.querySelector('input')!;
  expect(girdi.inputMode).toBe('decimal');
  expect(girdi.type).toBe('text');
  expect(host.querySelector('.girdi-ekli .girdi-ek')?.textContent).toBe('g');
  expect(host.querySelector('[role="alert"]')?.textContent).toBe('Gram gerekli');
  await ciz(h('div', null, h(Secim, { bos: 'Seçin', secenekler: [{ deger: 'TL', ad: 'Türk lirası' }], 'aria-label': 'Birim' }), h(Onay, { etiket: 'Veresiye', radyo: true })));
  expect([...host.querySelectorAll('option')].map(o => o.value)).toEqual(['', 'TL']);
  expect(host.querySelector<HTMLInputElement>('.onay input')!.type).toBe('radio');
});

it('Dugme yüklenirken kapanır, simge düğmesi erişilebilir ad taşır; tablo kabı ve uyarı rolleri doğru', async () => {
  const tik = vi.fn();
  await ciz(h('div', null,
    h(Dugme, { tur: 'birincil', yukleniyor: true, onClick: tik }, 'Kaydet'),
    h(Dugme, { tur: 'simge', simge: 'sil', etiket: 'Satırı sil' }),
    h(TabloKabi, { etiket: 'Ürünler', children: h('table', { className: 'tablo' }) }),
    h(Uyari, { tur: 'dikkat', children: 'Kur eski' })));
  const [kaydet, sil] = host.querySelectorAll('button');
  expect(kaydet.className).toContain('birincil');
  expect(kaydet.disabled).toBe(true);
  expect(kaydet.type).toBe('button');
  expect(sil.getAttribute('aria-label')).toBe('Satırı sil');
  expect(sil.className).toBe('simge-islem');
  expect(host.querySelector('.tablo-kaydir')?.getAttribute('role')).toBe('region');
  expect(host.querySelector('.kit-uyari-dikkat')?.getAttribute('role')).toBe('status');
});

it('Sekmeler seçili sekmeyi bildirir ve okla geçer', async () => {
  function Ornek() { const [d, setD] = useState<'a' | 'b'>('a'); return h(Sekmeler<'a' | 'b'>, { etiket: 'Görünüm', deger: d, onChange: setD, secenekler: [{ deger: 'a', ad: 'Stokta' }, { deger: 'b', ad: 'Satılan' }] }); }
  await ciz(h(Ornek));
  const sekmeler = () => [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  expect(sekmeler().map(s => s.getAttribute('aria-selected'))).toEqual(['true', 'false']);
  await act(async () => { host.querySelector('[role="tablist"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); });
  expect(sekmeler()[1].getAttribute('aria-selected')).toBe('true');
});

it('Pencere Escape ile girilen bilgiyi kaybetmeden kapanır; kilitliyken kapanmaz', async () => {
  function Ornek({ kilitli }: { kilitli: boolean }) {
    const [acik, setAcik] = useState(true); const [not, setNot] = useState('');
    return h('div', null,
      h('button', { type: 'button', onClick: () => setAcik(true) }, 'Aç'),
      h(Pencere, { acik, baslik: 'Ödeme', kilitli, onKapat: () => setAcik(false), children: h('input', { 'aria-label': 'Not', value: not, onChange: e => setNot(e.target.value) }) }));
  }
  const iptal = () => act(async () => { document.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true })); });
  const yaz = (v: string) => act(async () => { const e = document.querySelector<HTMLInputElement>('dialog input')!; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); });
  await ciz(h(Ornek, { kilitli: true }));
  expect(document.querySelector('dialog')?.getAttribute('aria-labelledby')).toBe(document.querySelector('dialog h2')?.id);
  await iptal();
  expect(document.querySelector('dialog')).not.toBeNull();
  await ciz(h(Ornek, { kilitli: false }));
  await yaz('kaparo');
  await iptal();
  expect(document.querySelector('dialog')).toBeNull();
  await act(async () => { host.querySelector('button')!.click(); });
  expect(document.querySelector<HTMLInputElement>('dialog input')!.value).toBe('kaparo');
});
