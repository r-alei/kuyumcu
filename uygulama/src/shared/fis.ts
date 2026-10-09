// Fiş oluşturma kuralları. Saf fonksiyonlar: girdiyi doğrular, defter ve stok hareketlerini üretir.
// Veritabanına yazma işini sunucu yapar; burada hesap mantığı test edilebilir şekilde durur.
import { alisTl, ayarBul, birimYuvarla, hurdaDegeri, kurAl, tlBirime, urunFiyati } from './fiyat';
import { D, Decimal, SIFIR, hata, has, pozitif, sayi, tl, topla, hassasiyetKontrol } from './sayi';
import type { Ayarlar, BirimKod, Hareket, Kurlar, StokHareketi, UrunDurumlu } from './tipler';
import { BIRIMLER, HESAP_BANKA, HESAP_KASA, birimMi, cariHesap, paraMi, ziynetMi } from './tipler';

/** Stok partileri için anahtarlar: sunucu bunları gerçek ürün kaydına çevirir (yoksa oluşturur). */
export const lotHurda = (ayar: string, milyem: Decimal) => `LOT:HURDA:${ayar}:${milyem.toString()}`;
export const LOT_HAS = 'LOT:HAS';
export const lotZiynet = (birim: string) => `LOT:ZIYNET:${birim}`;

export interface FisTaslagi {
  hareketler: Hareket[];
  stokHareketleri: StokHareketi[];
  ozet: Record<string, unknown>;
}

const satir = (hesap: string, birim: BirimKod, miktar: Decimal, aciklama: string, tlKarsiligi?: Decimal): Hareket => ({
  hesap,
  birim,
  miktar: birimYuvarla(birim, miktar).toString(),
  tlKarsiligi: tlKarsiligi ? tl(tlKarsiligi).toFixed(2) : null,
  aciklama,
});

const stok = (urunId: string, miktar: Decimal, aciklama: string): StokHareketi => ({ urunId, miktar: miktar.toString(), aciklama });

/** Altın birimi (has veya ziynet) için stok partisi anahtarı. */
function altinLot(birim: BirimKod): string {
  if (birim === 'HAS') return LOT_HAS;
  if (ziynetMi(birim)) return lotZiynet(birim);
  return hata(`${birim} bir altın birimi değil.`);
}

function tamsayiKontrol(birim: BirimKod, d: Decimal, alan: string) {
  if (BIRIMLER[birim].ondalik === 0 && !d.isInteger()) hata(`${alan}: ${BIRIMLER[birim].ad} tam sayı olmalı.`);
  hassasiyetKontrol(d, BIRIMLER[birim].ondalik, alan);
}

// ---------------------------------------------------------------------------
// Satış (tezgâh)
// ---------------------------------------------------------------------------

export interface SatisMusterisi {
  ad: string;
  telefon?: string;
}

export interface SatisGirdisi {
  paraUstuHesapId?:string;
  cariId: string | null;
  /** Borç oluşturmadan, işlem fişinde saklanacak müşteri bilgisi. */
  musteri?: SatisMusterisi;
  /** Pozitif kalan için satışla birlikte açılacak müşteri hesabı. */
  hizliCari?: SatisMusterisi;
  kalemler: { urunId: string; miktar?: string; beklenenTutar?: string }[];
  hurdalar: { ayar: string; gram: string; milyem?: string; aciklama?: string; beklenenTutar?: string }[];
  odemeler: { posTerminalId?:string; taksit?:number; hesapId?: string; yontem: 'nakit' | 'banka' | 'pos'; birim: BirimKod; miktar: string; beklenenTutar?: string }[];
  /** Ödenmeyen kısım cariye hangi birimde yazılsın? */
  kalanBirimi: 'TRY' | 'HAS';
  /** Kullanıcının kalan borcu has'a çevirirken gördüğü satış kuru. */
  beklenenHasSatis?: string;
  aciklama?: string;
}

