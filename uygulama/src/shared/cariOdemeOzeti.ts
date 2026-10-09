import type { BirimKod, ParaBirimi } from './tipler';

/** Aktif özgün fişlerin ödeme bilgisi; güncel borç bakiyesi veya net nakit raporu değildir. */
export interface CariOdemeOzeti {
  cariId: string;
  satisAdedi: number;
  /** Satış anında alınan karşılık: para, kart ve altın/hurda TL karşılıkları dahil. */
  satisAnindaAlinanTL: string;
  /** Yeni ödeme sayılmayan, ürün değişiminde kullanılan özgün iade bedeli. */
  degisimIadeKarsiligiTL: string;
  paraUstuTL: string;
  sonrakiParaHareketleri: { birim: ParaBirimi; tahsilat: string; odeme: string }[];
  /** Fiziksel HAS/ziynet teslimi; hurda, fişteki özgün HAS karşılığıyla yer alır. */
  sonrakiAltinTeslimleri: { birim: BirimKod; alinan: string; verilen: string }[];
}
