// Sunucuyu başlatır: veritabanını açar, kur zamanlayıcısını kurar, API'yi dinler.
import { mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { uygulamaKur } from './app';
import { kurZamanlayici, sarrafiyeCanliDurdur, kurAyariDegisti } from './kurKaynagi';
import { Magaza } from './magaza';
import { Yedekler } from './yedek';
import { agAyarlariniOku, telefonSunucusunuOku } from './agGuvenligi';
import { BulutVeritabani } from './bulutVeritabani';

const kok = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
// Yapılandırmayı canlı DB'yi açmadan önce doğrula.
const ag=agAyarlariniOku();
// etkin:false, cihazlara kök sertifika yükleten denemeyi kapatır; mağaza HTTP'si sürer.
let telefonSunucusu: ReturnType<typeof telefonSunucusunuOku>;
try { telefonSunucusu=telefonSunucusunuOku(resolve(kok,'.yerel-https')); }
catch(e) { console.warn('Telefon bağlantısı açılamadı:',(e as Error).message); }
const veriDizini = resolve(kok, process.env.KUYUMCU_VERI ?? 'veri');
mkdirSync(veriDizini, { recursive: true });

const magaza = new Magaza(resolve(veriDizini, 'kuyumcu.db'));
const bulut = new BulutVeritabani(magaza);
const yedekler = new Yedekler(magaza,{disDizin:process.env.KUYUMCU_YEDEK_HEDEF??join(homedir(),'Kuyumcu Yedekleri')});
const yedekDurdur = yedekler.zamanlayici();
const app = uygulamaKur(magaza, { webDizini: resolve(kok, 'dist'), gunluk: true, yedekler, kimlik: true, https:ag.https, telefonAdresi:process.env.KUYUMCU_TELEFON_ADRESI, telefonSunucusu, kurAyariDegisti: () => kurAyariDegisti(magaza), bulut, bulutSunucu: ag.bulutSunucu, sadeceApi: ag.sadeceApi, uygulamaAnahtari: ag.uygulamaAnahtari });
const durdur = kurZamanlayici(magaza);

// Varsayılan olarak yalnız bu bilgisayardan erişilir.
// LAN için KUYUMCU_AG=1 yanında TLS sertifikası ve anahtarı gerekir.
const {host,port}=ag;

(async () => {
  try {
    const s = await bulut.baslangictaSenkronizeEt();
    if (s.yuklendi) {
      console.log(`Bulut veritabanından ${s.satirSayisi} kayıt yüklendi.`);
      kurAyariDegisti(magaza);
    }
  } catch (e) {
    console.warn('Başlangıç bulut senkronizasyonu atlandı:', (e as Error).message);
  }
  await app.listen({ host, port });
  console.log(`\nKuyumcu sunucusu hazır → ${ag.https?'https':'http'}://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
  console.log(`Veritabanı: ${resolve(veriDizini, 'kuyumcu.db')}\n`);
})();

const kapat = async () => {
  durdur();
  sarrafiyeCanliDurdur();
  yedekDurdur();
  await app.close();
  magaza.kapat();
  process.exit(0);
};
process.on('SIGINT', kapat);
process.on('SIGTERM', kapat);
