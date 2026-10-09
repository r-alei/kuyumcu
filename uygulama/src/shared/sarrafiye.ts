import type { KurKaynagiAyari } from './tipler';

export const SARRAFIYE_URL = 'https://bingol.sarrafiye.net/';
export const SARRAFIYE_AYAR_URL = 'https://ayarlar.bingolder.com/bingol';
export const SARRAFIYE_KAYNAK = 'Bingöl Sarrafiye';

/** Yalnız erişim denemesi. Doğrulanmadan kalıcı otomatik kaynak olarak seçilemez. */
export type SarrafiyeKaynakDenemesi = Omit<KurKaynagiAyari, 'tur'> & { tur: 'sarrafiye' };
