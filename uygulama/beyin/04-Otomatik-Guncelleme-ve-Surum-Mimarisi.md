---
baslik: Otomatik Guncelleme ve Surum Mimarisi
kategori: Guncelleme
durum: Üretimde bağlı — electron-updater + GitHub Releases + GuncellemeCubugu
guncelleme: 2026-10-20
etiketler:
  - guncelleme
  - surum
  - migration
  - bugfix
---

# Otomatik Güncelleme (Auto-Update) ve Sürüm Mimarisi

Merkez: [[00-Merkez-Harita]] | İlgili: [[03-Uygulama-Donusum-Yol-Haritasi]], [[01-Mimari-ve-Uc-Kutu-Kurali]]

> [!success] 20 Ekim 2026 — Otomatik Güncelleme Bağlandı (`electron-updater` + `GuncellemeCubugu`)
> Kullanıcının talebiyle WhatsApp/Chrome tarzı tek tıkla otomatik güncelleme akışı uçtan uca bağlandı:
> 1. `electron/main.mjs` açılışta GitHub Releases (`r-alei/kuyumcu`) üzerinden yeni sürümü kontrol eder (`autoUpdater.checkForUpdates()`).
> 2. Yeni sürüm bulunduğunda üstte **`GuncellemeCubugu.tsx`** ("Yeni güncelleme var, indirilsin mi?") görünür.
> 3. Kullanıcı **"Evet, İndir"** dediğinde önce `guncellemeYoneticisi.guncellemeOncesiYedekAl(...)` ile canlı SQLite veritabanının tam yedeği alınır, ardından yeni sürüm indirilir.
> 4. İndirme bitince **"Şimdi Yeniden Başlat ve Kur"** tuşuyla mağaza motoru güvenli kapatılır ve `autoUpdater.quitAndInstall(false, true)` ile yeni sürüm kurulup otomatik yeniden başlatılır.

Uygulamaya yeni özellikler (feature) ve hata düzeltmeleri (bugfix) eklendiğinde müşterilerdeki uygulamaların **hiçbir veriyi bozmadan** güncellenmesi için `src/desktop/guncellemeYoneticisi.ts` ve `src/shared/uygulamaKapisi.ts` devreye alınmıştır.

```mermaid
flowchart LR
  Dev["Yeni Özellik / Bugfix\n+ 491 Test Kontrolü"] --> Manifest["İmzalı Sürüm Manifesti\n(HTTPS + 64-hex SHA-256)"]
  Manifest --> Dogrula["1. SHA-256 Paket Doğrulama\n(paketButunlugunuDogrula)"]
  Dogrula --> Yedek["2. Otomatik SQLite Yedeği\n(guncellemeOncesiGuvenliHazirlik)"]
  Yedek --> Gecis["3. Şema Göçü (semaGecisi)\nVeri Kaybetmeden Yükseltme"]
```

---

## 1. İndirilen Güncellemenin Doğrulanması ve Otomatik Yedek (`GuncellemeYoneticisi`)
- **Dosya:** `uygulama/src/desktop/guncellemeYoneticisi.ts`
- `manifestDogrula(ham)`: Güncelleme sunucusundan gelen manifestin geçerli bir semver (`0.2.0`), güvenli `https://` paket adresi ve 64 haneli `sha256` özeti içerdiğini doğrular. Güvensiz `http://` adreslerini reddeder.
- `paketButunlugunuDogrula(paket, beklenenSha256)`: İndirilen güncelleme dosyasının yolda bozulmadığını veya değiştirilmediğini sabit zamanlı `SHA-256` karşılaştırmasıyla doğrular.
- `guncellemeOncesiGuvenliHazirlik(magaza, yedekler, manifest, paket)`:
  1. Önce güncelleme paketinin `SHA-256` bütünlüğünü doğrular.
  2. Ardından güncelleme uygulanmadan hemen önce `yedekler.olustur()` ile mağaza veritabanının (`kuyumcu.db`) tam yedeğini alır.

## 2. Veritabanı Şema Göçü (`src/server/gecis.ts`)
- Yeni bir sürüm yeni tablo veya sütun gerektirdiğinde `GUNCEL_SEMA_SURUMU` artırılır.
- Uygulama yeni sürümle açıldığında `semaGecisi` mevcut fişleri, ürünleri ve bakiyeleri koruyarak tek bir SQLite transaction'ı içinde şemayı yükseltir.

## 3. Sunucu Sürüm Uyumluluk Kapısı (`426 Upgrade Required`)
- **Dosya:** `uygulama/src/shared/uygulamaKapisi.ts` & `uygulama/src/server/app.ts`
- Güncel uygulama sürümü `UYGULAMA_SURUMU = '0.2.0'`, en düşük uyumlu sürüm `MIN_UYUMLU_SURUM = '0.1.0'` olarak tanımlıdır.
- `X-Kuyumcu-Istemci-Surumu` başlığı `MIN_UYUMLU_SURUM` altında kalan eski istemciler `426 Upgrade Required` yanıtı alarak uyumsuz işlem yapmaktan korunur.

## 4. Yeni Sürüm Yayınlama Adımları (Hem Bilgisayar `.exe` Hem Telefon `.apk`)
1. `uygulama/package.json`, `uygulama/android/app/build.gradle` ve `uygulama/src/shared/uygulamaKapisi.ts` içindeki sürümü artır (ör. `0.2.3`).
2. Değişikliği `git push origin master` ile canlı sunucuya gönder.
3. **Telefondaki Kullanıcılar (Tamamen Uygulama İçi — GitHub/Tarayıcı Açılmaz):**
   - Telefondaki uygulama açıldığında `/api/uygulama/bilgi` üzerinden yeni sürümü algılar ve üstte **"Yeni güncelleme var, indirilsin mi? → Evet, Güncelle"** çubuğunu gösterir.
   - Kullanıcı **"Evet, Güncelle"** tuşuna bastığında native `MobilGuncellemePlugin.java` devreye girer; `/api/uygulama/arayuz-paketi` üzerinden yeni dosyaları `SHA-256` doğrulamasıyla uygulama içine (`%5 -> %100`) indirir ve `bridge.setServerBasePath(...)` ile uygulamayı saniyeler içinde yeni sürümle yeniler. Hiçbir tarayıcı veya GitHub sayfası açılmaz.
4. **Bilgisayardaki Kullanıcılar (`.exe`):**
   - `npm run masaustu:paket` ile oluşan `.exe` ve `latest.yml` GitHub Releases'a konulduğunda masaüstü uygulaması yedek alarak günceller.
