import { describe, expect, it } from 'vitest';
import { hurdaDegeri, urunFiyati } from '../src/shared/fiyat';
import { csvAyristir, kaynakCsvCevir, kodTahmin } from '../src/shared/kurCsv';
import { D, trSayiMetni } from '../src/shared/sayi';
import { VARSAYILAN_AYARLAR, type Kurlar, type Urun } from '../src/shared/tipler';

const simdi = new Date('2026-10-04T10:00:00Z');
const kurlar: Kurlar = {
  HAS: { kod: 'HAS', alis: '3950.00', satis: '4000.00', zaman: '2026-10-04T09:55:00Z', kaynak: 'test' },
  CEYREK: { kod: 'CEYREK', alis: '6400.00', satis: '6600.00', zaman: '2026-10-04T09:55:00Z', kaynak: 'test' },
  USD: { kod: 'USD', alis: '41.00', satis: '41.50', zaman: '2026-10-04T09:55:00Z', kaynak: 'test' },
};
const ayarlar = structuredClone(VARSAYILAN_AYARLAR);

const bilezik: Urun = {
  id: 'u1', tur: 'tekil', barkod: 'KY000001', ad: '22 ayar bilezik', grupId: 'bilezik', ayar: '22', milyem: 916,
  gram: '10', yontem: null, deger: null, birim: null, olusturma: '',
};

describe('sayı ayrıştırma', () => {
  it('Türkçe ve İngilizce biçimleri okur', () => {
    expect(trSayiMetni('4.123,45')).toBe('4123.45');
    expect(trSayiMetni('4,123.45')).toBe('4123.45');
    expect(trSayiMetni('4123,45')).toBe('4123.45');
    expect(trSayiMetni('4.123')).toBe('4.123');
    expect(trSayiMetni('41.25')).toBe('41.25');
    expect(trSayiMetni('₺ 3.950,00')).toBe('3950.00');
    expect(trSayiMetni('abc')).toBeNull();
  });
  it('ondalık hatası yapmaz', () => {
    expect(D('0.1').plus('0.2').toString()).toBe('0.3');
  });
});

describe('ürün fiyatı', () => {
  it('milyem işçilik: gram × satış milyemi × has satış', () => {
    // 10 g × 950/1000 × 4000 = 38.000 TL
    const f = urunFiyati(bilezik, ayarlar, kurlar, simdi);
    expect(f.tutar).toBe('38000.00');
    expect(f.has).toBe('9.500');
  });

  it('ürüne özel satış milyemi ayar tablosunu ezer', () => {
    const f = urunFiyati({ ...bilezik, deger: '960' }, ayarlar, kurlar, simdi);
    expect(f.tutar).toBe('38400.00');
  });

  it('gram başı TL işçilik: saf has değeri + gram × TL', () => {
    // 10 × 0.916 × 4000 = 36.640 + 10 × 150 = 38.140
    const f = urunFiyati({ ...bilezik, yontem: 'gramTl', deger: '150' }, ayarlar, kurlar, simdi);
    expect(f.tutar).toBe('38140.00');
  });

  it('sabit fiyat kurdan etkilenmez', () => {
    const f = urunFiyati({ ...bilezik, yontem: 'sabit', deger: '12500' }, ayarlar, {}, simdi);
    expect(f.tutar).toBe('12500.00');
  });

  it('ziynet adet kuruyla satılır', () => {
    const f = urunFiyati({ ...bilezik, tur: 'adet', birim: 'CEYREK', gram: null }, ayarlar, kurlar, simdi);
    expect(f.tutar).toBe('6600.00');
  });

  it('kur yoksa veya eskiyse fiyat vermez', () => {
    expect(() => urunFiyati(bilezik, ayarlar, {}, simdi)).toThrow(/kuru girilmemiş/);
    const eski: Kurlar = { HAS: { ...kurlar.HAS!, zaman: '2026-10-04T07:00:00Z' } };
    expect(() => urunFiyati(bilezik, ayarlar, eski, simdi)).toThrow(/Kuru güncelleyin/);
  });
});

describe('hurda', () => {
  it('gram × hurda milyemi → has, has × has alış → TL', () => {
    // 8 × 0.910 = 7.28 has × 3950 = 28.756 TL
    const d = hurdaDegeri(D('8'), D('910'), kurlar, 60, simdi);
    expect(d.has.toFixed(3)).toBe('7.280');
    expect(d.tutar.toFixed(2)).toBe('28756.00');
  });
});

describe('kur kaynağı CSV', () => {
  const csv = 'Ürün Adı,Alış,Satış\nHas Altın,"3.950,00","4.000,00"\nÇeyrek Altın (Yeni),"6.400","6.600,00"\nEski Çeyrek,"6.350","6.550"\nDolar,"41,00","41,50"\nGümüş,"50","55"\n';

  it('tırnaklı alanları ayrıştırır', () => {
    expect(csvAyristir('a,"b,c",d\n')).toEqual([['a', 'b,c', 'd']]);
  });

  it('adları tahmin eder', () => {
    expect(kodTahmin('Has Altın')).toBe('HAS');
    expect(kodTahmin('22 Ayar Bilezik')).toBeNull();
    expect(kodTahmin('Gram Altın')).toBe('GRAMALTIN');
    expect(kodTahmin('Tam Altın')).toBe('TAM');
    expect(kodTahmin('Ata Lira')).toBe('ATA');
    expect(kodTahmin('Gümüş')).toBeNull();
  });

  it('kurları çıkarır, ilk eşleşmeyi kullanır, makası ekler', () => {
    const s = kaynakCsvCevir(csv, { tur: 'csv', url: '', eslesme: {}, makas: { HAS: { alis: '-10', satis: '20' } }, yenilemeDakika: 5 }, '2026-10-04T10:00:00Z');
    const has = s.kurlar.find((k) => k.kod === 'HAS')!;
    expect(has.alis).toBe('3940.00');
    expect(has.satis).toBe('4020.00');
    expect(s.kurlar.find((k) => k.kod === 'CEYREK')!.satis).toBe('6600.00');
    expect(s.kurlar.find((k) => k.kod === 'USD')!.alis).toBe('41.00');
    expect(s.kurlar).toHaveLength(3);
  });

  it('elle eşleştirme tahmini ezer', () => {
    const s = kaynakCsvCevir(csv, { tur: 'csv', url: '', eslesme: { 'eski çeyrek': 'CEYREK' }, makas: {}, yenilemeDakika: 5 }, 'z');
    // "Çeyrek Altın (Yeni)" de tahminle CEYREK; ilk gelen kullanılır. Elle eşleşme satırı da CEYREK.
    expect(s.satirlar.find((x) => x.ad === 'Eski Çeyrek')!.kod).toBe('CEYREK');
  });
});
