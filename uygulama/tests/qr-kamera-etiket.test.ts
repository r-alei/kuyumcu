// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { BarcodeFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatReader, RGBLuminanceSource } from '@zxing/library';
import { OKUYUCU_BICIMLERI } from '../src/web/telefonKamera';
import { qrEtiketOlculeri } from '../src/shared/etiket';
import { Etiketler } from '../src/web/Etiket';
import { KameraOkuyucuModal } from '../src/web/KameraOkuyucuModal';
import type { UrunDurumlu } from '../src/shared/tipler';

const kameraAc = vi.hoisted(() => vi.fn());
vi.mock('../src/web/telefonKamera', async importOriginal => {
  const gercek = await importOriginal<typeof import('../src/web/telefonKamera')>();
  return { ...gercek, kamerayiAc: kameraAc };
});

it('ZXing okuyucu OKUYUCU_BICIMLERI ile hem QR kodu hem Code 128 barkodu fiziksel okuyucu olmadan çözer', () => {
  expect(OKUYUCU_BICIMLERI).toEqual([BarcodeFormat.CODE_128, BarcodeFormat.QR_CODE]);
  const reader = new MultiFormatReader();
  const ipuclari = new Map([[DecodeHintType.POSSIBLE_FORMATS, [...OKUYUCU_BICIMLERI]]]);
  reader.setHints(ipuclari);

  // 1) QRCode ile üretilen matrisi ZXing ile çöz
  const qr = QRCode.create('KY000042', { errorCorrectionLevel: 'M' });
  const bosluk = 4;
  const olcek = 4;
  const qrBoyut = (qr.modules.size + bosluk * 2) * olcek;
  const qrPiksel = new Uint8ClampedArray(qrBoyut * qrBoyut).fill(255);
  for (let r = 0; r < qr.modules.size; r++) {
    for (let c = 0; c < qr.modules.size; c++) {
      if (qr.modules.get(r, c)) {
        for (let dy = 0; dy < olcek; dy++) {
          for (let dx = 0; dx < olcek; dx++) {
            const y = (r + bosluk) * olcek + dy;
            const x = (c + bosluk) * olcek + dx;
            qrPiksel[y * qrBoyut + x] = 0;
          }
        }
      }
    }
  }
  const qrSonuc = reader.decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(qrPiksel, qrBoyut, qrBoyut))), ipuclari);
  expect(qrSonuc.getText()).toBe('KY000042');
  expect(qrSonuc.getBarcodeFormat()).toBe(BarcodeFormat.QR_CODE);

  // 2) JsBarcode ile üretilen Code 128 dizisini ZXing ile çöz
  // JsBarcode nesne hedefe encodings dizisi doldurur
  const hedef: { encodings?: { data: string }[] } = {};
  const jsBarcodeHedef = hedef as unknown as SVGElement;
  JsBarcode(jsBarcodeHedef, 'KY000042', { format: 'CODE128', displayValue: false });
  const bitler = hedef.encodings!.map(e => e.data).join('');
  const c128Olcek = 3;
  const c128Bosluk = 12;
  const c128Genislik = (bitler.length + c128Bosluk * 2) * c128Olcek;
  const c128Yukseklik = 48;
  const c128Piksel = new Uint8ClampedArray(c128Genislik * c128Yukseklik).fill(255);
  for (let i = 0; i < bitler.length; i++) {
    if (bitler[i] === '1') {
      for (let y = 4; y < c128Yukseklik - 4; y++) {
        for (let dx = 0; dx < c128Olcek; dx++) {
          c128Piksel[y * c128Genislik + (i + c128Bosluk) * c128Olcek + dx] = 0;
        }
      }
    }
  }
  const c128Sonuc = reader.decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(c128Piksel, c128Genislik, c128Yukseklik))), ipuclari);
  expect(c128Sonuc.getText()).toBe('KY000042');
  expect(c128Sonuc.getBarcodeFormat()).toBe(BarcodeFormat.CODE_128);
});

it('qrEtiketOlculeri kare QR ölçüsünü doğrular ve Etiketler QR SVG üretir', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const olcu = qrEtiketOlculeri('KY000001', 40, 12, 203);
  expect(olcu.kenarMm).toBeCloseTo(8.5);
  expect(() => qrEtiketOlculeri('KY000001', 12, 12, 203)).toThrow(/QR kod/);
  expect(() => qrEtiketOlculeri('KY000001', 40, 8, 203)).toThrow(/10 mm/);
  expect(() => qrEtiketOlculeri('KY000001', 40, 12, 150)).toThrow(/dpi/);
  expect(() => qrEtiketOlculeri('GEÇERSİZ BOŞLUK', 40, 12, 203)).toThrow(/barkod/);

  const urun: UrunDurumlu = {
    id: 'u1',
    tur: 'tekil',
    barkod: 'KY000001',
    ad: 'Burgu bilezik',
    grupId: 'bilezik',
    ayar: '22',
    milyem: 916,
    gram: '10.5',
    yontem: 'milyem',
    deger: '950',
    birim: null,
    olusturma: '2026-10-16T10:00:00.000Z',
    miktar: '1',
  };
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => {
      root.render(createElement(Etiketler, { urunler: [urun], genislikMm: 40, yukseklikMm: 12, dukkan: 'Test Kuyumcu', kodTuru: 'qr' }));
    });
    await vi.waitFor(() => {
      expect(host.querySelector('.etiket-barkod.etiket-qr svg')).not.toBeNull();
    });
    expect(host.querySelector('.etiket-kod')?.textContent).toBe('KY000001');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it('KameraOkuyucuModal okunan barkodu büyük harfe çevirip iletir ve kamerayı kapatır', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn() } });
  const stop = vi.fn();
  kameraAc.mockImplementation(async (_video: HTMLVideoElement, cb: (kod: string) => void) => {
    queueMicrotask(() => cb(' ky000099 '));
    return { stop };
  });
  const okundu = vi.fn();
  const kapat = vi.fn();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => {
      root.render(createElement(KameraOkuyucuModal, { acik: true, baslik: 'Test Kamera', onKapat: kapat, onOkundu: okundu }));
    });
    await vi.waitFor(() => {
      expect(okundu).toHaveBeenCalledWith('KY000099');
    });
    expect(kapat).toHaveBeenCalledOnce();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
