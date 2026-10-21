---
baslik: Kuyumcu Yönetim — Merkez Beyin Haritası
durum: Linear × Qonto tam ürün tasarımı, Ctrl+K komut paleti, üretim paketleri (.exe + .apk + /ios) tamam — 78 dosya / 532 test (21 Ekim 2026)
guncelleme: 2026-10-21
etiketler:
  - merkez
  - mimari
  - yol-haritasi
---

# Kuyumcu Yönetim — Merkez Beyin Haritası

Bu Obsidian kasası (`uygulama/beyin/`), projenin **nasıl çalıştığını**, **bir şeyi değiştirdiğinde nerenin etkileneceğini**, **güvenlik/sorun giderme noktalarını**, **farklı şehirlere farklı kur yansıtma mimarisini** ve **cihazlara kurulum adımlarını** tek bakışta görebilmen için yaşayan ikinci beynindir.

> [!success] Güncel Durum Özeti (20 Ekim 2026)
> - **Üretim Temizliği & Paketleme (`.exe` + `.apk`):** Klasördeki eski prototip (`prototip/`), geçici üretim (`output/`, `.claude/`) ve 58 tarihsel belge temizlendi; yalnız yaşayan belgeler (`28`, `58`, `api-yol-haritasi.json`) ve Obsidian Beyin (`uygulama/beyin/`) korundu.
> - **Masaüstü (`.exe`) & Otomatik Güncelleme:** `electron` (Node 24.22 + `node:sqlite`), `electron-updater`, `esbuild` ve `electron-builder` bağlandı (`npm run masaustu:paket`). Açılışta GitHub Releases (`r-alei/kuyumcu`) kontrolü yapan, indirme öncesi otomatik SQLite yedeği alan ve üstte **"Yeni güncelleme var, indirilsin mi?"** (`GuncellemeCubugu.tsx`) çubuğu çıkaran akış devreye alındı → [[04-Otomatik-Guncelleme-ve-Surum-Mimarisi]].
>   - **Mobil (`.apk` & iPhone `/ios`):** Android SDK 36 + Gradle 8.14.3 ile `teslimler/mobil/Kuyumcu-Yonetim-0.2.3.apk` üretildi; iPhone (iOS) için özel `https://kuyumcu-j7t6.onrender.com/ios` tam ekran (`standalone`) uygulama kapısı açıldı (ana adres `/` yine `403` ile kapalı). Her `git push` sonrasında `paketOzeti` (`SHA-256`) parmak iziyle hem Android hem iPhone uygulaması uygulama içinden tek tuşla güncellenir (`v0.2.3`, **78 test dosyası / 532 test** başarılı).
> - **Kur & Arayüz (Bütüncül Linear × Qonto Ürün Tasarımı):** Hafta sonu piyasa kapalı modu (Cmt/Pazar kapanışı 72 saat), her modda elle düzeltme, tek kaynak Bingöl Sarrafiye → [[06-Kur-Sistemi-ve-Piyasa-Kapali-Modu]]. Qonto sıcak alabaster açık tema (`#f7f7f5`) + Linear karbon/obsidyen koyu tema (`#090a0f`, `data-tema="koyu"`), `Ctrl+K` / `⌘K` hızlı geçiş komut paleti, Muhasebe genel görünümde birleşik finansal bakiye şeridi + canlı **Son hareketler** akışı, Linear yoğunluklu ürün/cari/fiş tabloları ve native mobil alt bar / bottom sheet mimarisi → [[08-Arayuz-Kiti-ve-Sadelestirme]].
> - **Kanıt:** 21 Ekim 2026, Node v24.18.1 — **78 test dosyası / 532 test**, typecheck, web/mobil build ve Chromium masaüstü (`1440×900`) + mobil (`390×844`) açık/koyu tema görsel doğrulaması başarılı. Gerçek telefon, fiziksel yazıcı/okuyucu ve saha denemesi kullanıcı tarafından yapılacak.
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

6. **[[06-Kur-Sistemi-ve-Piyasa-Kapali-Modu|Kur Sistemi ve Piyasa Kapalı Modu]]**
   - Bingöl Sarrafiye (Harem ALTIN × Bingöl katsayıları) + dükkân makası; hafta sonu kapanış fiyatıyla satış, elle düzeltme önceliği.
   - Şehir bazlı kur 18 Ekim 2026'da kaldırıldı (kullanılmıyordu).

7. **[[07-Telefona-ve-Bilgisayara-Kurulum-Rehberi|Uygulamayı Bilgisayara ve Telefona Nasıl Kurarım? (Basit Rehber)]]**
   - Bilgisayar (`Kuyumcu-Masaustu.cmd`), Android (`.apk`) ve iPhone (`TestFlight / App Store` veya tam ekran uygulama) kurulum adımları.

8. **[[08-Arayuz-Kiti-ve-Sadelestirme|Arayüz Kiti ve Esnaf Odaklı Sadeleştirme]]**
   - Yeni ekran/alan yazarken kullanılacak `src/web/kit/` bileşenleri, CSS katman düzeni, telefon çerçevesi ve dalga durumu.
