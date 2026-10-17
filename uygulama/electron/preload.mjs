import { contextBridge, ipcRenderer } from 'electron';

// Masaüstü arayüzüne yalnız güvenli, dondurulmuş IPC köprüsü açılır.
// Doğrudan Node.js, dosya sistemi veya ham ipcRenderer erişimi kapalıdır.
const masaustuKoprusu = Object.freeze({
  masaustuMu: true,
  platform: process.platform,
  oturumBilgisiAl: () => ipcRenderer.invoke('kuyumcu:oturum-bilgisi'),
  guncellemeDurumuAl: () => ipcRenderer.invoke('kuyumcu:guncelleme-durumu'),
});

contextBridge.exposeInMainWorld('kuyumcuMasaustu', masaustuKoprusu);
