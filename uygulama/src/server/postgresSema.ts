import { gecerliSemaAdiMi } from '../shared/lisans';
import { hata } from '../shared/sayi';
import { GUNCEL_SEMA_SURUMU } from './sema';

export const POSTGRES_TABLOLAR: readonly string[] = [
  'sema',
  'ayar',
  'kur',
  'kur_gecmis',
  'cari',
  'urun',
  'kullanici',
  'oturum',
  'denetim',
  'istek',
  'para_hesabi',
  'pos_terminal',
  'gider_kategori',
  'sabit_gider',
  'fis',
  'hareket',
  'stok_hareket',
  'alis_maliyeti',
  'stok_maliyet',
  'iade_bag',
  'degisim_bag',
  'cari_tahsis',
  'tahsis_iptal',
  'cari_vade',
  'kapanis',
  'kapanis_olay',
  'pos_tahsilat',
  'pos_taksit',
  'pos_yatis',
  'gider_kaydi',
  'sabit_gider_donem',
  'belge_eki',
  'belge_eki_olay',
  'sayim',
  'sayim_kalem',
  'urun_silme',
] as const;

export const POSTGRES_TABLO_ANAHTARLARI: Record<string, string[]> = {
  sema: ['surum'],
  ayar: ['anahtar'],
  kur: ['kod'],
  kur_gecmis: ['id'],
  cari: ['id'],
  urun: ['id'],
  kullanici: ['id'],
  oturum: ['ozet'],
  denetim: ['id'],
  istek: ['anahtar'],
  para_hesabi: ['id'],
  pos_terminal: ['id'],
  gider_kategori: ['id'],
  sabit_gider: ['id'],
  fis: ['id'],
  hareket: ['id'],
  stok_hareket: ['id'],
  alis_maliyeti: ['stok_hareket_id'],
  stok_maliyet: ['stok_hareket_id'],
  iade_bag: ['fis_id', 'urun_id'],
  degisim_bag: ['id'],
  cari_tahsis: ['id'],
  tahsis_iptal: ['tahsis_id'],
  cari_vade: ['id'],
  kapanis: ['id'],
  kapanis_olay: ['id'],
  pos_tahsilat: ['id'],
  pos_taksit: ['id'],
  pos_yatis: ['fis_id'],
  gider_kaydi: ['fis_id'],
  sabit_gider_donem: ['fis_id'],
  belge_eki: ['id'],
  belge_eki_olay: ['id'],
  sayim: ['id'],
  sayim_kalem: ['sayim_id', 'urun_id'],
  urun_silme: ['urun_id'],
};

