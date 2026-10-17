# 56 — Supabase / PostgreSQL bulut veritabanı, canlı senkronizasyon ve QR / kamera okuyucu

Tarih: **16 Ekim 2026**

## Özet

Kullanıcının fiziksel el okuyucusu olmadan hem bilgisayarda hem telefonda tüm mağaza özelliklerini ve ürün okutmayı kullanabilmesi, verilerin harici bulut veritabanında (**Supabase / PostgreSQL**) saklanıp her iki ekranda da güncel görünmesi için üç bütünleşik yetenek eklendi ve **canlı Supabase PostgreSQL 17.11** projesi üzerinde uçtan uca doğrulandı:

1. **Supabase / PostgreSQL Şema 15, `postgresIstemci.ts` ve `BulutVeritabani` senkronizasyon motoru**
2. **Yöneticiye özel `/api/bulut/*` uçları, `BulutPaneli.tsx` ve canlı SSE veri sürümü bildirimi**
3. **Kamera ile QR Kod + Code 128 okutma (`KameraOkuyucuModal.tsx`) ve QR etiket baskı seçeneği**

---

## 1. Supabase / PostgreSQL Şema 15, `postgresIstemci.ts` ve `BulutVeritabani`

- **`uygulama/src/server/postgresSema.ts` ve `uygulama/supabase/migrations/0001_kuyumcu_sema_15.sql`**:
  - SQLite Şema 15'teki **36 tablonun tamamı** yabancı anahtar (FK) topolojik sırasıyla (`POSTGRES_TABLOLAR`) ve birincil anahtar eşlemeleriyle (`POSTGRES_TABLO_ANAHTARLARI`) PostgreSQL DDL'ine dönüştürüldü (`belge_eki.icerik` için `BYTEA`, `denetim.id` için `BIGSERIAL PRIMARY KEY`).
  - SQLite'daki **39 değişmezlik (immutability) tetikleyicisi** (`RAISE(ABORT, ...)`), PostgreSQL PL/pgSQL tetikleyici fonksiyonlarına (`RAISE EXCEPTION '...'`) çevrildi.
  - Tüm 36 tabloda **`ALTER TABLE ... ENABLE ROW LEVEL SECURITY` (RLS)** etkinleştirildi; böylece `sb_publishable_...` / anon anahtarıyla `/rest/v1/kullanici` ve `/rest/v1/fis` uçlarına yapılan genel istekler `[]` (0 satır) döndürür.
- **`uygulama/src/server/postgresIstemci.ts`**:
  - Dış paket bağımlılığı olmadan Node TLS + SCRAM-SHA-256 doğrulamalı PostgreSQL v3 protokol istemcisi eklendi.
  - Doğrudan `db.<ref>.supabase.co` adresi yalnızca IPv6 sunduğunda otomatik olarak IPv4 Supavisor Pooler (`aws-0-ap-southeast-2.pooler.supabase.com:5432`) bölgesini keşfedip bağlanır.
- **`uygulama/src/server/bulutVeritabani.ts` (`BulutVeritabani`)**:
  - Hem doğrudan PostgreSQL parolasıyla (`postgresIstemci.ts`) hem de Supabase `service_role` anahtarıyla çalışır.
  - `baglantiTesti()`: PostgreSQL bağlantısında Şema 15'i (36 tablo, 39 tetikleyici, RLS) otomatik kurar ve uzak şema sürümünü (`v15`) doğrular.
  - `bulutaGonder()` (Push): 36 tablodaki yerel kayıtları (`kur_gecmis` için son 400 sparkline kaydı sınırı ve diğer 35 tablodaki iş verilerinin tamamı, `BYTEA` hex serileştirmesi dahil) tek bir PostgreSQL transaction'ı içinde buluta aktarır.
  - `buluttanYukle()` (Pull): Buluttaki 36 tabloyu tek bir yerel SQLite transaction'ı içinde (`PRAGMA foreign_keys = OFF` / `COMMIT` / `PRAGMA foreign_keys = ON`) yerel veritabanına yazar ve `sema = 15` doğrulamasını yapar.
  - `degisiklikBildir()`: Otomatik bulut senkronizasyonu açıkken yerel yazma işlemlerinden sonra arka planda (debounce ile) buluta gönderim başlatır.
