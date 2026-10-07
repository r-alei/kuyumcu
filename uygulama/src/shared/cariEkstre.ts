import type { BirimKod, Cari, FisTur } from './tipler';
export type CariBakiye = Partial<Record<BirimKod, string>>;
export interface CariEkstre {
  cari: Cari;
  bakiye: CariBakiye;
  filtre: { baslangic: string | null; bitis: string | null };
  acilis: CariBakiye;
  donemHareketi: CariBakiye;
  kapanis: CariBakiye;
  ozetKimligi: string;
  hareketler: { fisId: string; fisNo: number; fisTur: FisTur; zaman: string; tarih: string; birim: BirimKod; miktar: string; bakiye: string; aciklama: string; iptal: boolean }[];
}
