import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// Üretim manifestinin statik import kapanışı; dinamik ekranlar sadece açılırken eklenir.
// Bayt hesabı HTTP zamanını, sunucunun gzip ayarını veya cihaz hızını ölçmez.
const dist = new URL('../dist/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('.vite/manifest.json', dist), 'utf8'));
function dosyalar(anahtar, sonuc = new Set()) {
  const kayit = manifest[anahtar];
  if (!kayit) throw new Error(`Manifest kaydı bulunamadı: ${anahtar}`);
  if (sonuc.has(kayit.file)) return sonuc;
  sonuc.add(kayit.file);
  for (const bag of kayit.imports ?? []) dosyalar(bag, sonuc);
  return sonuc;
}
function olc(yollar) {
  let bayt = 0, gzipBayt = 0;
  const js = [...yollar].filter(p => p.endsWith('.js')).sort();
  for (const p of js) { const b = readFileSync(new URL(p, dist)); bayt += b.length; gzipBayt += gzipSync(b, { level: 6 }).length; }
  return { bayt, gzipBayt, dosyalar: js };
}
const giris = Object.keys(manifest).find(k => manifest[k].isEntry);
if (!giris) throw new Error('Üretim giriş kaydı yok. Önce npm run build çalıştırın.');
const ana = dosyalar(giris);
const ekranlar = Object.keys(manifest).filter(k => manifest[k].isDynamicEntry);
if (!ekranlar.includes('sayfalar/Urunler.tsx') || !ekranlar.includes('sayfalar/Tezgah.tsx')) throw new Error('Ürünler/Tezgâh dinamik ekran kayıtları yok.');
// Bu proje girişte sayfa modüllerini statik olarak yüklememeli.
for (const k of ekranlar) if (ana.has(manifest[k].file)) throw new Error(`Ekran giriş paketine karıştı: ${k}`);
const rapor = { gzipSikistirmaSeviyesi: 6, giris: olc(ana), ekranlar: Object.fromEntries(ekranlar.map(k => [k, olc(dosyalar(k, new Set(ana)))])), tumJs: olc(new Set(Object.values(manifest).map(v => v.file))) };
console.log(JSON.stringify(rapor, null, 2));