- **`.gitignore` ve `uygulama/.gitignore`**:
  - Parola ve anahtar dosyalarının Git'e girmemesi için `databse.txt`, `database.txt`, `.env`, `.env.*` kuralları eklendi.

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
  - Ayarlar sayfasına Supabase proje adresi, `"Veritabanı Parolası veya Service Role Anahtarı"` girişi, her işlemde otomatik senkronizasyon seçeneği, bağlantı testi, Push / Pull düğmeleri ve tek tıkla PostgreSQL Şema SQL kopyalama/indirme bölümü eklendi.

- **7/24 Bulut Sunucu ve Spaceship Alt Alan Adı Dağıtımı (`agGuvenligi.ts`, `index.ts`, `Dockerfile`, `.dockerignore`, `render.yaml`, `railway.json`)**:
  - `agAyarlariniOku()`: `KUYUMCU_BULUT_SUNUCU=1`, `RENDER=true`, `RAILWAY_ENVIRONMENT` veya `FLY_APP_NAME` ortamında kenar vekilin (edge proxy) TLS sonlandırmasına uyumlu olarak `{ host: '0.0.0.0', port, https: undefined, bulutSunucu: true }` döndürür.
  - `app.ts`: `bulutSunucu: true` iken iç yük dengeleyici özel ağ IP'lerinden (`10.x.x.x` / `172.x.x.x`) gelen `X-Forwarded-Proto: https` başlığına güvenir; `Origin`, `; Secure` çerezi ve `/api/telefon/baglanti` özel alt alan adıyla (`https://kuyumcu.alanadi.com`) sorunsuz çalışır.
  - `index.ts`: Sunucu açılışında `await bulut.baslangictaSenkronizeEt()` ile yerel veritabanı boşsa buluttaki tüm mağaza verisini otomatik indirir.
## 3. QR Kod + Code 128 kamera okutma ve QR etiket seçeneği

- **`uygulama/src/web/telefonKamera.ts` ve `mobilOkuyucu.ts`**:
  - Yerel `BarcodeDetector` içinde `['code_128', 'qr_code']` birlikte etkinleştirildi.
  - `BarcodeDetector` bulunmayan tarayıcılarda (ör. iOS Safari) `@zxing/library` (`BrowserMultiFormatReader` — `QR_CODE` ve `CODE_128`) yedek çözücü olarak devreye girer; hem kare QR kodları hem de 1D Code 128 barkodları okur ve `barkodMetniCoz()` ile ürün barkoduna (`KY...`) dönüştürür.
- **`uygulama/src/web/KameraOkuyucuModal.tsx`**:
  - Fiziksel barkod okuyucu olmadan doğrudan uygulama içinde kamera açıp QR / Code 128 okutan modal bileşen eklendi ve **`Tezgah.tsx`**, **`Sayim.tsx`**, **`Urunler.tsx`** ekranlarına bağlandı.
- **`uygulama/src/shared/etiket.ts`, `tipler.ts`, `uygulama/src/web/Etiket.tsx`**:
  - Etiket ayarlarına `kodTuru?: 'code128' | 'qr'` ve `qrEtiketOlculeri()` eklendi; `Etiket.tsx` içinde **"Code 128 Barkod"** ve **"QR Kod (Kamera için önerilen)"** seçimiyle yüksek kontrastlı QR etiket önizleme ve yazdırma desteği sağlandı.

---

## Doğrulama kanıtı ve canlı Supabase PostgreSQL 17.11 testi

- **Birim / entegrasyon testleri ve derleme**:
  - `npm test`: **68 test dosyası / 464 test başarılı**.
  - Yeni test dosyaları: `tests/postgres-bulut.test.ts`, `tests/qr-kamera-etiket.test.ts`, `tests/bulut-api.test.ts`.
  - `npm run typecheck` ve `npm run build`: **başarılı**.
  - `belgeler/api-yol-haritasi.json`: **107 endpoint**, `app.ts` LF SHA-256 `0a27ed4ceadc8330d5bf731ef5bd7a5250e5cd0e1352e86282404b663997846e`.
