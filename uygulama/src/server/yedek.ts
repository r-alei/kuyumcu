import { DatabaseSync } from 'node:sqlite';
import { constants, copyFileSync, mkdirSync, readdirSync, lstatSync, unlinkSync, openSync, readSync, closeSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { D, hata, IsHatasi } from '../shared/sayi';
import type { Magaza } from './magaza';
import { GUNCEL_SEMA_SURUMU } from './sema';

const gun = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const AD = /^(?:auto|elle|surum-\d{1,3})-[a-zA-Z0-9-]+\.db$/;
type Satir = Record<string, unknown>;

function ozet(db: DatabaseSync) {
  const say = (tablo: string) => Number(db.prepare(`SELECT count(*) AS n FROM ${tablo}`).get()!.n);
  const toplam = (sql: string) => {
    const ara: Record<string, ReturnType<typeof D>> = {};
    for (const r of db.prepare(sql).all() as Satir[]) {
      const k = String(r.anahtar); ara[k] = (ara[k] ?? D(0)).plus(String(r.miktar));
    }
    return Object.fromEntries(Object.keys(ara).sort().map(k => [k, ara[k].toString()]));
  };
  const ekTablolar=['stok_maliyet','iade_bag','degisim_bag','cari_tahsis','tahsis_iptal','cari_vade','kullanici','denetim','kapanis','kapanis_olay','para_hesabi','pos_terminal','pos_tahsilat','pos_taksit','pos_yatis','gider_kategori','gider_kaydi','sabit_gider','sabit_gider_donem','belge_eki','belge_eki_olay','sayim','sayim_kalem'];
  ekTablolar.push('urun_silme');
  const bagliKayitlar=Object.fromEntries(ekTablolar.map(t=>[t,db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t)?say(t):0]));
  return { bagliKayitlar, fis: say('fis'), hareket: say('hareket'), stokHareket: say('stok_hareket'), cari: say('cari'), urun: say('urun'),
    alisMaliyeti: db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'alis_maliyeti'").get() ? say('alis_maliyeti') : 0,
    hesapBakiyeleri: toplam("SELECT hesap || ':' || birim AS anahtar, miktar FROM hareket ORDER BY id"),
    stokBakiyeleri: toplam('SELECT urun_id AS anahtar, miktar FROM stok_hareket ORDER BY id'),
  };
}

function parmakIzi(yol: string) {
  const hash = createHash('sha256'); const fd = openSync(yol, 'r'); const tampon = Buffer.alloc(64 * 1024);
  try { let n: number; while ((n = readSync(fd, tampon, 0, tampon.length, null)) > 0) hash.update(tampon.subarray(0, n)); }
  finally { closeSync(fd); }
  return hash.digest('hex');
}