const SABIT_TETIKLEYICILER: ReadonlyArray<{
  ad: string;
  tablo: string;
  olay: 'UPDATE' | 'DELETE';
  mesaj: string;
}> = [
  { ad: 'hareket_degismez', tablo: 'hareket', olay: 'UPDATE', mesaj: 'Defter hareketleri değiştirilemez.' },
  { ad: 'hareket_silinmez', tablo: 'hareket', olay: 'DELETE', mesaj: 'Defter hareketleri silinemez.' },
  { ad: 'stok_hareket_degismez', tablo: 'stok_hareket', olay: 'UPDATE', mesaj: 'Stok hareketleri değiştirilemez.' },
  { ad: 'stok_hareket_silinmez', tablo: 'stok_hareket', olay: 'DELETE', mesaj: 'Stok hareketleri silinemez.' },
  { ad: 'fis_silinmez', tablo: 'fis', olay: 'DELETE', mesaj: 'Fişler silinemez.' },
  { ad: 'alis_maliyeti_degismez', tablo: 'alis_maliyeti', olay: 'UPDATE', mesaj: 'Alış maliyeti değiştirilemez.' },
  { ad: 'alis_maliyeti_silinmez', tablo: 'alis_maliyeti', olay: 'DELETE', mesaj: 'Alış maliyeti silinemez.' },
  { ad: 'stok_maliyet_degismez', tablo: 'stok_maliyet', olay: 'UPDATE', mesaj: 'Stok maliyeti değiştirilemez.' },
  { ad: 'stok_maliyet_silinmez', tablo: 'stok_maliyet', olay: 'DELETE', mesaj: 'Stok maliyeti silinemez.' },
  { ad: 'iade_bag_degismez', tablo: 'iade_bag', olay: 'UPDATE', mesaj: 'İade bağı değiştirilemez.' },
  { ad: 'iade_bag_silinmez', tablo: 'iade_bag', olay: 'DELETE', mesaj: 'İade bağı silinemez.' },
  { ad: 'cari_tahsis_degismez', tablo: 'cari_tahsis', olay: 'UPDATE', mesaj: 'Mahsup değiştirilemez.' },
  { ad: 'cari_tahsis_silinmez', tablo: 'cari_tahsis', olay: 'DELETE', mesaj: 'Mahsup silinemez.' },
  { ad: 'tahsis_iptal_degismez', tablo: 'tahsis_iptal', olay: 'UPDATE', mesaj: 'Mahsup iptali değiştirilemez.' },
  { ad: 'tahsis_iptal_silinmez', tablo: 'tahsis_iptal', olay: 'DELETE', mesaj: 'Mahsup iptali silinemez.' },
  { ad: 'cari_vade_degismez', tablo: 'cari_vade', olay: 'UPDATE', mesaj: 'Vade geçmişi değiştirilemez.' },
  { ad: 'cari_vade_silinmez', tablo: 'cari_vade', olay: 'DELETE', mesaj: 'Vade geçmişi silinemez.' },
  { ad: 'degisim_bag_degismez', tablo: 'degisim_bag', olay: 'UPDATE', mesaj: 'Değişim bağı değiştirilemez.' },
  { ad: 'degisim_bag_silinmez', tablo: 'degisim_bag', olay: 'DELETE', mesaj: 'Değişim bağı silinemez.' },
  { ad: 'denetim_degismez', tablo: 'denetim', olay: 'UPDATE', mesaj: 'Denetim kaydı değiştirilemez.' },
  { ad: 'denetim_silinmez', tablo: 'denetim', olay: 'DELETE', mesaj: 'Denetim kaydı silinemez.' },
  { ad: 'kapanis_degismez', tablo: 'kapanis', olay: 'UPDATE', mesaj: 'Kapanış değiştirilemez.' },
  { ad: 'kapanis_silinmez', tablo: 'kapanis', olay: 'DELETE', mesaj: 'Kapanış silinemez.' },
  { ad: 'kapanis_olay_degismez', tablo: 'kapanis_olay', olay: 'UPDATE', mesaj: 'Kapanış geçmişi değiştirilemez.' },
  { ad: 'kapanis_olay_silinmez', tablo: 'kapanis_olay', olay: 'DELETE', mesaj: 'Kapanış geçmişi silinemez.' },
  { ad: 'para_hesabi_silinmez', tablo: 'para_hesabi', olay: 'DELETE', mesaj: 'Para hesabı silinemez; kapatılabilir.' },
  { ad: 'pos_tahsilat_degismez', tablo: 'pos_tahsilat', olay: 'UPDATE', mesaj: 'POS kaydı değiştirilemez.' },
  { ad: 'pos_tahsilat_silinmez', tablo: 'pos_tahsilat', olay: 'DELETE', mesaj: 'POS kaydı silinemez.' },
  { ad: 'pos_taksit_degismez', tablo: 'pos_taksit', olay: 'UPDATE', mesaj: 'POS kaydı değiştirilemez.' },
  { ad: 'pos_taksit_silinmez', tablo: 'pos_taksit', olay: 'DELETE', mesaj: 'POS kaydı silinemez.' },
  { ad: 'pos_yatis_degismez', tablo: 'pos_yatis', olay: 'UPDATE', mesaj: 'POS kaydı değiştirilemez.' },
  { ad: 'pos_yatis_silinmez', tablo: 'pos_yatis', olay: 'DELETE', mesaj: 'POS kaydı silinemez.' },
  { ad: 'pos_terminal_silinmez', tablo: 'pos_terminal', olay: 'DELETE', mesaj: 'POS terminali silinemez.' },
  { ad: 'gider_kategori_silinmez', tablo: 'gider_kategori', olay: 'DELETE', mesaj: 'Kategori silinemez.' },
  { ad: 'gider_kaydi_degismez', tablo: 'gider_kaydi', olay: 'UPDATE', mesaj: 'Gider kaydı değiştirilemez.' },
  { ad: 'gider_kaydi_silinmez', tablo: 'gider_kaydi', olay: 'DELETE', mesaj: 'Gider kaydı silinemez.' },
  { ad: 'sabit_gider_silinmez', tablo: 'sabit_gider', olay: 'DELETE', mesaj: 'Sabit gider planı silinemez.' },
  { ad: 'sabit_gider_donem_degismez', tablo: 'sabit_gider_donem', olay: 'UPDATE', mesaj: 'Dönem kaydı değiştirilemez.' },
  { ad: 'sabit_gider_donem_silinmez', tablo: 'sabit_gider_donem', olay: 'DELETE', mesaj: 'Dönem kaydı silinemez.' },
  { ad: 'belge_eki_degismez', tablo: 'belge_eki', olay: 'UPDATE', mesaj: 'Belge eki değiştirilemez.' },
  { ad: 'belge_eki_silinmez', tablo: 'belge_eki', olay: 'DELETE', mesaj: 'Belge eki silinemez.' },
  { ad: 'belge_eki_olay_degismez', tablo: 'belge_eki_olay', olay: 'UPDATE', mesaj: 'Belge geçmişi değiştirilemez.' },
  { ad: 'belge_eki_olay_silinmez', tablo: 'belge_eki_olay', olay: 'DELETE', mesaj: 'Belge geçmişi silinemez.' },
  { ad: 'sayim_silinmez', tablo: 'sayim', olay: 'DELETE', mesaj: 'Sayım silinemez; iptal edilebilir.' },
];

