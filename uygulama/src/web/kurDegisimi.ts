import { D } from '../shared/sayi';
import type { Kur } from '../shared/tipler';

export interface KurDegisimi {
  yon: 'artis' | 'azalis' | 'sabit';
  fark: string;
  yuzde: string;
}

/** İki kayıtlı satış fiyatını karşılaştırır; tek başına günlük değişim anlamına gelmez. */
export function kurDegisimi(once: Kur | undefined, sonra: Kur | undefined): KurDegisimi | null {
  if (!once || !sonra) return null;
  const fark = D(sonra.satis).minus(once.satis);
  const alisDegisti = !D(once.alis).eq(sonra.alis);
  if (once.zaman === sonra.zaman && fark.isZero() && !alisDegisti) return null;
  return {
    yon: fark.gt(0) ? 'artis' : fark.lt(0) ? 'azalis' : 'sabit',
    fark: fark.toFixed(sonra.kod === 'USD' || sonra.kod === 'EUR' ? 4 : 2),
    yuzde: D(once.satis).gt(0) ? fark.div(once.satis).times(100).toFixed(2) : '0.00',
  };
}
