import { contextBridge, ipcRenderer } from 'electron';

// Masaüstü arayüzüne yalnız güvenli, dondurulmuş IPC köprüsü açılır.
// Doğrudan Node.js, dosya sistemi veya ham ipcRenderer erişimi kapalıdır.
const masaustuKoprusu = Object.freeze({
  masaustuMu: true,
  platform: process.platform,
  oturumBilgisiAl: () => ipcRenderer.invoke('kuyumcu:oturum-bilgisi'),
  guncellemeDurumuAl: () => ipcRenderer.invoke('kuyumcu:guncelleme-durumu'),
  guncellemeDenetle: () => ipcRenderer.invoke('kuyumcu:guncelleme-denetle'),
  guncellemeIndir: () => ipcRenderer.invoke('kuyumcu:guncelleme-indir'),
  guncellemeUygula: () => ipcRenderer.invoke('kuyumcu:guncelleme-uygula'),
  guncellemeDinle: geriCagir => {
    if (typeof geriCagir !== 'function') return () => {};
    const dinleyici = (_olay, durum) => geriCagir(durum);
    ipcRenderer.on('kuyumcu:guncelleme-olayi', dinleyici);
    return () => ipcRenderer.removeListener('kuyumcu:guncelleme-olayi', dinleyici);
  },
});
contextBridge.exposeInMainWorld('kuyumcuMasaustu', masaustuKoprusu);
