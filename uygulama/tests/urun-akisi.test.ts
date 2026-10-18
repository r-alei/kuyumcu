// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { App } from '../src/web/App';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';

it('gerçek API ile ürün oluşturur, düzenler, barkod önizler ve onayla siler', async () => {
  const m = new Magaza(':memory:');
  const app = uygulamaKur(m); const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  const yanitlar: { method: string; yol: string; durum: number }[] = [];
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubGlobal('crypto', webcrypto);
  vi.stubGlobal('fetch', vi.fn(async (url: string, secenek?: RequestInit) => {
    const r = await app.inject({ method: (secenek?.method ?? 'GET') as any, url, headers: secenek?.headers as any, payload: secenek?.body as string | undefined });
    yanitlar.push({ method: secenek?.method ?? 'GET', yol: url, durum: r.statusCode });
    return new Response(r.body, { status: r.statusCode });
  }));
  const git = async (yol: string) => act(async () => { window.location.hash = '#/' + yol; window.dispatchEvent(new Event('hashchange')); });
  const yaz = async (secici: string, deger: string) => {
    const input = await vi.waitFor(() => { const e = host.querySelector<HTMLInputElement>(secici); expect(e).not.toBeNull(); return e!; });
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, deger);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  const gonder = async () => act(async () => { host.querySelector('form.urun-kayit-formu')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  try {
    m.kurKaydet([{ kod: 'HAS', alis: '3950', satis: '4000' }], 'Test');
    await git('urunekle'); await act(async () => root.render(createElement(App)));
    await yaz('input[placeholder="Örn. 22 ayar burgu bilezik"]', 'Deneme bilezik');
    await yaz('input[placeholder="0,00"]', '12,345'); await gonder();
    await act(async () => vi.waitFor(() => expect(m.urunler().some(u => u.ad === 'Deneme bilezik'), JSON.stringify(yanitlar)).toBe(true)));
    const u = m.urunler().find(u => u.ad === 'Deneme bilezik')!;
    expect(u.barkod).toBe('KY000001'); expect(u.gram).toBe('12.345'); expect(u.miktar).toBe('1');
    expect(host.querySelector('.urun-kayit-sonucu')?.textContent).toContain('KY000001');
    expect(host.querySelector('.urun-kayit-sonucu button')?.textContent).toBe('Ürünü sil');
    await git('urunler');
    expect(host.textContent).toContain('Deneme bilezik');
    expect(host.querySelector('.urun-listesi tbody')?.textContent).toContain('12,345 g');
    await act(async () => { ([...host.querySelectorAll('button')].find(b => b.textContent === 'Düzenle')! as HTMLButtonElement).click(); });
    const gerekce = () => host.querySelector<HTMLInputElement>('input[maxlength="500"]')!;
    await yaz('input[placeholder="0,00"]', '12,345');
    expect(gerekce().required).toBe(false);
    await yaz('input[placeholder="Örn. 22 ayar burgu bilezik"]', 'Düzeltilmiş bilezik'); await gonder();
    await act(async () => vi.waitFor(() => expect(m.urun(u.id).ad).toBe('Düzeltilmiş bilezik')));
    expect(m.urun(u.id).ad).toBe('Düzeltilmiş bilezik'); expect(m.urun(u.id).barkod).toBe('KY000001');
    await act(async () => { ([...host.querySelectorAll('button')].find(b => b.textContent === 'Düzenle')! as HTMLButtonElement).click(); });
    await yaz('input[placeholder="0,00"]', '12,346');
    expect(gerekce().required).toBe(true);
    await yaz('input[maxlength="500"]', 'Terazide yeniden ölçüldü'); await gonder();
    await act(async () => vi.waitFor(() => expect(m.urun(u.id).gram).toBe('12.346')));
    expect(m.fisler().filter(f=>f.tur==='urunOlcu')).toHaveLength(1);
    await git('etiketler');
    expect(host.querySelector('.etiket-kod')?.textContent).toBe('KY000001');
    expect(host.querySelector('.etiket-sag')?.textContent).toContain('12,346 g');
    expect(host.querySelector('.etiket-barkod rect')).not.toBeNull();
    await git('urunler');
    await act(async () => { (host.querySelector(`button[aria-label="Düzeltilmiş bilezik ürününü sil"]`) as HTMLButtonElement).click(); });
    expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
    await act(async () => { ([...document.querySelectorAll('[role="alertdialog"] button')].find(b => b.textContent === 'Vazgeç') as HTMLButtonElement).click(); });
    expect(m.urun(u.id).miktar).toBe('1');
    await act(async () => { ([...host.querySelectorAll('button')].find(b => b.textContent === 'Düzenle') as HTMLButtonElement).click(); });
    await act(async () => { (host.querySelector('form.urun-kayit-formu button.tehlike') as HTMLButtonElement).click(); });
    await act(async () => { ([...document.querySelectorAll('[role="alertdialog"] button')].find(b => b.textContent === 'Silmeyi onayla') as HTMLButtonElement).click(); });
    await act(async () => vi.waitFor(() => expect(m.urun(u.id).miktar).toBe('0')));
    expect(m.urunler().some(x => x.id === u.id)).toBe(false);
    await git('etiketler');
    expect(host.querySelector('.etiket-onizleme .etiket-kod')).toBeNull();
    expect(yanitlar.filter(x => x.durum >= 400)).toEqual([]);
    expect(yanitlar).toContainEqual({ method: 'POST', yol: '/api/urunler', durum: 200 });
    expect(yanitlar).toContainEqual({ method: 'PUT', yol: '/api/urunler/' + u.id, durum: 200 });
    expect(yanitlar).toContainEqual({ method: 'DELETE', yol: '/api/urunler/' + u.id, durum: 200 });
  } finally {
    await act(async () => root.unmount()); await app.close(); m.kapat(); host.remove(); sessionStorage.clear(); vi.unstubAllGlobals();
  }
}, 15_000);
