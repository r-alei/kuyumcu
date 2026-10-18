// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { App } from '../src/web/App';
import { TelefonOkuyucu } from '../src/web/sayfalar/TelefonOkuyucu';
import { TelefonBaglantisi } from '../src/web/TelefonBaglantisi';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import type { TelefonHedefi, TelefonSonucu } from '../src/shared/telefonOkuyucu';

const kameraAc = vi.hoisted(() => vi.fn());
vi.mock('../src/web/telefonKamera', () => ({ kamerayiAc: kameraAc }));
let m: Magaza, app: ReturnType<typeof uygulamaKur>, root: Root, host: HTMLDivElement;
let sonOturum: { id: string; kod: string }, sonucHatasi: boolean, degisiklikler: string[];
let sonHazir: boolean;
/** Bu bilgisayarda telefon için hazırlanmış yerel ağ adresi; null iken telefon dinleyicisi kapalıdır (canlı mağazadaki etkin:false). */
let telefonAdresi: string | null;
beforeEach(() => {
  m = new Magaza(':memory:'); app = uygulamaKur(m); host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  sonOturum = { id: '', kod: '' }; sonucHatasi = false; degisiklikler = [];
  sonHazir = false; telefonAdresi = 'https://192.168.1.135:8787';
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubGlobal('crypto', webcrypto);
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn() } });
  kameraAc.mockReset(); sessionStorage.clear(); localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/telefon/baglanti') return new Response(JSON.stringify({ adres: telefonAdresi, parmakIzi: null }), { status: 200 });
    if (url.endsWith('/sonuc') && sonucHatasi) { sonucHatasi = false; throw new TypeError('Yanıt kaybı'); }
    if (init?.method && init.method !== 'GET') degisiklikler.push(url);
    const r = await app.inject({ method: (init?.method ?? 'GET') as any, url, headers: init?.headers as any, payload: init?.body as any });
    if (url === '/api/telefon/oturum' && r.statusCode === 200) sonOturum = r.json();
    if (url.endsWith('/yokla') && r.statusCode === 200) sonHazir = JSON.parse(String(init!.body)).hazir;
    return new Response(r.body, { status: r.statusCode });
  }));
});
afterEach(async () => { await act(async () => root.unmount()); await app.close(); m.kapat(); host.remove(); vi.unstubAllGlobals(); });
async function bekle(fn: () => void) {
  const bitis = Date.now() + 2500;
  for (;;) {
    await act(async () => { await new Promise(ok => setTimeout(ok, 30)); });
    try { fn(); return; } catch (e) { if (Date.now() >= bitis) throw e; }
  }
}
async function tikla(metin: string) { await act(async () => { const b = [...host.querySelectorAll('button')].find(b => b.textContent === metin); expect(b).toBeDefined(); b!.click(); }); }
async function yaz(secici: string, deger: string) { await act(async () => { const input = host.querySelector<HTMLInputElement>(secici)!; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, deger); input.dispatchEvent(new Event('input', { bubbles: true })); }); }
async function telefonBagla() {
  await bekle(() => expect([...host.querySelectorAll('button')].some(b => b.textContent === 'Telefonu okuyucu olarak bağla')).toBe(true));
  await tikla('Telefonu okuyucu olarak bağla');
  await bekle(() => expect(sonOturum.id).not.toBe(''));
  const p = (await app.inject({ method: 'POST', url: '/api/telefon/baglan', payload: { kod: sonOturum.kod } })).json();
  await bekle(() => expect(host.textContent).toContain(p.esleme)); await tikla('Bu telefonu onayla');
  return p as { token: string };
}
async function telefonOku(token: string, barkod: string, id = 'a'.repeat(32)) {
  return app.inject({ method: 'POST', url: '/api/telefon/oku', headers: { authorization: 'Bearer ' + token }, payload: { id, barkod } });
}

