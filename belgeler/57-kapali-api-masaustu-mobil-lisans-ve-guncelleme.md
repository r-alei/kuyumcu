# 57 — Kapalı API, Masaüstü/Mobil Uygulama, Lisans/Abonelik ve Otomatik Güncelleme Mimarisi

Tarih: **17 Ekim 2026**

## Özet

Kullanıcının uygulamayı açık bir web sitesi olmaktan çıkarıp **sadece kurulu cihazlarda (Bilgisayar `.exe` ve Mobil `iOS/Android`) çalışan, mağaza bazlı izole abonelik/lisans sistemiyle satılabilen ve veri kaybetmeden sürekli özellik/bugfix güncellemesi (auto-update) alabilen** bir mimariye oturtma hedefi doğrultusunda 4 aşamalı altyapı tamamlandı ve **72 test dosyası / 491 test** ile doğrulandı.

---

## 1. Aşama 1: Kapalı API (Headless) Modu, Uygulama Anahtarı ve Sürüm Kapısı

- **`uygulama/src/shared/uygulamaKapisi.ts`**:
  - `UYGULAMA_SURUMU = '0.2.0'`, `MIN_UYUMLU_SURUM = '0.1.0'`.
  - `surumParcala`, `surumKarsilastir`, `surumUyumluMu` ve sabit zamanlı (`timingSafeEqual` eşdeğeri byte-XOR, en az 16 karakter zorunluluğu) `uygulamaAnahtariDogrula` eklendi.
- **`uygulama/src/server/agGuvenligi.ts` & `uygulama/src/server/app.ts` & `uygulama/src/server/index.ts`**:
  - `KUYUMCU_SADECE_API=1` (`sadeceApi: true`) etkinleştirildiğinde `fastifyStatic` (`index.html` sunumu) devre dışı bırakılır; `/api/` dışındaki tüm tarayıcı isteklerine `403 — Bu adres bir web sitesi değildir. Yalnızca Kuyumcu masaüstü ve mobil uygulaması üzerinden erişilebilir.` döndürülür.
  - `KUYUMCU_UYGULAMA_ANAHTARI` (`uygulamaAnahtari`) tanımlandığında `X-Kuyumcu-Uygulama-Anahtari` başlığı doğrulamayan istekler `403` ile reddedilir.
  - `X-Kuyumcu-Istemci-Surumu` başlığı `MIN_UYUMLU_SURUM` altında kalan eski istemciler `426 Upgrade Required` ile uyarılır.

## 2. Aşama 2: Masaüstü Uygulama Motoru (`.exe` / Electron) ve Otomatik Güncelleme

- **`uygulama/src/desktop/masaustuMotoru.ts` (`MasaustuMotoru`)**:
  - Yerel SQLite veritabanını ve Fastify sunucusunu yalnızca `127.0.0.1` loopback ve dinamik boş port (`port: 0`) üzerinde, oturuma özel 32 bayt rastgele hex `uygulamaAnahtari` ile başlatır.
  - Sıkı `Content-Security-Policy` (`MASAUSTU_CSP`) uygular ve `hariciUrlIzniVarMi` ile dış web sitelerine navigasyonu engeller.
- **`uygulama/src/desktop/guncellemeYoneticisi.ts` (`GuncellemeYoneticisi`)**:
  - `manifestDogrula`: Sürüm manifestinde `https://` paket adresi, 64 haneli hex `sha256` ve semver kurallarını doğrular.
  - `paketButunlugunuDogrula`: İndirilen güncelleme paketinin `SHA-256` özetini sabit zamanlı karşılaştırmayla doğrular.
  - `guncellemeOncesiGuvenliHazirlik`: Paket doğrulamasından hemen sonra `yedekler.olustur()` ile yerel SQLite veritabanının tam yedeğini alır.
- **`uygulama/electron/main.mjs` & `uygulama/electron/preload.mjs`**:
  - `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` güvenlik standartlarıyla çalışan Electron ana süreç ve preload köprüsü eklendi (`npm run masaustu:baslat`).

## 3. Aşama 3: Tam Kapsamlı Mobil Uygulama ve İstemci Bağlantı Katmanı

- **`uygulama/src/shared/istemciBaglanti.ts` & `uygulama/src/web/api.ts`**:
  - `sunucuAdresiniTemizle` (yalnızca `https://` veya yerel `http://127.0.0.1` / `http://localhost` kabul eder; dış `http://` adreslerini reddeder), `istemciBaglantiOku`, `istemciBaglantiKaydet`, `istemciBaglantiSifirla` eklendi.
  - `api()` istemcisi yapılandırılmış uzak sunucu adresini ve `X-Kuyumcu-Uygulama-Anahtari` / `X-Kuyumcu-Lisans` başlıklarını otomatik kullanır.
- **`uygulama/src/web/App.tsx` & `uygulama/capacitor.config.ts`**:
  - Capacitor uygulaması (`com.kuyumcu.yonetim` — `Kuyumcu Yönetim`) varsayılan `'magaza'` modunda tüm 17 ekranı çalıştırır; `'okuyucu'` modunda veya `#/telefon` rotasında el terminali okuyucusu (`TelefonOkuyucu`) olarak çalışır.

## 4. Aşama 4: Çoklu Mağaza Abonelik / Lisans Sistemi ve İzole PostgreSQL Şeması

- **`uygulama/src/shared/lisans.ts` & `uygulama/src/server/lisans.ts`**:
  - HMAC-SHA256 imzalı lisans anahtarı (`KYM1.<base64url(JSON)>.<hmacSha256Hex>`) üretimi (`lisansAnahtariUret`) ve doğrulaması (`lisansAnahtariDogrula`).
  - `LisansYoneticisi`: Mağaza abonelik durumunu yönetir. Abonelik süresi dolduğunda okuma (`GET`) ve yedek alma korunur (müşteri verisi rehin kalmaz), ancak yeni yazma işlemleri (`POST`/`PUT`/`DELETE`) abonelik yenileme uyarısıyla durdurulur.
- **`uygulama/src/server/postgresSema.ts` & `uygulama/src/server/bulutVeritabani.ts`**:
  - `izoleSemaAdiUret` (`magaza_<kod>`) ve `postgresSemaSql(semaAdi)` ile her abone kuyumcuya kendi izole PostgreSQL şeması (`CREATE SCHEMA IF NOT EXISTS "magaza_..."; SET search_path TO "magaza_...";`) oluşturulur.
- **`uygulama/src/web/UygulamaVeLisansPaneli.tsx` & `uygulama/src/web/sayfalar/Ayarlar.tsx`**:
  - Ayarlar ekranına uygulama sürümü/kapalı API durumu, lisans anahtarı etkinleştirme, yeni müşteri için izole mağaza lisansı üretme ve masaüstü/mobil sunucu bağlantı ayarları paneli eklendi.
- **Yeni API Uçları (Toplam 111 uç — `belgeler/api-yol-haritasi.json` güncellendi)**:
  - `GET /api/uygulama/bilgi`
  - `GET /api/lisans/durum`
  - `PUT /api/lisans/anahtar`
  - `POST /api/lisans/uret`

---

## Doğrulama Kanıtı

- `npm test`: **72 test dosyası / 491 test başarılı** (4 yeni test dosyası: `tests/lisans-ve-izole-sema.test.ts`, `tests/masaustu-ve-guncelleme.test.ts`, `tests/istemci-baglanti-ve-panel.test.ts`, `tests/kapali-api-ve-uygulama.test.ts`).
- `npm run build` ve `npm run mobil:build`: **Başarılı** (`tsc --noEmit` + Vite masaüstü ve mobil üretim paketleri).