export function postgresSemaSql(semaAdi = 'public'): string {
  const temizSema = String(semaAdi ?? '').trim();
  if (!gecerliSemaAdiMi(temizSema)) {
    hata('Geçersiz PostgreSQL şema adı.');
  }
  const izoleSemaOnEki =
    temizSema === 'public'
      ? ''
      : `CREATE SCHEMA IF NOT EXISTS "${temizSema}";\nSET search_path TO "${temizSema}";\n\n`;
  const sabitTetikleyiciSql = SABIT_TETIKLEYICILER.map((t) => {
    const gövde =
      t.olay === 'UPDATE'
        ? `  IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;\n  RAISE EXCEPTION '${t.mesaj}';`
        : `  RAISE EXCEPTION '${t.mesaj}';`;
    return [
      `CREATE OR REPLACE FUNCTION fn_${t.ad}() RETURNS trigger LANGUAGE plpgsql AS $$`,
      `BEGIN`,
      gövde,
      `END;`,
      `$$;`,
      `DROP TRIGGER IF EXISTS ${t.ad} ON ${t.tablo};`,
      `CREATE TRIGGER ${t.ad} BEFORE ${t.olay} ON ${t.tablo} FOR EACH ROW EXECUTE FUNCTION fn_${t.ad}();`,
    ].join('\n');
  }).join('\n\n');

  const rlsSql = POSTGRES_TABLOLAR.map((t) => `ALTER TABLE "${t}" ENABLE ROW LEVEL SECURITY;`).join('\n');

  return `${izoleSemaOnEki}-- Kuyumcu Yönetim Sistemi — PostgreSQL / Supabase Şeması (Sürüm ${GUNCEL_SEMA_SURUMU})
-- Para ve gram değerleri hassasiyet kaybı olmaması için TEXT olarak saklanır.

CREATE TABLE IF NOT EXISTS sema (
  surum INTEGER PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS ayar (
  anahtar TEXT PRIMARY KEY,
  deger   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS kur (
  kod    TEXT PRIMARY KEY,
  alis   TEXT NOT NULL,
  satis  TEXT NOT NULL,
  zaman  TEXT NOT NULL,
  kaynak TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS kur_gecmis (
  id     BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  kod    TEXT NOT NULL,
  alis   TEXT NOT NULL,
  satis  TEXT NOT NULL,
  zaman  TEXT NOT NULL,
  kaynak TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS kur_gecmis_kod ON kur_gecmis (kod, zaman);

CREATE TABLE IF NOT EXISTS cari (
  id        TEXT PRIMARY KEY,
  ad        TEXT NOT NULL,
  telefon   TEXT NOT NULL DEFAULT '',
  tur       TEXT NOT NULL,
  notlar    TEXT NOT NULL DEFAULT '',
  olusturma TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS urun (
  id          TEXT PRIMARY KEY,
  tur         TEXT NOT NULL CHECK (tur IN ('tekil','adet','gram')),
  barkod      TEXT NOT NULL UNIQUE,
  ad          TEXT NOT NULL,
  grup_id     TEXT,
  ayar        TEXT,
  milyem      INTEGER,
  gram        TEXT,
  yontem      TEXT,
  deger       TEXT,
  birim       TEXT,
  lot_anahtar TEXT UNIQUE,
  olusturma   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS kullanici (
  id     TEXT PRIMARY KEY,
  ad     TEXT NOT NULL,
  giris  TEXT NOT NULL UNIQUE,
  parola TEXT NOT NULL,
  rol    TEXT NOT NULL CHECK (rol IN ('yonetici','muhasebe','kasiyer')),
  aktif  INTEGER NOT NULL CHECK (aktif IN (0,1)),
  zaman  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS oturum (
  ozet         TEXT PRIMARY KEY,
  kullanici_id TEXT NOT NULL REFERENCES kullanici(id),
  bitis        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS denetim (
  id           BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  kullanici_id TEXT REFERENCES kullanici(id),
  kullanici_ad TEXT NOT NULL,
  islem        TEXT NOT NULL,
  ayrinti      TEXT NOT NULL,
  zaman        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS istek (
  anahtar TEXT PRIMARY KEY,
  kapsam  TEXT NOT NULL,
  govde   TEXT NOT NULL,
  yanit   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS para_hesabi (
  id           TEXT PRIMARY KEY,
  ad           TEXT NOT NULL,
  tur          TEXT NOT NULL CHECK (tur IN ('kasa','banka')),
  birimler     TEXT NOT NULL,
  negatif_izin INTEGER NOT NULL CHECK (negatif_izin IN (0,1)),
  aktif        INTEGER NOT NULL CHECK (aktif IN (0,1)),
  zaman        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pos_terminal (
  id        TEXT PRIMARY KEY,
  ad        TEXT NOT NULL,
  banka_id  TEXT NOT NULL REFERENCES para_hesabi(id),
  komisyon  TEXT NOT NULL,
  bloke_gun INTEGER NOT NULL,
  aktif     INTEGER NOT NULL CHECK (aktif IN (0,1))
);

CREATE TABLE IF NOT EXISTS gider_kategori (
  id    TEXT PRIMARY KEY,
  ad    TEXT NOT NULL,
  tur   TEXT NOT NULL CHECK (tur IN ('gider','gelir')),
  aktif INTEGER NOT NULL CHECK (aktif IN (0,1))
);

CREATE TABLE IF NOT EXISTS sabit_gider (
  id       TEXT PRIMARY KEY,
  surum    INTEGER NOT NULL CHECK (surum > 0),
  snapshot TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS fis (
  id                 TEXT PRIMARY KEY,
  no                 INTEGER NOT NULL UNIQUE,
  tur                TEXT NOT NULL,
  cari_id            TEXT REFERENCES cari(id),
  tarih              TEXT NOT NULL,
  zaman              TEXT NOT NULL,
  aciklama           TEXT NOT NULL DEFAULT '',
  ozet               TEXT NOT NULL,
  kurlar             TEXT NOT NULL,
  ters_fis_id        TEXT,
  ters_edilen_fis_id TEXT
);
CREATE INDEX IF NOT EXISTS fis_tarih ON fis (tarih);
CREATE INDEX IF NOT EXISTS fis_cari ON fis (cari_id);
CREATE UNIQUE INDEX IF NOT EXISTS fis_tek_iptal ON fis (ters_edilen_fis_id) WHERE ters_edilen_fis_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS hareket (
  id           BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  fis_id       TEXT NOT NULL REFERENCES fis(id),
  hesap        TEXT NOT NULL,
  birim        TEXT NOT NULL,
  miktar       TEXT NOT NULL,
  tl_karsiligi TEXT,
  aciklama     TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS hareket_hesap ON hareket (hesap);
CREATE INDEX IF NOT EXISTS hareket_fis ON hareket (fis_id);

CREATE TABLE IF NOT EXISTS stok_hareket (
  id       BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  fis_id   TEXT NOT NULL REFERENCES fis(id),
  urun_id  TEXT NOT NULL REFERENCES urun(id),
  miktar   TEXT NOT NULL,
  aciklama TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS stok_hareket_urun ON stok_hareket (urun_id);
CREATE INDEX IF NOT EXISTS stok_hareket_fis ON stok_hareket (fis_id);

CREATE TABLE IF NOT EXISTS alis_maliyeti (
  stok_hareket_id BIGINT PRIMARY KEY REFERENCES stok_hareket(id),
  ozet            TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stok_maliyet (
  stok_hareket_id BIGINT PRIMARY KEY REFERENCES stok_hareket(id),
  ozet            TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS iade_bag (
  fis_id       TEXT NOT NULL REFERENCES fis(id),
  satis_fis_id TEXT NOT NULL REFERENCES fis(id),
  urun_id      TEXT NOT NULL REFERENCES urun(id),
  miktar       TEXT NOT NULL,
  PRIMARY KEY (fis_id, urun_id)
);

CREATE TABLE IF NOT EXISTS degisim_bag (
  id       TEXT PRIMARY KEY,
  iade_id  TEXT NOT NULL UNIQUE REFERENCES fis(id),
  satis_id TEXT NOT NULL UNIQUE REFERENCES fis(id),
  aciklama TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cari_tahsis (
  id          TEXT PRIMARY KEY,
  pozitif_fis TEXT NOT NULL REFERENCES fis(id),
  negatif_fis TEXT NOT NULL REFERENCES fis(id),
  birim       TEXT NOT NULL,
  miktar      TEXT NOT NULL,
  aciklama    TEXT NOT NULL,
  zaman       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tahsis_iptal (
  tahsis_id TEXT PRIMARY KEY REFERENCES cari_tahsis(id),
  aciklama  TEXT NOT NULL,
  zaman     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cari_vade (
  id       BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  fis_id   TEXT NOT NULL REFERENCES fis(id),
  birim    TEXT NOT NULL,
  tarih    TEXT NOT NULL,
  aciklama TEXT NOT NULL,
  zaman    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS kapanis (
  id           TEXT PRIMARY KEY,
  baslangic    TEXT NOT NULL,
  bitis        TEXT NOT NULL,
  snapshot     TEXT NOT NULL,
  aciklama     TEXT NOT NULL,
  kullanici_id TEXT REFERENCES kullanici(id),
  kullanici_ad TEXT NOT NULL,
  zaman        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS kapanis_tarih ON kapanis (baslangic, bitis);

CREATE TABLE IF NOT EXISTS kapanis_olay (
  id           BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  kapanis_id   TEXT NOT NULL REFERENCES kapanis(id),
  kapali       INTEGER NOT NULL CHECK (kapali IN (0,1)),
  aciklama     TEXT NOT NULL,
  kullanici_id TEXT REFERENCES kullanici(id),
  kullanici_ad TEXT NOT NULL,
  zaman        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS kapanis_olay_bag ON kapanis_olay (kapanis_id, id);

CREATE TABLE IF NOT EXISTS pos_tahsilat (
  id          TEXT PRIMARY KEY,
  fis_id      TEXT NOT NULL REFERENCES fis(id),
  terminal_id TEXT NOT NULL REFERENCES pos_terminal(id),
  snapshot    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pos_taksit (
  id             TEXT PRIMARY KEY,
  tahsilat_id    TEXT NOT NULL REFERENCES pos_tahsilat(id),
  sira           INTEGER NOT NULL,
  brut           TEXT NOT NULL,
  komisyon       TEXT NOT NULL,
  beklenen_tarih TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pos_yatis (
  fis_id    TEXT PRIMARY KEY REFERENCES fis(id),
  taksit_id TEXT NOT NULL REFERENCES pos_taksit(id),
  brut      TEXT NOT NULL,
  komisyon  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS gider_kaydi (
  fis_id      TEXT PRIMARY KEY REFERENCES fis(id),
  kategori_id TEXT NOT NULL REFERENCES gider_kategori(id),
  snapshot    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sabit_gider_donem (
  fis_id   TEXT PRIMARY KEY REFERENCES fis(id),
  plan_id  TEXT NOT NULL REFERENCES sabit_gider(id),
  donem    TEXT NOT NULL,
  snapshot TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sabit_gider_donem_plan ON sabit_gider_donem (plan_id, donem);

CREATE TABLE IF NOT EXISTS belge_eki (
  id           TEXT PRIMARY KEY,
  fis_id       TEXT NOT NULL REFERENCES fis(id),
  ad           TEXT NOT NULL,
  mime         TEXT NOT NULL,
  boyut        INTEGER NOT NULL CHECK (boyut > 0),
  sha256       TEXT NOT NULL,
  icerik       BYTEA NOT NULL,
  aciklama     TEXT NOT NULL,
  zaman        TEXT NOT NULL,
  kullanici_id TEXT REFERENCES kullanici(id),
  kullanici_ad TEXT NOT NULL,
  UNIQUE (fis_id, sha256)
);
CREATE INDEX IF NOT EXISTS belge_eki_fis ON belge_eki (fis_id);

CREATE TABLE IF NOT EXISTS belge_eki_olay (
  id           BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  ek_id        TEXT NOT NULL REFERENCES belge_eki(id),
  aktif        INTEGER NOT NULL CHECK (aktif IN (0,1)),
  aciklama     TEXT NOT NULL,
  zaman        TEXT NOT NULL,
  kullanici_id TEXT REFERENCES kullanici(id),
  kullanici_ad TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS belge_eki_olay_ek ON belge_eki_olay (ek_id, id);

CREATE TABLE IF NOT EXISTS sayim (
  id         TEXT PRIMARY KEY,
  ad         TEXT NOT NULL,
  aciklama   TEXT NOT NULL,
  durum      TEXT NOT NULL CHECK (durum IN ('acik','onaylandi','iptal')),
  acilis     TEXT NOT NULL,
  acan_id    TEXT REFERENCES kullanici(id),
  acan_ad    TEXT NOT NULL,
  bitis      TEXT,
  bitiren_id TEXT REFERENCES kullanici(id),
  bitiren_ad TEXT,
  sonuc      TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS sayim_tek_acik ON sayim (durum) WHERE durum = 'acik';

CREATE TABLE IF NOT EXISTS sayim_kalem (
  sayim_id     TEXT NOT NULL REFERENCES sayim(id),
  urun_id      TEXT NOT NULL REFERENCES urun(id),
  miktar       TEXT NOT NULL,
  zaman        TEXT NOT NULL,
  kullanici_ad TEXT NOT NULL,
  PRIMARY KEY (sayim_id, urun_id)
);

CREATE TABLE IF NOT EXISTS urun_silme (
  urun_id TEXT PRIMARY KEY REFERENCES urun(id),
  fis_id  TEXT REFERENCES fis(id),
  zaman   TEXT NOT NULL
);

-- Değişmezlik ve iş kuralı tetikleyicileri

${sabitTetikleyiciSql}

CREATE OR REPLACE FUNCTION fn_fis_degismez() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.no IS DISTINCT FROM OLD.no OR NEW.tur IS DISTINCT FROM OLD.tur
    OR NEW.cari_id IS DISTINCT FROM OLD.cari_id OR NEW.tarih IS DISTINCT FROM OLD.tarih OR NEW.zaman IS DISTINCT FROM OLD.zaman
    OR NEW.aciklama IS DISTINCT FROM OLD.aciklama OR NEW.ozet IS DISTINCT FROM OLD.ozet OR NEW.kurlar IS DISTINCT FROM OLD.kurlar
    OR NEW.ters_edilen_fis_id IS DISTINCT FROM OLD.ters_edilen_fis_id
    OR (NEW.ters_fis_id IS DISTINCT FROM OLD.ters_fis_id AND (OLD.ters_fis_id IS NOT NULL OR NEW.ters_fis_id IS NULL
      OR NOT EXISTS (SELECT 1 FROM fis t WHERE t.id = NEW.ters_fis_id AND t.tur = 'ters' AND t.ters_edilen_fis_id = OLD.id AND t.cari_id IS NOT DISTINCT FROM OLD.cari_id)))
  THEN
    RAISE EXCEPTION 'Kesinleşmiş fiş değiştirilemez.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS fis_degismez ON fis;
CREATE TRIGGER fis_degismez BEFORE UPDATE ON fis FOR EACH ROW EXECUTE FUNCTION fn_fis_degismez();

CREATE OR REPLACE FUNCTION fn_fis_kapali_tarih() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM fis WHERE id = NEW.id) THEN RETURN NEW; END IF;
  IF EXISTS (
    SELECT 1 FROM kapanis k
    WHERE NEW.tarih BETWEEN k.baslangic AND k.bitis
      AND COALESCE((SELECT o.kapali FROM kapanis_olay o WHERE o.kapanis_id = k.id ORDER BY o.id DESC LIMIT 1), 1) = 1
  ) THEN
    RAISE EXCEPTION 'Kapalı tarihe fiş yazılamaz.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS fis_kapali_tarih ON fis;
CREATE TRIGGER fis_kapali_tarih BEFORE INSERT ON fis FOR EACH ROW EXECUTE FUNCTION fn_fis_kapali_tarih();

CREATE OR REPLACE FUNCTION fn_para_hesabi_kimlik() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.tur IS DISTINCT FROM OLD.tur OR NEW.zaman IS DISTINCT FROM OLD.zaman THEN
    RAISE EXCEPTION 'Para hesabının kimliği ve türü değiştirilemez.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS para_hesabi_kimlik ON para_hesabi;
CREATE TRIGGER para_hesabi_kimlik BEFORE UPDATE ON para_hesabi FOR EACH ROW EXECUTE FUNCTION fn_para_hesabi_kimlik();

CREATE OR REPLACE FUNCTION fn_pos_terminal_kimlik() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Terminal kimliği değiştirilemez.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS pos_terminal_kimlik ON pos_terminal;
CREATE TRIGGER pos_terminal_kimlik BEFORE UPDATE ON pos_terminal FOR EACH ROW EXECUTE FUNCTION fn_pos_terminal_kimlik();

CREATE OR REPLACE FUNCTION fn_gider_kategori_kimlik() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.tur IS DISTINCT FROM OLD.tur THEN
    RAISE EXCEPTION 'Kategori türü/kimliği değiştirilemez.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS gider_kategori_kimlik ON gider_kategori;
CREATE TRIGGER gider_kategori_kimlik BEFORE UPDATE ON gider_kategori FOR EACH ROW EXECUTE FUNCTION fn_gider_kategori_kimlik();

CREATE OR REPLACE FUNCTION fn_sabit_gider_surumu() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.surum <> OLD.surum + 1 THEN
    RAISE EXCEPTION 'Plan güncellemesinde sürüm artırılmalı.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sabit_gider_surumu ON sabit_gider;
CREATE TRIGGER sabit_gider_surumu BEFORE UPDATE ON sabit_gider FOR EACH ROW EXECUTE FUNCTION fn_sabit_gider_surumu();

CREATE OR REPLACE FUNCTION fn_sabit_gider_donem_tek() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM sabit_gider_donem WHERE fis_id = NEW.fis_id) THEN RETURN NEW; END IF;
  IF EXISTS (
    SELECT 1 FROM sabit_gider_donem d
    JOIN fis f ON f.id = d.fis_id
    WHERE d.plan_id = NEW.plan_id AND d.donem = NEW.donem AND f.ters_fis_id IS NULL
  ) THEN
    RAISE EXCEPTION 'Bu planın dönem gideri zaten kayıtlı.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sabit_gider_donem_tek ON sabit_gider_donem;
CREATE TRIGGER sabit_gider_donem_tek BEFORE INSERT ON sabit_gider_donem FOR EACH ROW EXECUTE FUNCTION fn_sabit_gider_donem_tek();

CREATE OR REPLACE FUNCTION fn_sayim_kapali_degismez() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
  IF OLD.durum <> 'acik' OR NEW.id IS DISTINCT FROM OLD.id OR NEW.ad IS DISTINCT FROM OLD.ad OR NEW.acilis IS DISTINCT FROM OLD.acilis OR NEW.acan_ad IS DISTINCT FROM OLD.acan_ad THEN
    RAISE EXCEPTION 'Kapanmış sayım değiştirilemez.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sayim_kapali_degismez ON sayim;
CREATE TRIGGER sayim_kapali_degismez BEFORE UPDATE ON sayim FOR EACH ROW EXECUTE FUNCTION fn_sayim_kapali_degismez();

CREATE OR REPLACE FUNCTION fn_sayim_kalem_ekle_kapali() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM sayim_kalem WHERE sayim_id = NEW.sayim_id AND urun_id = NEW.urun_id) THEN RETURN NEW; END IF;
  IF (SELECT durum FROM sayim WHERE id = NEW.sayim_id) IS DISTINCT FROM 'acik' THEN
    RAISE EXCEPTION 'Kapanmış sayıma kalem eklenemez.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sayim_kalem_ekle_kapali ON sayim_kalem;
CREATE TRIGGER sayim_kalem_ekle_kapali BEFORE INSERT ON sayim_kalem FOR EACH ROW EXECUTE FUNCTION fn_sayim_kalem_ekle_kapali();

CREATE OR REPLACE FUNCTION fn_sayim_kalem_degis_kapali() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
  IF (SELECT durum FROM sayim WHERE id = OLD.sayim_id) IS DISTINCT FROM 'acik' OR NEW.sayim_id IS DISTINCT FROM OLD.sayim_id OR NEW.urun_id IS DISTINCT FROM OLD.urun_id THEN
    RAISE EXCEPTION 'Kapanmış sayım kalemi değiştirilemez.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sayim_kalem_degis_kapali ON sayim_kalem;
CREATE TRIGGER sayim_kalem_degis_kapali BEFORE UPDATE ON sayim_kalem FOR EACH ROW EXECUTE FUNCTION fn_sayim_kalem_degis_kapali();

CREATE OR REPLACE FUNCTION fn_sayim_kalem_sil_kapali() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (SELECT durum FROM sayim WHERE id = OLD.sayim_id) IS DISTINCT FROM 'acik' THEN
    RAISE EXCEPTION 'Kapanmış sayım kalemi silinemez.';
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS sayim_kalem_sil_kapali ON sayim_kalem;
CREATE TRIGGER sayim_kalem_sil_kapali BEFORE DELETE ON sayim_kalem FOR EACH ROW EXECUTE FUNCTION fn_sayim_kalem_sil_kapali();

-- Başlangıç kayıtları
INSERT INTO sema (surum) VALUES (${GUNCEL_SEMA_SURUMU}) ON CONFLICT (surum) DO NOTHING;

INSERT INTO para_hesabi (id, ad, tur, birimler, negatif_izin, aktif, zaman) VALUES
  ('KASA', 'Ana kasa', 'kasa', '["TRY","USD","EUR"]', 1, 1, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')),
  ('BANKA', 'Eski banka / POS', 'banka', '["TRY","USD","EUR"]', 1, 1, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
ON CONFLICT (id) DO NOTHING;

INSERT INTO gider_kategori (id, ad, tur, aktif) VALUES
  ('KIRA', 'Kira', 'gider', 1),
  ('PERSONEL', 'Personel', 'gider', 1),
  ('FATURA', 'Elektrik / su / iletişim', 'gider', 1),
  ('ISLETME', 'Diğer işletme gideri', 'gider', 1),
  ('DIGER_GELIR', 'Diğer işletme geliri', 'gelir', 1)
ON CONFLICT (id) DO NOTHING;

-- Satır düzeyi güvenlik (RLS): anonim/publishable anahtarlarla doğrudan tablo erişimini kapatır
${rlsSql}
`;
}
