---
baslik: Otomatik Guncelleme ve Surum Mimarisi
kategori: Guncelleme
durum: Yardımcılar yazıldı — üretimde bağlı değil
guncelleme: 2026-10-18
etiketler:
  - guncelleme
  - surum
  - migration
  - bugfix
---

# Otomatik Güncelleme (Auto-Update) ve Sürüm Mimarisi

Merkez: [[00-Merkez-Harita]] | İlgili: [[03-Uygulama-Donusum-Yol-Haritasi]], [[01-Mimari-ve-Uc-Kutu-Kurali]]

> [!warning] 18 Ekim 2026 kod denetimi
> `GuncellemeYoneticisi` üretim kodunda **hiçbir yerden çağrılmıyor**; yalnız testler kullanıyor. Electron tarafında yalnız sabit bir güncelleme durumu yanıtı var (`electron/main.mjs`), `electron` paketi `package.json`'da yok. `package.json` sürümü `0.1.0`, `UYGULAMA_SURUMU` `0.2.0`. Yani aşağıdaki doğrulama/yedek yardımcıları hazır ama **otomatik güncelleme akışı çalışmıyor**. Bağlamak ayrı ve açık bir iştir (dağıtım kanalı, imzalı manifest sunucusu, paketleme kararı gerekir); sadeleştirme planında donduruldu.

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