export function yedekDogrula(yol: string) {
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(yol, { readOnly: true });
    if (db.prepare('PRAGMA quick_check').all().some(r => r.quick_check !== 'ok')) hata('Yedeğin veritabanı bütünlüğü bozuk.');
    if (db.prepare('PRAGMA foreign_key_check').all().length) hata('Yedekte bağlantısı eksik kayıtlar var.');
    const surum = Number(db.prepare('SELECT surum FROM sema').get()?.surum);
    if (!Number.isInteger(surum) || surum < 1 || surum > GUNCEL_SEMA_SURUMU) hata('Yedeğin sürümü bu uygulamayla uyumlu değil.');
    if(surum>=14){db.prepare('SELECT id,ad,aciklama,durum,acilis,acan_id,acan_ad,bitis,bitiren_id,bitiren_ad,sonuc FROM sayim LIMIT 0').all();db.prepare('SELECT sayim_id,urun_id,miktar,zaman,kullanici_ad FROM sayim_kalem LIMIT 0').all();}
    if(surum>=13){db.prepare('SELECT id,fis_id,ad,mime,boyut,sha256,icerik,aciklama,zaman,kullanici_id,kullanici_ad FROM belge_eki LIMIT 0').all();db.prepare('SELECT id,ek_id,aktif,aciklama,zaman,kullanici_id,kullanici_ad FROM belge_eki_olay LIMIT 0').all();for(const r of db.prepare('SELECT boyut,sha256,icerik FROM belge_eki').iterate()){const b=r.icerik as Uint8Array;if(b.length!==Number(r.boyut)||createHash('sha256').update(b).digest('hex')!==r.sha256)hata('Yedekteki belge içeriği doğrulanamadı.');}}
    if(surum>=12){db.prepare('SELECT id,surum,snapshot FROM sabit_gider LIMIT 0').all();db.prepare('SELECT fis_id,plan_id,donem,snapshot FROM sabit_gider_donem LIMIT 0').all();}
    if(surum>=11){db.prepare('SELECT id,ad,tur,aktif FROM gider_kategori LIMIT 0').all();db.prepare('SELECT fis_id,kategori_id,snapshot FROM gider_kaydi LIMIT 0').all();}
    if(surum>=10)for(const [t,a] of Object.entries({pos_terminal:'id,ad,banka_id,komisyon,bloke_gun,aktif',pos_tahsilat:'id,fis_id,terminal_id,snapshot',pos_taksit:'id,tahsilat_id,sira,brut,komisyon,beklenen_tarih',pos_yatis:'fis_id,taksit_id,brut,komisyon'}))db.prepare(`SELECT ${a} FROM ${t} LIMIT 0`).all();
    if (surum >= 9) db.prepare('SELECT id,ad,tur,birimler,negatif_izin,aktif,zaman FROM para_hesabi LIMIT 0').all();
    if (surum >= 8) { db.prepare('SELECT id,baslangic,bitis,snapshot,aciklama,kullanici_id,kullanici_ad,zaman FROM kapanis LIMIT 0').all(); db.prepare('SELECT id,kapanis_id,kapali,aciklama,kullanici_id,kullanici_ad,zaman FROM kapanis_olay LIMIT 0').all(); }
    if (surum >= 7) {
      db.prepare('SELECT id,ad,giris,parola,rol,aktif,zaman FROM kullanici LIMIT 0').all(); db.prepare('SELECT ozet,kullanici_id,bitis FROM oturum LIMIT 0').all(); db.prepare('SELECT id,kullanici_id,kullanici_ad,islem,ayrinti,zaman FROM denetim LIMIT 0').all();
    }
    if (surum >= 6) for(const [tablo,alanlar] of Object.entries({degisim_bag:'id,iade_id,satis_id,aciklama',cari_tahsis:'id,pozitif_fis,negatif_fis,birim,miktar,aciklama,zaman',tahsis_iptal:'tahsis_id,aciklama,zaman',cari_vade:'id,fis_id,birim,tarih,aciklama,zaman'})) db.prepare(`SELECT ${alanlar} FROM ${tablo} LIMIT 0`).all();
    if (surum >= 5) db.prepare('SELECT fis_id,satis_fis_id,urun_id,miktar FROM iade_bag LIMIT 0').all();
    if (surum >= 4) db.prepare('SELECT stok_hareket_id,ozet FROM stok_maliyet LIMIT 0').all();
    if (surum >= 3) db.prepare('SELECT stok_hareket_id, ozet FROM alis_maliyeti LIMIT 0').all();
    return { surum, ozet: ozet(db), sha256: parmakIzi(yol) };
  } catch (e) {
    if (e instanceof IsHatasi) throw e;
    return hata('Yedek okunamadı veya kuyumcu veritabanı yapısına uygun değil.');
  } finally { db?.close(); }
}

export class Yedekler {
  readonly dizin: string;
  readonly kurtarmaDizini: string;
  sonHata: string | null = null;
  constructor(private magaza: Magaza) {
    if (magaza.yol === ':memory:') hata('Bellek içi mağaza için disk yedeği kullanılamaz.');
    const kok = dirname(resolve(magaza.yol));
    this.dizin = join(kok, 'yedekler'); this.kurtarmaDizini = join(kok, 'kurtarma');
    mkdirSync(this.dizin, { recursive: true });
    if (lstatSync(this.dizin).isSymbolicLink()) hata('Yedek dizini bir bağlantı olamaz.');
  }

