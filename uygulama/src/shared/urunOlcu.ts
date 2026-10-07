import { D, hata } from './sayi';
import type { UrunDurumlu } from './tipler';

export interface UrunOlcusu { ayar: string; gram: string; milyem: number }
export interface OlcuDuzeltmeOnayi { aciklama: string; beklenen: UrunOlcusu }
export interface OlcuDuzeltmesi {
  urunId: string; barkod: string; ad: string;
  once: UrunOlcusu; sonra: UrunOlcusu; stokAdet: string; hasFark: string;
}
export const urunOlcusu = (u: Pick<UrunDurumlu, 'ayar' | 'gram' | 'milyem'>): UrunOlcusu => ({ ayar: u.ayar!, gram: u.gram!, milyem: u.milyem! });
export const ayniOlcu = (a: UrunOlcusu, b: UrunOlcusu) => a.ayar === b.ayar && a.milyem === b.milyem && D(a.gram).eq(b.gram);
export function olcuDuzeltmesi(u: UrunDurumlu, sonra: UrunOlcusu, onay?: OlcuDuzeltmeOnayi): OlcuDuzeltmesi {
  const once = urunOlcusu(u);
  if (!onay?.aciklama?.trim() || onay.aciklama.trim().length > 500) hata('Gram/ayar düzeltmesi için gerekçe girin (en fazla 500 karakter).');
  if (!onay?.beklenen || !ayniOlcu(once, onay.beklenen)) hata('Ürün ölçüsü değişmiş. Ürünü yeniden açıp düzeltmeyi kontrol edin.');
  if (!D(u.miktar).eq(1)) hata('Ölçü yalnız stoktaki tekil üründe düzeltilebilir.');
  return { urunId: u.id, barkod: u.barkod, ad: u.ad, once, sonra, stokAdet: u.miktar,
    hasFark: D(sonra.gram).times(sonra.milyem).minus(D(once.gram).times(once.milyem)).div(1000).times(u.miktar).toString() };
}
