---
baslik: Telefona ve Bilgisayara Kurulum Rehberi
kategori: Kurulum
guncelleme: 2026-10-20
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

### A. Hazır Kurulum Paketi (`.exe`) ile Kurulum
- Proje klasöründeki **`teslimler/masaustu/`** altında iki hazır Windows uygulaması bulunur:
  1. **`Kuyumcu-Yonetim-Setup-0.2.0.exe`**: Bilgisayara kurulum yapar, Masaüstü ve Başlat Menüsü kısayolu oluşturur.
  2. **`Kuyumcu-Yonetim-Portable-0.2.0.exe`**: Kurulum gerektirmeden çift tıklamayla doğrudan çalışır.
- Ayrıca hızlı yerel başlatıcı olarak kökteki **`Kuyumcu-Masaustu.cmd`** de kullanılabilir.
- Uygulama kendi bağımsız penceresinde (`Kuyumcu Yönetim`) açılır, yerel SQLite veritabanını ve otomatik yedeklemeyi (`Belgeler/Kuyumcu Yedekleri`) yönetir.

### B. Yeniden `.exe` Paketi Üretmek İstersen
- `uygulama/` klasöründe `npm run masaustu:paket` komutunu çalıştırman yeterlidir.
---

## 2. Telefona Kurulum (Adım Adım ve Basitçe)

Telefonlarda iki farklı işletim sistemi olduğu için kurulum yöntemi şöyledir:

### Seçenek A: Android Telefonlara Kurulum (En Kolay — `.apk` Dosyası)
Android telefonlar dışarıdan doğrudan uygulama paketi (`.apk`) kurulmasına izin verir:
1. Hazır paket **`teslimler/mobil/Kuyumcu-Yonetim-0.2.0.apk`** dosyasındadır (yeniden üretmek için `uygulama/` içinde `npm run mobil:apk` çalıştırılır).
2. Bu `Kuyumcu-Yonetim-0.2.0.apk` dosyasını WhatsApp, Telegram, Google Drive veya USB kablo ile Android telefona gönderirsin.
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

- Telefon uygulaması (`.apk`) açıldığında varsayılan olarak canlı bulut sunucusuna (`https://kuyumcu-j7t6.onrender.com`) bağlanır ve oturum anahtarını (`X-Kuyumcu-Oturum`) güvenli şekilde saklar.
- Farklı bir sunucu adresi veya uygulama kapı anahtarı kullanmak istersen:
  1. Giriş ekranındaki **"Sunucu bağlantı ayarları"** düğmesine (veya giriş yaptıktan sonra **Ayarlar → Gelişmiş**) dokunursun.
  2. **Sunucu Adresi** (`https://...`), **Uygulama Anahtarı** ve **Lisans Anahtarını (`KYM1...`)** kaydedersin.
  3. **Mobil Çalışma Modu** olarak tüm 17 ekran için **"Tam Mağaza Uygulaması"**, yalnız el terminali olarak kullanmak için **"Sadece Barkod / QR Okuyucu"** seçebilirsin.
