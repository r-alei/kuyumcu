import { ayMi, ayinGunu, type SabitGider, type SabitGiderGirdisi, type SabitGiderDonemi, type SabitGiderIsle } from '../shared/sabitGider';
import type { GiderKategori, GiderGirdisi, KarRaporu } from '../shared/gider';
import type { PosTerminal, PosTaksit, PosYatisGirdisi } from '../shared/pos';
// Mağaza servisi: iş kurallarını (shared/) veritabanına bağlar.
// Her yazma işlemi tek bir veritabanı işlemi (transaction) içinde yapılır: ya hepsi kaydedilir ya hiçbiri.
import { createHash, randomUUID } from 'node:crypto';
import type { AktarimOnizleme } from '../shared/urunAktarim';
import type { CariOdemeOzeti } from '../shared/cariOdemeOzeti';
import { ayniOlcu, olcuDuzeltmesi, urunOlcusu, type OlcuDuzeltmeOnayi, type OlcuDuzeltmesi } from '../shared/urunOlcu';
import { DatabaseSync } from 'node:sqlite';
import { kurAl, urunFiyati, type FiyatSonucu } from '../shared/fiyat';
import { SARRAFIYE_KAPANIS_KAYNAK, SARRAFIYE_KAYNAK, sarrafiyeKaynagiMi } from '../shared/sarrafiye';
import {
  LOT_HAS,
  cariTaslagi,
  cariAcilisTaslagi,
  type CariAcilisGirdisi,
  kasaTaslagi,
  satisTaslagi,
  stokDuzeltmeTaslagi,
  stokGirisTaslagi,
  tersTaslagi,
  type BorcGirdisi,
  type CariGirdisi,
  type FisTaslagi,
  type KasaGirdisi,
  type SatisGirdisi,
} from '../shared/fis';
import { bakiyeHesapla, genelRapor } from '../shared/rapor';
import { D, SIFIR, hata, pozitif, sayi, hassasiyetKontrol, negatifOlmayan } from '../shared/sayi';
import {
  BIRIMLER,
  FIYAT_YONTEMLERI,
  HESAP_BANKA,
  HESAP_KASA,
  KUR_KODLARI,
  VARSAYILAN_AYARLAR,
  ZIYNET_BIRIMLERI,
  birimMi,
  paraMi,
  cariHesap,
  type Ayarlar,
  type Bakiyeler,
  type BirimKod,
  type Cari,
  type CariTur,
  type Fis,
  type FisTur,
  type Hareket,
  type Kur,
  type KurKod,
  type Kurlar,
  type ParaBirimi,
  type StokHareketi,
  type Urun,
  type UrunDurumlu,
} from '../shared/tipler';
import { SEMA, SEMA_SURUMU } from './sema';
import { semaGecisi } from './gecis';
import { malAlisTaslagi, type MalAlisGirdisi, type AlisMaliyeti } from '../shared/malAlisi';
import { cikisMaliyeti, partiDurumu } from './partiMaliyeti';
import { bosIadeAraliklari, iadeTahsisleri, type IadeGirdisi } from '../shared/iade';
import { cariMutabakat, mahsupKaydet, mahsupIptal, vadeKaydet } from './cariMutabakat';
import type { Kapanis, KapanisGirdisi, TarihliDefter } from '../shared/kapanis';
import type { ParaHesabi, ParaHesabiGirdisi, TransferGirdisi } from '../shared/paraHesabi';
import type { Kullanici } from '../shared/kimlik';
import { takvimTarihi } from './istekSemalari';
import type { MahsupGirdisi } from '../shared/cariMutabakat';
import { SayimServisi } from './sayim';
import type { SayimOnayGirdisi } from '../shared/sayim';

