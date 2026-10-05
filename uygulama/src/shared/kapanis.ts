import type { Bakiyeler, BirimKod } from './tipler';
// Kapanışta para ve fiziksel stok aynı ölçüye dönüştürülmez.
export interface SayimKalemi { hesap:string;birim:BirimKod;miktar:string }
export interface KapanisGirdisi { baslangic:string;bitis:string;sayim:SayimKalemi[];aciklama:string;farkAciklama:string }
export interface TarihliDefter {
  tarih:string;hesapBakiyeleri:Bakiyeler;stokMiktarlari:{urunId:string;ad:string;barkod:string;miktar:string}[];
  fisAdedi:number;sonFisNo:number;metaveriZamani:string;
}
export interface Kapanis {
  id:string;baslangic:string;bitis:string;kapali:boolean;zaman:string;kullaniciAd:string;aciklama:string;
  snapshot:{defter:TarihliDefter;acilisHesapBakiyeleri:Bakiyeler;donemHareketleri:Bakiyeler;mutabakat:(SayimKalemi&{beklenen:string;fark:string;hesapAd?:string})[];farkAciklama:string;maliyet:unknown;gunSonu:unknown};
  olaylar:{kapali:boolean;aciklama:string;zaman:string;kullaniciAd:string}[];
}
