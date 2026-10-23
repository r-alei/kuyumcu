import { app, BrowserWindow, ipcMain, session } from 'electron';
import electronUpdater from 'electron-updater';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GuncellemeYoneticisi } from '../src/desktop/guncellemeYoneticisi.ts';
import { MasaustuMotoru } from '../src/desktop/masaustuMotoru.ts';
import { BulutVeritabani } from '../src/server/bulutVeritabani.ts';
import { kurAyariDegisti } from '../src/server/kurKaynagi.ts';
import { UYGULAMA_SURUMU } from '../src/shared/uygulamaKapisi.ts';

const { autoUpdater } = electronUpdater;
const buDizin = dirname(fileURLToPath(import.meta.url));
const uygulamaKoku = resolve(buDizin, '..');

const motor = new MasaustuMotoru();
const guncellemeYoneticisi = new GuncellemeYoneticisi();
let anaPencere = null;
let aktifOturum = null;
let guncellemeDurumu = {
  mevcutSurum: UYGULAMA_SURUMU,
  otomatikYedekAktif: true,
  durum: 'beklemede',
  yeniSurum: null,
  indirilenYuzde: 0,
  sonYedekDosyasi: null,
  hata: null,
};

function guncellemeDurumuYayinla(degisiklik = {}) {
  guncellemeDurumu = { ...guncellemeDurumu, ...degisiklik };
  if (anaPencere && !anaPencere.isDestroyed()) {
    anaPencere.webContents.send('kuyumcu:guncelleme-olayi', guncellemeDurumu);
  }
  return guncellemeDurumu;
}

function otomatikGuncelleyiciKur() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    guncellemeDurumuYayinla({ durum: 'denetleniyor', hata: null });
  });

  autoUpdater.on('update-available', bilgi => {
    guncellemeDurumuYayinla({
      durum: 'yeni-surum-var',
      yeniSurum: typeof bilgi?.version === 'string' ? bilgi.version : null,
      indirilenYuzde: 0,
      hata: null,
    });
  });

  autoUpdater.on('update-not-available', () => {
    guncellemeDurumuYayinla({ durum: 'guncel', yeniSurum: null, hata: null });
  });

  autoUpdater.on('download-progress', ilerleme => {
    const yuzde = Number.isFinite(ilerleme?.percent) ? Math.round(ilerleme.percent) : 0;
    guncellemeDurumuYayinla({ durum: 'indiriliyor', indirilenYuzde: yuzde, hata: null });
  });

  autoUpdater.on('update-downloaded', bilgi => {
    guncellemeDurumuYayinla({
      durum: 'indirildi',
      yeniSurum: typeof bilgi?.version === 'string' ? bilgi.version : guncellemeDurumu.yeniSurum,
      indirilenYuzde: 100,
      hata: null,
    });
  });

  autoUpdater.on('error', hata => {
    guncellemeDurumuYayinla({
      durum: 'hata',
      hata: hata instanceof Error ? hata.message : 'Güncelleme denetimi sırasında hata oluştu.',
    });
  });
}
const tekOrnekKilidi = app.requestSingleInstanceLock();
if (!tekOrnekKilidi) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!anaPencere) return;
    if (anaPencere.isMinimized()) anaPencere.restore();
    anaPencere.focus();
  });
}

