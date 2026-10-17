---
baslik: Kuyumcu Yönetim — Merkez Beyin Haritası
durum: Tamamlandı — v0.2.0 (73 Dosya / 493 Test)
guncelleme: 2026-10-17
etiketler:
  - merkez
  - mimari
  - yol-haritasi
---

# Kuyumcu Yönetim — Merkez Beyin Haritası

Bu Obsidian kasası (`uygulama/beyin/`), projenin **nasıl çalıştığını**, **bir şeyi değiştirdiğinde nerenin etkileneceğini**, **güvenlik/sorun giderme noktalarını**, **farklı şehirlere farklı kur yansıtma mimarisini** ve **cihazlara kurulum adımlarını** tek bakışta görebilmen için yaşayan ikinci beynindir.

> [!success] Güncel Durum Özeti (17 Ekim 2026 — Sürüm `0.2.0`)
> - **Test & Derleme Kanıtı:** **73 test dosyası / 493 otomatik test başarılı**, **113 API ucu**, **Şema 15 (36 tablo / 39 değişmezlik kilidi)**.
> - **Mimari Dönüşüm:** Kapalı API Kilidi, Masaüstü `.exe` Motoru (`Kuyumcu-Masaustu.cmd`), Tam Mobil Uygulama Modu, Abonelik/Lisans & İzole Şema, Şehir/Bölge Bazlı Kur Merkezi ve SHA-256 Doğrulamalı Otomatik Güncelleme tamamlandı.
> - **Görünüm (UI/UX) Aşamasına Hazırlık:** Alt yapı, güvenlik ve veri kilitleri tamamen oturduğu için artık **görünüm/tasarım değişikliklerine %100 güvenle geçilebilir**.

---

## Temel Düğümler

1. **[[01-Mimari-ve-Uc-Kutu-Kurali|Mimari ve 3 Kutu Kuralı (Neyi Değiştirirsen Ne Etkilenir?)]]**
   - Vitrin (`src/web`), Matematik Motoru (`src/shared`), Kasa/Veritabanı (`src/server`) ve Masaüstü/Güncelleme (`src/desktop`) ayrımı.
   - Neden görünümü değiştirmek veritabanını veya hesapları asla bozmaz?

2. **[[02-Guvenlik-ve-Veri-Koruma-Standartlari|Güvenlik Katmanları ve "İleride Nereye Bakmalıyım?" Rehberi]]**
   - İleride güvenlik kontrolü yapacağın veya sorun yaşayacağın zaman **hangi dosyaya bakman gerektiğini** gösteren acil müdahale tablosu.
   - 39 Değişmezlik Kilidi, Kapalı API (`KUYUMCU_SADECE_API=1`), Uygulama Anahtarı ve Mağaza İzolasyonu.

3. **[[03-Uygulama-Donusum-Yol-Haritasi|Masaüstü + Mobil Uygulama ve Abonelik Mimarisi (Tamamlanan Aşamalar)]]**
   - ✅ **Aşama 1:** Kapalı API (`Headless`) + Cihaz/Uygulama Kilidi
   - ✅ **Aşama 2:** Bilgisayar uygulaması (`Kuyumcu-Masaustu.cmd` / `MasaustuMotoru`)
   - ✅ **Aşama 3:** Tam kapsamlı mobil uygulama (`Capacitor 17 Ekran` + `istemciBaglanti.ts`)
   - ✅ **Aşama 4:** Çoklu mağaza kurulum ve abonelik/lisans sistemi (`KYM1` + `magaza_<kod>` izole şema)

4. **[[04-Otomatik-Guncelleme-ve-Surum-Mimarisi|Otomatik Güncelleme (Auto-Update) ve Sürüm Mimarisi]]**
   - `GuncellemeYoneticisi`: `SHA-256` paket doğrulaması + güncelleme öncesi otomatik SQLite yedeği + `semaGecisi`.

5. **[[05-Ekranlar-ve-Moduller-Haritasi|17 Ekran ve Modüller Haritası]]**
   - Mağaza ve Muhasebe ekranlarının hangi dosyalarda yaşadığı.

6. **[[06-Sehir-ve-Bolge-Bazli-Kur-Mimarisi|Şehir ve Bölge Bazlı Kur Mimarisi (Farklı Şehirdeki Aboneye Farklı Kur)]]**
   - Bingöl, İstanbul Kapalıçarşı, Ankara, İzmir, Diyarbakır, Gaziantep ve Genel Türkiye kur profilleri (`sehirKurMimarisi.ts`, `sehirKurMerkezi.ts`).
   - Her aboneye kendi şehrinin kurunu ve mağazaya özel ek makası yansıtma sistemi.

7. **[[07-Telefona-ve-Bilgisayara-Kurulum-Rehberi|Uygulamayı Bilgisayara ve Telefona Nasıl Kurarım? (Basit Rehber)]]**
   - Bilgisayar (`Kuyumcu-Masaustu.cmd`), Android (`.apk`) ve iPhone (`TestFlight / App Store` veya tam ekran uygulama) kurulum adımları.
