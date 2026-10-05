// Raporlar: bakiye, kasa, has raporu ve altın pozisyonu. Saf fonksiyonlar.
import { birimHas, hasKarsiligi } from './fiyat';
import { D, Decimal, SIFIR } from './sayi';
import type { Ayarlar, Bakiyeler, BirimKod, Hareket, Kurlar, UrunDurumlu } from './tipler';
import { BIRIMLER, HESAP_BANKA, HESAP_KASA } from './tipler';

/** Hareketlerin toplamından bakiye üretir. Bakiye hiçbir yerde ayrıca saklanmaz. */
export function bakiyeHesapla(hareketler: Pick<Hareket, 'hesap' | 'birim' | 'miktar'>[]): Bakiyeler {
  const ara: Record<string, Partial<Record<BirimKod, Decimal>>> = {};
  for (const h of hareketler) {
    const hesap = (ara[h.hesap] ??= {});
    hesap[h.birim] = (hesap[h.birim] ?? SIFIR).plus(h.miktar);
  }
  const sonuc: Bakiyeler = {};
  for (const [hesap, birimler] of Object.entries(ara)) {
    sonuc[hesap] = {};
    for (const [b, d] of Object.entries(birimler) as [BirimKod, Decimal][]) {
      if (!d.isZero()) sonuc[hesap][b] = d.toFixed(BIRIMLER[b].ondalik);
    }
  }
  return sonuc;
}

export interface RaporKalemi {
  ad: string;
  has: string | null;
  detay: string;
}

export interface GenelRapor {
  kasa: Partial<Record<BirimKod, string>>;
  banka: Partial<Record<BirimKod, string>>;
  cariAlacak: Partial<Record<BirimKod, string>>;
  cariBorc: Partial<Record<BirimKod, string>>;
  stok: { tekilAdet: number; tekilHas: string; ziynet: { ad: string; adet: string; has: string }[]; partiler: { ad: string; gram: string; has: string }[]; toplamHas: string };
  /** Altın birimlerindeki net durum: stok + cari altın alacakları − cari altın borçları. */
  altinPozisyonu: string;
  pozisyonKalemleri: RaporKalemi[];
  /** Dükkânın toplam değeri has cinsinden (para da güncel kurla has'a çevrilir). */
  hasRaporu: string | null;
  hasKalemleri: RaporKalemi[];
  eksikKur: boolean;
}

export function genelRapor(bakiyeler: Bakiyeler, urunler: UrunDurumlu[], ayarlar: Ayarlar, kurlar: Kurlar): GenelRapor {
  const kasa = bakiyeler[HESAP_KASA] ?? {};
  const banka = bakiyeler[HESAP_BANKA] ?? {};
  const alacak: Partial<Record<BirimKod, Decimal>> = {};
  const borc: Partial<Record<BirimKod, Decimal>> = {};
  for (const [hesap, birimler] of Object.entries(bakiyeler)) {
    if (!hesap.startsWith('CARI:')) continue;
    for (const [b, m] of Object.entries(birimler) as [BirimKod, string][]) {
      const d = D(m);
      if (d.gt(0)) alacak[b] = (alacak[b] ?? SIFIR).plus(d);
      else if (d.lt(0)) borc[b] = (borc[b] ?? SIFIR).plus(d.negated());
    }
  }

  // Stok
  let tekilAdet = 0;
  let tekilHas = SIFIR;
  const ziynet: GenelRapor['stok']['ziynet'] = [];
  const partiler: GenelRapor['stok']['partiler'] = [];
  for (const u of urunler) {
    const m = D(u.miktar);
    if (m.isZero()) continue;
    const h = birimHas(u, ayarlar).times(m);
    if (u.tur === 'tekil') {
      tekilAdet += m.toNumber();
      tekilHas = tekilHas.plus(h);
    } else if (u.tur === 'adet') ziynet.push({ ad: u.ad, adet: m.toString(), has: h.toFixed(3) });
    else partiler.push({ ad: u.ad, gram: m.toFixed(2), has: h.toFixed(3) });
  }
  const stokHas = tekilHas.plus([...ziynet, ...partiler].reduce((a, x) => a.plus(x.has), SIFIR));

  // Altın pozisyonu: yalnız altın birimleri (kur gerektirmez)
  const altinBirimleri = (Object.keys(BIRIMLER) as BirimKod[]).filter((b) => BIRIMLER[b].tur !== 'para');
  let cariAltinNet = SIFIR;
  for (const b of altinBirimleri) {
    const net = (alacak[b] ?? SIFIR).minus(borc[b] ?? SIFIR);
    cariAltinNet = cariAltinNet.plus(hasKarsiligi(b, net, ayarlar, kurlar) ?? SIFIR);
  }
  const pozisyon = stokHas.plus(cariAltinNet);
  const pozisyonKalemleri: RaporKalemi[] = [
    { ad: 'Stoktaki altın', has: stokHas.toFixed(3), detay: 'Tekil ürünler + ziynet + hurda/has partileri (saf altın)' },
    { ad: 'Carilerdeki altın (net)', has: cariAltinNet.toFixed(3), detay: '+ müşterilerin altın borcu, − bizim altın borcumuz (toptancı, emanet)' },
  ];

  // Has raporu: paralar güncel kurla has'a çevrilir
  let eksikKur = false;
  const paraHas = (etiket: string, liste: Partial<Record<BirimKod, string | Decimal>>, isaret = 1): RaporKalemi => {
    let toplam = SIFIR;
    let eksik = false;
    const parcalar: string[] = [];
    for (const [b, m] of Object.entries(liste) as [BirimKod, string | Decimal][]) {
      if (BIRIMLER[b].tur !== 'para') continue;
      const d = D(m);
      const h = hasKarsiligi(b, d, ayarlar, kurlar);
      if (h === null) { eksikKur = true; eksik = true; }
      else toplam = toplam.plus(h);
      parcalar.push(`${d.toNumber().toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${BIRIMLER[b].kisa}`);
    }
    return { ad: etiket, has: eksik ? null : toplam.times(isaret).toFixed(3), detay: parcalar.join(' + ') || '—' };
  };
  const hasKalemleri: RaporKalemi[] = [
    ...pozisyonKalemleri,
    paraHas('Kasa (nakit)', kasa),
    paraHas('Banka', banka),
    paraHas('Bekleyen POS (brüt)', {TRY:Object.entries(bakiyeler).filter(([id])=>id.startsWith('POS:')).reduce((s,[,b])=>s.plus(b.TRY??'0'),SIFIR)}),
    paraHas('Müşterilerden para alacağı', alacak),
    paraHas('Para borçlarımız', borc, -1),
  ];
  const hasToplam = hasKalemleri.reduce((a, k) => a.plus(k.has ?? 0), SIFIR);

  const yaz = (x: Partial<Record<BirimKod, Decimal>>) =>
    Object.fromEntries(Object.entries(x).map(([b, d]) => [b, (d as Decimal).toFixed(BIRIMLER[b as BirimKod].ondalik)]));

  return {
    kasa,
    banka,
    cariAlacak: yaz(alacak),
    cariBorc: yaz(borc),
    stok: { tekilAdet, tekilHas: tekilHas.toFixed(3), ziynet, partiler, toplamHas: stokHas.toFixed(3) },
    altinPozisyonu: pozisyon.toFixed(3),
    pozisyonKalemleri,
    hasRaporu: eksikKur ? null : hasToplam.toFixed(3),
    hasKalemleri,
    eksikKur,
  };
}
