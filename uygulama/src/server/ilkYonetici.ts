// Yeni kurulumda ilk yöneticiyi yalnız bu bilgisayardan, komut satırıyla oluşturur.
// Kullanıcı varsa hiçbir şeyi değiştirmez. Web üzerinden açık kurulum kapalıdır.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Kimlik } from './kimlik';
import { Magaza } from './magaza';

const [giris, parola] = process.argv.slice(2);
if (!giris || !parola) {
  console.error('Kullanım: npm run ilk-yonetici -- <giriş adı> <en az 12 karakter parola>');
  process.exit(1);
}
const kok = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const veri = resolve(kok, process.env.KUYUMCU_VERI ?? 'veri');
mkdirSync(veri, { recursive: true });
const m = new Magaza(resolve(veri, 'kuyumcu.db'));
try {
  new Kimlik(m.db).ekle({ ad: 'Yönetici', giris, parola, rol: 'yonetici' }, null, true);
  console.log(`Yönetici oluşturuldu: ${giris}`);
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
} finally { m.kapat(); }
