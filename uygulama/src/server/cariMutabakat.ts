import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { D, hassasiyetKontrol, pozitif, hata } from '../shared/sayi';
import { BIRIMLER, cariHesap, type BirimKod, type FisTur } from '../shared/tipler';
import type { AcikKalem, CariMutabakat, MahsupGirdisi } from '../shared/cariMutabakat';
import { takvimTarihi } from './istekSemalari';
type R = Record<string, any>;
const simdi = () => new Date().toISOString();
const gerekce = (v: string) => { if (!v?.trim() || v.length > 500) hata('Açıklama gerekli (en fazla 500 karakter).'); return v.trim(); };

/** İptal fişleri sıfırladığı için aktif özgün fişlerin neti gerçek cari bakiyesine eşittir. */
export function cariMutabakat(db: DatabaseSync, cariId: string): CariMutabakat {
  const rows = db.prepare(`SELECT f.id,f.no,f.tur,f.tarih,f.aciklama,h.birim,h.miktar FROM hareket h JOIN fis f ON f.id=h.fis_id
    WHERE h.hesap=? AND f.ters_fis_id IS NULL AND f.tur!='ters' ORDER BY f.no,h.id`).all(cariHesap(cariId)) as R[];
  const kalemler: AcikKalem[] = []; const map = new Map<string, AcikKalem>();
  for (const r of rows) {
    const k = r.id + ':' + r.birim; let a = map.get(k);
    if (!a) { a = { fisId: r.id, no: r.no, tur: r.tur as FisTur, tarih: r.tarih, aciklama: r.aciklama,
      birim: r.birim, miktar: '0', eslesen: '0', kalan: '0', vade: null, gecikmis: false }; map.set(k,a); kalemler.push(a); }
    a.miktar = D(a.miktar).plus(r.miktar).toString();
  }
  const tahsisler = (db.prepare(`SELECT t.*,p.no AS pno,n.no AS nno,p.ters_fis_id AS piptal,n.ters_fis_id AS niptal,i.aciklama AS iptal
    FROM cari_tahsis t JOIN fis p ON p.id=t.pozitif_fis JOIN fis n ON n.id=t.negatif_fis LEFT JOIN tahsis_iptal i ON i.tahsis_id=t.id
    WHERE p.cari_id=? ORDER BY t.zaman,t.rowid`).all(cariId) as R[]).map(r => ({ id: r.id, pozitifFisId: r.pozitif_fis, negatifFisId: r.negatif_fis,
      pozitifNo: r.pno, negatifNo: r.nno, birim: r.birim as BirimKod, miktar: r.miktar, aciklama: r.aciklama, zaman: r.zaman,
      aktif: !r.piptal && !r.niptal && !r.iptal, iptalNedeni: r.iptal ?? (r.piptal || r.niptal ? 'Bağlı fiş iptal edildi' : null) }));
  for (const t of tahsisler.filter(t => t.aktif)) for (const id of [t.pozitifFisId,t.negatifFisId]) {
    const a = map.get(id+':'+t.birim); if (a) a.eslesen = D(a.eslesen).plus(t.miktar).toString();
  }
  const vadeler = (db.prepare(`SELECT v.* FROM cari_vade v JOIN fis f ON f.id=v.fis_id WHERE f.cari_id=? ORDER BY v.id`).all(cariId) as R[])
    .map(r => ({ fisId: r.fis_id, birim: r.birim as BirimKod, tarih: r.tarih, aciklama: r.aciklama, zaman: r.zaman }));
  for (const v of vadeler) { const a = map.get(v.fisId+':'+v.birim); if (a) a.vade=v.tarih; }
  const bakiye: CariMutabakat['bakiye'] = {}; const bugun = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
  for (const a of kalemler) {
    const d = D(a.miktar); const kalan = d.abs().minus(a.eslesen);
    if (kalan.lt(0)) hata('Cari eşleştirme toplamı fiş miktarını aşıyor.');
    a.kalan = kalan.times(d.isNegative() ? -1 : 1).toFixed(BIRIMLER[a.birim].ondalik);
    a.gecikmis = !kalan.isZero() && !!a.vade && a.vade < bugun;
    bakiye[a.birim] = D(bakiye[a.birim] ?? '0').plus(a.kalan).toFixed(BIRIMLER[a.birim].ondalik);
  }
  for (const b of Object.keys(bakiye) as BirimKod[]) if (D(bakiye[b]!).isZero()) delete bakiye[b];
  return { kalemler: kalemler.filter(a => !D(a.miktar).isZero()), tahsisler, vadeler, bakiye };
}

