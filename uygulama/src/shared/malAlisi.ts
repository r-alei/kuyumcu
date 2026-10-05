import { kurAl } from './fiyat';
import { D, SIFIR, hassasiyetKontrol, hata, negatifOlmayan, pozitif, sayi, tl } from './sayi';
import { LOT_HAS, type FisTaslagi } from './fis';
import { BIRIMLER, HESAP_KASA, cariHesap, type Ayarlar, type Kurlar, type Urun } from './tipler';

export interface MalAlisKalemi {
  stokUrunId?: string; miktar?: string;
  barkod?: string; ad: string; grupId: string | null; ayar: string; gram: string;
  yontem?: Urun['yontem']; deger?: string | null;
  bedel: string; iscilik: string;
}
export interface MalAlisGirdisi {
  odemeHesapId?:string;masrafHesapId?:string;
  cariId: string; birim: 'TRY' | 'USD' | 'EUR' | 'HAS'; kalemler: MalAlisKalemi[];
  odeme: string; odemeYontemi: 'nakit' | 'banka'; masrafTL: string; masrafHesap: 'KASA' | 'BANKA';
  belgeNo: string; aciklama: string;
}
export interface AlisMaliyeti {
  kaynakFisId: string; stokHareketId: number; birim: MalAlisGirdisi['birim']; bedel: string; iscilik: string;
  tlKuru: string; masrafPayiTL: string; toplamTL: string;
}

/** Fiş başına tek borç birimi. İşçilik parça başı; TL masraf alışa dağıtılır. */
export function malAlisTaslagi(g: MalAlisGirdisi, urunIds: string[], ayarlar: Ayarlar, kurlar: Kurlar): FisTaslagi {
  if (!['TRY', 'USD', 'EUR', 'HAS'].includes(g.birim)) hata('Mal alışı borç birimi geçersiz.');
  if (!g.kalemler.length || g.kalemler.length !== urunIds.length) hata('Mal alışı satırları eksik.');
  if (!['nakit', 'banka'].includes(g.odemeYontemi) || !['KASA', 'BANKA'].includes(g.masrafHesap)) hata('Ödeme hesabı geçersiz.');
  if (!g.aciklama.trim()) hata('Mal alışı açıklaması gerekli.');
  const hane = BIRIMLER[g.birim].ondalik;
  const bedeller = g.kalemler.map(k => {
    const bedel = hassasiyetKontrol(pozitif(k.bedel, 'Mal bedeli'), hane, 'Mal bedeli');
    const iscilik = hassasiyetKontrol(negatifOlmayan(k.iscilik, 'İşçilik'), hane, 'İşçilik');
    return { bedel, iscilik, toplam: bedel.plus(iscilik) };
  });
  const toplam = bedeller.reduce((a, k) => a.plus(k.toplam), SIFIR);
  sayi(toplam.toString(), 'Toplam mal bedeli');
  const odeme = hassasiyetKontrol(negatifOlmayan(g.odeme, 'Ödeme'), hane, 'Ödeme');
  if (odeme.gt(toplam)) hata('Ödeme mal alışı toplamını aşamaz; avans ayrı kaydedilmelidir.');
  if (g.birim === 'HAS' && g.odemeYontemi === 'banka' && odeme.gt(0)) hata('Has ödemesi fiziksel has stokundan yapılır.');
  const masraf = hassasiyetKontrol(negatifOlmayan(g.masrafTL, 'Alış masrafı'), 2, 'Alış masrafı');
  const kur = g.birim === 'TRY' ? null : kurAl(kurlar, g.birim, ayarlar.kurMaxDakika);
  const tlKuru = kur ? D(kur.satis) : D(1);
  const toplamTL = tl(toplam.times(tlKuru)).plus(masraf);
  sayi(toplamTL.toString(), 'TL alış maliyeti');
  const dagit = (tutar: ReturnType<typeof D>) => {
    const ham = bedeller.map(b => tutar.times(100).times(b.toplam).div(toplam));
    const kuruslar = ham.map(h => h.floor());
    const fark = tutar.times(100).minus(kuruslar.reduce((a, k) => a.plus(k), SIFIR)).toNumber();
    const sira = ham.map((h, i) => ({ i, kalan: h.minus(kuruslar[i]) })).sort((a, b) => b.kalan.comparedTo(a.kalan) || a.i - b.i);
    for (let i = 0; i < fark; i++) kuruslar[sira[i].i] = kuruslar[sira[i].i].plus(1);
    return kuruslar.map(k => k.div(100));
  };
  const masrafPaylari = dagit(masraf);
  const malPaylari = dagit(tl(toplam.times(tlKuru)));
  const satirlar = g.kalemler.map((k, i) => {
    const b = bedeller[i];
    const masrafPayi = masrafPaylari[i];
    const maliyet = malPaylari[i].plus(masrafPayi);
    if (maliyet.lte(0) || masrafPayi.lt(0)) hata('Maliyet dağılımında tutar çok küçük; satır bedellerini kontrol edin.');
    return { urunId: urunIds[i], miktar: k.miktar ?? '1', ad: k.ad.trim(), barkod: k.barkod ?? '', gram: sayi(k.gram, 'Gram').toString(), ayar: k.ayar,
      bedel: b.bedel.toString(), iscilik: b.iscilik.toString(), toplam: b.toplam.toString(), birim: g.birim, tlKuru: tlKuru.toString(), masrafPayiTL: masrafPayi.toFixed(2), toplamTL: maliyet.toFixed(2) };
  });
  const cari = cariHesap(g.cariId);
  const hareketler: FisTaslagi['hareketler'] = [{ hesap: cari, birim: g.birim, miktar: toplam.negated().toString(), tlKarsiligi: tl(toplam.times(tlKuru)).toFixed(2), aciklama: 'Mal alışı borcu' }];
  const stokHareketleri = urunIds.map((urunId, i) => ({ urunId, miktar: g.kalemler[i].miktar ?? '1', aciklama: 'Tedarikçiden mal alışı' }));
  if (odeme.gt(0)) {
    hareketler.push({ hesap: cari, birim: g.birim, miktar: odeme.toString(), tlKarsiligi: tl(odeme.times(tlKuru)).toFixed(2), aciklama: 'Mal alışı ödemesi' });
    if (g.birim === 'HAS') stokHareketleri.push({ urunId: LOT_HAS, miktar: odeme.negated().toString(), aciklama: 'Tedarikçiye has ödemesi' });
    else hareketler.push({ hesap: g.odemeYontemi === 'banka' ? 'BANKA' : HESAP_KASA, birim: g.birim, miktar: odeme.negated().toString(), tlKarsiligi: tl(odeme.times(tlKuru)).toFixed(2), aciklama: 'Mal alışı ödemesi' });
  }
  if (masraf.gt(0)) hareketler.push({ hesap: g.masrafHesap, birim: 'TRY', miktar: masraf.negated().toString(), tlKarsiligi: masraf.toFixed(2), aciklama: 'Alış maliyetine eklenen masraf' });
  return { hareketler, stokHareketleri, ozet: { satirlar, birim: g.birim, toplam: toplam.toString(), toplamTL: toplamTL.toFixed(2), odeme: odeme.toString(), kalan: toplam.minus(odeme).toString(), masrafTL: masraf.toFixed(2), belgeNo: g.belgeNo.trim(), kullanilanKur: kur } };
}
