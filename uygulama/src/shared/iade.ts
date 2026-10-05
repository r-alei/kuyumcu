import { D, Decimal, SIFIR, hata } from './sayi';
import type { Tahsis } from '../server/partiMaliyeti';
export interface IadeGirdisi { hesapId?:string; satisFisId: string; kalemler: { urunId: string; miktar: string }[]; hesap: 'KASA' | 'BANKA' | 'CARI'; aciklama: string }

/** İptal edilmiş bir ara iadenin boşluğunu doldurur; kuruş/maliyet aralığını tekrar kullanmaz. */
export function bosIadeAraliklari(toplam: string, miktar: string, kullanilan: { bas: string; miktar: string }[]) {
  let kalan = D(miktar), konum = SIFIR; const sonuc: { bas: string; miktar: string }[] = [];
  const ekle = (son: ReturnType<typeof D>) => {
    const q = Decimal.min(kalan,son.minus(konum));
    if (q.gt(0)) { sonuc.push({bas:konum.toString(),miktar:q.toString()}); kalan=kalan.minus(q); }
  };
  for (const a of [...kullanilan].sort((a,b)=>D(a.bas).comparedTo(b.bas))) {
    const bas=D(a.bas); if(bas.lt(konum)) hata('İade aralıkları çakışıyor.');
    ekle(bas); konum=bas.plus(a.miktar);
  }
  ekle(D(toplam)); if(kalan.gt(0)) hata('İade miktarı kalan satış miktarını aşıyor.');
  return sonuc;
}

/** İade aralığını özgün çıkıştan keser; son iadede kuruş kalıntısı kaybolmaz. */
export function iadeTahsisleri(tahsisler: Tahsis[], once: string, miktar: string): Tahsis[] {
  const bas = D(once), son = bas.plus(miktar); let konum = SIFIR; const sonuc: Tahsis[] = [];
  for (const t of tahsisler) {
    const q = D(t.miktar); const bitis = konum.plus(q);
    const a = Decimal.max(bas, konum), b = Decimal.min(son, bitis);
    if (b.gt(a)) {
      const maliyet = t.maliyetTL === null ? null : D(t.maliyetTL).times(b.minus(konum)).div(q).toDecimalPlaces(2).minus(D(t.maliyetTL).times(a.minus(konum)).div(q).toDecimalPlaces(2));
      sonuc.push({ kaynak: t.kaynak, miktar: b.minus(a).toString(), maliyetTL: maliyet?.toFixed(2) ?? null });
    }
    konum = bitis;
  }
  if (son.gt(konum)) hata('İade maliyet miktarı özgün satışı aşıyor.');
  return sonuc;
}
