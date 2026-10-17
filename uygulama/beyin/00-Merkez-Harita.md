---
baslik: Kuyumcu Yönetim — Merkez Beyin Haritası
durum: Tamamlandı — v0.2.0 (72 Dosya / 491 Test)
guncelleme: 2026-10-17
etiketler:
  - merkez
  - mimari
  - yol-haritasi
---

# Kuyumcu Yönetim — Merkez Beyin Haritası

Bu Obsidian kasası (`uygulama/beyin/`), projenin **nasıl çalıştığını**, **bir şeyi değiştirdiğinde nerenin etkileneceğini**, **güvenlik standartlarını** ve **ticari masaüstü/mobil uygulama + abonelik mimarisini** tek bakışta görebilmen için yaşayan ikinci beynindir.

> [!success] Güncel Durum Özeti (17 Ekim 2026 — Sürüm `0.2.0`)
> - **Test & Derleme Kanıtı:** **72 test dosyası / 491 otomatik test başarılı**, **111 API ucu**, **Şema 15 (36 tablo / 39 değişmezlik kilidi)**.
> - **Mimari Dönüşüm:** 4 aşamanın tamamı (Kapalı API Kilidi, Masaüstü `.exe` Motoru, Tam Mobil Uygulama Modu, Abonelik/Lisans & İzole Şema ve SHA-256 Doğrulamalı Otomatik Güncelleme) koda işlendi ve doğrulandı.
> - **Canlı Bulut & Masaüstü Başlatıcı:** `Dockerfile` ve `render.yaml` içinde `KUYUMCU_SADECE_API=1` etkinleştirilerek canlı Render sunucusunun tarayıcıya web sitesi sunması kapatıldı. Bilgisayarda doğrudan masaüstü uygulama penceresi açmak için `Kuyumcu-Masaustu.cmd` ve `npm run masaustu:baslat` (`src/desktop/baslat.ts`) eklendi.

---

## Temel Düğümler

1. **[[01-Mimari-ve-Uc-Kutu-Kurali|Mimari ve 3 Kutu Kuralı (Neyi Değiştirirsen Ne Etkilenir?)]]**
   - Vitrin (`src/web`), Matematik Motoru (`src/shared`), Kasa/Veritabanı (`src/server`) ve Masaüstü/Güncelleme (`src/desktop`) ayrımı.
   - Bir değişikliği güvenle yapmanın kuralları ve **491 otomatik test robotu**.

2. **[[02-Guvenlik-ve-Veri-Koruma-Standartlari|Güvenlik ve Veri Koruma Standartları]]**
   - Veritabanındaki **39 Değişmezlik Kilidi (Trigger)**, Ya Hep Ya Hiç (Transaction) kuralı.
   - **Kapalı API (`KUYUMCU_SADECE_API=1`)** ve **Uygulama Anahtarı (`X-Kuyumcu-Uygulama-Anahtari`)** koruması.
   - Mağaza başına **İzole PostgreSQL Şeması (`magaza_<kod>`)**.

3. **[[03-Uygulama-Donusum-Yol-Haritasi|Masaüstü + Mobil Uygulama ve Abonelik Mimarisi (Tamamlanan Aşamalar)]]**
   - ✅ **Aşama 1:** Sunucuyu web sitesi olmaktan çıkarma (`Headless API` + Cihaz/Uygulama Kilidi — `src/shared/uygulamaKapisi.ts`, `src/server/app.ts`)
   - ✅ **Aşama 2:** Bilgisayar uygulaması motoru (`MasaustuMotoru`, `electron/main.mjs`, `electron/preload.mjs`)
   - ✅ **Aşama 3:** Tam kapsamlı mobil uygulama (`Capacitor 17 Ekran` + `istemciBaglanti.ts` + `UygulamaVeLisansPaneli.tsx`)
   - ✅ **Aşama 4:** Çoklu mağaza kurulum ve abonelik/lisans sistemi (`src/server/lisans.ts` — `KYM1` HMAC-SHA256 lisanslama + izole şema)

4. **[[04-Otomatik-Guncelleme-ve-Surum-Mimarisi|Otomatik Güncelleme (Auto-Update) ve Sürüm Mimarisi]]**
   - `src/desktop/guncellemeYoneticisi.ts`: İmzalı `SurumManifesti`, `SHA-256` paket bütünlük doğrulaması ve güncelleme öncesi otomatik SQLite yedeği (`yedekler.olustur()`).
   - `X-Kuyumcu-Istemci-Surumu` ile eski istemcileri `426 Upgrade Required` ile koruyan sürüm kapısı.

5. **[[05-Ekranlar-ve-Moduller-Haritasi|17 Ekran ve Modüller Haritası]]**
   - Mağaza ve Muhasebe ekranlarının hangi dosyalarda yaşadığı ve Ayarlar içindeki yeni **Uygulama, Sunucu Bağlantısı ve Abonelik / Lisans Yönetimi** paneli.
