import { app, BrowserWindow, ipcMain, session } from 'electron';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MasaustuMotoru } from '../src/desktop/masaustuMotoru.ts';
import { UYGULAMA_SURUMU } from '../src/shared/uygulamaKapisi.ts';

const buDizin = dirname(fileURLToPath(import.meta.url));
const uygulamaKoku = resolve(buDizin, '..');

const motor = new MasaustuMotoru();
let anaPencere = null;
let aktifOturum = null;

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

  ipcMain.handle('kuyumcu:guncelleme-durumu', () => ({
    mevcutSurum: UYGULAMA_SURUMU,
    otomatikYedekAktif: true,
  }));

  anaPencere = pencereOlustur(aktifOturum);
  await anaPencere.loadURL(aktifOturum.adres);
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
