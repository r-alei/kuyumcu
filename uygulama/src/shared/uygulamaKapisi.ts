import type { LisansDurumuOzeti } from './lisans';
import { hata } from './sayi';

export const UYGULAMA_SURUMU = '0.2.1';
export const MIN_UYUMLU_SURUM = '0.1.0';
export const BASLIK_UYGULAMA_ANAHTARI = 'x-kuyumcu-uygulama-anahtari';
export const BASLIK_ISTEMCI_SURUMU = 'x-kuyumcu-istemci-surumu';
export const BASLIK_ISTEMCI_TURU = 'x-kuyumcu-istemci-turu';

export type IstemciTuru = 'masaustu' | 'mobil' | 'web';

export interface UygulamaBilgisi {
  surum: string;
  minUyumluSurum: string;
  semaSurumu: number;
  sadeceApi: boolean;
  anahtarKorumali: boolean;
  lisans: LisansDurumuOzeti;
}

export function surumParcala(surum: string): [number, number, number] {
  if (typeof surum !== 'string') {
    return hata('Geçersiz sürüm biçimi.');
  }
  const temiz = surum.trim();
  const eslesme = /^(\d+)\.(\d+)\.(\d+)$/.exec(temiz);
  if (!eslesme) {
    return hata('Geçersiz sürüm biçimi.');
  }
  const ana = Number(eslesme[1]);
  const ara = Number(eslesme[2]);
  const yama = Number(eslesme[3]);
  if (
    !Number.isSafeInteger(ana) ||
    !Number.isSafeInteger(ara) ||
    !Number.isSafeInteger(yama) ||
    ana < 0 ||
    ara < 0 ||
    yama < 0
  ) {
    return hata('Geçersiz sürüm biçimi.');
  }
  return [ana, ara, yama];
}

export function surumKarsilastir(a: string, b: string): number {
  const [aMaj, aMin, aPat] = surumParcala(a);
  const [bMaj, bMin, bPat] = surumParcala(b);
  if (aMaj !== bMaj) return aMaj > bMaj ? 1 : -1;
  if (aMin !== bMin) return aMin > bMin ? 1 : -1;
  if (aPat !== bPat) return aPat > bPat ? 1 : -1;
  return 0;
}

export function surumUyumluMu(istemciSurumu: string, minSurum = MIN_UYUMLU_SURUM): boolean {
  try {
    return surumKarsilastir(istemciSurumu, minSurum) >= 0;
  } catch {
    return false;
  }
}

export function uygulamaAnahtariDogrula(
  gelen: string | undefined,
  beklenen: string | undefined,
): boolean {
  if (beklenen === undefined || beklenen.trim() === '') {
    return true;
  }
  const beklenenTemiz = beklenen.trim();
  if (beklenenTemiz.length < 16) {
    return false;
  }
  if (typeof gelen !== 'string') {
    return false;
  }
  const gelenTemiz = gelen.trim();
  if (gelenTemiz.length < 16) {
    return false;
  }
  const kodlayici = new TextEncoder();
  const a = kodlayici.encode(gelenTemiz);
  const b = kodlayici.encode(beklenenTemiz);
  if (a.length !== b.length) {
    return false;
  }
  let fark = 0;
  for (let i = 0; i < a.length; i += 1) {
    fark |= a[i] ^ b[i];
  }
  return fark === 0;
}
