import { expect, it } from 'vitest';
import JsBarcode from 'jsbarcode';
import { BarcodeFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatReader, RGBLuminanceSource } from '@zxing/library';

it('etiketin JsBarcode Code 128 çıktısını telefonda kullanılan çözücü aynı metne açar', () => {
  const etiket = {} as { encodings: { data: string }[] };
  const kod = 'KY-000123'; JsBarcode(etiket, kod, { format: 'CODE128', displayValue: false });
  const cubuklar = etiket.encodings.map(e => e.data).join('');
  const width = cubuklar.length * 2 + 40, height = 60;
  const pixels = new Int32Array(width * height).fill(0xffffff);
  for (let x = 0; x < cubuklar.length; x++) if (cubuklar[x] === '1') for (let y = 10; y < 50; y++) {
    pixels[y * width + 20 + x * 2] = 0; pixels[y * width + 21 + x * 2] = 0;
  }
  const reader = new MultiFormatReader();
  const result = reader.decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, width, height))), new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128]]]));
  expect(result.getText()).toBe(kod); expect(result.getBarcodeFormat()).toBe(BarcodeFormat.CODE_128);
});
