// Sunucuyu başlatır: veritabanını açar, kur zamanlayıcısını kurar, API'yi dinler.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { uygulamaKur } from './app';
import { kurZamanlayici } from './kurKaynagi';
import { Magaza } from './magaza';
import { Yedekler } from './yedek';

const kok = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const veriDizini = resolve(kok, process.env.KUYUMCU_VERI ?? 'veri');
mkdirSync(veriDizini, { recursive: true });

const magaza = new Magaza(resolve(veriDizini, 'kuyumcu.db'));
const yedekler = new Yedekler(magaza);
const yedekDurdur = yedekler.zamanlayici();
const app = uygulamaKur(magaza, { webDizini: resolve(kok, 'dist'), gunluk: true, yedekler, kimlik: true });
const durdur = kurZamanlayici(magaza);

// Varsayılan olarak yalnız bu bilgisayardan erişilir.
// Dükkândaki diğer cihazlar için KUYUMCU_AG=1 ile başlatın (kullanıcı girişi ve rol kontrolü etkin)..
const host = process.env.KUYUMCU_AG === '1' ? '0.0.0.0' : '127.0.0.1';
const port = Number(process.env.PORT ?? 8787);

app.listen({ host, port }).then(() => {
  console.log(`\nKuyumcu sunucusu hazır → http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
  console.log(`Veritabanı: ${resolve(veriDizini, 'kuyumcu.db')}\n`);
});

const kapat = async () => {
  durdur();
  yedekDurdur();
  await app.close();
  magaza.kapat();
  process.exit(0);
};
process.on('SIGINT', kapat);
process.on('SIGTERM', kapat);
