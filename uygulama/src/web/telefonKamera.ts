import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';

export const OKUYUCU_BICIMLERI = [BarcodeFormat.CODE_128, BarcodeFormat.QR_CODE] as const;

/** Paket yerel derlemeye dahildir; görüntü sunucuya gönderilmez. */
export async function kamerayiAc(video: HTMLVideoElement, okundu: (kod: string) => void) {
  const reader = new BrowserMultiFormatReader(new Map([[DecodeHintType.POSSIBLE_FORMATS, [...OKUYUCU_BICIMLERI]]]), { delayBetweenScanAttempts: 200, delayBetweenScanSuccess: 1000 });
  let bulundu = false;
  return reader.decodeFromConstraints({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }, video,
    (result, _error, controls) => { if (!result || bulundu) return; bulundu = true; controls.stop(); okundu(result.getText()); });
}