export function satisTaslagi(
  g: SatisGirdisi,
  urunler: Map<string, UrunDurumlu>,
  ayarlar: Ayarlar,
  kurlar: Kurlar,
  simdi = new Date(),
): FisTaslagi {
  const max = ayarlar.kurMaxDakika;
  const kalemler = g.kalemler ?? [];
  const hurdalar = g.hurdalar ?? [];
  const odemeler = g.odemeler ?? [];
  if (!kalemler.length) hata('Sepette ürün yok.');
  if (new Set(kalemler.map((k) => k.urunId)).size !== kalemler.length) hata('Aynı ürün sepette birden fazla satırda olamaz.');
  if (!['TRY', 'HAS'].includes(g.kalanBirimi)) hata('Kalan birimi geçersiz.');

  function tutariKontrolEt(beklenen: string | undefined, tutar: Decimal, alan: string, zorunlu: boolean) {
    if (beklenen === undefined) {
      if (zorunlu) hata(`${alan}: ekranda kabul edilen TL tutarı gerekli. Güncel tutarı kontrol edip tekrar onaylayın.`);
      return;
    }
    const deger = sayi(beklenen, `${alan} beklenen tutarı`);
    hassasiyetKontrol(deger, 2, `${alan} beklenen tutarı`);
    if (!deger.eq(tutar)) hata(`${alan} tutarı değişti (${deger.toFixed(2)} → ${tutar.toFixed(2)} TL). Güncel tutarı kontrol edip tekrar onaylayın.`);
  }

  const hareketler: Hareket[] = [];
  const stokHareketleri: StokHareketi[] = [];
  const cari = g.cariId ? cariHesap(g.cariId) : null;

  // 1) Ürünler
  const satirlar = kalemler.map((k) => {
    const u = urunler.get(k.urunId);
    if (!u) return hata('Sepetteki bir ürün bulunamadı.');
    const miktar = u.tur === 'tekil' ? D(1) : pozitif(k.miktar ?? '1', `${u.ad} adedi`);
    if (u.tur === 'adet' && !miktar.isInteger()) hata(`${u.ad} adedi tam sayı olmalı.`);
    if (D(u.miktar).lt(miktar)) hata(`${u.ad} stokta yok (stok: ${u.miktar}).`);
    const f = urunFiyati(u, ayarlar, kurlar, simdi);
    if (k.beklenenTutar !== undefined && !D(f.tutar).eq(sayi(k.beklenenTutar, 'Beklenen tutar'))) {
      hata(`${u.ad} fiyatı değişti (${k.beklenenTutar} → ${f.tutar} TL). Ürünü yeniden okutun.`);
    }
    const tutar = tl(D(f.tutar).times(miktar));
    stokHareketleri.push(stok(u.id, miktar.negated(), 'Satış'));
    return { urunId: u.id, barkod: u.barkod, ad: u.ad, miktar: miktar.toString(), birimFiyat: f.tutar, tutar: tutar.toFixed(2), has: f.has, aciklama: f.aciklama };
  });
  const toplam = topla(satirlar.map((s) => D(s.tutar)));
  if (cari) hareketler.push(satir(cari, 'TRY', toplam, 'Satış', toplam));

  // 2) Müşteriden alınan hurda
  const hurdaOzet = hurdalar.map((h) => {
    const a = ayarBul(ayarlar, h.ayar);
    const gram = pozitif(h.gram, 'Hurda gramı');
    hassasiyetKontrol(gram, 3, 'Hurda gramı');
    const milyem = h.milyem !== undefined && h.milyem !== '' ? pozitif(h.milyem, 'Hurda milyemi') : D(a.hurdaMilyem);
    if (milyem.gt(1000)) hata('Hurda milyemi 1000\'i aşamaz.');
    hassasiyetKontrol(milyem, 3, 'Hurda milyemi');
    const d = hurdaDegeri(gram, milyem, kurlar, max, simdi);
    tutariKontrolEt(h.beklenenTutar, d.tutar, 'Hurda', true);
    const ad = `Hurda ${a.ayar} ayar ${gram.toString()} g × ${milyem.toString()}`;
    if (cari) hareketler.push(satir(cari, 'TRY', d.tutar.negated(), ad, d.tutar));
    stokHareketleri.push(stok(lotHurda(a.ayar, milyem), gram, h.aciklama?.trim() || 'Müşteriden hurda'));
    return { ayar: a.ayar, gram: gram.toString(), milyem: milyem.toString(), has: d.has.toFixed(3), tutar: d.tutar.toFixed(2) };
  });

  // 3) Ödemeler
  const odemeOzet = odemeler.map((o) => {
    if (!birimMi(o.birim)) return hata('Ödeme birimi geçersiz.');
    const miktar = pozitif(o.miktar, `${BIRIMLER[o.birim].ad} ödemesi`);
    tamsayiKontrol(o.birim, miktar, 'Ödeme');
    const tutar = alisTl(o.birim, miktar, kurlar, max, simdi);
    tutariKontrolEt(o.beklenenTutar, tutar, BIRIMLER[o.birim].ad + ' ödemesi', o.birim !== 'TRY');
    const ad = `${o.yontem === 'pos' ? 'POS' : o.yontem === 'banka' ? 'Havale' : 'Nakit'} ${miktar.toString()} ${BIRIMLER[o.birim].kisa}`;
    if (o.yontem === 'banka' || o.yontem === 'pos') {
      if(o.yontem==='pos'&&(o.birim!=='TRY'||!o.posTerminalId||o.hesapId!=='POS:'+o.posTerminalId))hata('POS yalnız terminale bağlı TL tahsilatıdır.');
      if (!paraMi(o.birim)) hata('Kart/havale yalnızca para birimiyle yapılır.');
      hareketler.push(satir(o.hesapId||HESAP_BANKA, o.birim, miktar, 'Satış tahsilatı', tutar));
    } else if (o.yontem === 'nakit') {
      if (paraMi(o.birim)) hareketler.push(satir(o.hesapId||HESAP_KASA, o.birim, miktar, 'Satış tahsilatı', tutar));
      else stokHareketleri.push(stok(altinLot(o.birim), miktar, 'Ödeme olarak alındı'));
    } else hata('Ödeme yöntemi geçersiz.');
    if (cari) hareketler.push(satir(cari, 'TRY', tutar.negated(), ad, tutar));
    return { posTerminalId:o.posTerminalId??null,taksit:o.taksit??1,hesapId:o.hesapId??null, yontem: o.yontem, birim: o.birim, miktar: miktar.toString(), tutar: tutar.toFixed(2) };
  });

  const odenen = topla([...hurdaOzet.map((h) => D(h.tutar)), ...odemeOzet.map((o) => D(o.tutar))]);
  const kalan = tl(toplam.minus(odenen));
  let paraUstu = SIFIR;
  let kalanYazilan: { birim: BirimKod; miktar: string } | null = null;

  if (!cari) {
    if (kalan.gt(0)) hata(`${kalan.toFixed(2)} TL ödenmedi. Ödemeyi tamamlayın veya cari (müşteri) seçin.`);
    if (kalan.lt(0)) {
      paraUstu = kalan.negated();
      hareketler.push(satir(g.paraUstuHesapId||HESAP_KASA, 'TRY', kalan, 'Para üstü', paraUstu));
    }
  } else if (!kalan.isZero()) {
    if (g.kalanBirimi === 'HAS') {
      const hk = kurAl(kurlar, 'HAS', max, simdi);
      if (g.beklenenHasSatis === undefined) hata('Kalanı has olarak yazmak için ekranda kabul edilen has satış kuru gerekli.');
      if (!sayi(g.beklenenHasSatis, 'Beklenen has satış kuru').eq(hk.satis)) hata('Kalan borcun has dönüşüm kuru değişti. Güncel kuru kontrol edip tekrar onaylayın.');
      const hasMiktar = tlBirime('HAS', kalan, kurlar, max, simdi);
      if (hasMiktar.isZero()) hata('Kalan fark has hassasiyetiyle sıfıra yuvarlanıyor. Kalanı TL olarak yazın.');
      hareketler.push(satir(cari, 'TRY', kalan.negated(), 'Kalan has\'a çevrildi', kalan));
      hareketler.push(satir(cari, 'HAS', hasMiktar, 'Kalan has olarak yazıldı', kalan));
      kalanYazilan = { birim: 'HAS', miktar: hasMiktar.toString() };
    } else {
      kalanYazilan = { birim: 'TRY', miktar: kalan.toFixed(2) };
    }
  }

  return {
    hareketler,
    stokHareketleri,
    ozet: {
      satirlar,
      hurdalar: hurdaOzet,
      odemeler: odemeOzet,
      toplam: toplam.toFixed(2),
      odenen: odenen.toFixed(2),
      kalan: kalan.toFixed(2),
      paraUstu: paraUstu.toFixed(2),
      kalanYazilan,
    },
  };
}

