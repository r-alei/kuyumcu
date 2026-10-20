import { Capacitor, registerPlugin } from '@capacitor/core';
import { mobilEslesmeyiOku, type MobilEslesme } from '../shared/mobilEslesme';

interface YerelOkuyucuPlugin {
  configure(v: { adres: string; parmakIzi: string }): Promise<void>;
  request(v: { yol: '/baglan' | '/durum' | '/oku'; method: 'GET' | 'POST'; body?: string; token?: string }): Promise<{ status: number; body: string }>;
  disconnect(): Promise<void>;
}

export interface MobilGuncellemeIlerleme {
  yuzde: number;
  durum: string;
}

interface MobilGuncellemePlugin {
  guncelleVeYenidenBaslat(v: { sunucuAdresi: string; uygulamaAnahtari?: string }): Promise<{ tamam: boolean; surum: string }>;
  apkIndirVeKur(v: { apkAdresi: string }): Promise<{ tamam: boolean }>;
  addListener(olay: 'ilerleme', dinleyici: (bilgi: MobilGuncellemeIlerleme) => void): Promise<{ remove: () => Promise<void> }>;
}

const YerelOkuyucu = registerPlugin<YerelOkuyucuPlugin>('YerelOkuyucu');
export const MobilGuncelleme = registerPlugin<MobilGuncellemePlugin>('MobilGuncelleme');
export const mobilUygulama = () => Capacitor.isNativePlatform();
let eslesme: MobilEslesme | null = null;
export async function mobilQrBagla(metin: string) {
  const yeni = mobilEslesmeyiOku(metin);
  await YerelOkuyucu.configure({ adres: yeni.adres, parmakIzi: yeni.parmakIzi });
  eslesme = yeni; return yeni;
}
export async function mobilAyril() { eslesme = null; await YerelOkuyucu.disconnect(); }
export async function mobilIstek(yol: string, govde?: unknown, token?: string) {
  if (!eslesme) throw new Error('Önce bilgisayarın eşleştirme QR kodunu okutun.');
  if (!['/baglan', '/durum', '/oku'].includes(yol)) throw new Error('Mobil okuyucu bu işlemi yapamaz.');
  if ((yol === '/durum') !== (govde === undefined)) throw new Error('Okuyucu istek yöntemi geçersiz.');
  return YerelOkuyucu.request({ yol: yol as '/baglan' | '/durum' | '/oku', method: govde === undefined ? 'GET' : 'POST', body: govde === undefined ? undefined : JSON.stringify(govde), token });
}
export async function mobilTara(tur: 'qr' | 'barkod') {
  const { CapacitorBarcodeScanner, CapacitorBarcodeScannerTypeHint } = await import('@capacitor/barcode-scanner');
  const r = await CapacitorBarcodeScanner.scanBarcode({ hint: tur === 'qr' ? CapacitorBarcodeScannerTypeHint.QR_CODE : CapacitorBarcodeScannerTypeHint.CODE_128,
    scanInstructions: tur === 'qr' ? 'Bilgisayardaki eşleştirme QR kodunu okutun' : 'Ürünün barkodunu okutun', scanButton: true, scanText: 'Oku', cameraDirection: 1,
    cancelButtonAccessibilityLabel: 'Taramayı iptal et', torchButtonOnAccessibilityLabel: 'Işığı kapat', torchButtonOffAccessibilityLabel: 'Işığı aç', android: { scanningLibrary: 'zxing' as any } });
  const uygun = tur === 'qr' ? r.format === CapacitorBarcodeScannerTypeHint.QR_CODE : r.format === CapacitorBarcodeScannerTypeHint.CODE_128 || r.format === CapacitorBarcodeScannerTypeHint.QR_CODE;
  if (!uygun) throw new Error('Beklenen barkod türü okunamadı.');
  return r.ScanResult;
}
