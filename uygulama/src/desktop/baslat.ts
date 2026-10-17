import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { kurAyariDegisti, kurZamanlayici, sarrafiyeCanliDurdur } from '../server/kurKaynagi';
import { BulutVeritabani } from '../server/bulutVeritabani';
import { MasaustuMotoru } from './masaustuMotoru';

const kok = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function windowsAppPenceresiAc(hedefUrl: string): void {
  const olasiYollar = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];

  const bulunanTarayici = olasiYollar.find(yol => existsSync(yol));
  if (bulunanTarayici) {
    const p = spawn(
      bulunanTarayici,
      [
        `--app=${hedefUrl}`,
        '--window-size=1440,920',
        '--disable-extensions',
        '--no-first-run',
      ],
      { detached: true, stdio: 'ignore' },
    );
    p.unref();
    return;
  }

  const p = spawn('cmd.exe', ['/c', 'start', '', hedefUrl], {
    detached: true,
    stdio: 'ignore',
  });
  p.unref();
}

async function mevcutYerelSunucuAktifMi(adres: string): Promise<boolean> {
  try {
    const yanit = await fetch(`${adres}/api/oturum`, {
      signal: AbortSignal.timeout(1500),
    });
    return yanit.ok;
  } catch {
    return false;
  }
}

async function calistir() {
  const varsayilanAdres = 'http://127.0.0.1:8787';
  const baslangicRotasi = process.argv[2] ?? '#/ayarlar';

  if (await mevcutYerelSunucuAktifMi(varsayilanAdres)) {
    const hedef = `${varsayilanAdres}/${baslangicRotasi}`;
    console.log(`Mevcut yerel Kuyumcu motoru bulundu -> ${hedef}`);
    windowsAppPenceresiAc(hedef);
    return;
  }

  const motor = new MasaustuMotoru();
  const veriDizini = resolve(kok, process.env.KUYUMCU_VERI ?? 'veri');
  const yedekDizini =
    process.env.KUYUMCU_YEDEK_HEDEF ?? join(homedir(), 'Kuyumcu Yedekleri');
  const webDizini = resolve(kok, 'dist');

  const oturum = await motor.baslat({
    veriDizini,
    yedekDizini,
    webDizini,
  });

  const bulut = new BulutVeritabani(oturum.magaza);
  const kurDurdur = kurZamanlayici(oturum.magaza);

  try {
    const s = await bulut.baslangictaSenkronizeEt();
    if (s.yuklendi) {
      kurAyariDegisti(oturum.magaza);
    }
  } catch {
    // Çevrimdışı başlangıçta yerel veritabanı kullanılır.
  }

  const hedef = `${oturum.adres}/${baslangicRotasi}`;
  console.log(`\nKuyumcu Masaüstü Uygulaması başlatıldı -> ${hedef}`);
  windowsAppPenceresiAc(hedef);

  const kapat = async () => {
    kurDurdur();
    sarrafiyeCanliDurdur();
    await motor.kapat();
    process.exit(0);
  };
  process.on('SIGINT', kapat);
  process.on('SIGTERM', kapat);
}

void calistir();
