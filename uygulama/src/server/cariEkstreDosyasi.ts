import ExcelJS from 'exceljs';
import type { CariEkstre } from '../shared/cariEkstre';
import { BIRIM_KODLARI, FIS_TURLERI } from '../shared/tipler';
import { csvYaz } from '../shared/urunAktarim';

/** Metin miktarlar ondalık hassasiyeti ve CSV/Excel eşleşmesini korur. */
export async function cariEkstreDosyasi(e: CariEkstre, bicim: 'csv' | 'xlsx') {
  const tablo: string[][] = [
    ['Cari', e.cari.ad, e.cari.id],
    ['Başlangıç', e.filtre.baslangic ?? 'İlk hareket', 'Bitiş', e.filtre.bitis ?? 'Son hareket'],
    ['Pozitif bakiye: bize borçlu / negatif bakiye: biz borçluyuz'],
    ['Birim', 'Devir bakiyesi', 'Dönem net hareketi', 'Dönem sonu bakiyesi'],
    ...BIRIM_KODLARI.filter(b => e.acilis[b] || e.donemHareketi[b] || e.kapanis[b] || e.hareketler.some(h => h.birim === b))
      .map(b => [b, e.acilis[b] ?? '0', e.donemHareketi[b] ?? '0', e.kapanis[b] ?? '0']),
    [],
    ['Fiş no', 'Tarih', 'Zaman', 'Tür', 'Açıklama', 'Birim', 'Hareket', 'Yürüyen bakiye', 'Durum'],
    ...[...e.hareketler].reverse().map(h => [String(h.fisNo), h.tarih, h.zaman, FIS_TURLERI[h.fisTur], h.aciklama, h.birim, h.miktar, h.bakiye, h.iptal ? 'İptal / ters fiş' : '']),
  ];
  if (bicim === 'csv') return Buffer.from(csvYaz(tablo), 'utf8');
  const w = new ExcelJS.Workbook(), s = w.addWorksheet('Cari ekstre');
  s.addRows(tablo);
  s.columns.forEach((c, i) => { c.width = [18, 22, 28, 26, 45, 14, 22, 22, 22][i]; c.numFmt = '@'; });
  for (const n of [1, 4, tablo.findIndex(r => r[0] === 'Fiş no') + 1]) {
    s.getRow(n).font = { bold: true };
    s.getRow(n).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD4AF37' } };
  }
  return Buffer.from(await w.xlsx.writeBuffer());
}