it('telefondan Tezgâha ürün ekler, fiyatı kontrol eder; ödeme açılınca ve sayfa değişince durur', async () => {
  const u = m.urunEkle({ ad: 'Telefon yüzüğü', grupId: 'yuzuk', ayar: '22', gram: '1', yontem: 'sabit', deger: '100' }).urun;
  window.location.hash = '#/tezgah'; await act(async () => root.render(createElement(App)));
  await bekle(() => expect(host.querySelector('input[aria-label="Barkod"]')).not.toBeNull());
  const p = await telefonBagla(); expect((await telefonOku(p.token, u.barkod)).statusCode).toBe(200);
  await bekle(() => expect(host.querySelectorAll('.satis-urun-satiri')).toHaveLength(1)); expect(m.urun(u.id).miktar).toBe('1');
  await tikla('Ödemeye geç');
  await bekle(() => expect(host.textContent).toContain('okutma duraklatıldı'));
  await bekle(() => expect(sonHazir).toBe(false));
  expect((await telefonOku(p.token, u.barkod, 'b'.repeat(32))).statusCode).toBe(400);
  await act(async () => { window.location.hash = '#/kurlar'; window.dispatchEvent(new Event('hashchange')); });
  await bekle(() => expect(degisiklikler.some(x => x.endsWith('/kapat'))).toBe(true));
  expect((await app.inject({ url: '/api/telefon/durum', headers: { authorization: 'Bearer ' + p.token } })).statusCode).toBe(400);
  expect(m.fisler().filter(f => f.tur === 'satis')).toHaveLength(0);
});
it('telefon dinleyicisi hazırlanmamışsa Tezgâhta telefon bağlama düğmesi görünmez', async () => {
  for (const adres of [null, 'https://127.0.0.1:8788']) {
    telefonAdresi = adres; degisiklikler = [];
    window.location.hash = '#/tezgah'; await act(async () => root.render(createElement(App, { key: String(adres) })));
    await bekle(() => expect(host.querySelector('input[aria-label="Barkod"]')).not.toBeNull());
    await bekle(() => expect((fetch as any).mock.calls.some((c: any[]) => c[0] === '/api/telefon/baglanti')).toBe(true));
    await act(async () => { await new Promise(ok => setTimeout(ok, 30)); });
    expect([...host.querySelectorAll('button')].some(b => b.textContent === 'Telefonu okuyucu olarak bağla')).toBe(false);
    expect(host.querySelector('.telefon-baglanti')).toBeNull();
    expect(degisiklikler.some(x => x.startsWith('/api/telefon/oturum'))).toBe(false);
    (fetch as any).mockClear();
  }
  telefonAdresi = 'https://192.168.1.135:8787';
  await act(async () => root.render(createElement(App, { key: 'hazir' })));
  await bekle(() => expect([...host.querySelectorAll('button')].some(b => b.textContent === 'Telefonu okuyucu olarak bağla')).toBe(true));
});
it('bilgisayar sonuç yanıtı kaybolduğunda aynı okutma ikinci kez çalıştırılmaz', async () => {
  const okut = vi.fn(async (): Promise<TelefonSonucu> => ({ tamam: true, mesaj: 'Bir kez eklendi.' }));
  await act(async () => root.render(createElement(TelefonBaglantisi, { hedef: { tur: 'tezgah' } as TelefonHedefi, hazir: true, okut })));
  const p = await telefonBagla(); sonucHatasi = true;
  await telefonOku(p.token, 'KY-1');
  await bekle(() => expect(host.textContent).toContain('Bir kez eklendi.'));
  expect(okut).toHaveBeenCalledTimes(1);
  expect((await app.inject({ url: '/api/telefon/durum', headers: { authorization: 'Bearer ' + p.token } })).json().sonuc.tamam).toBe(true);
});
it('telefon yalnız sınırlı okuyucu ekranını açar; barkod ve yetkiyi kalıcı depoya koymaz', async () => {
  const o = (await app.inject({ method: 'POST', url: '/api/telefon/oturum', payload: { hedef: { tur: 'tezgah' } } })).json();
  await app.inject({ method: 'POST', url: `/api/telefon/oturum/${o.id}/yokla`, payload: { hazir: true } });
  window.location.hash = '#/telefon?kod=' + o.kod;
  await act(async () => root.render(createElement(App)));
  await bekle(() => expect(host.querySelector('input[aria-label="Eşleştirme kodu"]')).not.toBeNull());
  expect(host.querySelector('nav')).toBeNull(); expect(host.textContent).not.toContain('Giriş adı');
  await tikla('Bilgisayara bağlan'); await bekle(() => expect(host.textContent).toContain('Doğrulama numarası'));
  const d = (await app.inject({ method: 'POST', url: `/api/telefon/oturum/${o.id}/yokla`, payload: { hazir: true } })).json();
  await app.inject({ method: 'POST', url: `/api/telefon/oturum/${o.id}/onay`, payload: { esleme: d.esleme } });
  await bekle(() => expect(host.textContent).toContain('Okutmaya hazır'));
  await yaz('input[aria-label="Telefon barkodu"]', 'KY-TEST');
  await act(async () => host.querySelector('input[aria-label="Telefon barkodu"]')!.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await bekle(() => expect(degisiklikler).toContain('/api/telefon/oku'));
  expect(sessionStorage.length).toBe(0); expect(localStorage.length).toBe(0);
  const sent = (fetch as any).mock.calls.find((c: any[]) => c[0] === '/api/telefon/oku');
  expect(sent[1].credentials).toBe('omit'); expect(Object.keys(JSON.parse(sent[1].body)).sort()).toEqual(['barkod', 'id']);
  expect(window.location.hash).toBe('#/telefon');
});
it('telefon kamerası bir kod okuyunca durur, arka plana geçişte ve geç izin yanıtında kapatılır', async () => {
  const o = (await app.inject({ method: 'POST', url: '/api/telefon/oturum', payload: { hedef: { tur: 'tezgah' } } })).json();
  await app.inject({ method: 'POST', url: `/api/telefon/oturum/${o.id}/yokla`, payload: { hazir: true } });
  window.location.hash = '#/telefon?kod=' + o.kod; await act(async () => root.render(createElement(TelefonOkuyucu)));
  await tikla('Bilgisayara bağlan');
  const d = (await app.inject({ method: 'POST', url: `/api/telefon/oturum/${o.id}/yokla`, payload: { hazir: true } })).json();
  await app.inject({ method: 'POST', url: `/api/telefon/oturum/${o.id}/onay`, payload: { esleme: d.esleme } });
  await bekle(() => expect(host.textContent).toContain('Okutmaya hazır'));
  const stop = vi.fn(); kameraAc.mockResolvedValue({ stop });
  await tikla('Kamerayla barkod oku'); expect(kameraAc).toHaveBeenCalledTimes(1);
  await act(async () => kameraAc.mock.calls[0][1]('KY-TEST'));
  expect(stop).toHaveBeenCalled(); expect(host.querySelector<HTMLInputElement>('input[aria-label="Telefon barkodu"]')!.value).toBe('KY-TEST');
  let izin: (c: any) => void = () => {};
  kameraAc.mockImplementation(() => new Promise(ok => { izin = ok; }));
  await tikla('Kamerayla barkod oku'); await tikla('Kamerayı kapat');
  const gecStop = vi.fn(); await act(async () => izin({ stop: gecStop })); expect(gecStop).toHaveBeenCalled();
  kameraAc.mockResolvedValue({ stop }); await tikla('Kamerayla barkod oku');
  await act(async () => { Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  expect(host.querySelector('.telefon-video.kapali')).not.toBeNull();
});
