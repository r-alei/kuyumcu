import { expect, it } from 'vitest';
import { createServer as httpServer } from 'node:http';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import config from '../vite.config';
import { Magaza } from '../src/server/magaza';
import { Kimlik } from '../src/server/kimlik';
import { uygulamaKur } from '../src/server/app';

const proxy = (target: string) => Object.fromEntries(Object.entries(config.server!.proxy!).map(([k, v]) => [k, typeof v === 'string' ? target : { ...v, target }]));

it('geliştirme sunucusu api.ts modülünü sunar ve gerçek API çağrısını arkaya yönlendirir', async () => {
  const istekler: string[] = [];
  const arka = httpServer((i, r) => { istekler.push(i.url!); r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify({ tamam: true })); });
  await new Promise<void>(r => arka.listen(0, '127.0.0.1', r));
  const arkaPort = (arka.address() as { port: number }).port;
  const vite = await createServer({ ...config, configFile: false, root: resolve('src/web'), logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, hmr: false, proxy: proxy(`http://127.0.0.1:${arkaPort}`) },
  });
  try {
    await vite.listen();
    const port = (vite.httpServer!.address() as { port: number }).port;
    const modul = await fetch(`http://127.0.0.1:${port}/api.ts`);
    expect(modul.status).toBe(200);
    expect(modul.headers.get('Content-Type')).toContain('javascript');
    expect(await modul.text()).toContain('ApiHatasi');
    expect(istekler).toEqual([]);
    const api = await fetch(`http://127.0.0.1:${port}/api/oturum`);
    expect(await api.json()).toEqual({ tamam: true });
    expect(istekler).toEqual(['/api/oturum']);
  } finally {
    await vite.close();
    await new Promise<void>((r, j) => arka.close(e => e ? j(e) : r()));
  }
}, 30_000);

it('tarayıcı kaynağıyla geliştirme üzerinden giriş, çerez ve korumalı kayıt çalışır; yabancı kaynak reddedilir', async () => {
  const m = new Magaza(':memory:');
  new Kimlik(m.db).ekle({ ad: 'Test yöneticisi', giris: 'yonetici', parola: 'Test-parola-123456', rol: 'yonetici' }, null, true);
  const app = uygulamaKur(m, { kimlik: true });
  let vite: Awaited<ReturnType<typeof createServer>> | undefined;
  try {
    const hedef = await app.listen({ host: '127.0.0.1', port: 0 });
    vite = await createServer({ ...config, configFile: false, root: resolve('src/web'), logLevel: 'silent',
      server: { host: '127.0.0.1', port: 0, hmr: false, proxy: proxy(hedef) },
    });
    await vite.listen();
    const adres = `http://127.0.0.1:${(vite.httpServer!.address() as { port: number }).port}`;
    const gonder = (yol: string, govde: unknown, origin = adres, cookie?: string) => fetch(adres + '/api' + yol, {
      method: 'POST', headers: { 'Content-Type': 'application/json', origin, 'Sec-Fetch-Site': origin === adres ? 'same-origin' : 'cross-site', ...(cookie ? { cookie, 'Idempotency-Key': 'gelistirme-giris-001' } : {}) }, body: JSON.stringify(govde),
    });
    const payload = { giris: 'yonetici', parola: 'Test-parola-123456' };
    expect((await gonder('/oturum/giris', payload, 'https://yabanci.example')).status).toBe(403);
    const giris = await gonder('/oturum/giris', payload);
    expect(giris.status).toBe(200);
    const cookie = giris.headers.get('set-cookie')!.split(';')[0];
    expect(cookie).toMatch(/^kuyumcu-oturum=/);
    const oturum = await fetch(adres + '/api/oturum', { headers: { cookie } });
    expect((await oturum.json()).kullanici.giris).toBe('yonetici');
    const kayit = await gonder('/cariler', { ad: 'Geliştirme test müşterisi', tur: 'musteri' }, adres, cookie);
    expect(kayit.status).toBe(200);
    expect(m.cariler()).toHaveLength(1);
    expect((await gonder('/oturum/cikis', {}, adres, cookie)).status).toBe(200);
    expect((await fetch(adres + '/api/cariler', { headers: { cookie } })).status).toBe(401);
  } finally {
    await vite?.close(); await app.close(); m.kapat();
  }
}, 30_000);
