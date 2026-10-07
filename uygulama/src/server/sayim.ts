// Stok sayımı servisi. Sayım kalemleri taslaktır; stok hareketi yalnız onayda,
// istenirse mevcut "stok düzeltme" fişiyle ve tek transaction içinde yazılır.
import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { D, SIFIR, hata, hassasiyetKontrol, sayi } from '../shared/sayi';
import type { Kullanici } from '../shared/kimlik';
import type { Fis } from '../shared/tipler';
import type { PartiSatir, Sayim, SayimKalemi, SayimKarsilastirma, SayimOnayGirdisi, SayimSonucu, TekilSatir } from '../shared/sayim';

type Satir = Record<string, unknown>;
type Tur = 'tekil' | 'gram' | 'adet';
const simdiIso = () => new Date().toISOString();
const kisaMetin = (v: unknown, alan: string, zorunlu = true) => {
  const m = typeof v === 'string' ? v.trim() : '';
  if (zorunlu && !m) hata(`${alan} gerekli.`);
  if (m.length > 500) hata(`${alan} en fazla 500 karakter.`);
  return m;
};

export interface SayimBagimliliklari {
  db: DatabaseSync;
  stokDuzeltme: (g: { urunId: string; miktar: string; aciklama: string }) => Fis;
}

export class SayimServisi {
  constructor(private readonly b: SayimBagimliliklari) {}
  private get db() { return this.b.db; }

  private satir(r: Satir): Sayim {
    return {
      id: String(r.id), ad: String(r.ad), aciklama: String(r.aciklama), durum: String(r.durum) as Sayim['durum'],
      acilis: String(r.acilis), acanAd: String(r.acan_ad), bitis: r.bitis ? String(r.bitis) : null, bitirenAd: r.bitiren_ad ? String(r.bitiren_ad) : null,
      kalemSayisi: Number(r.kalem_sayisi ?? 0),
    };
  }

