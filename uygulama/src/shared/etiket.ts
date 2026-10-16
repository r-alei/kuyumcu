import JsBarcode from 'jsbarcode';
export type EtiketKodTuru = 'code128' | 'qr';


/** İki yanda 10 modül boşluk; 0,25 mm hedefi yazıcıda tam nokta sayısına yuvarlanır.
 * Bu profil fiziksel baskı/okuyucu provasının yerine geçmez. */
export function etiketOlculeri(kod: string, genislikMm: number, yukseklikMm: number, dpi = 203) {
  if (![203,300,600].includes(dpi)) throw new Error('Etiket çözünürlüğü 203, 300 veya 600 dpi olmalı.');
  if (!Number.isFinite(genislikMm)||!Number.isFinite(yukseklikMm)||genislikMm<10||yukseklikMm<10) throw new Error('Bu etiket düzeninde en az 10 mm yükseklik gerekir.');
  const hedef: {encodings?: {data:string}[]} = {};
  JsBarcode(hedef as any,kod,{format:'CODE128',displayValue:false});
  const modul = hedef.encodings!.reduce((s,e)=>s+e.data.length,0);
  const modulNokta = Math.ceil(dpi*0.25/25.4);
  const genislik = (modul+20)*modulNokta*25.4/dpi;
  if (genislik > genislikMm-2) throw new Error(`${kod}: barkod ve boşlukları için en az ${(genislik+2).toFixed(1)} mm etiket genişliği gerekir. Etiketi genişletin.`);
  const yukseklikNokta = Math.floor((yukseklikMm-6.5)*dpi/25.4);
  return {modul,modulNokta,boslukNokta:10*modulNokta,genislikMm:genislik,yukseklikNokta,yukseklikMm:yukseklikNokta*25.4/dpi};
}

export function qrEtiketOlculeri(kod: string, genislikMm: number, yukseklikMm: number, dpi = 203) {
  if (![203, 300, 600].includes(dpi)) throw new Error('Etiket çözünürlüğü 203, 300 veya 600 dpi olmalı.');
  if (!Number.isFinite(genislikMm) || !Number.isFinite(yukseklikMm) || genislikMm < 10 || yukseklikMm < 10) throw new Error('Bu etiket düzeninde en az 10 mm yükseklik gerekir.');
  if (!/^[\x21-\x7e]{1,32}$/.test(kod)) throw new Error('Geçersiz barkod metni.');
  const kenarMm = Math.min(genislikMm * 0.42, yukseklikMm - 3.5);
  if (kenarMm < 6) throw new Error(`${kod}: QR kod için en az 15×10 mm etiket ölçüsü gerekir. Etiketi genişletin.`);
  const kenarNokta = Math.floor(kenarMm * dpi / 25.4);
  return { kenarMm, kenarNokta, genislikMm: kenarMm, yukseklikMm: kenarMm };
}
