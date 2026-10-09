// Kur kaynağı ayrıştırma: Google E-Tablolar "Web'de yayınla → CSV" çıktısını kur kayıtlarına çevirir.
import { D, trSayiMetni } from './sayi';
import type { Kur, KurKaynagiAyari, KurKod } from './tipler';

/** Tırnaklı alanları destekleyen basit CSV ayrıştırıcı. */
export function csvAyristir(metin: string): string[][] {
  const satirlar: string[][] = [];
  let satir: string[] = [];
  let alan = '';
  let tirnak = false;
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i];
    if (tirnak) {
      if (c === '"' && metin[i + 1] === '"') {
        alan += '"';
        i++;
      } else if (c === '"') tirnak = false;
      else alan += c;
    } else if (c === '"') tirnak = true;
    else if (c === ',') {
      satir.push(alan);
      alan = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && metin[i + 1] === '\n') i++;
      satir.push(alan);
      satirlar.push(satir);
      satir = [];
      alan = '';
    } else alan += c;
  }
  if (alan !== '' || satir.length) {
    satir.push(alan);
    satirlar.push(satir);
  }
  return satirlar.filter((s) => s.some((x) => x.trim() !== ''));
}

const kucuk = (s: string) => s.toLocaleLowerCase('tr-TR').trim();

/** Kaynak satır adından kur kodunu tahmin eder. Emin olunamazsa null. */
export function kodTahmin(ad: string): KurKod | null {
  const a = kucuk(ad);
  if (/gümüş|gumus/.test(a)) return null;
  if (/dolar|usd/.test(a)) return 'USD';
  if (/euro|eur\b|avro/.test(a)) return 'EUR';
  if (/çeyrek|ceyrek/.test(a)) return 'CEYREK';
  if (/yarım|yarim/.test(a)) return 'YARIM';
  if (/\bata\b|cumhuriyet|reşat|resat/.test(a)) return 'ATA';
  if (/\btam\b/.test(a)) return 'TAM';
  if (/\bhas\b/.test(a)) return 'HAS';
  if (/gram/.test(a) && /altın|altin/.test(a)) return 'GRAMALTIN';
  return null;
}

export interface KaynakSatiri {
  id?: string;
  grup?: 'Ürünler' | 'Sarrafiye' | 'Piyasa' | 'Reşat' | 'Bilezik';
  hane?: number;
  para?: 'TRY' | 'USD';
  zaman?: string | null;
  ad: string;
  alis: string | null;
  satis: string | null;
  kod: KurKod | null;
}

export interface KaynakSonucu {
  satirlar: KaynakSatiri[];
  kurlar: Kur[];
}

/**
 * CSV'yi kurlara çevirir. Satır biçimi: ad, alış, satış (ilk üç sütun).
 * Her kod için ilk eşleşen satır kullanılır; makas eklenir.
 */
export function kaynakCsvCevir(metin: string, ayar: KurKaynagiAyari, zaman: string): KaynakSonucu {
  const satirlar: KaynakSatiri[] = [];
  const kullanilan = new Set<KurKod>();
  const kurlar: Kur[] = [];
  for (const s of csvAyristir(metin)) {
    const ad = (s[0] ?? '').trim();
    if (!ad) continue;
    const alis = trSayiMetni(s[1] ?? '');
    const satis = trSayiMetni(s[2] ?? '');
    const kod = ayar.eslesme[kucuk(ad)] ?? kodTahmin(ad);
    satirlar.push({ ad, alis, satis, kod });
    if (!kod || !alis || !satis || kullanilan.has(kod)) continue;
    const makas = ayar.makas[kod];
    const a = D(alis).plus(makas?.alis || 0);
    const st = D(satis).plus(makas?.satis || 0);
    if (a.lte(0) || st.lte(0) || a.gt(st)) continue;
    kullanilan.add(kod);
    kurlar.push({ kod, alis: a.toFixed(2), satis: st.toFixed(2), zaman, kaynak: 'Otomatik (CSV)' });
  }
  return { satirlar, kurlar };
}
