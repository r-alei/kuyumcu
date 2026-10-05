import Decimal from 'decimal.js';

// Tüm para, gram ve has hesapları ondalık kütüphanesiyle yapılır.
// JavaScript'in normal sayılarında 0.1 + 0.2 = 0.30000000000000004 olur; muhasebede kabul edilemez.
Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export { Decimal };

/** Kullanıcıya gösterilecek iş kuralı hatası (sunucuda 400 olarak döner). */
export class IsHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj);
    this.name = 'IsHatasi';
  }
}

export const hata = (mesaj: string): never => {
  throw new IsHatasi(mesaj);
};

export const D = (v: Decimal.Value): Decimal => new Decimal(v);
export const SIFIR = new Decimal(0);

/**
 * Kullanıcı girdisini ondalığa çevirir.
 * "1234.56", "1234,56" ve "1.234,56" biçimlerini kabul eder.
 */
export function sayi(v: unknown, alan: string): Decimal {
  if (typeof v === 'number') {
    if (Number.isFinite(v) && Math.abs(v) <= 1_000_000_000_000) return new Decimal(v);
    return hata(`${alan} geçerli bir sayı olmalı.`);
  }
  if (typeof v === 'string') {
    const metin = trSayiMetni(v);
    if (metin !== null) {
      const d = new Decimal(metin);
      if (d.abs().gt('1000000000000')) return hata(`${alan} en fazla 1.000.000.000.000 olabilir.`);
      return d;
    }
  }
  return hata(`${alan} geçerli bir sayı olmalı.`);
}

/** Girilen miktarı sessizce yuvarlamaz; hesaplanan tutarlar ayrıca yuvarlanır. */
export function hassasiyetKontrol(d: Decimal, hane: number, alan: string) {
  if (d.decimalPlaces() > hane) hata(`${alan} en fazla ${hane} ondalık basamak içerebilir.`);
  return d;
}

export function pozitif(v: unknown, alan: string): Decimal {
  const d = sayi(v, alan);
  if (d.lte(0)) hata(`${alan} sıfırdan büyük olmalı.`);
  return d;
}

export function negatifOlmayan(v: unknown, alan: string): Decimal {
  const d = sayi(v, alan);
  if (d.lt(0)) hata(`${alan} negatif olamaz.`);
  return d;
}

/** Türkçe/İngilizce sayı metnini "1234.56" biçimine getirir; geçersizse null. */
export function trSayiMetni(ham: string): string | null {
  let s = ham.trim().replace(/\s/g, '').replace(/₺|TL/gi, '');
  if (!s) return null;
  const virgul = s.includes(',');
  const nokta = s.includes('.');
  if (virgul && nokta) {
    // Hangisi sondaysa ondalık ayırıcı odur: 1.234,56 veya 1,234.56
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (virgul) {
    s = s.replace(',', '.');
  } else if (nokta && /^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) {
    // Birden fazla nokta binlik gruplardır. Tek nokta her zaman ondalıktır.
    // 0.036 = 0,036; 1.500 = 1,5. Binlik için 1.500,00 yazılır.
    s = s.replace(/\./g, '');
  }
  if (s.length > 40 || !/^-?\d+(\.\d+)?$/.test(s)) return null;
  return s;
}

/** Para birimleri 2, has 3 hane yuvarlanır. */
export const yuvarla = (d: Decimal, hane: number): Decimal => d.toDecimalPlaces(hane, Decimal.ROUND_HALF_UP);
export const tl = (d: Decimal): Decimal => yuvarla(d, 2);
export const has = (d: Decimal): Decimal => yuvarla(d, 3);

export const topla = (liste: Decimal[]): Decimal => liste.reduce((a, b) => a.plus(b), SIFIR);