// ---------------------------------------------------------------------------
// Cari al / ver
// ---------------------------------------------------------------------------

export interface CariGirdisi {
  hesapId?: string;
  tahsisler?: { fisId: string; miktar: string }[];
  cariId: string;
  /** al: cariden bir şey aldık (tahsilat, emanet, mal); ver: cariye verdik (ödeme, iade). */
  yon: 'al' | 'ver';
  tur: 'para' | 'altin' | 'hurda';
  birim?: BirimKod;
  miktar: string;
  yontem?: 'nakit' | 'banka';
  ayar?: string;
  milyem?: string;
  stokUrunId?: string;
  aciklama?: string;
}

export function cariTaslagi(g: CariGirdisi, ayarlar: Ayarlar, simdi = new Date()): FisTaslagi {
  void simdi;
  if (!g.cariId) hata('Cari seçin.');
  if (g.yon !== 'al' && g.yon !== 'ver') hata('Yön "al" veya "ver" olmalı.');
  const cari = cariHesap(g.cariId);
  // al → cari bakiyesi azalır, bizim varlığımız artar. ver → tersi.
  const isaret = g.yon === 'al' ? -1 : 1;
  const etiket = g.yon === 'al' ? 'Alındı' : 'Verildi';
  const not = g.aciklama?.trim() ? ` · ${g.aciklama.trim()}` : '';
  const hareketler: Hareket[] = [];
  const stokHareketleri: StokHareketi[] = [];
  const miktar = pozitif(g.miktar, 'Miktar');

  if (g.tur === 'para') {
    if (!paraMi(g.birim)) return hata('Para birimi seçin (TL, USD, EUR).');
    tamsayiKontrol(g.birim, miktar, 'Miktar');
    const hesap = g.yontem === 'banka' ? HESAP_BANKA : HESAP_KASA;
    hareketler.push(satir(cari, g.birim, miktar.times(isaret), `${etiket}: ${g.yontem === 'banka' ? 'banka' : 'nakit'}${not}`));
    hareketler.push(satir(hesap, g.birim, miktar.times(-isaret), `Cari ${g.yon}${not}`));
    return { hareketler, stokHareketleri, ozet: { yon: g.yon, tur: g.tur, birim: g.birim, miktar: miktar.toString() } };
  }

  if (g.tur === 'altin') {
    if (!g.birim || paraMi(g.birim) || !birimMi(g.birim)) return hata('Altın birimi seçin (has veya ziynet).');
    tamsayiKontrol(g.birim, miktar, 'Miktar');
    hareketler.push(satir(cari, g.birim, miktar.times(isaret), `${etiket}: ${BIRIMLER[g.birim].ad}${not}`));
    stokHareketleri.push(stok(altinLot(g.birim), miktar.times(-isaret), `Cari ${g.yon}${not}`));
    return { hareketler, stokHareketleri, ozet: { yon: g.yon, tur: g.tur, birim: g.birim, miktar: miktar.toString() } };
  }

  if (g.tur === 'hurda') {
    hassasiyetKontrol(miktar, 3, 'Hurda gramı');
    const a = ayarBul(ayarlar, g.ayar ?? null);
    const milyem = g.milyem !== undefined && g.milyem !== '' ? pozitif(g.milyem, 'Milyem') : D(g.yon === 'al' ? a.hurdaMilyem : a.milyem);
    if (milyem.gt(1000)) hata('Milyem 1000\'i aşamaz.');
    hassasiyetKontrol(milyem, 3, 'Milyem');
    const hasMiktar = has(miktar.times(milyem).div(1000));
    hareketler.push(satir(cari, 'HAS', hasMiktar.times(isaret), `${etiket}: hurda ${a.ayar} ayar ${miktar.toString()} g × ${milyem.toString()}${not}`));
    stokHareketleri.push(stok(g.yon === 'ver' && g.stokUrunId ? g.stokUrunId : lotHurda(a.ayar, milyem), miktar.times(-isaret), `Cari ${g.yon}${not}`));
    return { hareketler, stokHareketleri, ozet: { yon: g.yon, tur: g.tur, ayar: a.ayar, gram: miktar.toString(), milyem: milyem.toString(), has: hasMiktar.toFixed(3) } };
  }

  return hata('İşlem türü geçersiz.');
}

