---
baslik: Telefona ve Bilgisayara Kurulum Rehberi
kategori: Kurulum
guncelleme: 2026-10-17
etiketler:
  - kurulum
  - mobil
  - masauestu
  - iphone
  - android
---

# Uygulamayı Bilgisayara ve Telefona Nasıl Kurarım? (Basit Rehber)

Merkez: [[00-Merkez-Harita]] | İlgili: [[03-Uygulama-Donusum-Yol-Haritasi]]

Uygulamayı kendi cihazlarına veya abone olan bir kuyumcunun cihazlarına kurmak için izlenecek en basit adımlar:

---

## 1. Bilgisayara (Windows) Kurulum ve Çalıştırma

### A. Kendi Bilgisayarında Çalıştırma
- Proje klasörünün en üstünde bulunan **`Kuyumcu-Masaustu.cmd`** dosyasına çift tıklaman yeterlidir.
- Uygulama tarayıcı sekmesi açmadan, kendi bağımsız uygulama penceresinde (`Kuyumcu Yönetim`) açılır ve yerel veritabanına (`uygulama/veri/kuyumcu.db`) bağlanır.

### B. Müşterinin Bilgisayarına Kurulum
1. Müşterinin bilgisayarına uygulama paketini kurup açarsın.
2. **Ayarlar → Uygulama, Bağlantı ve Lisans Yönetimi** ekranına girersin.
3. Kendi yönetim ekranından o müşteri için ürettiğin **Lisans Anahtarını (`KYM1...`)** yapıştırıp **"Lisansı Etkinleştir"** tuşuna basarsın.

---

## 2. Telefona Kurulum (Adım Adım ve Basitçe)

Telefonlarda iki farklı işletim sistemi olduğu için kurulum yöntemi şöyledir:

### Seçenek A: Android Telefonlara Kurulum (En Kolay — `.apk` Dosyası)
Android telefonlar dışarıdan doğrudan uygulama paketi (`.apk`) kurulmasına izin verir:
1. Projede `npm run mobil:sync` komutuyla mobil paket (`uygulama/mobil/android`) hazırlanır ve `.apk` dosyası üretilir.
2. Bu `KuyumcuYonetim.apk` dosyasını WhatsApp, kablo veya link ile telefona gönderirsin.
3. Telefondan dosyaya dokunup **"Yükle"** dersin; ana ekrana **Kuyumcu Yönetim** uygulaması iner.

### Seçenek B: iPhone (iOS) Telefonlara Kurulum
Apple güvenlik kuralları gereği iPhone'lara dışarıdan `.apk` gibi dosya gönderilip kurulamaz. iPhone için **2 yol** vardır:

1. **Resmî Uygulama Yolu (TestFlight / App Store — Kalıcı ve Ticari Yol):**
   - Yıllık **Apple Developer** hesabı açılır.
   - Projede hazır olan `uygulama/mobil/ios` klasörü bulut derleyici (GitHub Actions macOS) ile derlenip Apple **TestFlight** veya **App Store**'a yüklenir.
   - Sen ve müşterilerin iPhone'da **TestFlight / App Store** üzerinden tek tuşla gerçek iPhone uygulamasını indirirsiniz.

2. **Apple Hesabı Alana Kadar Anında Kullanım Yolu (Ana Ekrana Uygulama Olarak Ekleme — PWA):**
   - Apple Developer hesabı açana kadar iPhone'da Safari'den mağaza adresini açıp alt ortadaki **Paylaş (Yukarı Ok) → "Ana Ekrana Ekle"** tuşuna basarsın.
   - Uygulama iPhone ana ekranına kendi simgesiyle yerleşir; tıkladığında adres çubuğu olmadan tam ekran uygulama gibi açılır ve kamerayla QR/Barkod okutur.

---

## 3. Telefon Uygulamasını Mağazaya Bağlama (İlk Açılış)

Uygulamayı telefonda ilk kez açtığında:
1. **Ayarlar → Uygulama Bağlantı Ayarları** bölümüne girersin.
2. **Sunucu Adresi** (`https://...`), **Uygulama Anahtarı** ve **Lisans Anahtarını (`KYM1...`)** bir kez kaydedersin.
3. **Mobil Çalışma Modu** olarak:
   - Tüm 17 ekranı (Satış, Ürünler, Kurlar, Muhasebe, Cariler) kullanmak için **"Tam Mağaza Yönetimi"** seçersin,
   - Telefonu sadece bilgisayara bağlı kablosuz barkod okuyucu olarak kullanmak istersen **"Sadece Barkod Okuyucu"** seçersin.
