# 56 — Supabase / PostgreSQL bulut veritabanı, canlı senkronizasyon ve QR / kamera okuyucu

Tarih: **16 Ekim 2026**

## Özet

Kullanıcının fiziksel el okuyucusu olmadan hem bilgisayarda hem telefonda tüm mağaza özelliklerini ve ürün okutmayı kullanabilmesi, verilerin harici bulut veritabanında (**Supabase / PostgreSQL**) saklanıp her iki ekranda da güncel görünmesi için üç bütünleşik yetenek eklendi:

1. **Supabase / PostgreSQL Şema 15 ve `BulutVeritabani` senkronizasyon motoru**
2. **Yöneticiye özel `/api/bulut/*` uçları, `BulutPaneli.tsx` ve canlı SSE veri sürümü bildirimi**
3. **Kamera ile QR Kod + Code 128 okutma (`KameraOkuyucuModal.tsx`) ve QR etiket baskı seçeneği**

Canlı mağaza veritabanına (`uygulama/veri/`) dokunulmadı.

---

## 1. Supabase / PostgreSQL Şema 15 ve `BulutVeritabani`

- **`uygulama/src/server/postgresSema.ts` ve `uygulama/supabase/migrations/0001_kuyumcu_sema_15.sql`**:
  - SQLite Şema 15'teki **36 tablonun tamamı** yabancı anahtar (FK) topolojik sırasıyla (`POSTGRES_TABLOLAR`) ve birincil anahtar eşlemeleriyle (`POSTGRES_TABLO_ANAHTARLARI`) PostgreSQL DDL'ine dönüştürüldü (`belge_eki.icerik` için `BYTEA`, `denetim.id` için `BIGSERIAL PRIMARY KEY`).
  - SQLite'daki **39 değişmezlik (immutability) tetikleyicisi** (`RAISE(ABORT, ...)`), PostgreSQL PL/pgSQL tetikleyici fonksiyonlarına (`RAISE EXCEPTION '...'`) çevrildi.
- **`uygulama/src/server/bulutVeritabani.ts` (`BulutVeritabani`)**:
  - `baglantiTesti()`: Supabase PostgREST `/rest/v1/sema` üzerinden bağlantıyı ve uzak şema sürümünü doğrular.
  - `bulutaGonder()` (Push): 36 tablodaki yerel kayıtları (`Uint8Array` / `BLOB` alanlarını PostgreSQL `\x` hex `bytea` biçimine çevirerek) PostgREST `Prefer: resolution=merge-duplicates` ile buluta aktarır.
  - `buluttanYukle()` (Pull): Buluttaki 36 tabloyu tek bir yerel SQLite transaction'ı içinde (`PRAGMA foreign_keys = OFF` / `COMMIT` / `PRAGMA foreign_keys = ON`) yerel veritabanına yazar ve `sema = 15` doğrulamasını yapar.
  - `degisiklikBildir()`: Otomatik bulut senkronizasyonu açıkken yerel yazma işlemlerinden sonra arka planda (debounce ile) buluta gönderim başlatır.

## 2. Bulut API uçları, `BulutPaneli` ve canlı ekran bildirimi

- **`uygulama/src/server/kimlik.ts`, `istekSemalari.ts`, `app.ts`**:
  - Yalnız `yonetici` rolünün erişebildiği 5 yeni uç eklendi (toplam API ucu **107**, `belgeler/api-yol-haritasi.json` güncellendi):
    - `GET /api/bulut/durum`
    - `PUT /api/bulut/ayarlar`
    - `POST /api/bulut/baglanti-testi`
    - `POST /api/bulut/senkronize` (`yon: 'gonder' | 'yukle'`)
    - `GET /api/bulut/sema-sql`
  - `denetimli` ve `yaz` mutasyonları ile bulut senkronizasyonu sonrasında `veriSurumu` artırılır, `bulut.degisiklikBildir()` ve `magaza.piyasaDegisiminiBildir()` çağrılarak açık SSE (`/api/kurlar`) ve `/api/durum` (`bulut: { etkin, sonSenkronZaman, veriSurumu }`) üzerinden bağlı bilgisayar ve telefon ekranlarına anında bildirim gönderilir.
  - **`uygulama/src/shared/yerelAg.ts`**: `guvenliTelefonAdresi(adres, uzakHttpsIzin)` eklendi; `KUYUMCU_TELEFON_ADRESI` ile uzak HTTPS alan adı tanımlandığında telefon bağlantısı ve `telefonHttps` denetimi bu güvenli HTTPS adresini kabul eder.
