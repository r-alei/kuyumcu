// Ortak türler ve sabitler. Hem sunucu hem arayüz kullanır.

export const BIRIM_KODLARI = ['TRY', 'USD', 'EUR', 'HAS', 'CEYREK', 'YARIM', 'TAM', 'ATA', 'GRAMALTIN'] as const;
export type BirimKod = (typeof BIRIM_KODLARI)[number];

export const PARA_BIRIMLERI = ['TRY', 'USD', 'EUR'] as const;
export type ParaBirimi = (typeof PARA_BIRIMLERI)[number];

export const ZIYNET_BIRIMLERI = ['CEYREK', 'YARIM', 'TAM', 'ATA', 'GRAMALTIN'] as const;
export type ZiynetBirimi = (typeof ZIYNET_BIRIMLERI)[number];

/** Kur tablosundaki kalemler: TL hariç bütün birimler. */
export type KurKod = Exclude<BirimKod, 'TRY'>;
export const KUR_KODLARI = BIRIM_KODLARI.filter((b) => b !== 'TRY') as KurKod[];

export interface BirimBilgisi {
  ad: string;
  kisa: string;
  ondalik: number;
  tur: 'para' | 'altin' | 'ziynet';
}

export const BIRIMLER: Record<BirimKod, BirimBilgisi> = {
  TRY: { ad: 'Türk lirası', kisa: 'TL', ondalik: 2, tur: 'para' },
  USD: { ad: 'ABD doları', kisa: 'USD', ondalik: 2, tur: 'para' },
  EUR: { ad: 'Euro', kisa: 'EUR', ondalik: 2, tur: 'para' },
  HAS: { ad: 'Has altın', kisa: 'has gr', ondalik: 3, tur: 'altin' },
  CEYREK: { ad: 'Çeyrek altın', kisa: 'çeyrek', ondalik: 0, tur: 'ziynet' },
  YARIM: { ad: 'Yarım altın', kisa: 'yarım', ondalik: 0, tur: 'ziynet' },
  TAM: { ad: 'Tam altın', kisa: 'tam', ondalik: 0, tur: 'ziynet' },
  ATA: { ad: 'Ata / Cumhuriyet', kisa: 'ata', ondalik: 0, tur: 'ziynet' },
  GRAMALTIN: { ad: 'Gram altın (1 g)', kisa: 'gram altın', ondalik: 0, tur: 'ziynet' },
};

export const birimMi = (x: unknown): x is BirimKod => typeof x === 'string' && (BIRIM_KODLARI as readonly string[]).includes(x);
export const paraMi = (x: unknown): x is ParaBirimi => typeof x === 'string' && (PARA_BIRIMLERI as readonly string[]).includes(x);
export const ziynetMi = (x: unknown): x is ZiynetBirimi => typeof x === 'string' && (ZIYNET_BIRIMLERI as readonly string[]).includes(x);

// ---------------------------------------------------------------------------
// Kur
// ---------------------------------------------------------------------------

export interface Kur {
  kod: KurKod;
  /** Dükkânın bu kalemi müşteriden ALDIĞI fiyat (TL). */
  alis: string;
  /** Dükkânın bu kalemi müşteriye SATTIĞI fiyat (TL). */
  satis: string;
  /** Kurun kaynağında geçerli olduğu an (ISO). */
  zaman: string;
  kaynak: string;
}
export type Kurlar = Partial<Record<KurKod, Kur>>;

// ---------------------------------------------------------------------------
// Ayarlar
// ---------------------------------------------------------------------------

export interface AyarSatiri {
  /** Görünen ad: "22", "18", "14"… */
  ayar: string;
  /** Saf altın oranı (binde). 22 ayar ≈ 916. */
  milyem: number;
  /** Satışta işçilik dahil kullanılan milyem. Örn. 22 ayar bilezik 950'den satılır. */
  satisMilyem: number;
  /** Müşteriden hurda alırken kullanılan milyem. */
  hurdaMilyem: number;
}

export type FiyatYontemi = 'milyem' | 'gramTl' | 'sabit';

export const FIYAT_YONTEMLERI: Record<FiyatYontemi, string> = {
  milyem: 'Milyem işçilik (gram × satış milyemi × has kuru)',
  gramTl: 'Gram başı TL işçilik (has değeri + gram × TL)',
  sabit: 'Sabit fiyat (TL)',
};

export interface UrunGrubu {
  id: string;
  ad: string;
  yontem: FiyatYontemi;
  /**
   * milyem → satış milyemi (boşsa ayar tablosundaki değer)
   * gramTl → gram başı TL işçilik
   * sabit  → kullanılmaz (ürün başına girilir)
   */
  deger: string;
}

export interface KurKaynagiAyari {
  tur: 'elle' | 'csv' | 'bingolder' | 'sarrafiye';
  /** Altın kaynağından bağımsız döviz kaynağı. */
  doviz?: 'elle' | 'tcmb' | 'truncgil';
  /** Google E-Tablolar "Web'de yayınla → CSV" bağlantısı. */
  url: string;
  /** Kaynak satır adı (küçük harf) → bizim kur kodu. Boşsa adlar otomatik tahmin edilir. */
  eslesme: Record<string, KurKod>;
  /** Kaynak kurun üstüne eklenen dükkân farkı (TL). */
  makas: Partial<Record<KurKod, { alis: string; satis: string }>>;
  /** Otomatik yenileme aralığı (dakika). */
  yenilemeDakika: number;
}