  dosyaYolu(ad: string) {
    if (!AD.test(ad)) return hata('Yedek adı geçersiz.');
    const yol = resolve(this.dizin, ad);
    if (dirname(yol) !== this.dizin) return hata('Yedek yolu geçersiz.');
    let st;
    try { st = lstatSync(yol); } catch { return hata('Yedek bulunamadı.'); }
    if (!st.isFile() || st.isSymbolicLink()) return hata('Yedek normal bir dosya olmalı.');
    return yol;
  }

  liste() {
    return readdirSync(this.dizin).filter(ad => AD.test(ad)).map(ad => {
      const tur = ad.startsWith('auto-') ? 'otomatik' : ad.startsWith('elle-') ? 'elle' : 'gecis';
      try {
        const yol = this.dosyaYolu(ad); const st = lstatSync(yol); const kontrol = yedekDogrula(yol);
        return { ad, tur, zaman: st.mtime.toISOString(), boyut: st.size, gecerli: true, kontrol, hata: null };
      } catch { return { ad, tur, zaman: '', boyut: 0, gecerli: false, kontrol: null, hata: 'Yedek doğrulanamadı. Kurtarma için kullanılamaz.' }; }
    }).sort((a, b) => b.zaman.localeCompare(a.zaman));
  }

  olustur(tur: 'elle' | 'auto' = 'elle') {
    const ad = `${tur}-${gun()}-${Date.now()}-${randomUUID()}.db`;
    const yol = join(this.dizin, ad);
    const once = ozet(this.magaza.db);
    this.magaza.db.prepare('VACUUM INTO ?').run(yol);
    try {
      const kontrol = yedekDogrula(yol);
      if (JSON.stringify(once) !== JSON.stringify(kontrol.ozet)) hata('Yedek ile mağaza bakiyeleri eşleşmiyor.');
      this.sonHata = null;
      return { ad, tur: tur === 'auto' ? 'otomatik' : 'elle', zaman: new Date().toISOString(), boyut: lstatSync(yol).size, gecerli: true, kontrol, hata: null };
    } catch (e) { unlinkSync(yol); throw e; }
  }

  /** Yeni bağımsız dizine kurtarır. Çalışan mağazanın dosyasını asla değiştirmez. */
  kurtar(ad: string) {
    const kaynak = this.dosyaYolu(ad); const ilk = yedekDogrula(kaynak);
    mkdirSync(this.kurtarmaDizini, { recursive: true });
    if (lstatSync(this.kurtarmaDizini).isSymbolicLink()) hata('Kurtarma dizini bir bağlantı olamaz.');
    const dizin = join(this.kurtarmaDizini, `${gun()}-${randomUUID()}`);
    mkdirSync(dizin);
    const hedef = join(dizin, 'kuyumcu.db');
    copyFileSync(kaynak, hedef, constants.COPYFILE_EXCL);
    try {
      const son = yedekDogrula(hedef);
      if (ilk.sha256 !== son.sha256 || JSON.stringify(ilk.ozet) !== JSON.stringify(son.ozet)) hata('Kurtarma kopyası kaynakla eşleşmedi.');
      return { kaynak: ad, dizin, dosya: hedef, kontrol: son, aktifDefterDegisti: false };
    } catch (e) { unlinkSync(hedef); throw e; }
  }

  /** Başlangıçta ve saatte bir kontrol; Türkiye takvim günü başına bir yedek. */
  gunlukKontrol() {
    try {
      const bugun = this.liste().some(y => y.ad.startsWith(`auto-${gun()}-`) && y.gecerli);
      if (!bugun) this.olustur('auto');
      const otomatik = this.liste().filter(y => y.tur === 'otomatik' && y.gecerli);
      // Yalnız doğrulanmış otomatik yedekleri temizle; elle/geçiş/bozuk dosyaları koru.
      for (const y of otomatik.slice(30)) unlinkSync(this.dosyaYolu(y.ad));
      this.sonHata = null;
    } catch (e) { this.sonHata = (e as Error).message; }
  }

  zamanlayici() {
    this.gunlukKontrol();
    const timer = setInterval(() => this.gunlukKontrol(), 60 * 60_000);
    timer.unref();
    return () => clearInterval(timer);
  }
}