// ---------------------------------------------------------------------------
// Kasa hareketi
// ---------------------------------------------------------------------------

export interface CariAcilisGirdisi {
  cariId: string;
  birim: BirimKod;
  yon: 'alacak' | 'borc';
  miktar: string;
  aciklama: string;
}

export function cariAcilisTaslagi(g: CariAcilisGirdisi): FisTaslagi {
  if (!birimMi(g.birim)) hata('Açılış birimi geçersiz.');
  if (!['alacak', 'borc'].includes(g.yon)) hata('Açılış yönü geçersiz.');
  if (!g.aciklama?.trim()) hata('Açılış açıklaması gerekli.');
  const miktar = pozitif(g.miktar, 'Açılış miktarı');
  tamsayiKontrol(g.birim, miktar, 'Açılış');
  return { hareketler: [satir(cariHesap(g.cariId), g.birim, miktar.times(g.yon === 'alacak' ? 1 : -1), `Açılış: ${g.aciklama.trim()}`)], stokHareketleri: [], ozet: { birim: g.birim, yon: g.yon, miktar: miktar.toString() } };
}

export interface KasaGirdisi {
  /** Sayım farkını kaydederken ekranda karşılaştırılan bakiye. */
  beklenenBakiye?: string;
  tur: 'gelir' | 'gider' | 'acilis' | 'duzeltme';
  hesap: string;
  birim: BirimKod;
  /** duzeltme için işaretli (+/−), diğerleri pozitif. */
  miktar: string;
  aciklama: string;
}