- **Canlı Supabase (`https://jnczdebhickyzigpizty.supabase.co` — PostgreSQL 17.11, `aws-0-ap-southeast-2.pooler.supabase.com:5432`) doğrulaması**:
  - `baglantiTesti()` ile Şema 15 (36 tablo, 39 PL/pgSQL değişmezlik tetikleyicisi ve tüm 36 tabloda RLS) canlı Supabase veritabanına otomatik kuruldu ve doğrulandı.
  - Genel `sb_publishable_...` anahtarıyla `/rest/v1/kullanici` ve `/rest/v1/fis` sorgulandığında RLS sayesinde `[]` (0 satır) döndüğü teyit edildi.
  - `bulutaGonder()` ile canlı mağaza veritabanındaki (`uygulama/veri/kuyumcu.db`) **36 tablo / 511 satır** (`kur_gecmis` son 400 sparkline kaydı ve diğer 35 tablodaki 111 iş kaydının tamamı) tek bir PostgreSQL transaction'ında buluta aktarıldı.
  - `buluttanYukle()` ile buluttaki **36 tablo / 511 satır** temiz bir `:memory:` mağazasına çekildi; 12 etkin ürün (toplam 13 `urun`), 11 `fis` ve 2 `cari` kaydının birebir korunduğu doğrulandı.
  - Canlı mağazanın `ayar` tablosunda (`bulut_veritabani`) `otomatikSenkron: true` etkinleştirildi.

## Canlı Bulut Yayını Doğrulaması (17 Ekim 2026)

1. **GitHub Deposu (`https://github.com/r-alei/kuyumcu.git`)**: Proje `origin/master` dalına bağlanıp gönderildi (`databse.txt` ve `uygulama/veri/` `.gitignore` ile hariç tutuldu).
2. **Render 7/24 Bulut Web Servisi (`https://kuyumcu-j7t6.onrender.com`)**:
   - Kullanıcı canlı adresi açıp çalışmasını teyit etti (*"mükemmel istediğimizi başardık"*).
   - `GET /` isteği `200 OK` (`Kuyumcu Yönetim` üretim paketi) döndürdü.
   - `GET /api/oturum` isteği `200 {"gerekli":true,"kurulum":false,"kullanici":null}` döndürdü; bulut konteynerinin açılışta `baslangictaSenkronizeEt()` ile Supabase PostgreSQL 17.11 (`jnczdebhickyzigpizty.supabase.co`) üzerinden mağaza kullanıcılarını ve verilerini otomatik yüklediği doğrulandı.
   - `POST /api/telefon/baglan` (`Origin: https://kuyumcu-j7t6.onrender.com`) isteği `istekProtokolu` (`X-Forwarded-Proto: https`) ve `telefonHttps` denetimlerinden geçti.
3. **Bulut Açılışında Kur Kaynağı Yenileme (`index.ts`)**:
   - Kullanıcı bulut sunucuda *"fakat kur güncellenmemiş"* gözlemini bildirdi.
   - Kök neden: `index.ts` içinde `kurZamanlayici(magaza)` çağrısı `await bulut.baslangictaSenkronizeEt()` öncesinde çalıştığından, yeni açılan boş konteyner Supabase'den `sarrafiye` ayarını indirmeden önce varsayılan `tcmb` ayarını okuyordu.
   - Düzeltme: `index.ts` içinde `if (s.yuklendi)` bloğuna `kurAyariDegisti(magaza);` eklendi; böylece Supabase'den `ayar` tablosu yüklendiği anda canlı `sarrafiye` kur adaptörü güncel ayarlarla başlatılır.

## Yeni Sohbette İlk Bakılacaklar (17 Ekim 2026 Devri)

1. **Canlı Bulut Kur Güncellemesi Kontrolü (`https://kuyumcu-j7t6.onrender.com/#/kurlar`):**
   - `index.ts` içindeki `kurAyariDegisti(magaza)` düzeltmesi Render'da devreye girdikten sonra Kurlar ekranında canlı fiyat akışını kontrol et.
   - Eğer buna rağmen bulut sunucuda kur güncellenmiyorsa iki olası dış nedeni kontrol et: (a) piyasa/hafta sonu kapanışı nedeniyle dış kaynağın yeni fiyat yayını yapmaması veya (b) dış kur kaynağının (`bingolsarrafiye.com` / Socket.IO / CSV) bulut veri merkezi (Render) IP adreslerini engellemesi / sınırlaması. İkinci durumda yerel PC'nin çektiği kurların da Supabase üzerinden paylaşılması veya yedek kaynak davranışı incelenmeli.
2. **Gerçek Cihaz (iPhone Safari) Kamera/QR Saha Doğrulaması:** `https://kuyumcu-j7t6.onrender.com` üzerinde `KameraOkuyucuModal` ile gerçek QR/Code 128 okutma ve PC ↔ Telefon anlık Supabase senkronizasyonu.
3. **İsteğe Bağlı Özel Alt Alan Adı (Spaceship CNAME):** İstenirse kullanıcının Spaceship domainlerinden birinde (ör. `kuyumcu.<domain>.com`) `kuyumcu-j7t6.onrender.com` hedefine `CNAME` kaydı tanımlamak.