type Satir = Record<string, unknown>;
const simdiIso = () => new Date().toISOString();
const bugun = (d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const metin = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const degisimIadeTutari = (ozet: unknown) => ozet ? D(String(JSON.parse(String(ozet)).toplam)).toFixed(2) : '0.00';

export interface UrunGirdisi {
  barkod?: string;
  ad: string;
  grupId: string | null;
  ayar: string;
  gram: string;
  yontem?: Urun['yontem'];
  deger?: string | null;
  /** Toptancıdan alındıysa borç bilgisi; yoksa açılış/mevcut stok. */
  borc?: BorcGirdisi | null;
  olcuDuzeltme?: OlcuDuzeltmeOnayi;
}

export class Magaza {
  readonly db: DatabaseSync;
  private kurDinleyicileri = new Set<() => void>();

  kurDegisiminiDinle(fn: () => void): () => void {
    this.kurDinleyicileri.add(fn);
    return () => { this.kurDinleyicileri.delete(fn); };
  }

  piyasaDegisiminiBildir(): void {
    queueMicrotask(() => { for (const dinle of this.kurDinleyicileri) { try { dinle(); } catch { /* Kopan istemci finansal kaydı etkileyemez. */ } } });
  }

  constructor(readonly yol: string) {
    this.db = new DatabaseSync(yol);
    this.db.exec(SEMA);
    const surum = this.db.prepare('SELECT surum FROM sema').get() as Satir | undefined;
    if (!surum) this.db.prepare('INSERT INTO sema (surum) VALUES (?)').run(SEMA_SURUMU);
    try { semaGecisi(this.db, surum ? yol : ':memory:', surum ? Number(surum.surum) : 0); }
    catch (e) { this.db.close(); throw e; }
    this.temelKayitlar();
  }

  kapat() {
    this.kurDinleyicileri.clear();
    this.db.close();
  }

  /** Ziynet ve has altın partilerini oluşturur (bir kez). */
  private temelKayitlar() {
    const ekle = this.db.prepare(
      `INSERT OR IGNORE INTO urun (id, tur, barkod, ad, birim, milyem, ayar, lot_anahtar, olusturma) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const b of ZIYNET_BIRIMLERI) {
      ekle.run(randomUUID(), 'adet', `ZIYNET-${b}`, BIRIMLER[b].ad, b, null, null, `LOT:ZIYNET:${b}`, simdiIso());
    }
    ekle.run(randomUUID(), 'gram', 'HAS-ALTIN', 'Has altın (külçe/gram)', null, 1000, 'HAS', LOT_HAS, simdiIso());
  }

  private islem<T>(fn: () => T): T {
    if (this.db.isTransaction) return fn();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const sonuc = fn();
      this.db.exec('COMMIT');
      return sonuc;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  denetimli<T>(fn: () => T): T { return this.islem(fn); }

  tekrarGuvenli<T>(anahtar: string, kapsam: string, govde: unknown, fn: () => T): T {
    if (!/^[a-zA-Z0-9-]{16,100}$/.test(anahtar)) hata('Geçerli işlem anahtarı gerekli.');
    const sabit = (v: any): any => Array.isArray(v) ? v.map(sabit) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sabit(v[k])])) : v;
    const metin = JSON.stringify(sabit(govde ?? {}));
    return this.islem(() => {
      const r = this.db.prepare('SELECT * FROM istek WHERE anahtar = ?').get(anahtar) as Satir | undefined;
      if (r) {
        if (r.kapsam !== kapsam || r.govde !== metin) hata('İşlem anahtarı farklı bir istek için kullanılmış.');
        return JSON.parse(String(r.yanit)) as T;
      }
      const yanit = fn();
      this.db.prepare('INSERT INTO istek VALUES (?, ?, ?, ?)').run(anahtar, kapsam, metin, JSON.stringify(yanit));
      return yanit;
    });
  }

  // -------------------------------------------------------------------------
  // Ayarlar
  // -------------------------------------------------------------------------

  ayarlar(): Ayarlar {
    const r = this.db.prepare(`SELECT deger FROM ayar WHERE anahtar = 'genel'`).get() as Satir | undefined;
    if (!r) return structuredClone(VARSAYILAN_AYARLAR);
    const kayitli = JSON.parse(String(r.deger)) as Partial<Ayarlar>;
    const v = structuredClone(VARSAYILAN_AYARLAR);
    return {
      ...v,
      ...kayitli,
      ziynetHas: { ...v.ziynetHas, ...kayitli.ziynetHas },
      etiket: { ...v.etiket, ...kayitli.etiket },
      kurKaynagi: { ...v.kurKaynagi, ...kayitli.kurKaynagi },
    };
  }

  ayarlarKaydet(a: Ayarlar): Ayarlar {
    a = structuredClone(a);
    if (!a.dukkanAdi?.trim()) hata('Dükkân adı gerekli.');
    a.dukkanAdi = a.dukkanAdi.trim();
    if (!Array.isArray(a.ayarlar) || !a.ayarlar.length) hata('En az bir ayar satırı gerekli.');
    const ayarAdlari = new Set<string>();
    for (const s of a.ayarlar) {
      if (!String(s.ayar ?? '').trim()) hata('Ayar adı boş olamaz.');
      if (ayarAdlari.has(s.ayar)) hata(`"${s.ayar}" ayarı iki kez tanımlı.`);
      ayarAdlari.add(s.ayar);
      for (const [alan, deger] of [['Milyem', s.milyem], ['Satış milyemi', s.satisMilyem], ['Hurda milyemi', s.hurdaMilyem]] as const) {
        if (!Number.isInteger(deger) || deger <= 0 || deger > 1500) hata(`${s.ayar} ayar: ${alan} 1–1500 arası tam sayı olmalı.`);
      }
      if (s.milyem > 1000 || s.hurdaMilyem > 1000) hata(`${s.ayar} ayar: milyem ve hurda milyemi 1000'i aşamaz.`);
    }
    const grupIdleri = new Set<string>();
    for (const g of a.gruplar ?? []) {
      if (!g.id?.trim() || !g.ad?.trim()) hata('Ürün grubunun adı boş olamaz.');
      if (grupIdleri.has(g.id)) hata(`"${g.ad}" grubu iki kez tanımlı.`);
      grupIdleri.add(g.id);
      if (!(g.yontem in FIYAT_YONTEMLERI)) hata(`${g.ad}: fiyat yöntemi geçersiz.`);
      if (g.deger !== '' && g.deger !== undefined) {
        const deger = negatifOlmayan(g.deger, `${g.ad} değeri`);
        if (g.yontem !== 'gramTl' && deger.isZero()) hata(`${g.ad}: fiyat değeri sıfırdan büyük olmalı.`);
        g.deger = deger.toString();
      }
    }
    for (const b of ZIYNET_BIRIMLERI) a.ziynetHas[b] = pozitif(a.ziynetHas?.[b], `${BIRIMLER[b].ad} has karşılığı`).toString();
    if (!Number.isFinite(a.kurMaxDakika) || a.kurMaxDakika < 1) hata('Kur geçerlilik süresi en az 1 dakika olmalı.');
    const k = a.kurKaynagi;
    k.doviz ??= 'tcmb';
    if (!['elle', 'tcmb', 'truncgil'].includes(k.doviz)) hata('Döviz kaynağı geçersiz.');
    if (!['elle', 'csv', 'bingolder', 'sarrafiye'].includes(k.tur)) hata('Kur kaynağı türü geçersiz.');
    if (k.tur === 'csv' && !/^https:\/\//i.test(k.url ?? '')) hata('Kur kaynağı bağlantısı https:// ile başlamalı.');
    if (!Number.isFinite(k.yenilemeDakika) || k.yenilemeDakika < 1) hata('Yenileme aralığı en az 1 dakika olmalı.');
    this.db.prepare(`INSERT INTO ayar (anahtar, deger) VALUES ('genel', ?) ON CONFLICT(anahtar) DO UPDATE SET deger = excluded.deger`).run(JSON.stringify(a));
    return this.ayarlar();
  }

  // -------------------------------------------------------------------------
  // Kurlar
  // -------------------------------------------------------------------------

  kurlar(): Kurlar {
    const sonuc: Kurlar = {};
    for (const r of this.db.prepare('SELECT * FROM kur').all() as Satir[]) {
      const kod = String(r.kod) as KurKod;
      sonuc[kod] = { kod, alis: String(r.alis), satis: String(r.satis), zaman: String(r.zaman), kaynak: String(r.kaynak) };
    }
    return sonuc;
  }

  kurKaydet(liste: { kod: string; alis: unknown; satis: unknown }[], kaynak: string, zaman = simdiIso(), secenek: { yalnizFiyatDegisimi?: boolean; kaynakZamanlari?: Partial<Record<KurKod, string>>; kaynaklar?: Partial<Record<KurKod, string>> } = {}): Kurlar {
    if (!Array.isArray(liste) || !liste.length) hata('Kaydedilecek kur yok.');
    if (new Set(liste.map(k => k.kod)).size !== liste.length) hata('Aynı kur kodu birden fazla kez gönderilemez.');
    const hazir: Kur[] = liste.map((k) => {
      if (!KUR_KODLARI.includes(k.kod as KurKod)) return hata(`Kur kodu geçersiz: ${k.kod}`);
      const ad = BIRIMLER[k.kod as KurKod].ad;
      const alis = pozitif(k.alis, `${ad} alış`);
      const satis = pozitif(k.satis, `${ad} satış`);
      if (alis.gt(satis)) hata(`${ad}: alış fiyatı satıştan büyük olamaz.`);
      const hane = k.kod === 'USD' || k.kod === 'EUR' ? 4 : 2;
      if (D(alis.toFixed(hane)).lte(0) || D(satis.toFixed(hane)).lte(0)) hata(`${ad}: fiyat hassasiyet sınırının altında.`);
      return { kod: k.kod as KurKod, alis: alis.toFixed(hane), satis: satis.toFixed(hane), zaman: secenek.kaynakZamanlari?.[k.kod as KurKod] ?? zaman, kaynak: secenek.kaynaklar?.[k.kod as KurKod] ?? kaynak };
    });
    this.islem(() => {
      const onceki = secenek.yalnizFiyatDegisimi ? this.kurlar() : {};
      const yaz = this.db.prepare(
        `INSERT INTO kur (kod, alis, satis, zaman, kaynak) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(kod) DO UPDATE SET alis = excluded.alis, satis = excluded.satis, zaman = excluded.zaman, kaynak = excluded.kaynak`,
      );
      const gecmis = this.db.prepare('INSERT INTO kur_gecmis (kod, alis, satis, zaman, kaynak) VALUES (?, ?, ?, ?, ?)');
      for (const k of hazir) {
        yaz.run(k.kod, k.alis, k.satis, k.zaman, k.kaynak);
        const eski = onceki[k.kod];
        if (!eski || eski.kaynak !== k.kaynak || !D(eski.alis).eq(k.alis) || !D(eski.satis).eq(k.satis)) {
          gecmis.run(k.kod, k.alis, k.satis, k.zaman, k.kaynak);
        }
      }
    });
    // Dış denetim transaction'ı da sonuçlansın; SSE yalnız son kayıtlı durumu okur.
    this.piyasaDegisiminiBildir();
    return this.kurlar();
  }

  kurGecmisi(kod: string, limit = 50) {
    if (!KUR_KODLARI.includes(kod as KurKod)) hata('Kur kodu geçersiz.');
    return (this.db.prepare('SELECT kod, alis, satis, zaman, kaynak FROM kur_gecmis WHERE kod = ? ORDER BY id DESC LIMIT ?').all(kod, limit) as Satir[]).map(
      (r) => ({ kod: String(r.kod), alis: String(r.alis), satis: String(r.satis), zaman: String(r.zaman), kaynak: String(r.kaynak) }),
    );
  }

  /** Aynı kaynağın son farklı satış fiyatı. Aynı fiyatın tekrar okunması yönü silmez. */
  kurOncekiFiyatlar(kurlar = this.kurlar()): Kurlar {
    const oncekiler: Kurlar = {};
    const sorgu = this.db.prepare(`SELECT kod, alis, satis, zaman, kaynak FROM kur_gecmis
      WHERE kod = ? AND kaynak IN (?, ?) AND zaman <= ? AND satis <> ? ORDER BY zaman DESC, id DESC`);
    for (const kur of Object.values(kurlar)) {
      if (!kur) continue;
      // Canlı Bingöl fiyatı ile aynı yayının kapanış fiyatı tek kaynak ailesidir.
      const [k1, k2] = sarrafiyeKaynagiMi(kur.kaynak) ? [SARRAFIYE_KAYNAK, SARRAFIYE_KAPANIS_KAYNAK] : [kur.kaynak, kur.kaynak];
      for (const r of sorgu.iterate(kur.kod, k1, k2, kur.zaman, kur.satis) as Iterable<Satir>) {
        // Eski iki haneli döviz kayıtları, dört haneli aynı fiyatla eşdeğer olabilir.
        if (D(String(r.satis)).eq(kur.satis)) continue;
        oncekiler[kur.kod] = { kod: kur.kod, alis: String(r.alis), satis: String(r.satis), zaman: String(r.zaman), kaynak: sarrafiyeKaynagiMi(kur.kaynak) ? kur.kaynak : String(r.kaynak) };
        break;
      }
    }
    return oncekiler;
  }

  // -------------------------------------------------------------------------
  // Cariler
  // -------------------------------------------------------------------------

  private cariSatir(r: Satir): Cari {
    return { id: String(r.id), ad: String(r.ad), telefon: metin(r.telefon), tur: String(r.tur) as CariTur, notlar: metin(r.notlar), olusturma: String(r.olusturma) };
  }

  cariler(): (Cari & { bakiye: Partial<Record<BirimKod, string>> })[] {
    const b = this.bakiyeler();
    return (this.db.prepare('SELECT * FROM cari ORDER BY ad COLLATE NOCASE').all() as Satir[]).map((r) => {
      const c = this.cariSatir(r);
      return { ...c, bakiye: b[cariHesap(c.id)] ?? {} };
    });
  }

  cari(id: string): Cari {
    const r = this.db.prepare('SELECT * FROM cari WHERE id = ?').get(id) as Satir | undefined;
    if (!r) return hata('Cari bulunamadı.');
    return this.cariSatir(r);
  }

  private cariDogrula(g: Partial<Cari>) {
    if (!g.ad?.trim()) hata('Cari adı gerekli.');
    if (!['musteri', 'toptanci', 'ikisi'].includes(g.tur ?? '')) hata('Cari türü geçersiz.');
  }

  cariEkle(g: Partial<Cari>): Cari {
    this.cariDogrula(g);
    const id = 'C' + randomUUID().slice(0, 8).toUpperCase();
    this.db.prepare('INSERT INTO cari (id, ad, telefon, tur, notlar, olusturma) VALUES (?, ?, ?, ?, ?, ?)').run(
      id, g.ad!.trim(), g.telefon?.trim() ?? '', g.tur!, g.notlar?.trim() ?? '', simdiIso(),
    );
    return this.cari(id);
  }

  cariGuncelle(id: string, g: Partial<Cari>): Cari {
    this.cari(id);
    this.cariDogrula(g);
    this.db.prepare('UPDATE cari SET ad = ?, telefon = ?, tur = ?, notlar = ? WHERE id = ?').run(g.ad!.trim(), g.telefon?.trim() ?? '', g.tur!, g.notlar?.trim() ?? '', id);
    return this.cari(id);
  }

  /** Tahsilatı satış, sonradan alınan para ve fiziksel altın olarak ayrı tutar. */
  cariOdemeOzeti(id: string): CariOdemeOzeti {
    this.cari(id);
    const kayitlar = this.db.prepare(`SELECT f.tur, f.ozet, i.ozet AS degisim_iade_ozet FROM fis f
      LEFT JOIN degisim_bag d ON d.satis_id=f.id LEFT JOIN fis i ON i.id=d.iade_id
      WHERE f.cari_id=? AND f.tur IN ('satis','cari') AND f.ters_fis_id IS NULL ORDER BY f.no`).all(id) as Satir[];
    let satisAdedi = 0, alinanTL = SIFIR, paraUstuTL = SIFIR, degisimIadeTL = SIFIR;
    const paralar = new Map<ParaBirimi, { tahsilat: ReturnType<typeof D>; odeme: ReturnType<typeof D> }>();
    const altinlar = new Map<BirimKod, { alinan: ReturnType<typeof D>; verilen: ReturnType<typeof D> }>();
    for (const kayit of kayitlar) {
      const o = JSON.parse(String(kayit.ozet)) as Record<string, unknown>;
      if (kayit.tur === 'satis') {
        satisAdedi++;
        const degisimIade = D(degisimIadeTutari(kayit.degisim_iade_ozet));
        alinanTL = alinanTL.plus(D(String(o.odenen)).minus(degisimIade));
        degisimIadeTL = degisimIadeTL.plus(degisimIade);
        paraUstuTL = paraUstuTL.plus(String(o.paraUstu ?? '0'));
        continue;
      }
      if (o.yon !== 'al' && o.yon !== 'ver') hata('Cari ödeme fişinin yönü geçersiz.');
      const birim = o.tur === 'hurda' ? 'HAS' : o.birim;
      if (!birimMi(birim)) return hata('Cari ödeme fişinin birimi geçersiz.');
      const miktar = D(String(o.tur === 'hurda' ? o.has : o.miktar));
      if (o.tur === 'para' && paraMi(birim)) {
        const p = paralar.get(birim) ?? { tahsilat: SIFIR, odeme: SIFIR };
        const alan = o.yon === 'al' ? 'tahsilat' : 'odeme';
        p[alan] = p[alan].plus(miktar); paralar.set(birim, p);
      } else if ((o.tur === 'altin' || o.tur === 'hurda') && !paraMi(birim)) {
        const a = altinlar.get(birim) ?? { alinan: SIFIR, verilen: SIFIR };
        const alan = o.yon === 'al' ? 'alinan' : 'verilen';
        a[alan] = a[alan].plus(miktar); altinlar.set(birim, a);
      } else hata('Cari ödeme fişinin işlem türü ve birimi uyuşmuyor.');
    }
    return {
      cariId: id, satisAdedi, satisAnindaAlinanTL: alinanTL.toFixed(2), degisimIadeKarsiligiTL: degisimIadeTL.toFixed(2), paraUstuTL: paraUstuTL.toFixed(2),
      sonrakiParaHareketleri: [...paralar].map(([birim, p]) => ({ birim, tahsilat: p.tahsilat.toFixed(BIRIMLER[birim].ondalik), odeme: p.odeme.toFixed(BIRIMLER[birim].ondalik) })),
      sonrakiAltinTeslimleri: [...altinlar].map(([birim, a]) => ({ birim, alinan: a.alinan.toFixed(BIRIMLER[birim].ondalik), verilen: a.verilen.toFixed(BIRIMLER[birim].ondalik) })),
    };
  }

  /** Cari ekstresi: her hareket ve birim bazında yürüyen bakiye. */
  cariEkstre(id: string, baslangic?: string, bitis?: string) {
    if ((baslangic && !takvimTarihi(baslangic)) || (bitis && !takvimTarihi(bitis)) || (baslangic && bitis && baslangic > bitis)) hata('Geçerli bir tarih aralığı seçin.');
    const cari = this.cari(id);
    const satirlar = this.db
      .prepare(
        `SELECT h.birim, h.miktar, h.tl_karsiligi, h.aciklama, f.id AS fis_id, f.no, f.tur, f.zaman, f.tarih, f.ters_fis_id, f.ters_edilen_fis_id
         FROM hareket h JOIN fis f ON f.id = h.fis_id WHERE h.hesap = ? ORDER BY f.no, h.id`,
      )
      .all(cariHesap(id)) as Satir[];
    const yuruyen: Partial<Record<BirimKod, ReturnType<typeof D>>> = {};
    const acilis: typeof yuruyen = {}, donem: typeof yuruyen = {};
    for (const r of satirlar) {
      if (baslangic && String(r.tarih) < baslangic) {
        const b = String(r.birim) as BirimKod;
        acilis[b] = (acilis[b] ?? SIFIR).plus(String(r.miktar));
      }
    }
    Object.assign(yuruyen, acilis);
    const hareketler = satirlar.filter(r => (!baslangic || String(r.tarih) >= baslangic) && (!bitis || String(r.tarih) <= bitis)).map((r) => {
      const birim = String(r.birim) as BirimKod;
      yuruyen[birim] = (yuruyen[birim] ?? SIFIR).plus(String(r.miktar));
      donem[birim] = (donem[birim] ?? SIFIR).plus(String(r.miktar));
      return {
        fisId: String(r.fis_id),
        fisNo: Number(r.no),
        fisTur: String(r.tur) as FisTur,
        zaman: String(r.zaman),
        tarih: String(r.tarih),
        birim,
        miktar: String(r.miktar),
        bakiye: yuruyen[birim]!.toFixed(BIRIMLER[birim].ondalik),
        aciklama: String(r.aciklama),
        iptal: Boolean(r.ters_fis_id) || Boolean(r.ters_edilen_fis_id),
      };
    });
    const yaz = (s: typeof yuruyen) => Object.fromEntries(Object.entries(s).filter(([,m]) => !m!.isZero()).map(([b,m]) => [b,m!.toFixed(BIRIMLER[b as BirimKod].ondalik)]));
    const sonuc = { cari, bakiye: this.bakiyeler()[cariHesap(id)] ?? {}, filtre: { baslangic: baslangic ?? null, bitis: bitis ?? null }, acilis: yaz(acilis), donemHareketi: yaz(donem), kapanis: yaz(yuruyen), hareketler };
    return { ...sonuc, ozetKimligi: createHash('sha256').update(JSON.stringify(sonuc)).digest('hex') };
  }

  // -------------------------------------------------------------------------
  // Ürünler ve stok
  // -------------------------------------------------------------------------

  private urunSatir(r: Satir): UrunDurumlu {
    return {
      id: String(r.id),
      tur: String(r.tur) as Urun['tur'],
      barkod: String(r.barkod),
      ad: String(r.ad),
      grupId: r.grup_id ? String(r.grup_id) : null,
      ayar: r.ayar ? String(r.ayar) : null,
      milyem: r.milyem === null || r.milyem === undefined ? null : Number(r.milyem),
      gram: r.gram ? String(r.gram) : null,
      yontem: r.yontem ? (String(r.yontem) as Urun['yontem']) : null,
      deger: r.deger !== null && r.deger !== undefined && r.deger !== '' ? String(r.deger) : null,
      birim: r.birim ? (String(r.birim) as Urun['birim']) : null,
      olusturma: String(r.olusturma),
      miktar: '0',
    };
  }

  private stokMiktarlari(): Map<string, string> {
    const m = new Map<string, ReturnType<typeof D>>();
    for (const r of this.db.prepare('SELECT urun_id, miktar FROM stok_hareket').all() as Satir[]) {
      const id = String(r.urun_id);
      m.set(id, (m.get(id) ?? SIFIR).plus(String(r.miktar)));
    }
    return new Map([...m].map(([k, v]) => [k, v.toString()]));
  }

  urunler(filtre: { q?: string; stokta?: boolean } = {}): UrunDurumlu[] {
    const miktar = this.stokMiktarlari();
    let liste = (this.db.prepare('SELECT u.* FROM urun u WHERE NOT EXISTS (SELECT 1 FROM urun_silme s WHERE s.urun_id=u.id) ORDER BY tur DESC, olusturma DESC').all() as Satir[]).map((r) => {
      const u = this.urunSatir(r);
      u.miktar = miktar.get(u.id) ?? '0';
      return u;
    });
    if (filtre.q) {
      const q = filtre.q.toLocaleLowerCase('tr-TR');
      liste = liste.filter((u) => u.ad.toLocaleLowerCase('tr-TR').includes(q) || u.barkod.toLocaleLowerCase('tr-TR').includes(q));
    }
    if (filtre.stokta) liste = liste.filter((u) => D(u.miktar).gt(0));
    return liste;
  }

  urun(id: string): UrunDurumlu {
    const r = this.db.prepare('SELECT * FROM urun WHERE id = ?').get(id) as Satir | undefined;
    if (!r) return hata('Ürün bulunamadı.');
    const u = this.urunSatir(r);
    const t = this.db.prepare('SELECT miktar FROM stok_hareket WHERE urun_id = ?').all(id) as Satir[];
    u.miktar = t.reduce((a, x) => a.plus(String(x.miktar)), SIFIR).toString();
    return u;
  }

  /** Kısmi barkod araması; satışa uygun stok ve en çok 20 sonuç. Miktarlar Decimal ile toplanır. */
  barkodAra(girdi: string): { urunler: UrunDurumlu[]; dahaVar: boolean } {
    const kod = girdi.trim().toUpperCase();
    if (!kod || kod.length > 32) hata('Barkod araması 1–32 karakter olmalı.');
    const satirlar = this.db.prepare(`SELECT u.*,
      (SELECT group_concat(s.miktar, '|') FROM stok_hareket s WHERE s.urun_id=u.id) AS stok_miktarlari
      FROM urun u WHERE u.tur IN ('tekil','adet') AND instr(u.barkod, ?) > 0
      AND NOT EXISTS (SELECT 1 FROM urun_silme s WHERE s.urun_id=u.id)
      ORDER BY CASE WHEN u.barkod=? THEN 0 WHEN substr(u.barkod,1,length(?))=? THEN 1 ELSE 2 END, u.barkod`).iterate(kod, kod, kod, kod);
    const urunler: UrunDurumlu[] = [];
    for (const r of satirlar as Iterable<Satir>) {
      const miktar = String(r.stok_miktarlari ?? '').split('|').filter(Boolean).reduce((a, v) => a.plus(v), SIFIR);
      if (miktar.lte(0)) continue;
      if (urunler.length === 20) return { urunler, dahaVar: true };
      urunler.push({ ...this.urunSatir(r), miktar: miktar.toString() });
    }
    return { urunler, dahaVar: false };
  }

  /** Barkod okutma: ürün + güncel kurla fiyat. Fiyat hesaplanamazsa sebebi döner. */
  barkodSorgu(barkod: string): { urun: UrunDurumlu; fiyat: FiyatSonucu | null; fiyatHata: string | null } {
    const r = this.db.prepare('SELECT id FROM urun WHERE barkod = ?').get(barkod.trim().toUpperCase()) as Satir | undefined;
    if (!r) return hata(`"${barkod}" barkodlu ürün bulunamadı.`);
    this.urunAktifKontrol(String(r.id));
    const urun = this.urun(String(r.id));
    try {
      return { urun, fiyat: urunFiyati(urun, this.ayarlar(), this.kurlar()), fiyatHata: null };
    } catch (e) {
      return { urun, fiyat: null, fiyatHata: (e as Error).message };
    }
  }

  yeniBarkod(): string {
    // Özel KY kodlarını dışla; sayısal sıra metin sırası ve Number hassasiyetine bağlı değil.
    const r = this.db.prepare(`SELECT barkod FROM urun
      WHERE barkod GLOB 'KY[0-9]*' AND substr(barkod,3) NOT GLOB '*[^0-9]*'
      ORDER BY length(ltrim(substr(barkod,3),'0')) DESC, ltrim(substr(barkod,3),'0') DESC LIMIT 1`).get() as Satir | undefined;
    const n = r ? BigInt(String(r.barkod).slice(2)) + 1n : 1n;
    const kod = 'KY' + String(n).padStart(6, '0');
    if (kod.length > 32) hata('Otomatik barkod serisi doldu. Yeni seri belirlenmeli.');
    return kod;
  }

  private urunAlanlariniDogrula(g: Partial<UrunGirdisi>, ayarlar: Ayarlar) {
    if (!g.ad?.trim()) hata('Ürün adı gerekli.');
    const a = ayarlar.ayarlar.find((x) => x.ayar === g.ayar);
    if (!a) hata('Ayar seçin.');
    hassasiyetKontrol(pozitif(g.gram, 'Gram'), 3, 'Gram');
    if (g.grupId && !ayarlar.gruplar.some((x) => x.id === g.grupId)) hata('Ürün grubu bulunamadı.');
    if (g.yontem && !(g.yontem in FIYAT_YONTEMLERI)) hata('Fiyat yöntemi geçersiz.');
    if (g.deger !== undefined && g.deger !== null && g.deger !== '') {
      const deger = negatifOlmayan(g.deger, 'Fiyat değeri');
      if (g.yontem && g.yontem !== 'gramTl' && deger.isZero()) hata('Fiyat değeri sıfırdan büyük olmalı.');
    }
    if (g.yontem === 'sabit' && !(g.deger && sayi(g.deger, 'Ürün değeri').gt(0))) hata('Sabit fiyatlı ürün için fiyat girin.');
    return a!;
  }

  /** Yeni tekil ürün + stok girişi fişi (toptancı borcu varsa cariye yazılır). */
  urunAktarimOnizle(satirlar:string[][]):AktarimOnizleme {
    if(!satirlar.length||satirlar.length>500||satirlar.some(s=>s.length!==8||s.some(x=>typeof x!=='string'||x.length>500)))hata('Aktarım 1–500 ürün ve 8 metin sütun içermeli.');
    const a=this.ayarlar(),kodlar=satirlar.map(s=>s[0].trim().toUpperCase());
    let sonraki=BigInt(this.yeniBarkod().slice(2));
    for(const kod of kodlar)if(/^KY\d+$/.test(kod)&&BigInt(kod.slice(2))>=sonraki)sonraki=BigInt(kod.slice(2))+1n;
    let toplam=D(0);
    const satirlarOut=satirlar.map((s,i)=>{
      const [_,ad,grup,ayar,gram,yontem,deger,stok]=s.map(x=>x.trim());
      const barkod=kodlar[i]||('KY'+String(sonraki++).padStart(6,'0'));
      const gruplar=grup?a.gruplar.filter(g=>g.id===grup||g.ad.toLocaleLowerCase('tr-TR')===grup.toLocaleLowerCase('tr-TR')):[];
      const g={barkod,ad,grupId:gruplar[0]?.id??null,ayar,gram,yontem:(yontem||null) as Exclude<UrunGirdisi['yontem'],undefined>,deger:deger||null};
      const hatalar:string[]=[];let has='';
      try {
        if(ad.length>100)hata('Ürün adı en fazla 100 karakter olabilir.');
        if(grup&&gruplar.length!==1)hata('Grup bulunamadı veya adı birden fazla gruba ait. Grup kodunu kullanın.');
        if(yontem&&!['milyem','gramTl','sabit'].includes(yontem))hata('Fiyat yöntemi milyem, gramTl veya sabit olmalı.');
        if(stok&&stok!=='1')hata('Yeni tekil ürün açılış stoğu 1 olmalı.');
        if(!/^[A-Z0-9-]{1,32}$/.test(barkod))hata('Barkod 1–32 harf/rakam/tire olmalı.');
        if(kodlar[i]&&kodlar.filter(k=>k===kodlar[i]).length>1)hata('Barkod dosyada birden fazla kez bulunuyor.');
        if(this.db.prepare('SELECT 1 FROM urun WHERE barkod=?').get(barkod))hata('Barkod mağazada zaten kayıtlı; mevcut ürün değiştirilmez.');
        const olcu=this.urunAlanlariniDogrula(g,a);g.gram=sayi(gram,'Gram').toString();if(g.deger)g.deger=sayi(g.deger,'Fiyat değeri').toString();
        has=D(g.gram).times(olcu.milyem).div(1000).toString();toplam=toplam.plus(has);
      }catch(e){hatalar.push((e as Error).message);}
      return {satir:i+2,...g,has,hatalar};
    });
    return {satirlar:satirlarOut,toplamHas:toplam.toFixed(3),hazir:satirlarOut.every(s=>!s.hatalar.length),beklenenOzet:createHash('sha256').update(JSON.stringify({ayarlar:a,satirlar:satirlarOut})).digest('hex')};
  }

  urunTopluAktar(g:{satirlar:string[][];beklenenOzet:string;aciklama:string}) {
    return this.islem(()=>{
      const p=this.urunAktarimOnizle(g.satirlar);
      if(!p.hazir)hata('Dosyada hatalı veya mükerrer ürün var. Önizlemeyi yenileyin.');
      if(p.beklenenOzet!==g.beklenenOzet)hata('Ürünler/ayarlar değişti. Önizlemeyi yenileyip tekrar onaylayın.');
      if(!g.aciklama.trim())hata('Toplu açılış açıklaması gerekli.');
      if(this.db.prepare("SELECT 1 FROM sayim WHERE durum='acik'").get())hata('Açık stok sayımı varken toplu aktarım yapılamaz.');
      this.tarihAcikKontrol(bugun());
      const kayitlar=p.satirlar.map(s=>{
        const r=this.urunEkle({...s,yontem:s.yontem as UrunGirdisi['yontem']},'Toplu açılış: '+g.aciklama.trim());
        return {urunId:r.urun.id,barkod:r.urun.barkod,fisNo:r.fis.no};
      });
      return {adet:kayitlar.length,toplamHas:p.toplamHas,kayitlar,aciklama:g.aciklama.trim()};
    });
  }

  urunEkle(g: UrunGirdisi, aciklama?:string): { urun: UrunDurumlu; fis: Fis } {
    const ayarlar = this.ayarlar();
    const a = this.urunAlanlariniDogrula(g, ayarlar);
    const barkod = (g.barkod?.trim() || this.yeniBarkod()).toUpperCase();
    if (!/^[A-Z0-9\-]{1,32}$/.test(barkod)) hata('Barkod yalnız harf, rakam ve tire içerebilir (en fazla 32).');
    if (this.db.prepare('SELECT 1 FROM urun WHERE barkod = ?').get(barkod)) hata(`${barkod} barkodu zaten kayıtlı.`);
    if (g.borc) this.cari(g.borc.cariId);
    const id = randomUUID();
    return this.islem(() => {
      this.db
        .prepare(`INSERT INTO urun (id, tur, barkod, ad, grup_id, ayar, milyem, gram, yontem, deger, olusturma) VALUES (?, 'tekil', ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, barkod, g.ad.trim(), g.grupId || null, a.ayar, a.milyem, sayi(g.gram, 'Ürün değeri').toString(), g.yontem || null, g.deger ? sayi(g.deger, 'Ürün değeri').toString() : null, simdiIso());
      const taslak = stokGirisTaslagi(id, g.ad.trim(), g.borc ?? null);
      const fis = this.fisYaz('stokGiris', g.borc?.cariId ?? null, taslak, `Stok girişi: ${g.ad.trim()} (${barkod})${aciklama?' · '+aciklama:''}`);
      return { urun: this.urun(id), fis };
    });
  }

  /** Ürün bilgisi düzeltme. Geçmiş fişler kendi anlık kopyasını sakladığı için etkilenmez. */
  urunGuncelle(id: string, g: Partial<UrunGirdisi>): UrunDurumlu {
    return this.islem(() => {
    this.urunAktifKontrol(id);
    const u = this.urun(id);
    if (u.tur !== 'tekil') hata('Yalnız tekil ürünler düzenlenebilir.');
    const ayarlar = this.ayarlar();
    const birlesik = { ad: g.ad ?? u.ad, ayar: g.ayar ?? u.ayar ?? '', gram: g.gram ?? u.gram ?? '', grupId: g.grupId !== undefined ? g.grupId : u.grupId, yontem: g.yontem !== undefined ? g.yontem : u.yontem, deger: g.deger !== undefined ? g.deger : u.deger };
    const a = this.urunAlanlariniDogrula(birlesik, ayarlar);
    const sonra = { ayar: a.ayar, gram: sayi(birlesik.gram, 'Gram').toString(), milyem: a.milyem };
    if (!ayniOlcu(urunOlcusu(u), sonra)) {
      this.olcuIslemiKontrol(u);
      const duzeltme = olcuDuzeltmesi(u, sonra, g.olcuDuzeltme);
      this.fisYaz('urunOlcu', null, { hareketler: [], stokHareketleri: [], ozet: { olcuDuzeltme: duzeltme } }, g.olcuDuzeltme!.aciklama.trim());
    }
    this.db
      .prepare('UPDATE urun SET ad = ?, grup_id = ?, ayar = ?, milyem = ?, gram = ?, yontem = ?, deger = ? WHERE id = ?')
      .run(birlesik.ad.trim(), birlesik.grupId || null, a.ayar, a.milyem, sayi(birlesik.gram, 'Ürün değeri').toString(), birlesik.yontem || null, birlesik.deger ? sayi(birlesik.deger, 'Ürün değeri').toString() : null, id);
    return this.urun(id);
    });
  }

  private olcuIslemiKontrol(u: UrunDurumlu) {
    this.urunAktifKontrol(u.id);
    if (!D(u.miktar).eq(1)) hata('Ölçü yalnız stoktaki tekil üründe düzeltilebilir.');
    if (this.db.prepare("SELECT 1 FROM sayim WHERE durum='acik'").get()) hata('Açık sayım varken ürün ölçüsü düzeltilemez.');
    this.tarihAcikKontrol(bugun());
  }

  private urunAktifKontrol(id: string) {
    if (this.db.prepare('SELECT 1 FROM urun_silme WHERE urun_id=?').get(id)) hata('Bu ürün silinmiş. Geçmiş fişleri korunur; yeniden satışa eklenemez.');
  }

  /** Stoktaki parçayı kayıtlı çıkışla kaldırır; fiş/cari/maliyet geçmişi korunur. */
  urunSil(id: string): { id: string; silindi: true; fisId: string | null } {
    return this.islem(() => {
      const u = this.urun(id);
      if (u.tur !== 'tekil') hata('Yalnız tekil ürünler silinebilir; ziynet/parti için stok düzeltme kullanın.');
      const eski = this.db.prepare('SELECT fis_id FROM urun_silme WHERE urun_id=?').get(id);
      if (eski) return { id, silindi: true, fisId: eski.fis_id ? String(eski.fis_id) : null };
      if (this.db.prepare("SELECT 1 FROM sayim WHERE durum='acik'").get()) hata('Açık stok sayımı varken ürün silinemez. Önce sayımı tamamlayın veya iptal edin.');
      const aciklama = `Ürün silme: ${u.ad} (${u.barkod})`;
      const fis = D(u.miktar).gt(0) ? this.fisYaz('stokDuzeltme', null, stokDuzeltmeTaslagi(id, D(u.miktar).negated().toString(), aciklama), aciklama) : null;
      this.db.prepare('INSERT INTO urun_silme VALUES (?,?,?)').run(id, fis?.id ?? null, simdiIso());
      return { id, silindi: true, fisId: fis?.id ?? null };
    });
  }

  /** Taslaktaki "LOT:..." anahtarlarını gerçek ürün kaydına çevirir; hurda partisi yoksa oluşturur. */
  private lotCoz(anahtar: string, ayarlar: Ayarlar): string {
    if (!anahtar.startsWith('LOT:')) return anahtar;
    const r = this.db.prepare('SELECT id FROM urun WHERE lot_anahtar = ?').get(anahtar) as Satir | undefined;
    if (r) return String(r.id);
    const m = /^LOT:HURDA:([^:]+):([0-9.]+)$/.exec(anahtar);
    if (!m) return hata(`Stok partisi bulunamadı: ${anahtar}`);
    const a = ayarlar.ayarlar.find((x) => x.ayar === m[1]);
    if (!a) return hata(`${m[1]} ayarı tanımlı değil.`);
    const id = randomUUID();
    this.db
      .prepare(`INSERT INTO urun (id, tur, barkod, ad, ayar, milyem, lot_anahtar, olusturma) VALUES (?, 'gram', ?, ?, ?, ?, ?, ?)`)
      .run(id, `HURDA-${a.ayar}-${m[2]}`.toUpperCase(), `Hurda ${a.ayar} ayar · ${m[2]} milyem`, a.ayar, Number(m[2]), anahtar, simdiIso());
    return id;
  }

  // -------------------------------------------------------------------------
  // Fişler
  // -------------------------------------------------------------------------

  malAlis(g: MalAlisGirdisi): Fis {
    const c = this.cari(g.cariId);
    if (c.tur === 'musteri') hata('Mal alışı için toptancı veya müşteri+toptancı cari seçin.');
    return this.islem(() => {
      const ayarlar = this.ayarlar();
      const urunler = g.kalemler.map(k => {
        if (k.stokUrunId) {
          const u = this.urun(k.stokUrunId);
          if (u.tur === 'tekil') hata('Mevcut tekil ürün tekrar satın alınamaz; yeni barkod kullanın.');
          const miktar = hassasiyetKontrol(pozitif(k.miktar, 'Parti miktarı'), u.tur === 'adet' ? 0 : 3, 'Parti miktarı');
          return { ...k, ad: u.ad, barkod: u.barkod, ayar: u.ayar ?? '', gram: u.tur === 'gram' ? miktar.toString() : '0', miktar: miktar.toString(), id: u.id };
        }
        if (k.miktar && !sayi(k.miktar, 'Adet').eq(1)) hata('Tekil ürün miktarı 1 olmalı.');
        const a = this.urunAlanlariniDogrula(k, ayarlar);
        const barkod = (k.barkod?.trim() || this.yeniBarkod()).toUpperCase();
        if (!/^[A-Z0-9\-]{1,32}$/.test(barkod)) hata('Barkod en fazla 32 harf, rakam ve tire içerebilir.');
        if (this.db.prepare('SELECT 1 FROM urun WHERE barkod = ?').get(barkod)) hata(`${barkod} barkodu zaten kayıtlı.`);
        const id = randomUUID();
        this.db.prepare(`INSERT INTO urun (id,tur,barkod,ad,grup_id,ayar,milyem,gram,yontem,deger,olusturma) VALUES (?,'tekil',?,?,?,?,?,?,?,?,?)`)
          .run(id, barkod, k.ad.trim(), k.grupId || null, a.ayar, a.milyem, sayi(k.gram, 'Gram').toString(), k.yontem || null, k.deger ? sayi(k.deger, 'Satış değeri').toString() : null, simdiIso());
        return { ...k, barkod, id };
      });
      if (new Set(urunler.map(u => u.id)).size !== urunler.length) hata('Aynı parti alışta birden fazla satıra yazılamaz.');
      const t = malAlisTaslagi({ ...g, kalemler: urunler }, urunler.map(u => u.id), ayarlar, this.kurlar());
      if(g.birim==='HAS'&&g.odemeHesapId)hata('Fiziksel has ödemesinde para hesabı seçilmez.');
      for(const h of t.hareketler){
        if(h.hesap==='KASA'||h.hesap==='BANKA') h.hesap=this.hesapSec(h.aciklama==='Mal alışı ödemesi'?g.odemeHesapId:g.masrafHesapId,h.hesap==='KASA'?'kasa':'banka',h.birim);
      }
      t.ozet.odemeHesapId=g.odemeHesapId??null;t.ozet.masrafHesapId=g.masrafHesapId??null;
      const f = this.fisYaz('malAlis', g.cariId, t, g.aciklama.trim());
      return this.fis(f.id);
    });
  }

  /** Son fiziksel girişin maliyeti. Satış iptali özgün satışın kopyasını geri getirir. */
  urunAlisMaliyeti(id: string): AlisMaliyeti | null {
    const u = this.urun(id);
    if (u.tur !== 'tekil') return null;
    const s = this.db.prepare(`SELECT s.id, f.tur, f.ters_edilen_fis_id FROM stok_hareket s JOIN fis f ON f.id = s.fis_id
      WHERE s.urun_id = ? AND CAST(s.miktar AS REAL) > 0 ORDER BY s.id DESC LIMIT 1`).get(id) as Satir | undefined;
    if (!s) return null;
    if (s.tur === 'ters' && s.ters_edilen_fis_id) {
      const f = this.fis(String(s.ters_edilen_fis_id));
      if (f.tur !== 'satis') return null;
      const satirlar = (f.ozet.satirlar ?? []) as { urunId: string; maliyet?: AlisMaliyeti | null }[];
      return satirlar.find(k => k.urunId === id)?.maliyet ?? null;
    }
    const r = this.db.prepare('SELECT ozet FROM alis_maliyeti WHERE stok_hareket_id = ?').get(Number(s.id));
    return r ? JSON.parse(String(r.ozet)) as AlisMaliyeti : null;
  }

  maliyetRaporu(baslangic?: string, bitis?: string) {
    if (baslangic && bitis && baslangic > bitis) hata('Başlangıç tarihi bitişten sonra olamaz.');
    const rows = this.db.prepare("SELECT f.id,f.no,f.tarih,f.tur,f.ozet,s.ozet AS asil_ozet,s.tur AS asil_tur FROM fis f LEFT JOIN fis s ON s.id=f.ters_edilen_fis_id WHERE f.tur IN ('satis','iade') OR (f.tur='ters' AND s.tur IN ('satis','iade')) ORDER BY f.no").all() as Satir[];
    let gelir = SIFIR, maliyet = SIFIR, eksikGelir = SIFIR, eksikSatir = 0;
    const satirlar: { fisId: string; fisNo: number; tarih: string; iptal: boolean; ad: string; gelirTL: string; maliyetTL: string | null; brutFarkTL: string | null }[] = [];
    for (const r of rows) {
      if ((baslangic && String(r.tarih) < baslangic) || (bitis && String(r.tarih) > bitis)) continue;
      const ters = r.tur === 'ters'; const iptal = r.tur === 'iade' || (ters && r.asil_tur === 'satis'); const isaret = iptal ? -1 : 1;
      const o = JSON.parse(String(ters ? r.asil_ozet : r.ozet));
      for (const k of o.satirlar ?? []) {
        const satisTL = D(k.tutar).times(isaret);
        const cost = k.maliyet ? D(k.maliyet.toplamTL).times(isaret) : null;
        if (cost === null) { eksikSatir++; eksikGelir = eksikGelir.plus(satisTL); }
        else { gelir = gelir.plus(satisTL); maliyet = maliyet.plus(cost); }
        satirlar.push({ fisId: String(r.id), fisNo: Number(r.no), tarih: String(r.tarih), iptal, ad: k.ad, gelirTL: satisTL.toFixed(2), maliyetTL: cost?.toFixed(2) ?? null, brutFarkTL: cost === null ? null : satisTL.minus(cost).toFixed(2) });
      }
    }
    return { baslangic: baslangic ?? null, bitis: bitis ?? null, bilinenGelirTL: gelir.toFixed(2), bilinenMaliyetTL: maliyet.toFixed(2), bilinenBrutFarkTL: gelir.minus(maliyet).toFixed(2), eksikGelirTL: eksikGelir.toFixed(2), eksikSatir,
      tamBrutFarkTL: eksikSatir ? null : gelir.minus(maliyet).toFixed(2), satirlar };
  }

  private sonrakiNo(): number {
    const r = this.db.prepare('SELECT COALESCE(MAX(no), 0) + 1 AS n FROM fis').get() as Satir;
    return Number(r.n);
  }

  /** Taslağı yazar ve stok tutarlılığını kontrol eder. Çağıran transaction içinde olmalı. */
  private fisYaz(tur: FisTur, cariId: string | null, t: FisTaslagi, aciklama = '', tersEdilen: string | null = null): Fis {
    const ayarlar = this.ayarlar();
    // Ölçü düzeltmesi adet/maliyet hareketi yaratmaz; has farkı fişin anlık kopyasında izlenir.
    if (!t.hareketler.length && !t.stokHareketleri.length && !(t.ozet.olcuDuzeltme && (tur === 'urunOlcu' || (tur === 'ters' && tersEdilen)))) hata('Fişte hareket yok.');
    // Kart adı değişse de kesinleşmiş fişin hesap başlığı aynı kalır.
    t.ozet.hesapAdlari = Object.fromEntries([...new Set(t.hareketler.map(h => h.hesap))]
      .filter(id => !id.startsWith('CARI:')).map(id => [id, id.startsWith('POS:')?this.posTerminal(id.slice(4)).ad+' — bekleyen POS':this.paraKart(id).ad]));
    const id = randomUUID();
    const zaman = new Date();
    this.tarihAcikKontrol(bugun(zaman));
    this.db
      .prepare(`INSERT INTO fis (id, no, tur, cari_id, tarih, zaman, aciklama, ozet, kurlar, ters_edilen_fis_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, this.sonrakiNo(), tur, cariId, bugun(zaman), zaman.toISOString(), aciklama, JSON.stringify(t.ozet), JSON.stringify(this.kurlar()), tersEdilen);
    const h = this.db.prepare('INSERT INTO hareket (fis_id, hesap, birim, miktar, tl_karsiligi, aciklama) VALUES (?, ?, ?, ?, ?, ?)');
    for (const x of t.hareketler) {
      if (D(x.miktar).isZero()) continue;
      h.run(id, x.hesap, x.birim, x.miktar, x.tlKarsiligi, x.aciklama);
    }
    const s = this.db.prepare('INSERT INTO stok_hareket (fis_id, urun_id, miktar, aciklama) VALUES (?, ?, ?, ?)');
    const etkilenen = new Set<string>();
    for (const x of t.stokHareketleri) {
      const urunId = this.lotCoz(x.urunId, ayarlar);
      const sonuc = s.run(id, urunId, x.miktar, x.aciklama);
      if (tur === 'malAlis' && D(x.miktar).gt(0)) {
        const k = (t.ozet.satirlar as { urunId: string }[]).find(k => k.urunId === urunId)!;
        this.db.prepare('INSERT INTO alis_maliyeti VALUES (?, ?)').run(Number(sonuc.lastInsertRowid), JSON.stringify({ ...k, kaynakFisId: id, stokHareketId: Number(sonuc.lastInsertRowid) }));
      }
      if (D(x.miktar).lt(0)) {
        const tahsis = partiDurumu(this.db, urunId).cikislar.get(Number(sonuc.lastInsertRowid));
        this.db.prepare('INSERT INTO stok_maliyet VALUES (?, ?)').run(Number(sonuc.lastInsertRowid), JSON.stringify(tahsis));
      }
      etkilenen.add(urunId);
    }
    for (const urunId of etkilenen) {
      const u = this.urun(urunId);
      const m = D(u.miktar);
      if (m.lt(0)) hata(`${u.ad} için stok yetersiz (işlem sonrası ${m.toString()} olurdu).`);
      if (u.tur === 'tekil' && m.gt(1)) hata(`${u.ad} (${u.barkod}) zaten stokta; tekil ürün iki kez girilemez.`);
      // Silme çıkışı iptal edilir veya satış iadesi gelirse parça tekrar görünür.
      if (m.gt(0)) this.db.prepare('DELETE FROM urun_silme WHERE urun_id=?').run(urunId);
    }
    const paraHesaplari=new Set(t.hareketler.filter(h=>!h.hesap.startsWith('CARI:')).map(h=>h.hesap));
    if(this.paraGrupHesaplar)for(const id of paraHesaplari)this.paraGrupHesaplar.add(id);else this.paraBakiyeKontrol(paraHesaplari);
    return this.fis(id);
  }

  satis(g: SatisGirdisi, nakitDegisim = false): Fis {
    return this.islem(() => {
      if ([g.cariId, g.musteri, g.hizliCari].filter(Boolean).length > 1) hata('Kayıtlı cari, müşteri bilgisi veya hızlı müşteri kaydından yalnız birini seçin.');
      if (nakitDegisim && g.hizliCari) hata('Nakit ürün değişiminde hızlı müşteri kaydı kullanılamaz.');
      const kisi = g.musteri ?? g.hizliCari;
      if (kisi && (typeof kisi.ad !== 'string' || !kisi.ad.trim() || kisi.ad.length > 100 || (kisi.telefon !== undefined && (typeof kisi.telefon !== 'string' || kisi.telefon.length > 50)))) hata('Müşteri adı gerekli (en çok 100 karakter); telefon en çok 50 karakter olabilir.');
      const musteri = g.cariId ? this.cari(g.cariId) : kisi ? { ad: kisi.ad.trim(), telefon: kisi.telefon?.trim() ?? '' } : null;
      if (g.hizliCari) {
        const cari = this.cariEkle({ ad: musteri!.ad, telefon: musteri!.telefon, tur: 'musteri' });
        g = { ...g, cariId: cari.id };
      }
      const urunler = new Map((g.kalemler ?? []).map((k) => { this.urunAktifKontrol(k.urunId); return [k.urunId, this.urun(k.urunId)]; }));
      g={...g,odemeler:(g.odemeler??[]).map(o=>{
        if(o.yontem==='pos'){const p=this.posTerminal(o.posTerminalId??'');if(!p.aktif||o.birim!=='TRY'||o.hesapId||!Number.isInteger(o.taksit??1)||(o.taksit??1)<1||(o.taksit??1)>36)hata('Etkin POS terminali, TL ve 1–36 taksit seçin.');this.hesapSec(p.bankaId,'banka','TRY');return{...o,hesapId:'POS:'+p.id};}
        if(o.posTerminalId||o.taksit)hata('Terminal/taksit yalnız POS ödemesinde kullanılır.');
        if(['TRY','USD','EUR'].includes(o.birim))return{...o,hesapId:this.hesapSec(o.hesapId,o.yontem==='banka'?'banka':'kasa',o.birim)};
        if(o.hesapId)hata('Fiziksel altın ödemesinde para hesabı seçilmez.');return o;
      })};
      const t = satisTaslagi(nakitDegisim ? { ...g, cariId: null } : g, urunler, this.ayarlar(), this.kurlar());
      if (g.hizliCari && !D(String(t.ozet.kalan)).gt(0)) hata('Hızlı müşteri kaydı yalnız ödenmeyen kalan borç için kullanılır. Tam ödemede müşteri bilgisini fişe ekleyin.');
      t.ozet.musteri = musteri ? { ad: musteri.ad, telefon: musteri.telefon } : null;
      t.ozet.dukkanAdi = this.ayarlar().dukkanAdi;
      if(D(String(t.ozet.paraUstu)).gt(0))this.hesapSec(g.paraUstuHesapId,'kasa','TRY');
      t.ozet.satirlar = (t.ozet.satirlar as { urunId: string; miktar: string }[]).map(k => {
        const c = cikisMaliyeti(this.db, k.urunId, k.miktar);
        return { ...k, maliyet: c.toplamTL === null ? null : { ...this.urunAlisMaliyeti(k.urunId), ...c }, maliyetTahsisleri: c.tahsisler };
      });
      const f=this.fisYaz('satis', g.cariId || null, t, g.aciklama?.trim() ?? '');
      for(const o of g.odemeler.filter(o=>o.yontem==='pos'))this.posTahsilatYaz(f,o);
      return this.fis(f.id);
    });
  }

  iade(g: IadeGirdisi): Fis {
    return this.islem(() => {
      const f = this.fis(g.satisFisId);
      if (f.tur !== 'satis' || f.tersFisId) hata('İade için iptal edilmemiş satış seçin.');
      if (!g.kalemler.length || new Set(g.kalemler.map(k => k.urunId)).size !== g.kalemler.length) hata('İade satırları boş veya tekrarlı.');
      if (!g.aciklama.trim()) hata('İade açıklaması gerekli.');
      if (!['KASA', 'BANKA', 'CARI'].includes(g.hesap)) hata('İade hesabı geçersiz.');
      if (g.hesap === 'CARI' && !f.cariId) hata('Perakende satışın cari hesabı yok.');
      const asil = f.ozet.satirlar as { urunId: string; ad: string; miktar: string; tutar: string }[];
      const satirlar = g.kalemler.map(k => {
        const a = asil.find(a => a.urunId === k.urunId); if (!a) return hata('İade ürünü özgün satışta bulunamadı.');
        const u = this.urun(k.urunId); const miktar = hassasiyetKontrol(pozitif(k.miktar, 'İade miktarı'), u.tur === 'gram' ? 3 : 0, 'İade miktarı');
        const gecmis = this.db.prepare('SELECT b.miktar,f.ozet,f.ters_fis_id FROM iade_bag b JOIN fis f ON f.id=b.fis_id WHERE b.satis_fis_id=? AND b.urun_id=? ORDER BY f.no').all(f.id,u.id) as Satir[];
        let eskiKonum=SIFIR; const kullanilan: {bas:string;miktar:string}[]=[];
        for(const r of gecmis) {
          const k=(JSON.parse(String(r.ozet)).satirlar as {urunId:string;araliklar?:{bas:string;miktar:string}[]}[]).find(k=>k.urunId===u.id)!;
          const araliklar=k.araliklar ?? [{bas:eskiKonum.toString(),miktar:String(r.miktar)}];
          if(!r.ters_fis_id) kullanilan.push(...araliklar); eskiKonum=eskiKonum.plus(String(r.miktar));
        }
        const araliklar=bosIadeAraliklari(a.miktar,miktar.toString(),kullanilan);
        const hareket = this.db.prepare('SELECT id FROM stok_hareket WHERE fis_id=? AND urun_id=? AND CAST(miktar AS REAL)<0').get(f.id, u.id)!;
        const tahsis = partiDurumu(this.db, u.id).cikislar.get(Number(hareket.id))!;
        const maliyetTahsisleri = araliklar.flatMap(a => iadeTahsisleri(tahsis, a.bas, a.miktar));
        const maliyet = maliyetTahsisleri.some(t => t.maliyetTL === null) ? null : maliyetTahsisleri.reduce((s, t) => s.plus(t.maliyetTL!), SIFIR).toFixed(2);
        const tutar = araliklar.reduce((s,r) => s.plus(D(a.tutar).times(D(r.bas).plus(r.miktar)).div(a.miktar).toDecimalPlaces(2).minus(D(a.tutar).times(r.bas).div(a.miktar).toDecimalPlaces(2))),SIFIR);
        return { urunId: u.id, ad: a.ad, miktar: miktar.toString(), araliklar, tutar: tutar.toFixed(2), maliyet: maliyet === null ? null : { toplamTL: maliyet }, maliyetTahsisleri };
      });
      const toplam = satirlar.reduce((s, k) => s.plus(k.tutar), SIFIR);
      const kalan = f.ozet.kalanYazilan as { birim?: string } | null;
      const birim = g.hesap === 'CARI' && kalan?.birim === 'HAS' ? 'HAS' : 'TRY';
      let miktar=toplam;
      if(birim==='HAS') {
        const kur=f.kurlar.HAS; if(!kur || D(kur.satis).lte(0)) hata('Özgün satışın has kuru eksik.');
        // Dilim başına has yuvarlama toplam borçta kalıntı bırakmasın.
        miktar=satirlar.reduce((s,k) => {
          const a=asil.find(a=>a.urunId===k.urunId)!;
          const bas=asil.slice(0,asil.indexOf(a)).reduce((q,a)=>q.plus(a.tutar),SIFIR);
          return s.plus(k.araliklar.reduce((q,r)=>q.plus(bas.plus(D(a.tutar).times(D(r.bas).plus(r.miktar)).div(a.miktar)).div(kur!.satis).toDecimalPlaces(3).minus(bas.plus(D(a.tutar).times(r.bas).div(a.miktar)).div(kur!.satis).toDecimalPlaces(3))),SIFIR));
        },SIFIR);
      }
      if (miktar.isZero()) hata('İade tutarı seçilen birimde sıfıra yuvarlanıyor.');
      if(g.hesap==='CARI'&&g.hesapId)hata('Cari iadede para hesabı seçilmez.');
      const iadeHesap=g.hesap==='CARI'?cariHesap(f.cariId!):this.hesapSec(g.hesapId,g.hesap==='KASA'?'kasa':'banka','TRY');
      const t: FisTaslagi = { stokHareketleri: satirlar.map(k => ({ urunId: k.urunId, miktar: k.miktar, aciklama: 'Satış iadesi' })),
        hareketler: [{ hesap: iadeHesap, birim, miktar: miktar.negated().toString(), tlKarsiligi: toplam.toFixed(2), aciklama: `Satış #${f.no} iadesi` }],
        ozet: { asilFisId: f.id, satirlar, toplam: toplam.toFixed(2), hesap: g.hesap, hesapId:g.hesap==='CARI'?null:iadeHesap, birim, miktar: miktar.toString() } };
      const yeni = this.fisYaz('iade', f.cariId, t, g.aciklama.trim());
      for (const k of satirlar) this.db.prepare('INSERT INTO iade_bag VALUES (?, ?, ?, ?)').run(yeni.id, f.id, k.urunId, k.miktar);
      return yeni;
    });
  }

  degisim(g: { iade: Omit<IadeGirdisi, 'hesap'>; satis: SatisGirdisi }) {
    return this.islem(() => this.topluParaIslem(() => {
      const asil = this.fis(g.iade.satisFisId);
      if (!D(String(asil.ozet.kalan ?? '0')).isZero()) hata('Bu değişim akışı bedeli tamamen ödenmiş satışlar içindir. Vadeli satışta cari iade ve yeni satış kullanın.');
      if ((g.satis.cariId || null) !== asil.cariId) hata('Değişimin cari hesabı özgün satışla aynı olmalı.');
      if (g.satis.hurdalar?.length || (g.satis.odemeler ?? []).some(o => o.birim !== 'TRY')) hata('Değişim farkı TL ödenir; hurda/döviz ayrı işlemle alınır.');
      const geri = this.iade({ ...g.iade, hesap: 'KASA' });
      const satis = this.satis({ ...g.satis, odemeler: [...(g.satis.odemeler ?? []), { yontem: 'nakit', birim: 'TRY', miktar: String(geri.ozet.toplam),hesapId:g.iade.hesapId }] }, true);
      const id = randomUUID();
      this.db.prepare('INSERT INTO degisim_bag VALUES (?, ?, ?, ?)').run(id, geri.id, satis.id, g.iade.aciklama.trim());
      return { id, iade: this.fis(geri.id), satis: this.fis(satis.id), farkTL: D(String(satis.ozet.toplam)).minus(String(geri.ozet.toplam)).toFixed(2) };
    }));
  }

  private degisimIptalId: string | null = null;
  degisimIptal(id: string, aciklama: string) {
    return this.islem(() => this.topluParaIslem(() => {
      const b = this.db.prepare('SELECT * FROM degisim_bag WHERE id=?').get(id) as Satir | undefined;
      if (!b) return hata('Değişim bulunamadı.');
      this.degisimIptalId = id;
      try { const satis = this.ters(String(b.satis_id), aciklama); const iade = this.ters(String(b.iade_id), aciklama); return { satis, iade }; }
      finally { this.degisimIptalId = null; }
    }));
  }

  hurdaPartisi(g: { ayar: string; milyem: string }) {
    return this.islem(() => {
      if (!this.ayarlar().ayarlar.some(a => a.ayar === g.ayar)) hata('Tanımlı bir ayar seçin.');
      const milyem = hassasiyetKontrol(pozitif(g.milyem, 'Milyem'), 3, 'Milyem');
      if (milyem.gt(1000)) hata('Milyem 1000’i aşamaz.');
      return this.urun(this.lotCoz(`LOT:HURDA:${g.ayar}:${milyem.toString()}`, this.ayarlar()));
    });
  }

  cariIslem(g: CariGirdisi): Fis {
    this.cari(g.cariId);
    return this.islem(() => {
      if (g.tur === 'hurda' && g.yon === 'ver') {
        const hurdaIds = new Set((this.db.prepare("SELECT id FROM urun WHERE lot_anahtar LIKE 'LOT:HURDA:%'").all() as Satir[]).map(r => String(r.id)));
        const adaylar = this.urunler().filter(u => hurdaIds.has(u.id) && u.ayar === g.ayar && D(u.miktar).gt(0)
          && (!g.stokUrunId || u.id === g.stokUrunId) && (!g.milyem || D(u.milyem!).eq(sayi(g.milyem, 'Milyem'))));
        if (adaylar.length !== 1) hata('Hurda çıkışı için stoktaki partiyi seçin; ayar ve milyem eşleşmeli.');
        g = { ...g, stokUrunId: adaylar[0].id, milyem: String(adaylar[0].milyem) };
      }
      const t=cariTaslagi(g,this.ayarlar());
      if(g.tur==='para'){const hesap=this.hesapSec(g.hesapId,g.yontem==='banka'?'banka':'kasa',g.birim!);for(const h of t.hareketler)if(h.hesap==='KASA'||h.hesap==='BANKA')h.hesap=hesap;t.ozet.hesapId=hesap;}
      else if(g.hesapId)hata('Altın işleminde para hesabı seçilmez.');
      const fis = this.fisYaz('cari', g.cariId, t, g.aciklama?.trim() ?? '');
      if (g.tahsisler?.length) {
        const h = fis.hareketler.find(h => h.hesap === cariHesap(g.cariId))!;
        for (const t of g.tahsisler) mahsupKaydet(this.db, { pozitifFisId: D(h.miktar).gt(0) ? fis.id : t.fisId,
          negatifFisId: D(h.miktar).lt(0) ? fis.id : t.fisId, birim: h.birim, miktar: t.miktar, aciklama: g.aciklama?.trim() || 'Ödeme tahsisi' });
      }
      return fis;
    });
  }

  cariMutabakat(id: string) { this.cari(id); return cariMutabakat(this.db, id); }
  mahsupKaydet(g: MahsupGirdisi) { return this.islem(() => mahsupKaydet(this.db, g)); }
  mahsupIptal(id: string, aciklama: string) { return this.islem(() => mahsupIptal(this.db, id, aciklama)); }
  vadeKaydet(g: { fisId: string; birim: BirimKod; tarih: string; aciklama: string }) { return this.islem(() => vadeKaydet(this.db, g)); }

  cariAcilis(g: CariAcilisGirdisi): Fis {
    this.cari(g.cariId);
    return this.islem(() => this.fisYaz('cariAcilis', g.cariId, cariAcilisTaslagi(g), g.aciklama.trim()));
  }

  kasaIslem(g: KasaGirdisi): Fis {
    return this.islem(()=>{
      const k=this.paraKart(g.hesap);this.hesapSec(k.id,k.tur,g.birim);
      if (g.beklenenBakiye !== undefined) {
        const beklenen = hassasiyetKontrol(sayi(g.beklenenBakiye, 'Beklenen bakiye'), BIRIMLER[g.birim].ondalik, 'Beklenen bakiye');
        const guncel = D(this.bakiyeler()[k.id]?.[g.birim] ?? '0');
        if (!beklenen.eq(guncel)) hata('Sayım karşılaştırmasından sonra hesap bakiyesi değişti. Raporu yenileyin ve sayımı tekrar kontrol edin.');
      }
      const t=kasaTaslagi({...g,hesap:k.tur==='kasa'?'KASA':'BANKA'});t.hareketler=t.hareketler.map(h=>({...h,hesap:k.id}));t.ozet.hesap=k.id;t.ozet.hesapAd=k.ad;
      if (g.beklenenBakiye !== undefined) t.ozet.beklenenBakiye = g.beklenenBakiye;
      return this.fisYaz('kasa',null,t,g.aciklama?.trim()??'');
    });
  }

  stokDuzeltme(g: { urunId: string; miktar: string; aciklama: string }): Fis {
    const u = this.urun(g.urunId);
    if (u.tur === 'adet' && !sayi(g.miktar, 'Miktar').isInteger()) hata('Ziynet adedi tam sayı olmalı.');
    hassasiyetKontrol(sayi(g.miktar, 'Miktar'), u.tur === 'gram' ? 3 : 0, 'Stok miktarı');
    return this.islem(() => this.fisYaz('stokDuzeltme', null, stokDuzeltmeTaslagi(u.id, g.miktar, g.aciklama), `Stok düzeltme: ${u.ad}`));
  }

  /** Fişi iptal eder: tersini keser, ikisini birbirine bağlar. Asıl fiş silinmez. */
  ters(fisId: string, aciklama = ''): Fis {
    return this.islem(() => {
    const f = this.fis(fisId);
    if (f.tur === 'ters' || f.tersEdilenFisId) hata('İptal fişi tekrar iptal edilemez.');
    if (f.tersFisId) hata(`Bu fiş zaten iptal edilmiş.`);
    if (f.tur === 'urunOlcu') {
      const d = f.ozet.olcuDuzeltme as OlcuDuzeltmesi;
      const u = this.urun(d.urunId); this.olcuIslemiKontrol(u);
      const son = this.db.prepare("SELECT id FROM fis WHERE tur='urunOlcu' AND json_extract(ozet,'$.olcuDuzeltme.urunId')=? AND ters_fis_id IS NULL ORDER BY no DESC LIMIT 1").get(u.id);
      if (son?.id !== f.id || !ayniOlcu(urunOlcusu(u), d.sonra)) hata('Önce bu ürüne ait sonraki ölçü düzeltmesini iptal edin.');
      if (this.db.prepare('SELECT 1 FROM stok_hareket s JOIN fis f ON f.id=s.fis_id WHERE s.urun_id=? AND f.no>? LIMIT 1').get(u.id, f.no)) hata('Ölçü düzeltmesinden sonra stok hareketi var; eski ölçüye doğrudan dönülemez.');
      if (!aciklama.trim()) hata('Ölçü düzeltmesi iptali için gerekçe girin.');
      const yeni = this.fisYaz('ters', null, { hareketler: [], stokHareketleri: [], ozet: { olcuDuzeltme: { ...d, once: d.sonra, sonra: d.once, hasFark: D(d.hasFark).negated().toString() } } }, aciklama.trim(), f.id);
      this.db.prepare('UPDATE urun SET ayar=?,gram=?,milyem=? WHERE id=?').run(d.once.ayar,d.once.gram,d.once.milyem,u.id);
      this.db.prepare('UPDATE fis SET ters_fis_id=? WHERE id=?').run(yeni.id,f.id);
      return yeni;
    }
    const degisim = this.db.prepare('SELECT id FROM degisim_bag WHERE iade_id=? OR satis_id=?').get(f.id, f.id) as Satir | undefined;
    if (degisim && degisim.id !== this.degisimIptalId) hata('Bu fiş değişime bağlı; değişimin tamamını birlikte iptal edin.');
    if(f.tur==='satis'&&this.db.prepare('SELECT 1 FROM pos_tahsilat p JOIN pos_taksit t ON t.tahsilat_id=p.id JOIN pos_yatis y ON y.taksit_id=t.id JOIN fis f ON f.id=y.fis_id WHERE p.fis_id=? AND f.ters_fis_id IS NULL').get(f.id))hata('Satışın bankaya yatmış POS tahsilatı var; önce ilgili yatışları iptal edin.');
    if (f.tur === 'satis' && this.db.prepare('SELECT 1 FROM iade_bag b JOIN fis i ON i.id=b.fis_id WHERE b.satis_fis_id=? AND i.ters_fis_id IS NULL').get(f.id)) hata('Satışın aktif iadeleri var; önce iade fişlerini iptal edin.');
      const ham = this.db.prepare('SELECT urun_id, miktar, aciklama FROM stok_hareket WHERE fis_id = ?').all(fisId) as Satir[];
      const stok: StokHareketi[] = ham.map((r) => ({ urunId: String(r.urun_id), miktar: String(r.miktar), aciklama: String(r.aciklama) }));
      const t = tersTaslagi(f.hareketler, stok, f.no);
      const yeni = this.fisYaz('ters', f.cariId, t, aciklama.trim() || `Fiş #${f.no} iptali`, f.id);
      this.db.prepare('UPDATE fis SET ters_fis_id = ? WHERE id = ?').run(yeni.id, f.id);
      return this.fis(yeni.id);
    });
  }

  fis(id: string): Fis {
    const r = this.db.prepare('SELECT * FROM fis WHERE id = ?').get(id) as Satir | undefined;
    if (!r) return hata('Fiş bulunamadı.');
    const hareketler = (this.db.prepare('SELECT hesap, birim, miktar, tl_karsiligi, aciklama FROM hareket WHERE fis_id = ? ORDER BY id').all(id) as Satir[]).map(
      (h): Hareket => ({ hesap: String(h.hesap), birim: String(h.birim) as BirimKod, miktar: String(h.miktar), tlKarsiligi: h.tl_karsiligi ? String(h.tl_karsiligi) : null, aciklama: String(h.aciklama) }),
    );
    const stokHareketleri = (
      this.db.prepare('SELECT s.urun_id, s.miktar, s.aciklama, u.ad, u.barkod FROM stok_hareket s JOIN urun u ON u.id = s.urun_id WHERE s.fis_id = ? ORDER BY s.id').all(id) as Satir[]
    ).map((s) => ({ urunId: String(s.urun_id), miktar: String(s.miktar), aciklama: `${String(s.ad)} (${String(s.barkod)}) · ${String(s.aciklama)}` }));
    return {
      id: String(r.id),
      ...this.fisDegisimOzeti(String(r.id), r.ozet),
      no: Number(r.no),
      tur: String(r.tur) as FisTur,
      cariId: r.cari_id ? String(r.cari_id) : null,
      tarih: String(r.tarih),
      zaman: String(r.zaman),
      aciklama: metin(r.aciklama),
      kurlar: JSON.parse(String(r.kurlar)),
      tersFisId: r.ters_fis_id ? String(r.ters_fis_id) : null,
      tersEdilenFisId: r.ters_edilen_fis_id ? String(r.ters_edilen_fis_id) : null,
      hareketler,
      stokHareketleri,
    };
  }

  /** Kayıtlı hareketlere dokunmadan, bağlı iadenin karşılığını çıktı için ekler. */
  private fisDegisimOzeti(id: string, hamOzet: unknown): { degisimId: string | null; ozet: Record<string, unknown> } {
    const bag = this.db.prepare(`SELECT d.id, d.satis_id, i.ozet AS iade_ozet FROM degisim_bag d
      JOIN fis i ON i.id=d.iade_id WHERE d.iade_id=? OR d.satis_id=?`).get(id, id) as Satir | undefined;
    const ozet = JSON.parse(String(hamOzet)) as Record<string, unknown>;
    return { degisimId: bag ? String(bag.id) : null,
      ozet: bag?.satis_id === id ? { ...ozet, degisimIadeKarsiligiTL: degisimIadeTutari(bag.iade_ozet) } : ozet };
  }

  private fisFiltreleri(f: { tarih?: string; cariId?: string; baslangic?: string; bitis?: string; no?: number }) {
    const kosul: string[] = [];
    const param: (string | number)[] = [];
    if (f.tarih) {
      kosul.push('f.tarih = ?');
      param.push(f.tarih);
    }
    if (f.cariId) {
      kosul.push('f.cari_id = ?');
      param.push(f.cariId);
    }
    if (f.baslangic) { kosul.push('f.tarih >= ?'); param.push(f.baslangic); }
    if (f.bitis) { kosul.push('f.tarih <= ?'); param.push(f.bitis); }
    if (f.baslangic && f.bitis && f.baslangic > f.bitis) hata('Fiş tarih aralığı geçersiz.');
    if (f.no !== undefined) { kosul.push('f.no = ?'); param.push(f.no); }
    return { kosul, param };
  }

  fisSayfasi(f: { tarih?: string; cariId?: string; baslangic?: string; bitis?: string; no?: number; limit?: number; sayfa?: number } = {}) {
    const limit = Math.min(Math.max(f.limit ?? 50, 1), 1000);
    const {kosul,param}=this.fisFiltreleri(f);
    const toplam=Number(this.db.prepare(`SELECT COUNT(*) AS n FROM fis f ${kosul.length?'WHERE '+kosul.join(' AND '):''}`).get(...param)!.n);
    const sayfaAdedi=Math.max(1,Math.ceil(toplam/limit));
    const sayfa=Math.min(Math.max(f.sayfa??1,1),sayfaAdedi);
    return { kayitlar:this.fisler({...f,limit,offset:(sayfa-1)*limit}), toplam, sayfa, sayfaAdedi };
  }

  fisler(f: { tarih?: string; cariId?: string; baslangic?: string; bitis?: string; no?: number; limit?: number; offset?: number } = {}) {
    const {kosul,param}=this.fisFiltreleri(f);
    param.push(Math.min(Math.max(f.limit ?? 100, 1), 1000),Math.max(f.offset??0,0));
    const rows = this.db
      .prepare(
        `SELECT f.id, f.no, f.tur, f.cari_id, c.ad AS cari_ad, f.tarih, f.zaman, f.aciklama, f.ozet, f.ters_fis_id, f.ters_edilen_fis_id
         FROM fis f LEFT JOIN cari c ON c.id = f.cari_id ${kosul.length ? 'WHERE ' + kosul.join(' AND ') : ''} ORDER BY f.no DESC LIMIT ? OFFSET ?`,
      )
      .all(...param) as Satir[];
    return rows.map((r) => ({
      id: String(r.id),
      ...this.fisDegisimOzeti(String(r.id), r.ozet),
      no: Number(r.no),
      tur: String(r.tur) as FisTur,
      cariId: r.cari_id ? String(r.cari_id) : null,
      cariAd: r.cari_ad ? String(r.cari_ad) : null,
      tarih: String(r.tarih),
      zaman: String(r.zaman),
      aciklama: metin(r.aciklama),
      tersFisId: r.ters_fis_id ? String(r.ters_fis_id) : null,
      tersEdilenFisId: r.ters_edilen_fis_id ? String(r.ters_edilen_fis_id) : null,
    }));
  }

  // -------------------------------------------------------------------------
  // Raporlar
  // -------------------------------------------------------------------------

  sabitGiderler():SabitGider[]{return (this.db.prepare('SELECT * FROM sabit_gider ORDER BY id').all() as Satir[]).map(r=>({...JSON.parse(String(r.snapshot)),id:String(r.id),surum:Number(r.surum)}));}
  sabitGiderKaydet(g:SabitGiderGirdisi,id?:string,beklenenSurum?:number){return this.islem(()=>{
    if(!g.ad?.trim()||g.ad.length>100||!ayMi(g.baslangic)||(g.bitis!==null&&(!ayMi(g.bitis)||g.bitis<g.baslangic))||!Number.isInteger(g.gun)||g.gun<1||g.gun>31||typeof g.aktif!=='boolean'||!['TRY','USD','EUR'].includes(g.birim))hata('Sabit gider planı bilgileri geçersiz.');
    const k=this.giderKategorileri().find(k=>k.id===g.kategoriId);if(!k||k.tur!=='gider'||(g.aktif&&!k.aktif))hata('Etkin plan için etkin gider kategorisi seçin.');const miktar=pozitif(g.miktar,'Plan tutarı');hassasiyetKontrol(miktar,2,'Plan tutarı');
    if(!!g.hesapId===!!g.cariId)hata('Tek ödeme hesabı veya vadeli cari seçin.');if(g.cariId)this.cari(g.cariId);else{const p=this.paraKart(g.hesapId!);if(!p.birimler.includes(g.birim))hata('Plan birimi hesapla uyumlu değil.');if(g.aktif)this.hesapSec(p.id,p.tur,g.birim);}
    const snapshot=JSON.stringify({...g,ad:g.ad.trim(),miktar:miktar.toFixed(2)});
    if(id){const p=this.sabitGiderler().find(p=>p.id===id);if(!p)hata('Plan bulunamadı.');if(p!.surum!==beklenenSurum)hata('Plan değişmiş; güncel sürümü açın.');this.db.prepare('UPDATE sabit_gider SET surum=surum+1,snapshot=? WHERE id=? AND surum=?').run(snapshot,id,beklenenSurum!);}
    else{id=randomUUID();this.db.prepare('INSERT INTO sabit_gider VALUES(?,1,?)').run(id,snapshot);}
    return this.sabitGiderler().find(p=>p.id===id)!;
  });}
  sabitGiderDonemleri(donem=bugun().slice(0,7)):SabitGiderDonemi[]{
    if(!ayMi(donem))hata('Geçerli plan ayı seçin.');
    return this.sabitGiderler().map(plan=>{
      const gecmis=(this.db.prepare('SELECT d.fis_id,d.snapshot,f.no,f.ters_fis_id FROM sabit_gider_donem d JOIN fis f ON f.id=d.fis_id WHERE d.plan_id=? AND d.donem=? ORDER BY f.no').all(plan.id,donem) as Satir[]).map(r=>({fisId:String(r.fis_id),fisNo:Number(r.no),iptal:!!r.ters_fis_id,snapshot:JSON.parse(String(r.snapshot))}));const aktif=gecmis.find(f=>!f.iptal);
      const kapsam=plan.aktif&&donem>=plan.baslangic&&(!plan.bitis||donem<=plan.bitis);
      return{plan,donem,vade:aktif?String(aktif.snapshot.vade):ayinGunu(donem,plan.gun),durum:aktif?'kayitli':!kapsam?'kapsamdisi':gecmis.length?'iptal':'taslak',fisId:aktif?.fisId??null,fisNo:aktif?.fisNo??null,gecmis};
    });
  }
  sabitGiderIsle(g:SabitGiderIsle){return this.islem(()=>{
    if(!ayMi(g.donem)||g.donem>bugun().slice(0,7))hata('Gelecek ayın gideri kesinleştirilemez.');const d=this.sabitGiderDonemleri(g.donem).find(d=>d.plan.id===g.planId);if(!d)hata('Plan bulunamadı.');
    if(d!.durum==='kayitli')hata('Bu planın dönem gideri zaten kayıtlı.');if(d!.durum==='kapsamdisi')hata('Bu ay etkin plan kapsamı dışında.');if(d!.plan.surum!==g.beklenenSurum)hata('Plan değişmiş; tutarı ve hesabı yeniden kontrol edin.');
    const p=d!.plan,ozet={planId:p.id,planSurum:p.surum,donem:g.donem,planAd:p.ad,planTutari:p.miktar,birim:p.birim,kategoriId:p.kategoriId,hesapId:p.hesapId,cariId:p.cariId,vade:d!.vade};
    const f=this.gelirGider({kategoriId:p.kategoriId,hesapId:p.hesapId,cariId:p.cariId,birim:p.birim,miktar:g.miktar,tlKuru:g.tlKuru,belgeNo:g.belgeNo,belgeTarihi:g.belgeTarihi,aciklama:g.aciklama},ozet);
    if(p.cariId)this.vadeKaydet({fisId:f.id,birim:p.birim,tarih:d!.vade,aciklama:p.ad+' — '+g.donem});
    this.db.prepare('INSERT INTO sabit_gider_donem VALUES(?,?,?,?)').run(f.id,p.id,g.donem,JSON.stringify({...ozet,gercekTutar:f.ozet.miktar,fisId:f.id}));return this.fis(f.id);
  });}

  giderKategorileri():GiderKategori[]{return (this.db.prepare('SELECT * FROM gider_kategori ORDER BY tur,ad,id').all() as Satir[]).map(r=>({id:String(r.id),ad:String(r.ad),tur:r.tur as GiderKategori['tur'],aktif:!!r.aktif}));}
  giderKategoriKaydet(g:Omit<GiderKategori,'id'>,id?:string){return this.islem(()=>{
    if(!g.ad?.trim()||g.ad.length>100||!['gelir','gider'].includes(g.tur)||typeof g.aktif!=='boolean')hata('Kategori bilgileri geçersiz.');
    if(id){const k=this.giderKategorileri().find(k=>k.id===id);if(!k||k.tur!==g.tur)hata('Kategorinin türü değiştirilemez.');this.db.prepare('UPDATE gider_kategori SET ad=?,aktif=? WHERE id=?').run(g.ad.trim(),g.aktif?1:0,id);}
    else{id=randomUUID();this.db.prepare('INSERT INTO gider_kategori VALUES(?,?,?,?)').run(id,g.ad.trim(),g.tur,g.aktif?1:0);}
    return this.giderKategorileri().find(k=>k.id===id)!;
  });}
  private giderOzet(g:GiderGirdisi){
    const k=this.giderKategorileri().find(k=>k.id===g.kategoriId);if(!k?.aktif)hata('Etkin gelir/gider kategorisi seçin.');
    if(!['TRY','USD','EUR'].includes(g.birim)||!g.aciklama?.trim()||g.aciklama.length>500||typeof g.belgeNo!=='string'||g.belgeNo.length>100||!takvimTarihi(g.belgeTarihi)||g.belgeTarihi>bugun())hata('Gelir/gider birimi, açıklaması veya belge tarihi geçersiz.');
    const miktar=pozitif(g.miktar,'Tutar');hassasiyetKontrol(miktar,2,'Tutar');
    let tlKuru=D(1),kurPolitikasi='TRY';
    if(g.birim!=='TRY'){
      if(g.tlKuru!==undefined){tlKuru=pozitif(g.tlKuru,'Belge TL kuru');hassasiyetKontrol(tlKuru,6,'Belge TL kuru');kurPolitikasi='Belgede belirtilen TL kuru';}
      else {const kur=kurAl(this.kurlar(),g.birim,this.ayarlar().kurMaxDakika);tlKuru=D(k!.tur==='gider'?kur.satis:kur.alis);kurPolitikasi=k!.tur==='gider'?'İşlem anı satış kuru':'İşlem anı alış kuru';}
    }else if(g.tlKuru!==undefined&&!sayi(g.tlKuru,'TL kuru').eq(1))hata('TRY kuru 1 olmalı.');
    const toplam=miktar.times(tlKuru).toDecimalPlaces(2);sayi(toplam.toString(),'TL toplamı');if(toplam.lte(0))hata('TL karşılığı en az bir kuruş olmalı.');
    return{kategoriId:k!.id,kategoriAd:k!.ad,tur:k!.tur,birim:g.birim,miktar:miktar.toFixed(2),tlKuru:tlKuru.toString(),tutarTL:toplam.toFixed(2),kurPolitikasi,belgeNo:g.belgeNo.trim(),belgeTarihi:g.belgeTarihi,aciklama:g.aciklama.trim()};
  }
  gelirGider(g:GiderGirdisi,planOzeti?:Record<string,unknown>){return this.islem(()=>{
    const o=this.giderOzet(g);if(!!g.hesapId===!!g.cariId)hata('Ödeme hesabı veya vadeli cari seçin; ikisi birlikte seçilemez.');
    let hesap:string;if(g.cariId){this.cari(g.cariId);hesap='CARI:'+g.cariId;}else{const p=this.paraKart(g.hesapId!);hesap=this.hesapSec(p.id,p.tur,g.birim);}
    const ozet=planOzeti?{...o,sabitGider:planOzeti}:o;
    const miktar=D(o.miktar).times(o.tur==='gider'?-1:1);
    const f=this.fisYaz('gelirGider',g.cariId??null,{stokHareketleri:[],hareketler:[{hesap,birim:g.birim,miktar:miktar.toFixed(2),tlKarsiligi:o.tutarTL,aciklama:o.kategoriAd+': '+o.aciklama}],ozet},o.aciklama);
    this.db.prepare('INSERT INTO gider_kaydi VALUES(?,?,?)').run(f.id,o.kategoriId,JSON.stringify(o));return f;
  });}
  giderSinifla(fisId:string,g:{kategoriId:string;tlKuru?:string;belgeNo:string;belgeTarihi:string;aciklama:string}){return this.islem(()=>{
    const f=this.fis(fisId);if(f.tur!=='kasa'||!['gider','gelir'].includes(String(f.ozet.tur)))hata('Özgün sınıflandırılmamış kasa gelir/gider fişi seçin.');this.tarihAcikKontrol(f.tarih);if(f.tersFisId)this.tarihAcikKontrol(this.fis(f.tersFisId).tarih);
    if(this.db.prepare('SELECT 1 FROM gider_kaydi WHERE fis_id=?').get(f.id))hata('Fiş zaten sınıflandırılmış.');
    if(f.ozet.birim!=='TRY'&&g.tlKuru===undefined)hata('Eski döviz fişi için dayanaklı TL kuru girin.');
    const o=this.giderOzet({...g,birim:f.ozet.birim as GiderGirdisi['birim'],miktar:D(String(f.ozet.miktar)).abs().toString()});if(o.tur!==f.ozet.tur)hata('Kategori fişin gelir/gider türüyle aynı olmalı.');
    // Geçmiş döviz fişinde bugünün kuru kullanılarak tarihsel sonuç uydurulmaz.
    this.db.prepare('INSERT INTO gider_kaydi VALUES(?,?,?)').run(f.id,o.kategoriId,JSON.stringify(o));return{fisId:f.id,...o};
  });}
  karRaporu(baslangic?:string,bitis=bugun()):KarRaporu{
    if(!takvimTarihi(bitis)||bitis>bugun()||(baslangic&&(!takvimTarihi(baslangic)||baslangic>bitis)))hata('Kâr rapor tarih aralığı geçersiz.');
    const maliyet=this.maliyetRaporu(baslangic,bitis),pos=this.posRaporu(baslangic,bitis);let gider=D(0),digerGelir=D(0);const kategori=new Map<string,{kategoriId:string;ad:string;tur:string;tutar:ReturnType<typeof D>}>(),satirlar:KarRaporu['satirlar']=[],siniflanmamislar:KarRaporu['siniflanmamislar']=[];
    const rows=this.db.prepare("SELECT f.id,f.no,f.tarih,f.tur,f.ozet,o.id AS asil_id,o.tur AS asil_tur,o.ozet AS asil_ozet,COALESCE(g.snapshot,tg.snapshot) AS snapshot FROM fis f LEFT JOIN fis o ON o.id=f.ters_edilen_fis_id LEFT JOIN gider_kaydi g ON g.fis_id=f.id LEFT JOIN gider_kaydi tg ON tg.fis_id=o.id WHERE g.fis_id IS NOT NULL OR tg.fis_id IS NOT NULL OR f.tur='kasa' OR (f.tur='ters' AND o.tur='kasa') ORDER BY f.no").all() as Satir[];
    for(const r of rows){if(String(r.tarih)>bitis||(baslangic&&String(r.tarih)<baslangic))continue;const ters=r.tur==='ters',o=JSON.parse(String(ters?r.asil_ozet:r.ozet));
      if(!r.snapshot){if(['gelir','gider'].includes(o.tur))siniflanmamislar.push({fisId:String(r.id),siniflamaFisId:String(ters?r.asil_id:r.id),fisNo:Number(r.no),tarih:String(r.tarih),tur:o.tur,birim:o.birim,miktar:String(o.miktar)});continue;}
      const g=JSON.parse(String(r.snapshot)),tutar=D(g.tutarTL).times(ters?-1:1);if(g.tur==='gider')gider=gider.plus(tutar);else digerGelir=digerGelir.plus(tutar);
      const k=kategori.get(g.kategoriId)??{kategoriId:g.kategoriId,ad:g.kategoriAd,tur:g.tur,tutar:D(0)};k.tutar=k.tutar.plus(tutar);kategori.set(g.kategoriId,k);
      satirlar.push({fisId:String(r.id),fisNo:Number(r.no),tarih:String(r.tarih),iptal:ters,kategoriAd:g.kategoriAd,tur:g.tur,tutarTL:tutar.toFixed(2),belgeNo:g.belgeNo});
    }
    const sonuc=D(maliyet.bilinenBrutFarkTL).plus(digerGelir).minus(gider).minus(pos.gercekKomisyonTL),eksik=maliyet.eksikSatir>0||siniflanmamislar.length>0;
    return{baslangic:baslangic??null,bitis,satisGeliriTL:D(maliyet.bilinenGelirTL).plus(maliyet.eksikGelirTL).toFixed(2),bilinenMaliyetTL:maliyet.bilinenMaliyetTL,bilinenBrutFarkTL:maliyet.bilinenBrutFarkTL,giderTL:gider.toFixed(2),digerGelirTL:digerGelir.toFixed(2),posKomisyonTL:pos.gercekKomisyonTL,bilinenFaaliyetSonucuTL:sonuc.toFixed(2),tamFaaliyetSonucuTL:eksik?null:sonuc.toFixed(2),eksikMaliyetSatir:maliyet.eksikSatir,siniflanmamisFis:siniflanmamislar.length,siniflanmamislar,kategoriToplamlari:[...kategori.values()].map(k=>({kategoriId:k.kategoriId,ad:k.ad,tur:k.tur,tutarTL:k.tutar.toFixed(2)})),satirlar,politika:'Kaydedilmiş satış maliyeti + diğer gelir − işletme gideri − gerçekleşen POS komisyonu. Alışa eklenen masraf satış maliyetindedir; ikinci kez düşülmez. Tahsilat/borç ödeme, açılış, transfer ve sayım farkı sonuç değildir. Genel kur/değerleme farkı, amortisman ve vergi kapanışı bu faaliyet sonucuna dahil değildir.'};
  }

  posTerminal(id:string):PosTerminal {const r=this.db.prepare('SELECT * FROM pos_terminal WHERE id=?').get(id) as Satir|undefined;if(!r)return hata('POS terminali bulunamadı.');return{id:String(r.id),ad:String(r.ad),bankaId:String(r.banka_id),komisyon:String(r.komisyon),blokeGun:Number(r.bloke_gun),aktif:!!r.aktif};}
  posTerminalleri(){return (this.db.prepare('SELECT id FROM pos_terminal ORDER BY ad,id').all() as Satir[]).map(r=>this.posTerminal(String(r.id)));}
  posTerminalKaydet(g:Omit<PosTerminal,'id'>,id?:string){return this.islem(()=>{
    if(!g.ad?.trim()||g.ad.length>100||typeof g.aktif!=='boolean'||!Number.isInteger(g.blokeGun)||g.blokeGun<0||g.blokeGun>365)hata('POS terminal bilgileri geçersiz.');
    const komisyon=sayi(g.komisyon,'Komisyon yüzdesi');hassasiyetKontrol(komisyon,4,'Komisyon yüzdesi');if(komisyon.lt(0)||komisyon.gt(100))hata('Komisyon %0–100 olmalı.');this.hesapSec(g.bankaId,'banka','TRY');
    if(id){this.posTerminal(id);this.db.prepare('UPDATE pos_terminal SET ad=?,banka_id=?,komisyon=?,bloke_gun=?,aktif=? WHERE id=?').run(g.ad.trim(),g.bankaId,komisyon.toString(),g.blokeGun,g.aktif?1:0,id);}
    else {id=randomUUID();this.db.prepare('INSERT INTO pos_terminal VALUES(?,?,?,?,?,?)').run(id,g.ad.trim(),g.bankaId,komisyon.toString(),g.blokeGun,g.aktif?1:0);}
    return this.posTerminal(id);
  });}
  private posTahsilatYaz(f:Fis,o:SatisGirdisi['odemeler'][number]){
    const p=this.posTerminal(o.posTerminalId!),id=randomUUID(),n=o.taksit??1,brut=sayi(o.miktar,'POS tahsilatı'),fee=brut.times(p.komisyon).div(100).toDecimalPlaces(2),tarih=new Date(f.tarih+'T12:00:00Z');tarih.setUTCDate(tarih.getUTCDate()+p.blokeGun);
    this.db.prepare('INSERT INTO pos_tahsilat VALUES(?,?,?,?)').run(id,f.id,p.id,JSON.stringify({...p,taksit:n,brut:brut.toFixed(2),beklenenKomisyon:fee.toFixed(2)}));
    const parca=(d:ReturnType<typeof D>,i:number)=>d.div(n).toDecimalPlaces(2,1).plus(i===n-1?d.minus(d.div(n).toDecimalPlaces(2,1).times(n)):0).toFixed(2);
    // Ay sonları korunur: 31 Ocak sonrası Şubat'ın son günü; sonraki ay yine 31.
    for(let i=0;i<n;i++){const a=new Date(tarih);a.setUTCDate(1);a.setUTCMonth(a.getUTCMonth()+i);const son=new Date(Date.UTC(a.getUTCFullYear(),a.getUTCMonth()+1,0)).getUTCDate();a.setUTCDate(Math.min(tarih.getUTCDate(),son));
      const b=parca(brut,i);if(D(b).lte(0))hata('POS tutarı seçilen taksit sayısına bölünemiyor.');
      this.db.prepare('INSERT INTO pos_taksit VALUES(?,?,?,?,?,?)').run(id+':'+(i+1),id,i+1,b,parca(fee,i),a.toISOString().slice(0,10));
    }
  }
  posTaksitleri():PosTaksit[]{return (this.db.prepare('SELECT t.*,p.fis_id,p.terminal_id,p.snapshot,f.no FROM pos_taksit t JOIN pos_tahsilat p ON p.id=t.tahsilat_id JOIN fis f ON f.id=p.fis_id WHERE f.ters_fis_id IS NULL ORDER BY t.beklenen_tarih,t.id').all() as Satir[]).map(r=>{
    const snapshot=JSON.parse(String(r.snapshot));const y=this.db.prepare('SELECT y.brut,y.komisyon FROM pos_yatis y JOIN fis f ON f.id=y.fis_id WHERE y.taksit_id=? AND f.ters_fis_id IS NULL').all(String(r.id)) as Satir[];
    const yatan=y.reduce((s,a)=>s.plus(String(a.brut)),D(0)),komisyon=y.reduce((s,a)=>s.plus(String(a.komisyon)),D(0));
    return{id:String(r.id),tahsilatId:String(r.tahsilat_id),fisId:String(r.fis_id),fisNo:Number(r.no),terminalId:String(r.terminal_id),terminalAd:snapshot.ad,bankaId:snapshot.bankaId,sira:Number(r.sira),taksit:snapshot.taksit,brut:String(r.brut),beklenenKomisyon:String(r.komisyon),beklenenNet:D(String(r.brut)).minus(String(r.komisyon)).toFixed(2),beklenenTarih:String(r.beklenen_tarih),yatanBrut:yatan.toFixed(2),gercekKomisyon:komisyon.toFixed(2),kalanBrut:D(String(r.brut)).minus(yatan).toFixed(2)};
  });}
  posRaporu(baslangic?:string,bitis=bugun()){
    if(!takvimTarihi(bitis)||bitis>bugun()||(baslangic&&(!takvimTarihi(baslangic)||baslangic>bitis)))hata('POS rapor tarih aralığı geçersiz.');
    const kayitlar=this.db.prepare("SELECT f.id,f.no,f.tarih,f.tur,COALESCE(y.brut,ty.brut) AS brut,COALESCE(y.komisyon,ty.komisyon) AS komisyon FROM fis f LEFT JOIN pos_yatis y ON y.fis_id=f.id LEFT JOIN pos_yatis ty ON ty.fis_id=f.ters_edilen_fis_id WHERE y.fis_id IS NOT NULL OR ty.fis_id IS NOT NULL ORDER BY f.no").all() as Satir[];
    let brut=D(0),komisyon=D(0);const satirlar=[];
    for(const r of kayitlar){if(String(r.tarih)>bitis||(baslangic&&String(r.tarih)<baslangic))continue;const yon=r.tur==='ters'?-1:1,b=D(String(r.brut)).times(yon),k=D(String(r.komisyon)).times(yon);brut=brut.plus(b);komisyon=komisyon.plus(k);satirlar.push({fisId:String(r.id),fisNo:Number(r.no),tarih:String(r.tarih),iptal:yon<0,brut:b.toFixed(2),komisyon:k.toFixed(2),net:b.minus(k).toFixed(2)});}
    const hesaplar=this.tarihliDefter(bitis).hesapBakiyeleri,bekleyen=Object.entries(hesaplar).filter(([id])=>id.startsWith('POS:')).reduce((s,[,b])=>s.plus(b.TRY??'0'),D(0));
    return{baslangic:baslangic??null,bitis,bekleyenBrutTL:bekleyen.toFixed(2),yatanBrutTL:brut.toFixed(2),gercekKomisyonTL:komisyon.toFixed(2),netYatisTL:brut.minus(komisyon).toFixed(2),satirlar};
  }
  posYatis(g:PosYatisGirdisi){return this.islem(()=>{
    const t=this.posTaksitleri().find(t=>t.id===g.taksitId);if(!t)hata('Aktif POS taksiti bulunamadı.');
    const brut=pozitif(g.brut,'Yatan brüt'),fee=sayi(g.komisyon,'Gerçek komisyon');hassasiyetKontrol(brut,2,'Yatan brüt');hassasiyetKontrol(fee,2,'Gerçek komisyon');
    if(brut.gt(t!.kalanBrut)||fee.lt(0)||fee.gt(brut)||!g.aciklama?.trim())hata('POS yatışı kalan brütü aşamaz; komisyon 0–brüt aralığında ve açıklama gerekli.');this.hesapSec(g.bankaId,'banka','TRY');const net=brut.minus(fee),hesap='POS:'+t!.terminalId;
    const f=this.fisYaz('posYatis',null,{stokHareketleri:[],hareketler:[{hesap,birim:'TRY',miktar:brut.negated().toFixed(2),tlKarsiligi:brut.toFixed(2),aciklama:'POS bekleyen tahsilat kapandı'},{hesap:g.bankaId,birim:'TRY',miktar:net.toFixed(2),tlKarsiligi:net.toFixed(2),aciklama:'POS net banka yatışı'}],ozet:{taksitId:t!.id,satisFisId:t!.fisId,terminalAd:t!.terminalAd,brut:brut.toFixed(2),komisyon:fee.toFixed(2),net:net.toFixed(2),birim:'TRY',miktar:net.toFixed(2)}},g.aciklama.trim());
    this.db.prepare('INSERT INTO pos_yatis VALUES(?,?,?,?)').run(f.id,t!.id,brut.toFixed(2),fee.toFixed(2));return f;
  });}

  private paraGrupHesaplar:Set<string>|null=null;
  private paraBakiyeKontrol(hesaplar:Set<string>){
    for(const id of hesaplar){if(id.startsWith('POS:')){const b=this.bakiyeler()[id]?.TRY??'0';if(D(b).lt(0))hata('POS bekleyen bakiye yetersiz.');continue;}const kart=this.paraKart(id);if(!kart.negatifIzin){
      const bakiye=bakiyeHesapla((this.db.prepare('SELECT hesap,birim,miktar FROM hareket WHERE hesap=?').all(id) as Satir[]).map(r=>({hesap:String(r.hesap),birim:String(r.birim) as BirimKod,miktar:String(r.miktar)})))[id]??{};
      if(Object.values(bakiye).some(m=>D(m!).lt(0)))hata(`${kart.ad}: bakiye yetersiz; negatif bakiyeye izin verilmiyor.`);
    }}
  }
  /** Birleşik değişimde ara nakit aktarımı değil, transactionın son bakiyesi doğrulanır. */
  private topluParaIslem<T>(fn:()=>T):T {
    const once=this.paraGrupHesaplar,hesaplar=new Set<string>();this.paraGrupHesaplar=hesaplar;
    try{const sonuc=fn();if(once)for(const id of hesaplar)once.add(id);else this.paraBakiyeKontrol(hesaplar);return sonuc;}
    finally{this.paraGrupHesaplar=once;}
  }
  private paraKart(id:string):Omit<ParaHesabi,'bakiye'> {
    const r=this.db.prepare('SELECT * FROM para_hesabi WHERE id=?').get(id) as Satir|undefined;if(!r)return hata('Para hesabı bulunamadı.');
    return{id:String(r.id),ad:String(r.ad),tur:String(r.tur) as ParaHesabi['tur'],birimler:JSON.parse(String(r.birimler)),negatifIzin:!!r.negatif_izin,aktif:!!r.aktif,zaman:String(r.zaman)};
  }
  paraHesaplari(bakiyeler=this.bakiyeler()):ParaHesabi[] {
    return (this.db.prepare('SELECT id FROM para_hesabi ORDER BY zaman,id').all() as Satir[]).map(r=>({...this.paraKart(String(r.id)),bakiye:bakiyeler[String(r.id)]??{}}));
  }
  private paraToplamlari(b:Bakiyeler):{kasa:Partial<Record<BirimKod,string>>;banka:Partial<Record<BirimKod,string>>}{
    const kartlar=this.paraHesaplari(b),toplam=(tur:ParaHesabi['tur'])=>bakiyeHesapla(kartlar.filter(k=>k.tur===tur).flatMap(k=>Object.entries(k.bakiye).map(([birim,miktar])=>({hesap:'TOPLAM',birim:birim as BirimKod,miktar:miktar!}))))['TOPLAM']??{};
    return{kasa:toplam('kasa'),banka:toplam('banka')};
  }
  private paraKartDogrula(g:ParaHesabiGirdisi){
    if(!g.ad?.trim()||g.ad.length>100||!['kasa','banka'].includes(g.tur)||typeof g.negatifIzin!=='boolean') hata('Para hesabı bilgileri geçersiz.');
    if(!g.birimler?.length||new Set(g.birimler).size!==g.birimler.length||g.birimler.some(b=>!['TRY','USD','EUR'].includes(b))) hata('Hesabın para birimlerini seçin; tekrar olamaz.');
  }
  paraHesabiEkle(g:ParaHesabiGirdisi):ParaHesabi {
    return this.islem(()=>{this.paraKartDogrula(g);const id='PARA:'+randomUUID();this.db.prepare('INSERT INTO para_hesabi VALUES(?,?,?,?,?,1,?)').run(id,g.ad.trim(),g.tur,JSON.stringify(g.birimler),g.negatifIzin?1:0,simdiIso());return this.paraHesaplari().find(h=>h.id===id)!;});
  }
  paraHesabiGuncelle(id:string,g:ParaHesabiGirdisi&{aktif:boolean}):ParaHesabi {
    return this.islem(()=>{this.paraKartDogrula(g);const k=this.paraKart(id);if(k.tur!==g.tur||typeof g.aktif!=='boolean') hata('Hesap türü değiştirilemez.');
      const kullanilan=this.db.prepare('SELECT DISTINCT birim FROM hareket WHERE hesap=?').all(id) as Satir[];
      if(kullanilan.some(r=>!g.birimler.includes(String(r.birim) as any))) hata('Hareketi olan para birimi hesaptan kaldırılamaz.');
      const bakiye=this.bakiyeler()[id]??{};
      if(!g.aktif&&Object.values(bakiye).some(m=>!D(m!).isZero())) hata('Bakiyesi olan hesap kapatılamaz; önce bakiyeyi aktarın.');
      if(!g.negatifIzin&&Object.values(bakiye).some(m=>D(m!).lt(0))) hata('Negatif bakiyeyi düzeltmeden negatif izin kapatılamaz.');
      this.db.prepare('UPDATE para_hesabi SET ad=?,birimler=?,negatif_izin=?,aktif=? WHERE id=?').run(g.ad.trim(),JSON.stringify(g.birimler),g.negatifIzin?1:0,g.aktif?1:0,id);return this.paraHesaplari().find(h=>h.id===id)!;
    });
  }
  private hesapSec(id:string|undefined,tur:'kasa'|'banka',birim:BirimKod):string {
    const k=this.paraKart(id||(tur==='kasa'?'KASA':'BANKA'));
    if(!k.aktif||k.tur!==tur||!k.birimler.includes(birim as any)) hata('Etkin, ödeme türü ve para birimiyle uyumlu hesap seçin.');return k.id;
  }
  transfer(g:TransferGirdisi):Fis {
    return this.islem(()=>{if(g.kaynak===g.hedef)hata('Transferin kaynak ve hedefi farklı olmalı.');if(!g.aciklama?.trim())hata('Transfer açıklaması gerekli.');
      const a=this.paraKart(g.kaynak),b=this.paraKart(g.hedef);this.hesapSec(a.id,a.tur,g.birim);this.hesapSec(b.id,b.tur,g.birim);
      const miktar=hassasiyetKontrol(pozitif(g.miktar,'Transfer miktarı'),2,'Transfer miktarı');
      return this.fisYaz('transfer',null,{stokHareketleri:[],hareketler:[{hesap:a.id,birim:g.birim,miktar:miktar.negated().toString(),tlKarsiligi:g.birim==='TRY'?miktar.toFixed(2):null,aciklama:`Transfer → ${b.ad}`},{hesap:b.id,birim:g.birim,miktar:miktar.toString(),tlKarsiligi:g.birim==='TRY'?miktar.toFixed(2):null,aciklama:`Transfer ← ${a.ad}`}],ozet:{kaynak:a.id,kaynakAd:a.ad,hedef:b.id,hedefAd:b.ad,birim:g.birim,miktar:miktar.toString()}},g.aciklama.trim());
    });
  }

  tarihAcikKontrol(tarih: string) {
    const r=this.db.prepare(`SELECT k.id FROM kapanis k WHERE ? BETWEEN k.baslangic AND k.bitis
      AND COALESCE((SELECT o.kapali FROM kapanis_olay o WHERE o.kapanis_id=k.id ORDER BY o.id DESC LIMIT 1),1)=1 LIMIT 1`).get(tarih);
    if(r) hata('Bu tarih kapalı. Yönetici gerekçeyle dönemi yeniden açmadan mali işlem yazılamaz.');
  }

  tarihliDefter(tarih: string): TarihliDefter {
    if(!takvimTarihi(tarih)||tarih>bugun()) hata('Geçerli, bugünü aşmayan bir tarih seçin.');
    const hareketler=this.db.prepare('SELECT h.hesap,h.birim,h.miktar FROM hareket h JOIN fis f ON f.id=h.fis_id WHERE f.tarih<=? ORDER BY h.id').all(tarih) as Satir[];
    const hesapBakiyeleri=bakiyeHesapla(hareketler.map(r=>({hesap:String(r.hesap),birim:String(r.birim) as BirimKod,miktar:String(r.miktar)})));
    const stoklar=this.db.prepare('SELECT s.urun_id,s.miktar,u.ad,u.barkod FROM stok_hareket s JOIN fis f ON f.id=s.fis_id JOIN urun u ON u.id=s.urun_id WHERE f.tarih<=? ORDER BY s.id').all(tarih) as Satir[];
    const map=new Map<string,{urunId:string;ad:string;barkod:string;miktar:string}>();
    for(const r of stoklar){const id=String(r.urun_id),once=map.get(id);map.set(id,{urunId:id,ad:String(r.ad),barkod:String(r.barkod),miktar:D(once?.miktar??'0').plus(String(r.miktar)).toString()});}
    const say=this.db.prepare('SELECT COUNT(*) AS n,COALESCE(MAX(no),0) AS son FROM fis WHERE tarih<=?').get(tarih)!;
    return{tarih,hesapBakiyeleri,stokMiktarlari:[...map.values()].filter(s=>!D(s.miktar).isZero()),fisAdedi:Number(say.n),sonFisNo:Number(say.son),metaveriZamani:simdiIso()};
  }

  private kapanisSatir(r:Satir):Kapanis {
    return {id:String(r.id),baslangic:String(r.baslangic),bitis:String(r.bitis),kapali:!!r.kapali,zaman:String(r.zaman),kullaniciAd:String(r.kullanici_ad),aciklama:String(r.aciklama),snapshot:JSON.parse(String(r.snapshot)),
      olaylar:(this.db.prepare('SELECT * FROM kapanis_olay WHERE kapanis_id=? ORDER BY id').all(String(r.id)) as Satir[]).map(o=>({kapali:!!o.kapali,aciklama:String(o.aciklama),zaman:String(o.zaman),kullaniciAd:String(o.kullanici_ad)}))};
  }
  kapanislar(): Kapanis[] {
    return (this.db.prepare(`SELECT k.*,COALESCE((SELECT o.kapali FROM kapanis_olay o WHERE o.kapanis_id=k.id ORDER BY o.id DESC LIMIT 1),1) AS kapali FROM kapanis k ORDER BY k.rowid DESC`).all() as Satir[]).map(r=>this.kapanisSatir(r));
  }
  kapanis(id:string):Kapanis {
    const r=this.db.prepare(`SELECT k.*,COALESCE((SELECT o.kapali FROM kapanis_olay o WHERE o.kapanis_id=k.id ORDER BY o.id DESC LIMIT 1),1) AS kapali FROM kapanis k WHERE k.id=?`).get(id) as Satir|undefined;
    if(!r) return hata('Kapanış bulunamadı.');return this.kapanisSatir(r);
  }

  kapanisKaydet(g:KapanisGirdisi,k:Kullanici|null=null):Kapanis {
    return this.islem(()=>{
      if(k&&!['yonetici','muhasebe'].includes(k.rol)) hata('Kapanış için muhasebe veya yönetici yetkisi gerekli.');
      if(!takvimTarihi(g.baslangic)||!takvimTarihi(g.bitis)||g.baslangic>g.bitis||g.bitis>bugun()) hata('Kapanış tarih aralığı geçersiz veya gelecekte.');
      if(!g.aciklama?.trim()||g.aciklama.length>500) hata('Kapanış açıklaması gerekli.');
      if(this.db.prepare('SELECT k.id FROM kapanis k WHERE k.baslangic=? AND k.bitis=? AND COALESCE((SELECT o.kapali FROM kapanis_olay o WHERE o.kapanis_id=k.id ORDER BY o.id DESC LIMIT 1),1)=1').get(g.baslangic,g.bitis)) hata('Bu tarih aralığı zaten kapalı.');
      const defter=this.tarihliDefter(g.bitis);const zorunlu=new Set(['KASA:TRY']);
      for(const hesap of this.paraHesaplari({}).map(k=>k.id)) for(const [birim,miktar] of Object.entries(defter.hesapBakiyeleri[hesap]??{})) if(!D(miktar!).isZero()) zorunlu.add(hesap+':'+birim);
      const gorulen=new Set<string>();
      const mutabakat=g.sayim.map(s=>{
        const kart=this.paraKart(s.hesap);
        if(!Object.hasOwn(BIRIMLER,s.birim)||!kart.birimler.includes(s.birim as any)) hata('Sayımda geçerli para hesabı ve birimi seçin.');
        const key=s.hesap+':'+s.birim;if(gorulen.has(key)) hata('Aynı hesap/birim iki kez sayılamaz.');gorulen.add(key);
        const miktar=hassasiyetKontrol(sayi(s.miktar,'Sayılan bakiye'),BIRIMLER[s.birim].ondalik,'Sayılan bakiye');
        if(kart.tur==='kasa'&&miktar.lt(0)) hata('Fiziksel kasa sayımı negatif olamaz.');
        const beklenen=defter.hesapBakiyeleri[s.hesap]?.[s.birim]??'0';
        return{hesapAd:kart.ad,hesap:s.hesap,birim:s.birim,miktar:miktar.toFixed(2),beklenen:D(beklenen).toFixed(2),fark:miktar.minus(beklenen).toFixed(2)};
      });
      if([...zorunlu].some(key=>!gorulen.has(key))) hata('Bakiyesi olan her kasa/banka birimini ve TL kasayı sayın.');
      if(mutabakat.some(s=>!D(s.fark).isZero())&&!g.farkAciklama?.trim()) hata('Sayım farkı varsa farkın gerekçesini yazın.');
      if(g.farkAciklama?.length>500) hata('Fark açıklaması en fazla 500 karakter.');
      const {guncelKasa:_k,guncelBanka:_b,...gunSonu}=this.gunSonu(g.bitis);
      const okuHareket=(sql:string,...param:string[])=>bakiyeHesapla((this.db.prepare(sql).all(...param) as Satir[]).map(r=>({hesap:String(r.hesap),birim:String(r.birim) as BirimKod,miktar:String(r.miktar)})));
      const acilisHesapBakiyeleri=okuHareket('SELECT h.* FROM hareket h JOIN fis f ON f.id=h.fis_id WHERE f.tarih<? ORDER BY h.id',g.baslangic);
      const donemHareketleri=okuHareket('SELECT h.* FROM hareket h JOIN fis f ON f.id=h.fis_id WHERE f.tarih BETWEEN ? AND ? ORDER BY h.id',g.baslangic,g.bitis);
      const snapshot={kar:this.karRaporu(g.baslangic,g.bitis),pos:this.posRaporu(g.baslangic,g.bitis),defter,acilisHesapBakiyeleri,donemHareketleri,mutabakat,farkAciklama:g.farkAciklama?.trim()??'',maliyet:this.maliyetRaporu(g.baslangic,g.bitis),gunSonu};
      const id=randomUUID();this.db.prepare('INSERT INTO kapanis VALUES(?,?,?,?,?,?,?,?)').run(id,g.baslangic,g.bitis,JSON.stringify(snapshot),g.aciklama.trim(),k?.id??null,k?.ad??'Yerel',simdiIso());
      return this.kapanis(id);
    });
  }

  kapanisAc(id:string,aciklama:string,k:Kullanici|null=null):Kapanis {
    return this.islem(()=>{
      if(k&&k.rol!=='yonetici') hata('Kapalı dönemi yalnız yönetici yeniden açabilir.');
      if(!aciklama?.trim()||aciklama.length>500) hata('Yeniden açma gerekçesi gerekli.');
      const r=this.kapanis(id);if(!r.kapali) hata('Kapalı dönem bulunamadı.');
      this.db.prepare('INSERT INTO kapanis_olay(kapanis_id,kapali,aciklama,kullanici_id,kullanici_ad,zaman) VALUES(?,0,?,?,?,?)').run(id,aciklama.trim(),k?.id??null,k?.ad??'Yerel',simdiIso());
      return this.kapanis(id);
    });
  }

  // -------------------------------------------------------------------------
  // Stok sayımı (iş kuralları ./sayim.ts içinde)
  // -------------------------------------------------------------------------
  private _sayim?: SayimServisi;
  private get sayimServisi() { return this._sayim ??= new SayimServisi({ db: this.db, stokDuzeltme: g => this.stokDuzeltme(g) }); }
  sayimlar() { return this.sayimServisi.liste(); }
  sayim(id: string) { return this.sayimServisi.ayrinti(id); }
  sayimAc(g: { ad: string; aciklama?: string }, k: Kullanici | null = null) { return this.islem(() => this.sayimServisi.ac(g, k)); }
  sayimOkut(id: string, barkod: string, k: Kullanici | null = null) { return this.islem(() => this.sayimServisi.okut(id, barkod, k)); }
  sayimMiktar(id: string, urunId: string, miktar: string, k: Kullanici | null = null) { return this.islem(() => this.sayimServisi.miktar(id, urunId, miktar, k)); }
  sayimKalemSil(id: string, urunId: string) { return this.islem(() => this.sayimServisi.kalemSil(id, urunId)); }
  sayimOnayla(id: string, g: SayimOnayGirdisi, k: Kullanici | null = null) { return this.islem(() => this.sayimServisi.onayla(id, g, k)); }
  sayimIptal(id: string, aciklama: string, k: Kullanici | null = null) { return this.islem(() => this.sayimServisi.iptal(id, aciklama, k)); }

  bakiyeler(): Bakiyeler {
    const rows = this.db.prepare('SELECT hesap, birim, miktar FROM hareket').all() as Satir[];
    return bakiyeHesapla(rows.map((r) => ({ hesap: String(r.hesap), birim: String(r.birim) as BirimKod, miktar: String(r.miktar) })));
  }

  rapor() {
    const b=this.bakiyeler(),toplam=this.paraToplamlari(b);
    return {...genelRapor({...b,KASA:toplam.kasa,BANKA:toplam.banka},this.urunler(),this.ayarlar(),this.kurlar()),paraHesaplari:this.paraHesaplari(b),posBekleyenTL:this.posTaksitleri().reduce((s,t)=>s.plus(t.kalanBrut),D(0)).toFixed(2)};
  }

  /** Gün sonu: o günkü kasa/banka giriş-çıkışları birim bazında. */
  gunSonu(tarih = bugun()) {
    const rows = this.db
      .prepare(`SELECT h.hesap, h.birim, h.miktar, f.tur FROM hareket h JOIN fis f ON f.id = h.fis_id JOIN para_hesabi p ON p.id=h.hesap WHERE f.tarih = ?`)
      .all(tarih) as Satir[];
    const ozet: Record<string, Partial<Record<BirimKod, { giris: string; cikis: string; net: string }>>> = {};
    const ara: Record<string, Partial<Record<BirimKod, { giris: ReturnType<typeof D>; cikis: ReturnType<typeof D> }>>> = {};
    for (const r of rows) {
      const hesap = String(r.hesap);
      const birim = String(r.birim) as BirimKod;
      const m = D(String(r.miktar));
      const x = ((ara[hesap] ??= {})[birim] ??= { giris: SIFIR, cikis: SIFIR });
      if (m.gt(0)) x.giris = x.giris.plus(m);
      else x.cikis = x.cikis.plus(m.negated());
    }
    for (const [hesap, birimler] of Object.entries(ara)) {
      ozet[hesap] = {};
      for (const [b, x] of Object.entries(birimler) as [BirimKod, { giris: ReturnType<typeof D>; cikis: ReturnType<typeof D> }][]) {
        const o = BIRIMLER[b].ondalik;
        ozet[hesap][b] = { giris: x.giris.toFixed(o), cikis: x.cikis.toFixed(o), net: x.giris.minus(x.cikis).toFixed(o) };
      }
    }
    const fisler = this.db.prepare('SELECT tur, ozet FROM fis WHERE tarih = ?').all(tarih) as Satir[];
    const satislar = fisler.filter(f => f.tur === 'satis');
    const brut = satislar.reduce((a, f) => a.plus(String(JSON.parse(String(f.ozet)).toplam ?? '0')), SIFIR);
    const iptaller = this.db.prepare("SELECT s.ozet FROM fis t JOIN fis s ON s.id = t.ters_edilen_fis_id WHERE t.tarih = ? AND s.tur = 'satis'").all(tarih) as Satir[];
    const iptal = iptaller.reduce((a, f) => a.plus(String(JSON.parse(String(f.ozet)).toplam ?? '0')), SIFIR);
    const iadeler = this.db.prepare("SELECT tur,ozet FROM fis WHERE tarih=? AND tur='iade' UNION ALL SELECT t.tur,s.ozet FROM fis t JOIN fis s ON s.id=t.ters_edilen_fis_id WHERE t.tarih=? AND s.tur='iade'").all(tarih,tarih) as Satir[];
    const iadeToplam = iadeler.reduce((a,f) => a.plus(D(String(JSON.parse(String(f.ozet)).toplam)).times(f.tur === 'iade' ? 1 : -1)), SIFIR);
    const satisToplam = brut.minus(iptal).minus(iadeToplam);
    const tarihBakiyeleri=bakiyeHesapla((this.db.prepare('SELECT h.hesap,h.birim,h.miktar FROM hareket h JOIN fis f ON f.id=h.fis_id JOIN para_hesabi p ON p.id=h.hesap WHERE f.tarih<=?').all(tarih) as Satir[]).map(r=>({hesap:String(r.hesap),birim:String(r.birim) as BirimKod,miktar:String(r.miktar)})));
    const guncelBakiyeler=this.bakiyeler();
    const tarihToplam=this.paraToplamlari(tarihBakiyeleri),guncelToplam=this.paraToplamlari(guncelBakiyeler);
    return {
      tarih,
      hesaplar: ozet,
      satisAdedi: satislar.length,
      satisToplam: satisToplam.toFixed(2),
      brutSatisToplam: brut.toFixed(2),
      iptalSatisToplam: iptal.toFixed(2),
      iadeSatisToplam: iadeToplam.toFixed(2),
      iptalAdedi: fisler.filter((f) => f.tur === 'ters').length,
      fisAdedi: fisler.length,
      hesapAdlari:Object.fromEntries(this.paraHesaplari({}).map(k=>[k.id,k.ad])),
      guncelAnaKasa:guncelBakiyeler.KASA??{},
      tarihSonuKasa:tarihToplam.kasa,
      tarihSonuBanka:tarihToplam.banka,
      guncelKasa: guncelToplam.kasa,
      guncelBanka: guncelToplam.banka,
    };
  }
}
