import { describe, expect, it } from 'vitest';
import { kurDegisimi } from '../src/web/kurDegisimi';
import type { Kur } from '../src/shared/tipler';

const kur = (satis: string, zaman = '2026-10-05T09:00:00Z'): Kur => ({ kod: 'HAS', alis: '6400', satis, zaman, kaynak: 'Deneme' });
describe('kur şeridinin değişim hesabı', () => {
  it('dövizde dört haneli farkı sıfıra yuvarlamaz', () => {
    expect(kurDegisimi({ ...kur('49.1801'), kod: 'USD' }, { ...kur('49.1802'), kod: 'USD' })?.fark).toBe('0.0001');
  });
  it('ilk yükleme ve aynı kaydın tekrar okunması değişim üretmez', () => {
    expect(kurDegisimi(undefined, kur('6500'))).toBeNull();
    expect(kurDegisimi(kur('6500'), kur('6500.00'))).toBeNull();
  });
  it('yükseliş ve düşüş farkını önceki satış üzerinden hesaplar', () => {
    expect(kurDegisimi(kur('6500'), kur('6565'))).toEqual({ yon: 'artis', fark: '65.00', yuzde: '1.00' });
    expect(kurDegisimi(kur('6500'), kur('6435'))).toEqual({ yon: 'azalis', fark: '-65.00', yuzde: '-1.00' });
  });
  it('fiyat aynıysa yeni okuma için nötr durum döndürür', () => {
    expect(kurDegisimi(kur('6500'), kur('6500', '2026-10-05T09:05:00Z'))?.yon).toBe('sabit');
  });
  it('yalnız alış değiştiğinde satış için yükseliş uydurmaz', () => {
    expect(kurDegisimi(kur('6500'), { ...kur('6500'), alis: '6401' })?.yon).toBe('sabit');
  });
});
