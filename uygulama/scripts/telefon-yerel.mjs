// Telefon kurulumu: dış servis yok. CA özel anahtarı diske yazılmaz.
import { telefonSertifikasi } from './telefon-sertifika.mjs';
import { networkInterfaces } from 'node:os';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { X509Certificate } from 'node:crypto';
import { createServer } from 'node:http';
import { createServer as netServer } from 'node:net';
import { spawn } from 'node:child_process';

const kok = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const deger = ad => args.includes(ad) ? args[args.indexOf(ad) + 1] : undefined;
const dizin = resolve(deger('--dizin') ?? resolve(kok, '.yerel-https'));
const ayarYolu = resolve(dizin, 'ayarlar.json');
const mod = args[0] ?? 'hazirla';
const yerel = ip => /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(ip) && ip.split('.').length === 4 && ip.split('.').every(v => /^\d+$/.test(v) && Number(v) <= 255);
const adresler = [...new Set(Object.values(networkInterfaces()).flat().filter(x => x && x.family === 'IPv4' && !x.internal && yerel(x.address)).map(x => x.address))];
const mevcut = async () => JSON.parse(await readFile(ayarYolu, 'utf8'));
async function bosPort(port, host) {
  await new Promise((ok, hata) => {
    const s = netServer(); s.once('error', () => hata(new Error(`${port} portu kullanımda. Mevcut mağaza sunucusunu kendi terminalinden Ctrl+C ile kapatıp bu komutu tekrar çalıştırın. Mağaza verisini silmeyin.`)));
    s.listen(port, host, () => s.close(ok));
  });
}
async function hazirla() {
  const ip = deger('--ip') ?? (adresler.length === 1 ? adresler[0] : undefined);
  if (!ip || !yerel(ip) || !adresler.includes(ip)) throw new Error(`Aynı Wi-Fi için bilgisayar IP'sini seçin: ${adresler.join(', ') || 'yerel ağ bulunamadı'}. Komut: npm run telefon:hazirla -- --ip <IP>`);
  try {
    await access(ayarYolu);
    if (!args.includes('--yenile')) {
      const a = await mevcut(); const cert = new X509Certificate(await readFile(resolve(dizin, 'sunucu.pem')));
      if (a.ip !== ip || Date.parse(cert.validTo) < Date.now() + 86400_000) throw new Error('IP veya sertifika değişmiş. --yenile ile yeni sertifika hazırlayın; iPhone güven kurulumu tekrar gerekir.');
      if(a.adres!==`https://${ip}:8788`) { a.adres=`https://${ip}:8788`; await writeFile(ayarYolu,JSON.stringify(a,null,2)); }
      if(args.includes('--mobil')) { a.etkin=true; a.yontem='mobil'; await writeFile(ayarYolu,JSON.stringify(a,null,2)); }
      console.log(`Mevcut sertifika korundu. Telefon adresi: ${a.adres}`); return;
    }
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const cert = await telefonSertifikasi(ip);
  await mkdir(dizin, { recursive: true });
  await writeFile(resolve(dizin, 'sunucu-anahtar.pem'), cert.key, { mode: 0o600 });
  await writeFile(resolve(dizin, 'sunucu.pem'), cert.cert);
  await writeFile(resolve(dizin, 'kuyumcu-yerel-kok.cer'), cert.ca);
  const parmakIzi = cert.fingerprint;
  await writeFile(ayarYolu, JSON.stringify({ ip, adres: `https://${ip}:8788`, parmakIzi, etkin:args.includes('--mobil'), yontem:args.includes('--mobil')?'mobil':'deneme' }, null, 2));
  console.log(`Telefon adresi: https://${ip}:8788\nMobil uygulamada bilgisayarın QR kodunu okutun. Telefona kök sertifika profili yüklenmez.\nSHA-256: ${parmakIzi}`);
}
async function sertifika() {
  const a = await mevcut(); if (!adresler.includes(a.ip)) throw new Error('Bilgisayar IP adresi değişmiş; telefon:hazirla ile kontrol edin.');
  const cer = await readFile(resolve(dizin, 'kuyumcu-yerel-kok.cer'));
  const html = `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Yerel telefon kurulumu</title><body style="font:18px system-ui;max-width:600px;margin:32px auto;padding:20px"><h1>Yerel telefon kurulumu</h1><p>Bu sayfa yalnız mağazanızın Wi-Fi ağında sertifika kurulumu içindir.</p><p><a href="/kuyumcu-yerel-kok.cer">Kuyumcu yerel kök sertifikasını indir</a></p><p>iPhone: Ayarlar → Genel → VPN ve Aygıt Yönetimi bölümünden indirilen profili yükleyin. Sonra Genel → Hakkında → Sertifika Güven Ayarları bölümünden bu köke güveni açın.</p><p>Sertifikanın SHA-256 parmak izi bilgisayardakiyle aynı olmalı:</p><p style="overflow-wrap:anywhere">${a.parmakIzi}</p><p>Kurulum tamamlanınca aşağıdaki okuyucu bağlantısını açın. Bilgisayarda Tezgâh veya Stok sayımı ekranından telefonu bağlayın. Yardımcı kurulum sayfası daha sonra kapatılabilir.</p><p><a href="${a.adres}/#/telefon">Telefon okuyucuyu aç</a></p></body></html>`;
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
    if (req.method !== 'GET') { res.writeHead(405); res.end(); return; }
    if (req.url === '/kuyumcu-yerel-kok.cer') { res.writeHead(200, { 'Content-Type': 'application/x-x509-ca-cert', 'Content-Disposition': 'attachment; filename="kuyumcu-yerel-kok.cer"' }); res.end(cer); }
    else if (req.url === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); }
    else { res.writeHead(404); res.end(); }
  });
  server.listen(8790, a.ip, () => console.log(`iPhone Safari'de açın: http://${a.ip}:8790\nYalnız açık sertifika sunulur; mağaza verisi veya özel anahtar sunulmaz. Bitince Ctrl+C.`));
  server.on('error', e => { console.error(e.message); process.exitCode = 1; });
}
async function baslat() {
  const a = await mevcut(); if (!adresler.includes(a.ip)) throw new Error('Bilgisayar IP adresi değişmiş; telefon:hazirla ile kontrol edin.');
  const cert = new X509Certificate(await readFile(resolve(dizin, 'sunucu.pem')));
  if (!cert.checkIP(a.ip) || Date.parse(cert.validTo) <= Date.now()) throw new Error('Sertifika güncel IP için geçerli değil.');
  await access(resolve(kok, 'dist/index.html')); await bosPort(8787, '0.0.0.0');
  console.log(`Bilgisayar: http://127.0.0.1:8787 · Telefon: ${a.adres}\nMevcut mağaza verisi kullanılır; örnek veri eklenmez.`);
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server/index.ts'], { cwd: kok, stdio: 'inherit', env: { ...process.env, PORT: '8787' } });
  process.on('SIGINT', () => child.kill('SIGINT')); process.on('SIGTERM', () => child.kill('SIGTERM'));
  child.on('exit', code => { process.exitCode = code ?? 1; });
}
try { if (mod === 'hazirla') await hazirla(); else if (mod === 'sertifika') await sertifika(); else if (mod === 'baslat') await baslat(); else throw new Error('Komut geçersiz.'); }
catch (e) { console.error(e.message); process.exitCode = 1; }
