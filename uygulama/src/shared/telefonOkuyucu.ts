export type TelefonHedefi = { tur: 'tezgah' } | { tur: 'sayim'; sayimId: string };
export interface TelefonSonucu { tamam: boolean; mesaj: string }
export interface TelefonOlayi { id: string; barkod: string }
export interface TelefonDurumu {
  durum: 'bekliyor' | 'onay' | 'bagli'; hedef: TelefonHedefi;
  esleme: string; hazir: boolean; bitis: number;
  olay?: TelefonOlayi; sonuc?: TelefonSonucu & { id: string };
}

// Code 128 etiketlerinin metni; kontrol karakteri veya tuş dizisi kabul edilmez.
export function telefonBarkodu(kod: string) {
  return /^[\x21-\x7e]{1,32}$/.test(kod);
}