function pencereOlustur(oturum) {
  const pencere = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Kuyumcu Yönetim',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(buDizin, 'preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });

  // Dış web sitelerine (google.com, instagram.com vb.) navigasyonu engelle
  pencere.webContents.on('will-navigate', (olay, hedefUrl) => {
    if (!motor.hariciUrlIzniVarMi(hedefUrl, oturum.adres)) {
      olay.preventDefault();
    }
  });

  pencere.webContents.on('will-redirect', (olay, hedefUrl) => {
    if (!motor.hariciUrlIzniVarMi(hedefUrl, oturum.adres)) {
      olay.preventDefault();
    }
  });

  // Yeni pencere / dış bağlantı açılmasını engelle
  pencere.webContents.setWindowOpenHandler(({ url }) => {
    if (!motor.hariciUrlIzniVarMi(url, oturum.adres)) {
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  pencere.on('closed', () => {
    anaPencere = null;
  });

  return pencere;
}

app.whenReady().then(async () => {
  const veriDizini = process.env.KUYUMCU_VERI
    ? resolve(process.env.KUYUMCU_VERI)
    : join(app.getPath('userData'), 'veri');
  const yedekDizini = process.env.KUYUMCU_YEDEK_HEDEF
    ? resolve(process.env.KUYUMCU_YEDEK_HEDEF)
    : join(app.getPath('documents'), 'Kuyumcu Yedekleri');
  const webDizini = resolve(uygulamaKoku, 'dist');

  aktifOturum = await motor.baslat({
    veriDizini,
    yedekDizini,
    webDizini,
  });

  try {
    const bulut = new BulutVeritabani(aktifOturum.magaza);
    const s = await bulut.baslangictaSenkronizeEt();
    if (s.yuklendi) {
      kurAyariDegisti(aktifOturum.magaza);
    }
  } catch {
    // Çevrimdışı başlangıçta yerel veritabanı kullanılır.
  }

  const guvenlikBasliklari = motor.guvenlikBasliklari();
  session.defaultSession.webRequest.onHeadersReceived((detaylar, geriCagir) => {
    geriCagir({
      responseHeaders: {
        ...detaylar.responseHeaders,
        'Content-Security-Policy': [guvenlikBasliklari['Content-Security-Policy']],
        'X-Content-Type-Options': [guvenlikBasliklari['X-Content-Type-Options']],
        'X-Frame-Options': [guvenlikBasliklari['X-Frame-Options']],
        'Referrer-Policy': [guvenlikBasliklari['Referrer-Policy']],
      },
    });
  });

  ipcMain.handle('kuyumcu:oturum-bilgisi', () => ({
    adres: aktifOturum?.adres ?? null,
    port: aktifOturum?.port ?? null,
    surum: UYGULAMA_SURUMU,
  }));

  otomatikGuncelleyiciKur();

  ipcMain.handle('kuyumcu:guncelleme-durumu', () => guncellemeDurumu);

  ipcMain.handle('kuyumcu:guncelleme-denetle', async () => {
    if (!app.isPackaged) {
      return guncellemeDurumuYayinla({ durum: 'guncel', hata: null });
    }
    try {
      await autoUpdater.checkForUpdates();
    } catch (hata) {
      guncellemeDurumuYayinla({
        durum: 'hata',
        hata: hata instanceof Error ? hata.message : 'Güncelleme kontrolü başarısız.',
      });
    }
    return guncellemeDurumu;
  });

  ipcMain.handle('kuyumcu:guncelleme-indir', async () => {
    if (!aktifOturum) {
      return guncellemeDurumuYayinla({ durum: 'hata', hata: 'Mağaza oturumu hazır değil.' });
    }
    try {
      const hedefSurum = guncellemeDurumu.yeniSurum || UYGULAMA_SURUMU;
      const yedek = guncellemeYoneticisi.guncellemeOncesiYedekAl(
        aktifOturum.magaza,
        aktifOturum.yedekler,
        hedefSurum,
      );
      guncellemeDurumuYayinla({
        durum: 'indiriliyor',
        indirilenYuzde: 0,
        sonYedekDosyasi: yedek.yedekDosyasi,
        hata: null,
      });
      if (app.isPackaged) {
        await autoUpdater.downloadUpdate();
      } else {
        guncellemeDurumuYayinla({ durum: 'indirildi', indirilenYuzde: 100 });
      }
    } catch (hata) {
      guncellemeDurumuYayinla({
        durum: 'hata',
        hata: hata instanceof Error ? hata.message : 'Güncelleme indirilemedi.',
      });
    }
    return guncellemeDurumu;
  });

  ipcMain.handle('kuyumcu:guncelleme-uygula', async () => {
    if (aktifOturum && !guncellemeDurumu.sonYedekDosyasi) {
      const hedefSurum = guncellemeDurumu.yeniSurum || UYGULAMA_SURUMU;
      const yedek = guncellemeYoneticisi.guncellemeOncesiYedekAl(
        aktifOturum.magaza,
        aktifOturum.yedekler,
        hedefSurum,
      );
      guncellemeDurumuYayinla({ sonYedekDosyasi: yedek.yedekDosyasi });
    }
    kapatiliyor = true;
    await motor.kapat();
    if (app.isPackaged) {
      autoUpdater.quitAndInstall(false, true);
    } else {
      app.relaunch();
      app.exit(0);
    }
    return { baslatildi: true };
  });

  anaPencere = pencereOlustur(aktifOturum);
  await anaPencere.loadURL(aktifOturum.adres);

  if (app.isPackaged) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 3000);
  }
});

let kapatiliyor = false;
app.on('before-quit', async olay => {
  if (kapatiliyor) return;
  olay.preventDefault();
  kapatiliyor = true;
  try {
    await motor.kapat();
  } finally {
    app.exit(0);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
