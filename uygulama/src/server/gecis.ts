import type { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { GUNCEL_SEMA_SURUMU } from './sema';

/** Eski defteri değiştirmeden önce SQLite'ın tutarlı bir kopyasını alır. */
export function semaGecisi(db: DatabaseSync, yol: string, eski: number) {
  if (eski > GUNCEL_SEMA_SURUMU) throw new Error('Veritabanı daha yeni bir uygulama sürümü gerektiriyor.');
  if (eski === GUNCEL_SEMA_SURUMU) return;
  if (yol !== ':memory:' && eski >= 1) {
    const dizin = join(dirname(yol), 'yedekler');
    mkdirSync(dizin, { recursive: true });
    db.prepare('VACUUM INTO ?').run(join(dizin, `surum-${eski}-${Date.now()}-${randomUUID()}.db`));
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS fis_tek_iptal ON fis(ters_edilen_fis_id) WHERE ters_edilen_fis_id IS NOT NULL;
      CREATE TRIGGER IF NOT EXISTS fis_degismez BEFORE UPDATE ON fis
      WHEN NEW.id IS NOT OLD.id OR NEW.no IS NOT OLD.no OR NEW.tur IS NOT OLD.tur
        OR NEW.cari_id IS NOT OLD.cari_id OR NEW.tarih IS NOT OLD.tarih OR NEW.zaman IS NOT OLD.zaman
        OR NEW.aciklama IS NOT OLD.aciklama OR NEW.ozet IS NOT OLD.ozet OR NEW.kurlar IS NOT OLD.kurlar
        OR NEW.ters_edilen_fis_id IS NOT OLD.ters_edilen_fis_id
        OR (NEW.ters_fis_id IS NOT OLD.ters_fis_id AND (OLD.ters_fis_id IS NOT NULL OR NEW.ters_fis_id IS NULL
          OR NOT EXISTS (SELECT 1 FROM fis t WHERE t.id = NEW.ters_fis_id AND t.tur = 'ters' AND t.ters_edilen_fis_id = OLD.id AND t.cari_id IS OLD.cari_id)))
      BEGIN SELECT RAISE(ABORT, 'Kesinleşmiş fiş değiştirilemez.'); END;
      CREATE TABLE IF NOT EXISTS istek (anahtar TEXT PRIMARY KEY, kapsam TEXT NOT NULL, govde TEXT NOT NULL, yanit TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS alis_maliyeti (stok_hareket_id INTEGER PRIMARY KEY REFERENCES stok_hareket(id), ozet TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS alis_maliyeti_degismez BEFORE UPDATE ON alis_maliyeti
      BEGIN SELECT RAISE(ABORT, 'Alış maliyeti değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS alis_maliyeti_silinmez BEFORE DELETE ON alis_maliyeti
      BEGIN SELECT RAISE(ABORT, 'Alış maliyeti silinemez.'); END;
      CREATE TABLE IF NOT EXISTS stok_maliyet (stok_hareket_id INTEGER PRIMARY KEY REFERENCES stok_hareket(id), ozet TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS stok_maliyet_degismez BEFORE UPDATE ON stok_maliyet BEGIN SELECT RAISE(ABORT, 'Stok maliyeti değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS stok_maliyet_silinmez BEFORE DELETE ON stok_maliyet BEGIN SELECT RAISE(ABORT, 'Stok maliyeti silinemez.'); END;
      CREATE TABLE IF NOT EXISTS iade_bag (fis_id TEXT NOT NULL REFERENCES fis(id), satis_fis_id TEXT NOT NULL REFERENCES fis(id), urun_id TEXT NOT NULL REFERENCES urun(id), miktar TEXT NOT NULL, PRIMARY KEY(fis_id,urun_id));
      CREATE TRIGGER IF NOT EXISTS iade_bag_degismez BEFORE UPDATE ON iade_bag BEGIN SELECT RAISE(ABORT, 'İade bağı değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS iade_bag_silinmez BEFORE DELETE ON iade_bag BEGIN SELECT RAISE(ABORT, 'İade bağı silinemez.'); END;
      CREATE TABLE IF NOT EXISTS degisim_bag (id TEXT PRIMARY KEY, iade_id TEXT NOT NULL UNIQUE REFERENCES fis(id), satis_id TEXT NOT NULL UNIQUE REFERENCES fis(id), aciklama TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS cari_tahsis (id TEXT PRIMARY KEY, pozitif_fis TEXT NOT NULL REFERENCES fis(id), negatif_fis TEXT NOT NULL REFERENCES fis(id), birim TEXT NOT NULL, miktar TEXT NOT NULL, aciklama TEXT NOT NULL, zaman TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS tahsis_iptal (tahsis_id TEXT PRIMARY KEY REFERENCES cari_tahsis(id), aciklama TEXT NOT NULL, zaman TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS cari_vade (id INTEGER PRIMARY KEY, fis_id TEXT NOT NULL REFERENCES fis(id), birim TEXT NOT NULL, tarih TEXT NOT NULL, aciklama TEXT NOT NULL, zaman TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS cari_tahsis_degismez BEFORE UPDATE ON cari_tahsis BEGIN SELECT RAISE(ABORT, 'Mahsup değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS cari_tahsis_silinmez BEFORE DELETE ON cari_tahsis BEGIN SELECT RAISE(ABORT, 'Mahsup silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS tahsis_iptal_degismez BEFORE UPDATE ON tahsis_iptal BEGIN SELECT RAISE(ABORT, 'Mahsup iptali değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS tahsis_iptal_silinmez BEFORE DELETE ON tahsis_iptal BEGIN SELECT RAISE(ABORT, 'Mahsup iptali silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS cari_vade_degismez BEFORE UPDATE ON cari_vade BEGIN SELECT RAISE(ABORT, 'Vade geçmişi değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS cari_vade_silinmez BEFORE DELETE ON cari_vade BEGIN SELECT RAISE(ABORT, 'Vade geçmişi silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS degisim_bag_degismez BEFORE UPDATE ON degisim_bag BEGIN SELECT RAISE(ABORT, 'Değişim bağı değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS degisim_bag_silinmez BEFORE DELETE ON degisim_bag BEGIN SELECT RAISE(ABORT, 'Değişim bağı silinemez.'); END;
      CREATE TABLE IF NOT EXISTS kullanici (id TEXT PRIMARY KEY, ad TEXT NOT NULL, giris TEXT NOT NULL UNIQUE, parola TEXT NOT NULL, rol TEXT NOT NULL CHECK(rol IN ('yonetici','muhasebe','kasiyer')), aktif INTEGER NOT NULL CHECK(aktif IN (0,1)), zaman TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS oturum (ozet TEXT PRIMARY KEY, kullanici_id TEXT NOT NULL REFERENCES kullanici(id), bitis TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS denetim (id INTEGER PRIMARY KEY, kullanici_id TEXT REFERENCES kullanici(id), kullanici_ad TEXT NOT NULL, islem TEXT NOT NULL, ayrinti TEXT NOT NULL, zaman TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS denetim_degismez BEFORE UPDATE ON denetim BEGIN SELECT RAISE(ABORT, 'Denetim kaydı değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS denetim_silinmez BEFORE DELETE ON denetim BEGIN SELECT RAISE(ABORT, 'Denetim kaydı silinemez.'); END;
      CREATE TABLE IF NOT EXISTS kapanis (id TEXT PRIMARY KEY, baslangic TEXT NOT NULL, bitis TEXT NOT NULL, snapshot TEXT NOT NULL, aciklama TEXT NOT NULL, kullanici_id TEXT REFERENCES kullanici(id), kullanici_ad TEXT NOT NULL, zaman TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS kapanis_olay (id INTEGER PRIMARY KEY, kapanis_id TEXT NOT NULL REFERENCES kapanis(id), kapali INTEGER NOT NULL CHECK(kapali IN (0,1)), aciklama TEXT NOT NULL, kullanici_id TEXT REFERENCES kullanici(id), kullanici_ad TEXT NOT NULL, zaman TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS kapanis_tarih ON kapanis(baslangic,bitis);
      CREATE INDEX IF NOT EXISTS kapanis_olay_bag ON kapanis_olay(kapanis_id,id);
      CREATE TRIGGER IF NOT EXISTS kapanis_degismez BEFORE UPDATE ON kapanis BEGIN SELECT RAISE(ABORT, 'Kapanış değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS kapanis_silinmez BEFORE DELETE ON kapanis BEGIN SELECT RAISE(ABORT, 'Kapanış silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS kapanis_olay_degismez BEFORE UPDATE ON kapanis_olay BEGIN SELECT RAISE(ABORT, 'Kapanış geçmişi değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS kapanis_olay_silinmez BEFORE DELETE ON kapanis_olay BEGIN SELECT RAISE(ABORT, 'Kapanış geçmişi silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS fis_kapali_tarih BEFORE INSERT ON fis
      WHEN EXISTS (SELECT 1 FROM kapanis k WHERE NEW.tarih BETWEEN k.baslangic AND k.bitis AND COALESCE((SELECT o.kapali FROM kapanis_olay o WHERE o.kapanis_id=k.id ORDER BY o.id DESC LIMIT 1),1)=1)
      BEGIN SELECT RAISE(ABORT, 'Kapalı tarihe fiş yazılamaz.'); END;
      CREATE TABLE IF NOT EXISTS para_hesabi (id TEXT PRIMARY KEY, ad TEXT NOT NULL, tur TEXT NOT NULL CHECK(tur IN ('kasa','banka')), birimler TEXT NOT NULL, negatif_izin INTEGER NOT NULL CHECK(negatif_izin IN (0,1)), aktif INTEGER NOT NULL CHECK(aktif IN (0,1)), zaman TEXT NOT NULL);
      INSERT OR IGNORE INTO para_hesabi VALUES('KASA','Ana kasa','kasa','["TRY","USD","EUR"]',1,1,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
      INSERT OR IGNORE INTO para_hesabi VALUES('BANKA','Eski banka / POS','banka','["TRY","USD","EUR"]',1,1,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
      CREATE TRIGGER IF NOT EXISTS para_hesabi_silinmez BEFORE DELETE ON para_hesabi BEGIN SELECT RAISE(ABORT, 'Para hesabı silinemez; kapatılabilir.'); END;
      CREATE TRIGGER IF NOT EXISTS para_hesabi_kimlik BEFORE UPDATE ON para_hesabi WHEN NEW.id IS NOT OLD.id OR NEW.tur IS NOT OLD.tur OR NEW.zaman IS NOT OLD.zaman BEGIN SELECT RAISE(ABORT, 'Para hesabının kimliği ve türü değiştirilemez.'); END;
      CREATE TABLE IF NOT EXISTS pos_terminal (id TEXT PRIMARY KEY, ad TEXT NOT NULL, banka_id TEXT NOT NULL REFERENCES para_hesabi(id), komisyon TEXT NOT NULL, bloke_gun INTEGER NOT NULL, aktif INTEGER NOT NULL CHECK(aktif IN (0,1)));
      CREATE TABLE IF NOT EXISTS pos_tahsilat (id TEXT PRIMARY KEY, fis_id TEXT NOT NULL REFERENCES fis(id), terminal_id TEXT NOT NULL REFERENCES pos_terminal(id), snapshot TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS pos_taksit (id TEXT PRIMARY KEY, tahsilat_id TEXT NOT NULL REFERENCES pos_tahsilat(id), sira INTEGER NOT NULL, brut TEXT NOT NULL, komisyon TEXT NOT NULL, beklenen_tarih TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS pos_yatis (fis_id TEXT PRIMARY KEY REFERENCES fis(id), taksit_id TEXT NOT NULL REFERENCES pos_taksit(id), brut TEXT NOT NULL, komisyon TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS pos_tahsilat_degismez BEFORE UPDATE ON pos_tahsilat BEGIN SELECT RAISE(ABORT, 'POS kaydı değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS pos_tahsilat_silinmez BEFORE DELETE ON pos_tahsilat BEGIN SELECT RAISE(ABORT, 'POS kaydı silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS pos_taksit_degismez BEFORE UPDATE ON pos_taksit BEGIN SELECT RAISE(ABORT, 'POS kaydı değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS pos_taksit_silinmez BEFORE DELETE ON pos_taksit BEGIN SELECT RAISE(ABORT, 'POS kaydı silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS pos_yatis_degismez BEFORE UPDATE ON pos_yatis BEGIN SELECT RAISE(ABORT, 'POS kaydı değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS pos_yatis_silinmez BEFORE DELETE ON pos_yatis BEGIN SELECT RAISE(ABORT, 'POS kaydı silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS pos_terminal_silinmez BEFORE DELETE ON pos_terminal BEGIN SELECT RAISE(ABORT, 'POS terminali silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS pos_terminal_kimlik BEFORE UPDATE ON pos_terminal WHEN NEW.id IS NOT OLD.id BEGIN SELECT RAISE(ABORT, 'Terminal kimliği değiştirilemez.'); END;
      CREATE TABLE IF NOT EXISTS gider_kategori (id TEXT PRIMARY KEY,ad TEXT NOT NULL,tur TEXT NOT NULL CHECK(tur IN ('gider','gelir')),aktif INTEGER NOT NULL CHECK(aktif IN (0,1)));
      CREATE TABLE IF NOT EXISTS gider_kaydi (fis_id TEXT PRIMARY KEY REFERENCES fis(id),kategori_id TEXT NOT NULL REFERENCES gider_kategori(id),snapshot TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS gider_kategori_silinmez BEFORE DELETE ON gider_kategori BEGIN SELECT RAISE(ABORT, 'Kategori silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS gider_kategori_kimlik BEFORE UPDATE ON gider_kategori WHEN NEW.id IS NOT OLD.id OR NEW.tur IS NOT OLD.tur BEGIN SELECT RAISE(ABORT, 'Kategori türü/kimliği değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS gider_kaydi_degismez BEFORE UPDATE ON gider_kaydi BEGIN SELECT RAISE(ABORT, 'Gider kaydı değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS gider_kaydi_silinmez BEFORE DELETE ON gider_kaydi BEGIN SELECT RAISE(ABORT, 'Gider kaydı silinemez.'); END;
      INSERT OR IGNORE INTO gider_kategori VALUES('KIRA','Kira','gider',1),('PERSONEL','Personel','gider',1),('FATURA','Elektrik / su / iletişim','gider',1),('ISLETME','Diğer işletme gideri','gider',1),('DIGER_GELIR','Diğer işletme geliri','gelir',1);
      CREATE TABLE IF NOT EXISTS sabit_gider (id TEXT PRIMARY KEY,surum INTEGER NOT NULL CHECK(surum>0),snapshot TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sabit_gider_donem (fis_id TEXT PRIMARY KEY REFERENCES fis(id),plan_id TEXT NOT NULL REFERENCES sabit_gider(id),donem TEXT NOT NULL,snapshot TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS sabit_gider_donem_plan ON sabit_gider_donem(plan_id,donem);
      CREATE TRIGGER IF NOT EXISTS sabit_gider_silinmez BEFORE DELETE ON sabit_gider BEGIN SELECT RAISE(ABORT, 'Sabit gider planı silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS sabit_gider_surumu BEFORE UPDATE ON sabit_gider WHEN NEW.id IS NOT OLD.id OR NEW.surum!=OLD.surum+1 BEGIN SELECT RAISE(ABORT, 'Plan güncellemesinde sürüm artırılmalı.'); END;
      CREATE TRIGGER IF NOT EXISTS sabit_gider_donem_degismez BEFORE UPDATE ON sabit_gider_donem BEGIN SELECT RAISE(ABORT, 'Dönem kaydı değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS sabit_gider_donem_silinmez BEFORE DELETE ON sabit_gider_donem BEGIN SELECT RAISE(ABORT, 'Dönem kaydı silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS sabit_gider_donem_tek BEFORE INSERT ON sabit_gider_donem
      WHEN EXISTS (SELECT 1 FROM sabit_gider_donem d JOIN fis f ON f.id=d.fis_id WHERE d.plan_id=NEW.plan_id AND d.donem=NEW.donem AND f.ters_fis_id IS NULL)
      BEGIN SELECT RAISE(ABORT, 'Bu planın dönem gideri zaten kayıtlı.'); END;
      CREATE TABLE IF NOT EXISTS belge_eki (id TEXT PRIMARY KEY,fis_id TEXT NOT NULL REFERENCES fis(id),ad TEXT NOT NULL,mime TEXT NOT NULL,boyut INTEGER NOT NULL CHECK(boyut>0),sha256 TEXT NOT NULL,icerik BLOB NOT NULL,aciklama TEXT NOT NULL,zaman TEXT NOT NULL,kullanici_id TEXT REFERENCES kullanici(id),kullanici_ad TEXT NOT NULL,UNIQUE(fis_id,sha256));
      CREATE INDEX IF NOT EXISTS belge_eki_fis ON belge_eki(fis_id);
      CREATE TABLE IF NOT EXISTS belge_eki_olay (id INTEGER PRIMARY KEY,ek_id TEXT NOT NULL REFERENCES belge_eki(id),aktif INTEGER NOT NULL CHECK(aktif IN (0,1)),aciklama TEXT NOT NULL,zaman TEXT NOT NULL,kullanici_id TEXT REFERENCES kullanici(id),kullanici_ad TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS belge_eki_olay_ek ON belge_eki_olay(ek_id,id);
      CREATE TRIGGER IF NOT EXISTS belge_eki_degismez BEFORE UPDATE ON belge_eki BEGIN SELECT RAISE(ABORT, 'Belge eki değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS belge_eki_silinmez BEFORE DELETE ON belge_eki BEGIN SELECT RAISE(ABORT, 'Belge eki silinemez.'); END;
      CREATE TRIGGER IF NOT EXISTS belge_eki_olay_degismez BEFORE UPDATE ON belge_eki_olay BEGIN SELECT RAISE(ABORT, 'Belge geçmişi değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS belge_eki_olay_silinmez BEFORE DELETE ON belge_eki_olay BEGIN SELECT RAISE(ABORT, 'Belge geçmişi silinemez.'); END;
      -- Sürüm 14: stok sayımı
      CREATE TABLE IF NOT EXISTS sayim (id TEXT PRIMARY KEY, ad TEXT NOT NULL, aciklama TEXT NOT NULL, durum TEXT NOT NULL CHECK(durum IN ('acik','onaylandi','iptal')), acilis TEXT NOT NULL, acan_id TEXT REFERENCES kullanici(id), acan_ad TEXT NOT NULL, bitis TEXT, bitiren_id TEXT REFERENCES kullanici(id), bitiren_ad TEXT, sonuc TEXT);
      CREATE UNIQUE INDEX IF NOT EXISTS sayim_tek_acik ON sayim(durum) WHERE durum = 'acik';
      CREATE TABLE IF NOT EXISTS sayim_kalem (sayim_id TEXT NOT NULL REFERENCES sayim(id), urun_id TEXT NOT NULL REFERENCES urun(id), miktar TEXT NOT NULL, zaman TEXT NOT NULL, kullanici_ad TEXT NOT NULL, PRIMARY KEY(sayim_id, urun_id));
      CREATE TRIGGER IF NOT EXISTS sayim_silinmez BEFORE DELETE ON sayim BEGIN SELECT RAISE(ABORT, 'Sayım silinemez; iptal edilebilir.'); END;
      CREATE TRIGGER IF NOT EXISTS sayim_kapali_degismez BEFORE UPDATE ON sayim
      WHEN OLD.durum <> 'acik' OR NEW.id IS NOT OLD.id OR NEW.ad IS NOT OLD.ad OR NEW.acilis IS NOT OLD.acilis OR NEW.acan_ad IS NOT OLD.acan_ad
      BEGIN SELECT RAISE(ABORT, 'Kapanmış sayım değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS sayim_kalem_ekle_kapali BEFORE INSERT ON sayim_kalem
      WHEN (SELECT durum FROM sayim WHERE id = NEW.sayim_id) IS NOT 'acik' BEGIN SELECT RAISE(ABORT, 'Kapanmış sayıma kalem eklenemez.'); END;
      CREATE TRIGGER IF NOT EXISTS sayim_kalem_degis_kapali BEFORE UPDATE ON sayim_kalem
      WHEN (SELECT durum FROM sayim WHERE id = OLD.sayim_id) IS NOT 'acik' OR NEW.sayim_id IS NOT OLD.sayim_id OR NEW.urun_id IS NOT OLD.urun_id BEGIN SELECT RAISE(ABORT, 'Kapanmış sayım kalemi değiştirilemez.'); END;
      CREATE TRIGGER IF NOT EXISTS sayim_kalem_sil_kapali BEFORE DELETE ON sayim_kalem
      WHEN (SELECT durum FROM sayim WHERE id = OLD.sayim_id) IS NOT 'acik' BEGIN SELECT RAISE(ABORT, 'Kapanmış sayım kalemi silinemez.'); END;
      -- Sürüm 15: geçmişi koruyan tekil ürün silme.
      CREATE TABLE IF NOT EXISTS urun_silme (urun_id TEXT PRIMARY KEY REFERENCES urun(id), fis_id TEXT REFERENCES fis(id), zaman TEXT NOT NULL);
      UPDATE sema SET surum = ${GUNCEL_SEMA_SURUMU};
    `);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
