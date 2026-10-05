import type { BirimKod, FisTur } from './tipler';
export interface AcikKalem {
  fisId: string; no: number; tur: FisTur; tarih: string; aciklama: string;
  birim: BirimKod; miktar: string; eslesen: string; kalan: string;
  vade: string | null; gecikmis: boolean;
}
export interface MahsupGirdisi { pozitifFisId: string; negatifFisId: string; birim: BirimKod; miktar: string; aciklama: string }
export interface CariMutabakat {
  kalemler: AcikKalem[];
  tahsisler: (MahsupGirdisi & { id: string; zaman: string; aktif: boolean; iptalNedeni: string | null; pozitifNo: number; negatifNo: number })[];
  vadeler: { fisId: string; birim: BirimKod; tarih: string; aciklama: string; zaman: string }[];
  bakiye: Partial<Record<BirimKod, string>>;
}
