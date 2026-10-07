import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';

it('ekran paketi JavaScript olarak sunulur; eksik paket HTML yerine 404 döner', async () => {
  const dizin=mkdtempSync(join(tmpdir(),'kuyumcu-web-'));
  mkdirSync(join(dizin,'assets'));
  writeFileSync(join(dizin,'index.html'),'<html>Arayüz</html>');
  writeFileSync(join(dizin,'assets','ekran-abc.js'),'export const ekran = true;');
  const m=new Magaza(':memory:'), app=uygulamaKur(m,{webDizini:dizin});
  try {
    const js=await app.inject('/assets/ekran-abc.js');
    expect(js.statusCode).toBe(200); expect(js.headers['content-type']).toContain('javascript'); expect(js.body).toContain('export const');
    const eksik=await app.inject('/assets/eski-ekran.js?v=1');
    expect(eksik.statusCode).toBe(404); expect(eksik.body).not.toContain('<html>');
    expect((await app.inject('/assets/eksik.css')).statusCode).toBe(404);
    expect((await app.inject('/api/bulunmayan')).statusCode).toBe(404);
    expect((await app.inject('/')).body).toContain('<html>Arayüz');
    expect((await app.inject('/urunler')).body).toContain('<html>Arayüz');
  } finally { await app.close(); m.kapat(); rmSync(dizin,{recursive:true,force:true}); }
});
