---
baslik: Uygulama Donusum Yol Haritasi
kategori: Yol-Haritasi
guncelleme: 2026-10-17
etiketler:
  - yol-haritasi
  - masauestu
  - mobil
  - abonelik
---

# Masaüstü + Mobil Uygulama ve Abonelik Yol Haritası

Merkez: [[00-Merkez-Harita]] | İlgili: [[02-Guvenlik-ve-Veri-Koruma-Standartlari]], [[04-Otomatik-Guncelleme-ve-Surum-Mimarisi]]

Mevcut çalışan 17 ekranı ([[05-Ekranlar-ve-Moduller-Haritasi]]) ve veritabanı kurallarını bozmadan sistemi **kurulabilir bilgisayar + mobil uygulamaya ve abonelik modeline** taşıyan 4 aşamalı plan:

```mermaid
flowchart TB
  A1["Aşama 1: Kapalı API & Uygulama Kilidi\n(Tarayıcıdan Site Girişini Kapatma)"] --> A2["Aşama 2: Bilgisayar Uygulaması (Kuyumcu.exe)\n(Electron Masaüstü + Çevrimdışı Çalışma)"]
  A2 --> A3["Aşama 3: Tam Mobil Uygulama (iOS / Android)\n(Capacitor 17 Ekran + Kamera Barkod/QR)"]
  A3 --> A4["Aşama 4: Lisans & Abonelik Sistemi\n(Mağaza Başına İzole Veri + Abonelik Süresi)"]
```

---

## Aşama 1: Sunucuyu "Web Sitesi" Olmaktan Çıkarma (`Headless API`)
- **Hedef:** Sunucu adresine Chrome/Safari ile giren hiç kimsenin ekran görmemesi.
- **Yapılacaklar:**
  - `KUYUMCU_SADECE_API=1` modunda statik web sayfası sunumunu kapatmak.
  - `/api/*` uçlarına **Uygulama İstemci Anahtarı / Cihaz İmzası** zorunluluğu getirmek.
- **Etkilenen Dosyalar:** `src/server/app.ts`, `src/server/agGuvenligi.ts`, `src/web/api.ts`.

## Aşama 2: Bilgisayar Uygulaması (`Kuyumcu.exe` — Masaüstü)
- **Hedef:** Tarayıcı sekmesi yerine doğrudan Windows'a kurulan bağımsız masaüstü programı.
- **Yapılacaklar:**
  - Electron masaüstü katmanı ile yerel sunucu + SQLite motorunu tek `.exe` içinde başlatmak.
  - İnternet kesilse bile dükkânda %100 çevrimdışı çalışmayı sürdürmek; internet varken arka planda güvenli veri sunucusuyla senkronize olmak.
  - [[04-Otomatik-Guncelleme-ve-Surum-Mimarisi|Otomatik güncelleme (Auto-Updater)]] modülünü bağlamak.

## Aşama 3: Tam Kapsamlı Mobil Uygulama (`iOS & Android`)
- **Hedef:** Evden, dışarıdan veya dükkân içinden tarayıcı açmadan doğrudan telefon uygulamasıyla tüm mağazayı yönetmek ve kamerayla QR/Barkod okutmak.
- **Yapılacaklar:**
  - `uygulama/mobil/` altındaki Capacitor projesini sadece okuyucu değil, **tüm 17 ekranı** çalıştıracak şekilde bağlamak.
  - İlk açılışta **Mağaza Bağlantı / Lisans Anahtarı** eşleştirme ekranı eklemek.

## Aşama 4: Çoklu Mağaza ve Abonelik / Lisans Sistemi
- **Hedef:** Başka kuyumculara kurulum yapıp aylık/yıllık abonelik satabilmek.
- **Yapılacaklar:**
  - Her kuyumcu müşterisi için ayrı `magaza_id`, `lisans_anahtari` ve abonelik bitiş tarihi tanımlamak.
  - Her mağazanın verisini kendi izole veritabanı şemasında saklamak (Mağaza A ile Mağaza B'nin verisi asla aynı tabloda karışmaz).
