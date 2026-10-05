import { csvAyristir, type KaynakSonucu } from './kurCsv';
import { D, hata, sayi } from './sayi';
import type { KurKod, KurKaynagiAyari } from './tipler';

export const BINGOLDER_URL = 'https://www.bingolder.com/p/altin-fiyatlari.html';
export const BINGOLDER_KAYNAK = 'Bingöl Kuyumcular Derneği';

// Sayfadaki ürün sırası ve hesap: kur × katsayı, en yakın 5 TL.
// "has" satırı çekme altının ticari fiyatıdır; saf altın tabanı "kur"dur.
const SATIRLAR: { id: string; ad: string; kod: KurKod | null }[] = [
  { id: 'kur', ad: 'Kur (has fiyatının temeli)', kod: 'HAS' },
  { id: 'has', ad: 'Çekme Altın', kod: null },
  { id: 'tel', ad: '22 Ayar Bilezik', kod: null },
  { id: 'iscilikli', ad: 'İşçilikli Ürünler', kod: null },
  { id: 'ondort', ad: '14 Ayar Altın', kod: null },
  { id: 'besli', ad: 'Beşli Ata Lira', kod: null },
  { id: 'ata', ad: 'Ata Lira (Tam)', kod: 'ATA' },
  { id: 'ziynet', ad: 'Ziynet Altın', kod: 'TAM' },
  { id: 'yarım', ad: 'Yarım Altın', kod: 'YARIM' },
  { id: 'ceyrek', ad: 'Çeyrek Altın', kod: 'CEYREK' },
  { id: 'gram', ad: 'Gram 24 Altın', kod: 'GRAMALTIN' },
];

export function bingolderCsvCevir(metin: string, ayar: KurKaynagiAyari, zaman: string): KaynakSonucu {
  const tablo = new Map(csvAyristir(metin).map((s) => [s[0]?.trim().toLocaleLowerCase('tr-TR'), s]));
  // Google CSV ondalıkları noktayla verir: 0.983 = 0,983 (983 değil).
  const oku = (id: string, sutun: number) => {
    const ham = tablo.get(id)?.[sutun]?.trim().replace(',', '.');
    if (!ham || !/^\d+(\.\d+)?$/.test(ham)) return hata(`Bingöl kaynağı: ${id} fiyatı okunamadı.`);
    const d = D(ham);
    if (d.lte(0)) hata(`Bingöl kaynağı: ${id} fiyatı sıfırdan büyük olmalı.`);
    return d;
  };
  const kurAlis = oku('kur', 1);
  const kurSatis = oku('kur', 2);
  const sonuc: KaynakSonucu = { satirlar: [], kurlar: [] };
  for (const s of SATIRLAR) {
    let alis = oku(s.id, 1);
    let satis = oku(s.id, 2);
    if (s.id !== 'kur') {
      alis = alis.times(kurAlis).div(5).toDecimalPlaces(0).times(5);
      satis = satis.times(kurSatis).div(5).toDecimalPlaces(0).times(5);
    }
    if (alis.lte(0) || satis.lte(0) || alis.gt(satis)) hata(`Bingöl kaynağı: ${s.ad} alış/satış fiyatı geçersiz.`);
    sonuc.satirlar.push({ ad: s.ad, alis: alis.toFixed(2), satis: satis.toFixed(2), kod: s.kod });
    if (!s.kod) continue;
    const makas = ayar.makas[s.kod];
    const a = alis.plus(sayi(makas?.alis || '0', 'Alış farkı'));
    const st = satis.plus(sayi(makas?.satis || '0', 'Satış farkı'));
    if (a.lte(0) || st.lte(0) || a.gt(st)) hata(`${s.ad}: dükkân farkıyla fiyat geçersiz.`);
    sonuc.kurlar.push({ kod: s.kod, alis: a.toFixed(2), satis: st.toFixed(2), zaman, kaynak: BINGOLDER_KAYNAK });
  }
  return sonuc;
}
