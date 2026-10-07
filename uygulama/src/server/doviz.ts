import type { Magaza } from './magaza';
import { dovizCek as tcmbCek, dovizDurumu as tcmbDurumu } from './tcmb';
import { truncgilCek, truncgilDurumu } from './truncgil';

export function dovizDurumu(m: Magaza) {
  const kaynak = m.ayarlar().kurKaynagi.doviz ?? 'tcmb';
  if (kaynak === 'truncgil') return { ...truncgilDurumu(m), kaynak };
  if (kaynak === 'tcmb') return { ...tcmbDurumu(m), kaynak };
  return { kaynak, sonDeneme: null, sonBasari: null, bultenTarihi: null, hata: null, guncellenen: [] };
}

export async function dovizCek(m: Magaza, devam = () => true) {
  const kaynak = m.ayarlar().kurKaynagi.doviz;
  if (kaynak === 'truncgil') await truncgilCek(m, devam);
  else if (kaynak === 'tcmb') await tcmbCek(m, devam);
  return devam() ? dovizDurumu(m) : null;
}
