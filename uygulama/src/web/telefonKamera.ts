import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';

/** Paket yerel derlemeye dahildir; görüntü sunucuya gönderilmez. */
export async function kamerayiAc(video: HTMLVideoElement, okundu: (kod: string) => void) {
  const reader = new BrowserMultiFormatReader(new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128]]]), { delayBetweenScanAttempts: 200, delayBetweenScanSuccess: 1000 });
  let bulundu = false;
  return reader.decodeFromConstraints({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }, video,
    (result, _error, controls) => { if (!result || bulundu) return; bulundu = true; controls.stop(); okundu(result.getText()); });
}