export interface Ayarlar {
  dukkanAdi: string;
  ayarlar: AyarSatiri[];
  gruplar: UrunGrubu[];
  /** Bir adet ziynetin has karşılığı (gram). */
  ziynetHas: Record<ZiynetBirimi, string>;
  /** Satışta kabul edilen en eski kur (dakika). */
  kurMaxDakika: number;
  etiket: { genislikMm: number; yukseklikMm: number; dpi?: number };
  kurKaynagi: KurKaynagiAyari;
}

/**
 * Başlangıç değerleri. Sektörde görülen yaklaşık değerlerdir;
 * her dükkân kendi değerleriyle Ayarlar ekranından güncellemelidir.
 */
export const VARSAYILAN_AYARLAR: Ayarlar = {
  dukkanAdi: 'Kuyumcu',
  ayarlar: [
    { ayar: '24', milyem: 995, satisMilyem: 1000, hurdaMilyem: 990 },
    { ayar: '22', milyem: 916, satisMilyem: 950, hurdaMilyem: 910 },
    { ayar: '18', milyem: 750, satisMilyem: 800, hurdaMilyem: 720 },
    { ayar: '14', milyem: 585, satisMilyem: 680, hurdaMilyem: 560 },
    { ayar: '8', milyem: 333, satisMilyem: 450, hurdaMilyem: 300 },
  ],
  gruplar: [
    { id: 'bilezik', ad: 'Bilezik', yontem: 'milyem', deger: '' },
    { id: 'yuzuk', ad: 'Yüzük', yontem: 'milyem', deger: '' },
    { id: 'kolye', ad: 'Kolye', yontem: 'milyem', deger: '' },
    { id: 'kupe', ad: 'Küpe', yontem: 'milyem', deger: '' },
    { id: 'diger', ad: 'Diğer', yontem: 'milyem', deger: '' },
  ],
  ziynetHas: {
    // Yaklaşık: resmî gram × 0,916
    CEYREK: '1.607',
    YARIM: '3.213',
    TAM: '6.427',
    ATA: '6.610',
    GRAMALTIN: '0.995',
  },
  kurMaxDakika: 60,
  etiket: { genislikMm: 40, yukseklikMm: 12 },
  kurKaynagi: { tur: 'elle', doviz: 'tcmb', url: '', eslesme: {}, makas: {}, yenilemeDakika: 5 },
};

// ---------------------------------------------------------------------------
// Kayıtlar
// ---------------------------------------------------------------------------

export type CariTur = 'musteri' | 'toptanci' | 'ikisi';

export interface Cari {
  id: string;
  ad: string;
  telefon: string;
  tur: CariTur;
  notlar: string;
  olusturma: string;
}

/**
 * tekil → tek fiziksel parça (bilezik, yüzük…), her birine ayrı barkod
 * adet  → ziynet (çeyrek, yarım…), tür başına tek barkod
 * gram  → hurda / has altın partisi, ayar başına tek kayıt
 */
export type UrunTur = 'tekil' | 'adet' | 'gram';

export interface Urun {
  id: string;
  tur: UrunTur;
  barkod: string;
  ad: string;
  grupId: string | null;
  ayar: string | null;
  milyem: number | null;
  /** Tekil ürünün gramı. */
  gram: string | null;
  /** Tekil ürüne özel fiyat yöntemi; boşsa grubun yöntemi. */
  yontem: FiyatYontemi | null;
  /** Ürüne özel değer (satış milyemi, gram başı TL veya sabit fiyat). */
  deger: string | null;
  /** Adetli ürünün ziynet birimi. */
  birim: ZiynetBirimi | null;
  olusturma: string;
}

export interface UrunDurumlu extends Urun {
  /** Stoktaki miktar: tekil 0/1, adet sayısı veya gram. */
  miktar: string;
}

// Defter hesapları
export const HESAP_KASA = 'KASA';
export const HESAP_BANKA = 'BANKA';
export const cariHesap = (cariId: string) => `CARI:${cariId}`;

export type FisTur = 'urunOlcu' | 'gelirGider' | 'posYatis' | 'transfer' | 'satis' | 'iade' | 'malAlis' | 'cari' | 'cariAcilis' | 'kasa' | 'stokGiris' | 'stokDuzeltme' | 'ters';

export const FIS_TURLERI: Record<FisTur, string> = {
  urunOlcu: 'Ürün ölçü düzeltmesi',
  gelirGider: 'Kategorili gelir / gider',
  posYatis: 'POS banka yatışı',
  transfer: 'Hesaplar arası transfer',
  satis: 'Satış',
  iade: 'Satış iadesi',
  malAlis: 'Mal alışı',
  cari: 'Cari al / ver',
  cariAcilis: 'Cari açılış bakiyesi',
  kasa: 'Kasa hareketi',
  stokGiris: 'Stok girişi',
  stokDuzeltme: 'Stok düzeltme',
  ters: 'Ters fiş (iptal)',
};

export interface Hareket {
  hesap: string;
  birim: BirimKod;
  /** Dükkân açısından: + varlık/alacak artar, − azalır. */
  miktar: string;
  /** Fiş anındaki TL karşılığı (bilgi amaçlı). */
  tlKarsiligi: string | null;
  aciklama: string;
}

export interface StokHareketi {
  urunId: string;
  /** + stoka giriş, − çıkış (adet veya gram). */
  miktar: string;
  aciklama: string;
}

export interface Fis {
  degisimId?: string | null;
  id: string;
  no: number;
  tur: FisTur;
  cariId: string | null;
  tarih: string;
  zaman: string;
  aciklama: string;
  ozet: Record<string, unknown>;
  kurlar: Kurlar;
  tersFisId: string | null;
  tersEdilenFisId: string | null;
  hareketler: Hareket[];
  stokHareketleri: StokHareketi[];
}

/** Hesap → birim → bakiye */
export type Bakiyeler = Record<string, Partial<Record<BirimKod, string>>>;
