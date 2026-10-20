---
baslik: Uygulama Donusum Yol Haritasi
kategori: Yol-Haritasi
durum: Kod, Test ve Paketleme (.exe + .apk) Tamamlandı
guncelleme: 2026-10-20
etiketler:
  - yol-haritasi
  - masauestu
  - mobil
  - abonelik
---

# Masaüstü + Mobil Uygulama ve Abonelik Mimarisi (Tamamlanan Aşamalar)

Merkez: [[00-Merkez-Harita]] | İlgili: [[02-Guvenlik-ve-Veri-Koruma-Standartlari]], [[04-Otomatik-Guncelleme-ve-Surum-Mimarisi]]

4 aşamalı mimari dönüşümün tamamı kodlanmış ve **72 test dosyası / 491 test** ile doğrulanmıştır:

```mermaid
flowchart TB
  A1["✅ Aşama 1: Kapalı API & Uygulama Kilidi\nsrc/shared/uygulamaKapisi.ts & src/server/app.ts"] --> A2["✅ Aşama 2: Bilgisayar Uygulaması (.exe)\nsrc/desktop/masaustuMotoru.ts & electron/"]
  A2 --> A3["✅ Aşama 3: Tam Mobil Uygulama (iOS / Android)\nsrc/shared/istemciBaglanti.ts & src/web/App.tsx"]
  A3 --> A4["✅ Aşama 4: Lisans & Abonelik Sistemi\nsrc/server/lisans.ts & İzole PostgreSQL Şeması"]
```

---

## ✅ Aşama 1: Sunucuyu "Web Sitesi" Olmaktan Çıkarma (`Headless API`)
- **Kod Yeri:** `src/shared/uygulamaKapisi.ts`, `src/server/agGuvenligi.ts`, `src/server/app.ts`
- **Nasıl Çalışır?**
  - `KUYUMCU_SADECE_API=1` (`sadeceApi: true`) etkinleştirildiğinde sunucu hiçbir web sayfası (`index.html`) sunmaz; tarayıcıdan giren herkese `403 — Bu adres bir web sitesi değildir` döndürür.
  - `KUYUMCU_UYGULAMA_ANAHTARI` tanımlandığında, `X-Kuyumcu-Uygulama-Anahtari` başlığını sabit zamanlı (`timingSafeEqual`) doğrulamayan hiçbir dış istek `/api/*` kapısından geçemez.
- **Test Kanıtı:** `tests/kapali-api-ve-uygulama.test.ts`, `tests/lisans-ve-izole-sema.test.ts`

## ✅ Aşama 2: Bilgisayar Uygulaması (`Kuyumcu.exe` — Masaüstü)
- **Kod Yeri:** `src/desktop/masaustuMotoru.ts`, `electron/main.mjs`, `electron/preload.mjs`
- **Nasıl Çalışır?**
  - `MasaustuMotoru` yerel SQLite veritabanını ve sunucuyu yalnızca `127.0.0.1:0` (rastgele loopback portu) üzerinde ve oturuma özel 32 bayt kriptografik anahtarla başlatır.
  - `hariciUrlIzniVarMi` ve sıkı `Content-Security-Policy` ile masaüstü penceresinin dış web sitelerine gitmesi engellenir.
  - `npm run masaustu:paket` komutuyla `teslimler/masaustu/Kuyumcu-Yonetim-Setup-0.2.0.exe` ve `Kuyumcu-Yonetim-Portable-0.2.0.exe` üretilir.
- **Test Kanıtı:** `tests/masaustu-ve-guncelleme.test.ts` ve canlı Electron `.exe` duman testi.

## ✅ Aşama 3: Tam Kapsamlı Mobil Uygulama (`iOS & Android`)
- **Kod Yeri:** `src/shared/istemciBaglanti.ts`, `src/web/api.ts`, `src/web/App.tsx`, `capacitor.config.ts`
- **Nasıl Çalışır?**
  - Native mobil uygulama (`com.kuyumcu.yonetim` — `Kuyumcu Yönetim`) artık varsayılan `'magaza'` modunda **tüm 17 ekranı + kamera barkod/QR okuyucuyu** açar; istenirse Ayarlar'dan `'okuyucu'` (yalnızca el terminali) moduna geçirilebilir.
  - `istemciBaglantiKaydet` ile uzak HTTPS sunucu adresi, uygulama anahtarı ve lisans anahtarı kaydedilir; güvensiz dış `http://` bağlantıları reddedilir.
- **Test Kanıtı:** `tests/istemci-baglanti-ve-panel.test.ts`, `tests/mobil-arayuz.test.ts` ve `npm run mobil:apk` ile üretilen `teslimler/mobil/Kuyumcu-Yonetim-0.2.0.apk`.

## ✅ Aşama 4: Çoklu Mağaza ve Abonelik / Lisans Sistemi
- **Kod Yeri:** `src/shared/lisans.ts`, `src/server/lisans.ts`, `src/server/postgresSema.ts`, `src/web/UygulamaVeLisansPaneli.tsx`
- **Nasıl Çalışır?**
  - **Kriptografik Lisans (`KYM1.<payload>.<hmacSha256>`):** Yönetici Ayarlar ekranındaki `UygulamaVeLisansPaneli` üzerinden yeni müşteri için mağaza kodu, paket (`standart` / `profesyonel` / `kurumsal`) ve bitiş tarihi seçerek imzalı lisans anahtarı üretir (`POST /api/lisans/uret`).
  - **Mağaza Başına İzole Veritabanı Şeması:** Her müşteri için `magaza_<kod>` (örn. `magaza_ankara_merkez`) adında izole PostgreSQL şeması üretilir (`GET /api/bulut/sema-sql?semaAdi=...`). Müşterilerin verileri asla aynı tabloda karışmaz.
  - **Veri Rehin Almama Kuralı:** Müşterinin abonelik süresi dolduğunda mevcut verilerini ve raporlarını görüntülemeye (`GET`) devam edebilir, yedek alabilir; ancak lisans yenilenene kadar yeni satış/ürün/fiş yazma (`POST`/`PUT`/`DELETE`) işlemleri durdurulur.
- **Test Kanıtı:** `tests/lisans-ve-izole-sema.test.ts`, `tests/kapali-api-ve-uygulama.test.ts`
