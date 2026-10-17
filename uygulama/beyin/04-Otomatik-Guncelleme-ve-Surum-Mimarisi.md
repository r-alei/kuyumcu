---
baslik: Otomatik Guncelleme ve Surum Mimarisi
kategori: Guncelleme
guncelleme: 2026-10-17
etiketler:
  - guncelleme
  - surum
  - migration
  - bugfix
---

# Otomatik Güncelleme (Auto-Update) ve Sürüm Mimarisi

Merkez: [[00-Merkez-Harita]] | İlgili: [[03-Uygulama-Donusum-Yol-Haritasi]], [[01-Mimari-ve-Uc-Kutu-Kurali]]

Uygulamaya ilerleyen dönemlerde sürekli **hata düzeltmeleri (bugfix)** ve **yeni özellikler (feature)** eklenecektir. Müşterilerin bilgisayarlarına tek tek gidip yeniden kurulum yapmadan, **hiçbir mağaza verisini kaybetmeden** güncelleme göndermek için sistem 3 katmanlı çalışır:

```mermaid
flowchart LR
  Dev["Yeni Özellik / Bugfix\n+ 464 Test Kontrolü"] --> Yayin["Sürüm Paketi Yayını\n(Örn: v1.2.0 -> v1.3.0)"]
  Yayin --> PC["💻 Masaüstü Uygulaması\nArka Planda Otomatik İndirir & Günceller"]
  Yayin --> Mobil["📱 Mobil Uygulama\nUygulama İçi OTA / Mağaza Güncellemesi"]
  Yayin --> DB["🗄️ Otomatik Şema Göçü (Migration)\nEski Veriyi Koruyarak Yeni Tablo/Sütun Ekler"]
```

---

## 1. Veritabanı Güncellemesi: Veri Kaybetmeden Yeni Özellik Ekleme (`Migration`)
Yeni bir özellik eklediğimizde (örneğin yeni bir rapor veya tabloya yeni bir sütun eklendiğinde) müşterinin mevcut ürünleri, fişleri ve bakiyeleri **asla silinmez**.
- Projede halihazırda `src/server/gecis.ts` (Şema 1'den Şema 15'e kadar adım adım yükseltme motoru) mevcuttur.
- **Nasıl çalışır?**
  1. Yeni özellik Şema 16 gerektiriyorsa `gecis.ts` içine `15 -> 16` yükseltme adımı yazılır.
  2. Uygulama güncellenip açıldığı ilk saniyede önce otomatik yedek alır (`yedek.ts`).
  3. Ardından veritabanını Şema 15'ten Şema 16'ya tek bir transaction içinde yükseltir.

## 2. Bilgisayar Uygulaması (`.exe`) Otomatik Güncelleme
- **Electron `autoUpdater` Standardı:**
  - Sen yeni bir sürüm yayımladığında (`npm run release`), kurulu olan bütün `Kuyumcu.exe` uygulamaları açılışta (veya arka planda) yeni imzalı sürümü algılar.
  - Güncellemeyi sessizce indirir ve kullanıcıya *"Yeni sürüm hazır, yeniden başlatarak uygulayın"* bildirimi gösterir.

## 3. Mobil Uygulama Güncellemesi
- **İki Seviyeli Güncelleme:**
  1. **Arayüz, Ekran ve İş Kuralı Güncellemeleri (Hızlı Güncelleme):** Kamera/donanım kodu değişmediği sürece, ekran ve iş mantığı güncellemeleri anında devreye alınabilir.
  2. **Donanım / Native Kabuk Güncellemeleri:** Kamera veya işletim sistemi izinleri değiştiğinde App Store / TestFlight / APK paketi üzerinden sürüm yükseltilir.

## 4. Geriye Dönük Uyumluluk Kuralı (API Sürüm Denetimi)
- Sunucu, bağlanan masaüstü veya mobil uygulamanın sürümünü (`X-Uygulama-Surumu`) kontrol eder.
- Eğer bir cihaz çok eski ve uyumsuz bir sürümde kaldıysa, hatalı işlem yapmasını engeller ve *"Lütfen uygulamayı güncelleyin"* uyarısı verir.
