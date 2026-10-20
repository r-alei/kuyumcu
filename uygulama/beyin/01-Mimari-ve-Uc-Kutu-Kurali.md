---
baslik: Mimari ve 3 Kutu Kurali
kategori: Mimari
guncelleme: 2026-10-20
etiketler:
  - mimari
  - etki-analizi
  - test
---

# Mimari ve 3 Kutu Kuralı (Neyi Değiştirirsen Ne Etkilenir?)

Merkez: [[00-Merkez-Harita]] | İlgili: [[02-Guvenlik-ve-Veri-Koruma-Standartlari]], [[05-Ekranlar-ve-Moduller-Haritasi]]

Projede *"bir şeye dokunursam neresi bozulur?"* endişesini ortadan kaldırmak için sistem **birbirinden yalıtılmış kutular** halinde çalışır:

```mermaid
flowchart LR
  subgraph Istemci["İSTEMCİ KABUKLARI"]
    K1["1. VİTRİN (src/web)\n17 Ekran + Kamera + Lisans Paneli"]
    Desk["MASAÜSTÜ KABUĞU (src/desktop & electron)\n127.0.0.1 Loopback + CSP + Auto-Update"]
  end

  K1 -->|İmzalı API İsteği| K3["3. KASA & VERİTABANI (src/server)\nUygulama Kilidi, Lisans, 39 Demir Kilit"]
  Desk --> K3
  K3 -->|Hesaplatır| K2["2. MATEMATİK MOTORU (src/shared)\nAltın Has, Milyem, Kur, Lisans, Sürüm"]
  K1 -.->|Önizleme Hesabı| K2
```

---

## Kutu 1: Vitrin (`uygulama/src/web/`)
- **Ne yapar?** Kullanıcının gördüğü 17 ekranı, butonları, tabloları, renkleri, kamera okuyucu penceresini ve `UygulamaVeLisansPaneli.tsx` yönetim ekranını çizer ([[05-Ekranlar-ve-Moduller-Haritasi]]).
- **Burada bir şey değiştirirsen ne olur?**
  - Sadece görüntü ve kullanım akışı değişir.
  - **Veritabanındaki kayıtlar, geçmiş fişler veya kasa bakiyeleri ASLA bozulmaz.**

## Kutu 2: Matematik ve Sözleşme Motoru (`uygulama/src/shared/`)
- **Ne yapar?** Ondalık altın gramı (`Decimal.js`), milyemden has altın hesabı, kur çevrimi, FIFO maliyet, cari bakiye kuralları ile birlikte sürüm uyumluluğu (`uygulamaKapisi.ts`), lisans şema kuralları (`lisans.ts`) ve istemci bağlantı doğrulamasını (`istemciBaglanti.ts`) barındırır.

## Kutu 3: Kasa, Lisans ve Veritabanı (`uygulama/src/server/`)
- **Ne yapar?**
  - `app.ts`: Sürüm uyumluluğunu (`426`), uygulama anahtarı kilidini (`403`), kapalı API modunu (`sadeceApi`) ve kullanıcı yetkisini (`kimlik.ts`) denetler.
  - `lisans.ts`: Mağaza abonelik anahtarını (`KYM1...`) doğrular; abonelik süresi bittiyse verileri okutmaya devam eder ama yeni yazma işlemlerini durdurur.
  - `magaza.ts` & `sema.ts`: İşlemleri **Ya Hep Ya Hiç (Transaction)** kuralıyla ve **39 Değişmezlik Kilidi** ile kaydeder.

## Kutu 4: Masaüstü ve Otomatik Güncelleme (`uygulama/src/desktop/` & `electron/`)
- **Ne yapar?**
  - `masaustuMotoru.ts`: Bilgisayarda dış ağa kapalı (`127.0.0.1:0`), rastgele 32 bayt uygulama anahtarlı yerel sunucuyu ve sıkı CSP kilitlerini başlatır.
  - `guncellemeYoneticisi.ts` & `MobilGuncellemePlugin.java`: Masaüstünde (`electron-updater`) güncelleme öncesi otomatik SQLite yedeği alır; mobilde (`/api/uygulama/arayuz-paketi`) her dosyanın `SHA-256` özetini doğrulayarak dış tarayıcı açmadan uygulama içinde günceller ([[04-Otomatik-Guncelleme-ve-Surum-Mimarisi]]).

---

## Değişiklik Yaptığımızda Bizi Koruyan Emniyet Kemeri: `npm test`

Projede **78 test dosyasında 532 otomatik kontrol senaryosu** vardır.
Herhangi bir özellik veya bugfix eklendiğinde `npm test` komutu 532 senaryonun tamamını çalıştırarak hiçbir özelliğin bozulmadığını kanıtlar.