- **`uygulama/src/web/BulutPaneli.tsx` ve `uygulama/src/web/sayfalar/Ayarlar.tsx`**:
  - Ayarlar sayfasına Supabase proje adresi, gizli Service Role anahtarı, her işlemde otomatik senkronizasyon seçeneği, bağlantı testi, Push / Pull düğmeleri ve tek tıkla PostgreSQL Şema SQL kopyalama/indirme bölümü eklendi.

## 3. QR Kod + Code 128 kamera okutma ve QR etiket seçeneği

- **`uygulama/src/web/telefonKamera.ts` ve `mobilOkuyucu.ts`**:
  - Yerel `BarcodeDetector` içinde `['code_128', 'qr_code']` birlikte etkinleştirildi.
  - `BarcodeDetector` bulunmayan tarayıcılarda (ör. iOS Safari) `@zxing/library` (`BrowserMultiFormatReader` — `QR_CODE` ve `CODE_128`) yedek çözücü olarak devreye girer; hem kare QR kodları hem de 1D Code 128 barkodları okur ve `barkodMetniCoz()` ile ürün barkoduna (`KY...`) dönüştürür.
- **`uygulama/src/web/KameraOkuyucuModal.tsx`**:
  - Fiziksel barkod okuyucu olmadan doğrudan uygulama içinde kamera açıp QR / Code 128 okutan modal bileşen eklendi ve **`Tezgah.tsx`**, **`Sayim.tsx`**, **`Urunler.tsx`** ekranlarına bağlandı.
- **`uygulama/src/shared/etiket.ts`, `tipler.ts`, `uygulama/src/web/Etiket.tsx`**:
  - Etiket ayarlarına `kodTuru?: 'code128' | 'qr'` ve `qrEtiketOlculeri()` eklendi; `Etiket.tsx` içinde **"Code 128 Barkod"** ve **"QR Kod (Kamera için önerilen)"** seçimiyle yüksek kontrastlı QR etiket önizleme ve yazdırma desteği sağlandı.

---

## Doğrulama kanıtı

- `npm test`: **68 test dosyası / 463 test başarılı** (`45,72 s`).
  - Yeni test dosyaları: `tests/postgres-bulut.test.ts`, `tests/qr-kamera-etiket.test.ts`, `tests/bulut-api.test.ts`.
- `npm run typecheck` ve `npm run build`: **başarılı**.
- `belgeler/api-yol-haritasi.json`: **107 endpoint**, `app.ts` LF SHA-256 `9b389e8ca71a3361a551face91dee0f937859f730f7a12a042e09a82c784b726`.

## Açık sınırlar

- Kullanıcının kendi canlı Supabase projesine ait `SUPABASE_URL` ve `SUPABASE_SERVICE_ROLE_KEY` bilgileri henüz girilmemiştir; kullanıcı Supabase SQL Editor'a `0001_kuyumcu_sema_15.sql` (veya Ayarlar → Bulut veritabanı panelindeki Şema SQL'i) yapıştırıp kendi proje bilgilerini girdiğinde canlı bulut senkronizasyonu devreye girer.
- Gerçek telefon kamerası ve fiziksel etiket yazıcısı ile saha doğrulaması açıktır.