  liste(): Sayim[] {
    return (this.db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM sayim_kalem k WHERE k.sayim_id = s.id) AS kalem_sayisi FROM sayim s ORDER BY s.acilis DESC`).all() as Satir[]).map(r => this.satir(r));
  }

  private kayit(id: string): Satir {
    const r = this.db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM sayim_kalem k WHERE k.sayim_id = s.id) AS kalem_sayisi FROM sayim s WHERE s.id = ?`).get(id) as Satir | undefined;
    if (!r) return hata('Sayım bulunamadı.');
    return r;
  }

  private acikKayit(id: string): Satir {
    const r = this.kayit(id);
    if (r.durum !== 'acik') hata('Bu sayım kapanmış; yeni kalem eklenemez.');
    return r;
  }

  private kalemler(id: string): SayimKalemi[] {
    return (this.db.prepare(`SELECT k.*, u.ad, u.barkod, u.tur FROM sayim_kalem k JOIN urun u ON u.id = k.urun_id WHERE k.sayim_id = ? ORDER BY k.zaman DESC`).all(id) as Satir[])
      .map(r => ({ urunId: String(r.urun_id), ad: String(r.ad), barkod: String(r.barkod), tur: String(r.tur) as Tur, miktar: String(r.miktar), zaman: String(r.zaman), kullaniciAd: String(r.kullanici_ad) }));
  }

  ayrinti(id: string): Sayim {
    const r = this.kayit(id);
    const s = this.satir(r);
    s.kalemler = this.kalemler(id);
    if (s.durum === 'acik') { s.karsilastirma = this.karsilastir(id); s.sonuc = null; }
    else {
      s.sonuc = r.sonuc ? JSON.parse(String(r.sonuc)) as SayimSonucu : null;
      s.karsilastirma = s.sonuc?.karsilastirma;
    }
    return s;
  }

  ac(g: { ad: string; aciklama?: string }, k: Kullanici | null): Sayim {
    const ad = kisaMetin(g.ad, 'Sayım adı');
    if (ad.length > 100) hata('Sayım adı en fazla 100 karakter.');
    const aciklama = kisaMetin(g.aciklama ?? '', 'Açıklama', false);
    if (this.db.prepare(`SELECT 1 FROM sayim WHERE durum = 'acik'`).get()) hata('Açık bir sayım var. Önce onu onaylayın veya iptal edin.');
    const id = randomUUID();
    this.db.prepare(`INSERT INTO sayim (id, ad, aciklama, durum, acilis, acan_id, acan_ad) VALUES (?, ?, ?, 'acik', ?, ?, ?)`).run(id, ad, aciklama, simdiIso(), k?.id ?? null, k?.ad ?? 'Yerel');
    return this.ayrinti(id);
  }

  okut(id: string, barkod: string, k: Kullanici | null) {
    this.acikKayit(id);
    const kod = String(barkod ?? '').trim().toUpperCase();
    if (!kod) hata('Barkod gerekli.');
    const u = this.db.prepare('SELECT id, ad, barkod, tur FROM urun WHERE barkod = ? AND NOT EXISTS (SELECT 1 FROM urun_silme s WHERE s.urun_id=urun.id)').get(kod) as Satir | undefined;
    if (!u) return hata(`"${kod}" barkodlu ürün bulunamadı.`);
    if (u.tur !== 'tekil') hata(`${String(u.ad)} bir parti/ziynet kalemi; miktarını sayım listesinden girin.`);
    const once = this.db.prepare('SELECT zaman FROM sayim_kalem WHERE sayim_id = ? AND urun_id = ?').get(id, String(u.id)) as Satir | undefined;
    if (once) hata(`${String(u.ad)} (${kod}) bu sayımda zaten okutuldu.`);
    this.db.prepare('INSERT INTO sayim_kalem (sayim_id, urun_id, miktar, zaman, kullanici_ad) VALUES (?, ?, ?, ?, ?)').run(id, String(u.id), '1', simdiIso(), k?.ad ?? 'Yerel');
    const stok = this.stokHaritasi().simdi.get(String(u.id)) ?? SIFIR;
    return { urun: { id: String(u.id), ad: String(u.ad), barkod: String(u.barkod) }, stokta: stok.gt(0), sayim: this.ayrinti(id) };
  }

  miktar(id: string, urunId: string, miktarHam: string, k: Kullanici | null): Sayim {
    this.acikKayit(id);
    const u = this.db.prepare('SELECT id, ad, tur FROM urun WHERE id = ? AND NOT EXISTS (SELECT 1 FROM urun_silme s WHERE s.urun_id=urun.id)').get(urunId) as Satir | undefined;
    if (!u) return hata('Ürün bulunamadı.');
    if (u.tur === 'tekil') hata('Tekil ürünler barkod okutularak sayılır.');
    const m = sayi(miktarHam, 'Sayılan miktar');
    if (m.lt(0)) hata('Sayılan miktar negatif olamaz.');
    if (u.tur === 'adet' && !m.isInteger()) hata('Ziynet adedi tam sayı olmalı.');
    hassasiyetKontrol(m, u.tur === 'gram' ? 3 : 0, 'Sayılan miktar');
    this.db.prepare(`INSERT INTO sayim_kalem (sayim_id, urun_id, miktar, zaman, kullanici_ad) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(sayim_id, urun_id) DO UPDATE SET miktar = excluded.miktar, zaman = excluded.zaman, kullanici_ad = excluded.kullanici_ad`)
      .run(id, urunId, m.toString(), simdiIso(), k?.ad ?? 'Yerel');
    return this.ayrinti(id);
  }

  kalemSil(id: string, urunId: string): Sayim {
    this.acikKayit(id);
    const r = this.db.prepare('DELETE FROM sayim_kalem WHERE sayim_id = ? AND urun_id = ?').run(id, urunId);
    if (!Number(r.changes)) hata('Bu kalem sayımda yok.');
    return this.ayrinti(id);
  }

  /** Ürün başına stok hareketlerini zamanla birlikte okur. */
  private stokHaritasi() {
    const hareketler = new Map<string, { miktar: ReturnType<typeof D>; zaman: string }[]>();
    const simdi = new Map<string, ReturnType<typeof D>>();
    for (const r of this.db.prepare('SELECT s.urun_id, s.miktar, f.zaman FROM stok_hareket s JOIN fis f ON f.id = s.fis_id ORDER BY s.id').iterate() as Iterable<Satir>) {
      const id = String(r.urun_id); const m = D(String(r.miktar));
      (hareketler.get(id) ?? hareketler.set(id, []).get(id)!).push({ miktar: m, zaman: String(r.zaman) });
      simdi.set(id, (simdi.get(id) ?? SIFIR).plus(m));
    }
    const an = (id: string, zaman: string) => (hareketler.get(id) ?? []).filter(h => h.zaman <= zaman).reduce((a, h) => a.plus(h.miktar), SIFIR);
    const sonGiris = (id: string) => (hareketler.get(id) ?? []).filter(h => h.miktar.gt(0)).at(-1)?.zaman ?? '';
    return { simdi, an, sonGiris };
  }

  karsilastir(id: string): SayimKarsilastirma {
    const s = this.kayit(id);
    const acilis = String(s.acilis);
    const stok = this.stokHaritasi();
    const urunler = this.db.prepare('SELECT id, ad, barkod, tur FROM urun WHERE NOT EXISTS (SELECT 1 FROM urun_silme s WHERE s.urun_id=urun.id)').all() as Satir[];
    const sayilan = new Map(this.kalemler(id).map(k => [k.urunId, k]));
    const tekil: SayimKarsilastirma['tekil'] = { eslesen: [], eksik: [], fazla: [], sonradanGirdi: [] };
    const partiler: PartiSatir[] = [];
    const sayilmayanPartiler: SayimKarsilastirma['sayilmayanPartiler'] = [];
    for (const u of urunler) {
      const uid = String(u.id); const tur = String(u.tur) as Tur;
      const temel: TekilSatir = { urunId: uid, ad: String(u.ad), barkod: String(u.barkod) };
      const k = sayilan.get(uid); const simdi = stok.simdi.get(uid) ?? SIFIR;
      if (tur === 'tekil') {
        if (k) {
          const okutmaAni = stok.an(uid, k.zaman);
          if (okutmaAni.gt(0)) tekil.eslesen.push({ ...temel, zaman: k.zaman, not: simdi.gt(0) ? undefined : 'Okutmadan sonra stoktan çıktı' });
          else if (simdi.gt(0)) tekil.eslesen.push({ ...temel, zaman: k.zaman, not: 'Okutmadan sonra stoğa girdi' });
          else tekil.fazla.push({ ...temel, zaman: k.zaman, not: 'Sistemde stokta görünmüyor' });
        } else if (simdi.gt(0)) {
          if (stok.sonGiris(uid) > acilis) tekil.sonradanGirdi.push({ ...temel, not: 'Sayım açıldıktan sonra stoğa girdi' });
          else tekil.eksik.push(temel);
        }
      } else if (k) {
        const beklenen = stok.an(uid, k.zaman);
        partiler.push({ ...temel, tur, sayilan: k.miktar, beklenen: beklenen.toString(), fark: D(k.miktar).minus(beklenen).toString(), zaman: k.zaman });
      } else if (!simdi.isZero()) {
        sayilmayanPartiler.push({ ...temel, tur, miktar: simdi.toString() });
      }
    }
    const sirala = <T extends { ad: string }>(a: T[]) => a.sort((x, y) => x.ad.localeCompare(y.ad, 'tr'));
    Object.values(tekil).forEach(sirala); sirala(partiler); sirala(sayilmayanPartiler);
    const farkVar = tekil.eksik.length > 0 || tekil.fazla.length > 0 || partiler.some(p => !D(p.fark).isZero());
    return { zaman: simdiIso(), tekil, partiler, sayilmayanPartiler, farkVar };
  }

  onayla(id: string, g: SayimOnayGirdisi, k: Kullanici | null): Sayim {
    if (k && !['yonetici', 'muhasebe'].includes(k.rol)) hata('Sayım onayı için muhasebe veya yönetici yetkisi gerekli.');
    const s = this.acikKayit(id);
    const aciklama = kisaMetin(g.aciklama, 'Onay açıklaması');
    const farkAciklama = kisaMetin(g.farkAciklama ?? '', 'Fark açıklaması', false);
    if (!Number(s.kalem_sayisi)) hata('Hiç kalem sayılmadı. Boş sayımı iptal edin.');
    const karsilastirma = this.karsilastir(id);
    if (karsilastirma.farkVar && !farkAciklama) hata('Sayım farkı var; farkın gerekçesini yazın.');
    const duzeltmeFisleri: SayimSonucu['duzeltmeFisleri'] = [];
    if (g.duzelt) {
      const ad = String(s.ad);
      const yaz = (urunId: string, urunAd: string, miktar: string, neden: string) => {
        const f = this.b.stokDuzeltme({ urunId, miktar, aciklama: `Sayım “${ad}”: ${neden}` });
        duzeltmeFisleri.push({ fisId: f.id, no: f.no, urunId, ad: urunAd, miktar });
      };
      for (const e of karsilastirma.tekil.eksik) yaz(e.urunId, e.ad, '-1', 'bulunamadı');
      for (const p of karsilastirma.partiler) if (!D(p.fark).isZero()) yaz(p.urunId, p.ad, p.fark, `sayılan ${p.sayilan}, beklenen ${p.beklenen}`);
    }
    const sonuc: SayimSonucu = { karsilastirma, duzeltildi: !!g.duzelt, duzeltmeFisleri, farkAciklama, aciklama };
    this.db.prepare(`UPDATE sayim SET durum = 'onaylandi', bitis = ?, bitiren_id = ?, bitiren_ad = ?, sonuc = ? WHERE id = ?`).run(simdiIso(), k?.id ?? null, k?.ad ?? 'Yerel', JSON.stringify(sonuc), id);
    return this.ayrinti(id);
  }

  iptal(id: string, aciklamaHam: string, k: Kullanici | null): Sayim {
    this.acikKayit(id);
    const aciklama = kisaMetin(aciklamaHam, 'İptal gerekçesi');
    const sonuc: SayimSonucu = { karsilastirma: this.karsilastir(id), duzeltildi: false, duzeltmeFisleri: [], farkAciklama: '', aciklama };
    this.db.prepare(`UPDATE sayim SET durum = 'iptal', bitis = ?, bitiren_id = ?, bitiren_ad = ?, sonuc = ? WHERE id = ?`).run(simdiIso(), k?.id ?? null, k?.ad ?? 'Yerel', JSON.stringify(sonuc), id);
    return this.ayrinti(id);
  }
}
