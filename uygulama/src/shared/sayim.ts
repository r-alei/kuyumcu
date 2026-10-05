// Stok sayımı: oturum, okutulan/sayılan kalemler ve beklenenle karşılaştırma.
// Sayım açıkken stok değişmez; farklar yalnız onayda ve istenirse stok düzeltme fişiyle işlenir.

export type SayimDurum = 'acik' | 'onaylandi' | 'iptal';

export interface SayimKalemi {
  urunId: string;
  ad: string;
  barkod: string;
  tur: 'tekil' | 'gram' | 'adet';
  miktar: string;
  zaman: string;
  kullaniciAd: string;
}

export interface TekilSatir { urunId: string; ad: string; barkod: string; zaman?: string; not?: string }
export interface PartiSatir { urunId: string; ad: string; barkod: string; tur: 'gram' | 'adet'; sayilan: string; beklenen: string; fark: string; zaman: string }

export interface SayimKarsilastirma {
  zaman: string;
  tekil: { eslesen: TekilSatir[]; eksik: TekilSatir[]; fazla: TekilSatir[]; sonradanGirdi: TekilSatir[] };
  partiler: PartiSatir[];
  sayilmayanPartiler: { urunId: string; ad: string; barkod: string; tur: 'gram' | 'adet'; miktar: string }[];
  farkVar: boolean;
}

export interface SayimSonucu {
  karsilastirma: SayimKarsilastirma;
  duzeltildi: boolean;
  duzeltmeFisleri: { fisId: string; no: number; urunId: string; ad: string; miktar: string }[];
  farkAciklama: string;
  aciklama: string;
}

export interface Sayim {
  id: string;
  ad: string;
  aciklama: string;
  durum: SayimDurum;
  acilis: string;
  acanAd: string;
  bitis: string | null;
  bitirenAd: string | null;
  kalemSayisi: number;
  kalemler?: SayimKalemi[];
  /** Açık sayımda canlı hesaplanır; kapanmış sayımda onay anındaki değişmez kopyadır. */
  karsilastirma?: SayimKarsilastirma;
  sonuc?: SayimSonucu | null;
}

export interface SayimOnayGirdisi { aciklama: string; farkAciklama: string; duzelt: boolean }