/** Mahsup bir eşleştirmedir; deftere ikinci kez para hareketi yazmaz. Çağıran transaction açar. */
export function mahsupKaydet(db: DatabaseSync, g: MahsupGirdisi) {
  const aciklama = gerekce(g.aciklama);
  if (!Object.hasOwn(BIRIMLER, g.birim)) hata('Mahsup birimi geçersiz.');
  const miktar = hassasiyetKontrol(pozitif(g.miktar,'Mahsup miktarı'),BIRIMLER[g.birim].ondalik,'Mahsup miktarı');
  const p = db.prepare('SELECT cari_id FROM fis WHERE id=?').get(g.pozitifFisId) as R | undefined;
  const n = db.prepare('SELECT cari_id FROM fis WHERE id=?').get(g.negatifFisId) as R | undefined;
  if (!p?.cari_id || p.cari_id!==n?.cari_id) hata('İki fiş aynı cari hesabına ait olmalı.');
  const acik = cariMutabakat(db,p!.cari_id).kalemler;
  const a = acik.find(a => a.fisId===g.pozitifFisId && a.birim===g.birim);
  const b = acik.find(a => a.fisId===g.negatifFisId && a.birim===g.birim);
  if (!a || !b || D(a.kalan).lte(0) || D(b.kalan).gte(0)) hata('Aynı birimde aktif alacak ve borç kalemi seçin.');
  if (miktar.gt(a!.kalan) || miktar.gt(D(b!.kalan).abs())) hata('Mahsup miktarı kalan açık miktarı aşıyor.');
  const id = randomUUID(); db.prepare('INSERT INTO cari_tahsis VALUES (?,?,?,?,?,?,?)').run(id,g.pozitifFisId,g.negatifFisId,g.birim,miktar.toString(),aciklama,simdi());
  return { id };
}
export function mahsupIptal(db: DatabaseSync, id: string, aciklama: string) {
  const r = db.prepare(`SELECT t.id FROM cari_tahsis t JOIN fis p ON p.id=t.pozitif_fis JOIN fis n ON n.id=t.negatif_fis
    LEFT JOIN tahsis_iptal i ON i.tahsis_id=t.id WHERE t.id=? AND i.tahsis_id IS NULL AND p.ters_fis_id IS NULL AND n.ters_fis_id IS NULL`).get(id);
  if (!r) hata('Aktif mahsup bulunamadı.');
  db.prepare('INSERT INTO tahsis_iptal VALUES (?,?,?)').run(id,gerekce(aciklama),simdi()); return { id };
}
export function vadeKaydet(db: DatabaseSync, g: { fisId: string; birim: BirimKod; tarih: string; aciklama: string }) {
  const r = db.prepare('SELECT cari_id,tarih FROM fis WHERE id=?').get(g.fisId) as R | undefined;
  if (!r?.cari_id) hata('Cari fişi bulunamadı.');
  if (!takvimTarihi(g.tarih) || g.tarih < r!.tarih) hata('Vade geçerli bir tarih olmalı ve fiş tarihinden önce olamaz.');
  const a = cariMutabakat(db,r!.cari_id).kalemler.find(a => a.fisId===g.fisId && a.birim===g.birim);
  if (!a || D(a.kalan).isZero()) hata('Vade için açık bir cari kalemi seçin.');
  db.prepare('INSERT INTO cari_vade (fis_id,birim,tarih,aciklama,zaman) VALUES (?,?,?,?,?)').run(g.fisId,g.birim,g.tarih,gerekce(g.aciklama),simdi());
  return { fisId: g.fisId, tarih: g.tarih };
}
