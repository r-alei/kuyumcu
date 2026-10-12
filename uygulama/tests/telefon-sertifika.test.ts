import { expect, it } from 'vitest';
import { X509Certificate } from 'node:crypto';
import { createServer, request } from 'node:https';
import { telefonSertifikasi } from '../scripts/telefon-sertifika.mjs';

it('tek kullanımlık CA ile doğru SAN ve gerçek doğrulanan TLS oluşturur; güvensiz zincir reddedilir', async () => {
  const c = await telefonSertifikasi('192.168.1.10');
  const cert = new X509Certificate(c.cert), ca = new X509Certificate(c.ca);
  expect(cert.checkIP('192.168.1.10')).toBe('192.168.1.10'); expect(cert.checkIP('192.168.1.11')).toBeUndefined();
  expect(cert.checkHost('localhost')).toBe('localhost'); expect(ca.ca).toBe(true); expect(cert.ca).toBe(false);
  expect(cert.verify(ca.publicKey)).toBe(true); expect(cert.publicKey.asymmetricKeyDetails?.modulusLength).toBe(2048);
  expect(Date.parse(cert.validTo) - Date.now()).toBeLessThan(366 * 86400_000);
  const server = createServer({ cert: c.cert, key: c.key }, (_req, res) => res.end('Yerel TLS'));
  await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok));
  const port = (server.address() as { port: number }).port;
  const oku = (caPem?: string) => new Promise<string>((ok, hata) => {
    const req = request(`https://127.0.0.1:${port}`, { ca: caPem }, res => { let body = ''; res.on('data', s => body += s); res.on('end', () => ok(body)); }); req.on('error', hata); req.end();
  });
  try {
    await expect(oku(ca.toString())).resolves.toBe('Yerel TLS');
    await expect(oku()).rejects.toThrow();
  } finally { await new Promise<void>((ok, hata) => server.close(e => e ? hata(e) : ok())); }
});
