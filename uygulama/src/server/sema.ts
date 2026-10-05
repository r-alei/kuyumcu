// Veritabanı şeması. SQLite (Node'un yerleşik modülü) kullanılır; ek kurulum gerekmez.
// Tablo yapısı ileride PostgreSQL'e taşınabilecek şekilde sade tutulmuştur.
// Para/gram değerleri hassasiyet kaybı olmasın diye TEXT olarak saklanır.

export const SEMA_SURUMU = 1;
export const GUNCEL_SEMA_SURUMU = 13;

export const SEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sema (surum INTEGER NOT NULL);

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
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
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

CREATE TABLE IF NOT EXISTS fis (
  id                TEXT PRIMARY KEY,
  no                INTEGER NOT NULL UNIQUE,
  tur               TEXT NOT NULL,
  cari_id           TEXT REFERENCES cari(id),
  tarih             TEXT NOT NULL,
  zaman             TEXT NOT NULL,
  aciklama          TEXT NOT NULL DEFAULT '',
  ozet              TEXT NOT NULL,
  kurlar            TEXT NOT NULL,
  ters_fis_id       TEXT,
  ters_edilen_fis_id TEXT
);
CREATE INDEX IF NOT EXISTS fis_tarih ON fis (tarih);
CREATE INDEX IF NOT EXISTS fis_cari ON fis (cari_id);

CREATE TABLE IF NOT EXISTS hareket (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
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
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  fis_id   TEXT NOT NULL REFERENCES fis(id),
  urun_id  TEXT NOT NULL REFERENCES urun(id),
  miktar   TEXT NOT NULL,
  aciklama TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS stok_hareket_urun ON stok_hareket (urun_id);
CREATE INDEX IF NOT EXISTS stok_hareket_fis ON stok_hareket (fis_id);

-- Kesinleşmiş kayıtlar değiştirilemez ve silinemez; düzeltme ters fişle yapılır.
CREATE TRIGGER IF NOT EXISTS hareket_degismez BEFORE UPDATE ON hareket
BEGIN SELECT RAISE(ABORT, 'Defter hareketleri değiştirilemez.'); END;
CREATE TRIGGER IF NOT EXISTS hareket_silinmez BEFORE DELETE ON hareket
BEGIN SELECT RAISE(ABORT, 'Defter hareketleri silinemez.'); END;
CREATE TRIGGER IF NOT EXISTS stok_hareket_degismez BEFORE UPDATE ON stok_hareket
BEGIN SELECT RAISE(ABORT, 'Stok hareketleri değiştirilemez.'); END;
CREATE TRIGGER IF NOT EXISTS stok_hareket_silinmez BEFORE DELETE ON stok_hareket
BEGIN SELECT RAISE(ABORT, 'Stok hareketleri silinemez.'); END;
CREATE TRIGGER IF NOT EXISTS fis_silinmez BEFORE DELETE ON fis
BEGIN SELECT RAISE(ABORT, 'Fişler silinemez.'); END;
`;
