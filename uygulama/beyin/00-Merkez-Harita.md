---
baslik: Kuyumcu Yönetim — Merkez Beyin Haritası
durum: Aktif
guncelleme: 2026-10-17
etiketler:
  - merkez
  - mimari
  - yol-haritasi
---

# Kuyumcu Yönetim — Merkez Beyin Haritası

Bu Obsidian kasası (`uygulama/beyin/`), projenin **nasıl çalıştığını**, **bir şeyi değiştirdiğinde nerenin etkileneceğini**, **güvenlik standartlarını** ve **ticari masaüstü/mobil uygulamaya dönüşüm planını** tek bakışta görebilmen için yaşayan bir ikinci beyindir.

> [!tip] Grafik ve Tuval Görünümü
> Sol menüden **Grafik Görünümü**'nü (`Graph View`) veya **[[Mimari-Tuval.canvas|Görsel Mimari Tuvalini]]** açarak tüm sistemin birbirine nasıl bağlandığını kuşbakışı görebilirsin.

---

## Temel Düğümler

1. **[[01-Mimari-ve-Uc-Kutu-Kurali|Mimari ve 3 Kutu Kuralı (Neyi Değiştirirsen Ne Etkilenir?)]]**
   - Vitrin (`src/web`), Matematik Motoru (`src/shared`) ve Kasa/Veritabanı (`src/server`) ayrımı.
   - Bir değişikliği güvenle yapmanın kuralları ve **464 otomatik test robotu**.

2. **[[02-Guvenlik-ve-Veri-Koruma-Standartlari|Güvenlik ve Veri Koruma Standartları]]**
   - Neden açık bir web sitesi değil, **cihaz-merkezli kapalı uygulama** yapıyoruz?
   - Veritabanındaki **39 Değişmezlik Kilidi (Trigger)**, Ya Hep Ya Hiç (Transaction) kuralı, şifreleme ve kapalı API kapısı.

3. **[[03-Uygulama-Donusum-Yol-Haritasi|Masaüstü + Mobil Uygulama ve Abonelik Yol Haritası]]**
   - **Aşama 1:** Sunucuyu web sitesi olmaktan çıkarma (`Headless API` + Cihaz Kilidi)
   - **Aşama 2:** Bilgisayar uygulaması (`Kuyumcu.exe` — Electron)
   - **Aşama 3:** Tam kapsamlı mobil uygulama (`iOS & Android` — Capacitor)
   - **Aşama 4:** Çoklu mağaza kurulum ve abonelik/lisans sistemi (`SaaS / Multi-Tenant`)

4. **[[04-Otomatik-Guncelleme-ve-Surum-Mimarisi|Otomatik Güncelleme (Auto-Update) ve Sürüm Mimarisi]]**
   - İleride yeni özellik (feature) veya hata düzeltmesi (bugfix) yaptığımızda müşterilerdeki bilgisayar ve telefon uygulamalarının **hiçbir veriyi bozmadan** nasıl otomatik güncelleneceği.
   - Veritabanı şema göçü (`Migration` sistemi).

5. **[[05-Ekranlar-ve-Moduller-Haritasi|17 Ekran ve Modüller Haritası]]**
   - Mağaza (Tezgâh, Ürünler, Etiket, Kurlar, Sayım) ve Muhasebe (Cariler, Kasa, Hesaplar, POS, Giderler, Mal Alışı, Raporlar, Kapanış, Fişler) ekranlarının hangi dosyalarda yaşadığı.

---

## Projenin Altın Kuralları

- **Hedef Ürün:** Tarayıcıdan girilen bir web sitesi **değil**; bilgisayara (`.exe`) ve telefona (`.ipa`/`.apk`) kurulan, abonelik/lisans ile satılabilen profesyonel kuyumcu yönetim uygulaması.
- **Veri Güvenliği:** Hiçbir fiş veya kasa hareketi silinemez/değiştirilemez; yalnız ters kayıtla düzeltilir. Her yeni özellik **[[04-Otomatik-Guncelleme-ve-Surum-Mimarisi|sürüm göçü (migration)]]** ve otomatik testlerle doğrulanarak yayımlanır.