export const KASA_TURLERI = { gelir: 'Diğer gelir', gider: 'Gider', acilis: 'Açılış bakiyesi', duzeltme: 'Sayım farkı / düzeltme' } as const;

export function kasaTaslagi(g: KasaGirdisi): FisTaslagi {
  if (!(g.tur in KASA_TURLERI)) hata('Kasa işlem türü geçersiz.');
  if (g.hesap !== HESAP_KASA && g.hesap !== HESAP_BANKA) hata('Hesap KASA veya BANKA olmalı.');
  if (!paraMi(g.birim)) hata('Kasa hareketi para birimiyle yapılır.');
  if (!g.aciklama?.trim()) hata('Açıklama gerekli.');
  let miktar = g.tur === 'duzeltme' ? sayi(g.miktar, 'Miktar') : pozitif(g.miktar, 'Miktar');
  if (miktar.isZero()) hata('Miktar sıfır olamaz.');
  tamsayiKontrol(g.birim, miktar, 'Miktar');
  if (g.tur === 'gider') miktar = miktar.negated();
  return {
    hareketler: [satir(g.hesap, g.birim, miktar, `${KASA_TURLERI[g.tur]}: ${g.aciklama.trim()}`)],
    stokHareketleri: [],
    ozet: { tur: g.tur, hesap: g.hesap, birim: g.birim, miktar: miktar.toString() },
  };
}

// ---------------------------------------------------------------------------
// Stok girişi (tekil ürün) ve stok düzeltme
// ---------------------------------------------------------------------------

export interface BorcGirdisi {
  cariId: string;
  birim: BirimKod;
  miktar: string;
}

/** Yeni tekil ürünün stoka girişi; toptancıdan alındıysa borcu cariye yazar. */
export function stokGirisTaslagi(urunId: string, urunAd: string, borc: BorcGirdisi | null): FisTaslagi {
  const hareketler: Hareket[] = [];
  if (borc) {
    if (!borc.cariId) hata('Toptancı seçin.');
    if (!birimMi(borc.birim)) hata('Borç birimi geçersiz.');
    const m = pozitif(borc.miktar, 'Borç miktarı');
    tamsayiKontrol(borc.birim, m, 'Borç');
    hareketler.push(satir(cariHesap(borc.cariId), borc.birim, m.negated(), `Mal alışı: ${urunAd}`));
  }
  return {
    hareketler,
    stokHareketleri: [stok(urunId, D(1), borc ? 'Toptancıdan alış' : 'Açılış / mevcut stok')],
    ozet: { urunId, urunAd, borc },
  };
}

export function stokDuzeltmeTaslagi(urunId: string, miktarHam: string, aciklama: string): FisTaslagi {
  if (!aciklama?.trim()) hata('Açıklama gerekli.');
  const miktar = sayi(miktarHam, 'Miktar');
  if (miktar.isZero()) hata('Miktar sıfır olamaz.');
  return { hareketler: [], stokHareketleri: [stok(urunId, miktar, aciklama.trim())], ozet: { urunId, miktar: miktar.toString() } };
}

/** İptal: bütün hareketlerin tam tersini üretir. Asıl fiş silinmez. */
export function tersTaslagi(hareketler: Hareket[], stokHareketleri: StokHareketi[], fisNo: number): FisTaslagi {
  return {
    hareketler: hareketler.map((h) => ({ ...h, miktar: D(h.miktar).negated().toString(), aciklama: `İptal: ${h.aciklama}` })),
    stokHareketleri: stokHareketleri.map((s) => ({ ...s, miktar: D(s.miktar).negated().toString(), aciklama: `İptal: ${s.aciklama}` })),
    ozet: { iptalEdilenFisNo: fisNo },
  };
}
