---
baslik: 17 Ekran ve Moduller Haritasi
kategori: Ekranlar
guncelleme: 2026-10-23
etiketler:
  - ekranlar
  - magaza
  - muhasebe
---

# 17 Ekran ve Modüller Haritası

Merkez: [[00-Merkez-Harita]] | İlgili: [[01-Mimari-ve-Uc-Kutu-Kurali]]

Uygulamadaki tüm ekranlar `uygulama/src/web/sayfalar/` altındadır ve iki ana çalışma alanına ayrılır: **Mağaza** ve **Muhasebe**.

---

## 1. Mağaza Çalışma Alanı (Günlük Tezgâh & Operasyon)

| Ekran | Rota | Ana Dosya | Görevi |
| :--- | :--- | :--- | :--- |
| **Tezgâh (Satış)** | `#/tezgah` | `sayfalar/Tezgah.tsx` | Barkod/QR kamera ile hızlı ürün okutma, tek tablo sepet, ayrı pencerede parçalı ödeme, hızlı müşteri borcu ve fiş yazdırma. |
| **Ürün Ekle** | `#/urunekle` | `sayfalar/Urunler.tsx` | Tekil veya parti ürün tanımlama, ayar/milyem/gram, işçilik ve otomatik barkod üretimi. |
| **Ürün Listesi** | `#/urunler` | `sayfalar/Urunler.tsx` | Stoktaki ürünleri filtreleme, düzenleme, ölçü düzeltme fişi, Excel/CSV aktarım ve ürün seçildiğinde alttan pop-up barkod yazdırma çubuğu (`.barkod-alt-popup`). |
| **Barkod & Etiket** | `#/etiketler` | `Etiket.tsx`, `EtiketKuyrugu.tsx` | Ortalanmış ürün seçim tablosu ve ürün seçildiğinde alttan pop-up çıkan baskı kuyruğu / Code 128 & QR önizleme / yazdırma tepsisi (`.etiket-hazirlik.barkod-alt-popup`). |
| **Kurlar** | `#/kurlar` | `sayfalar/Kurlar.tsx` | Sayfa içinde yatay/dikey ortalanmış ve sütunları dengelenmiş canlı altın/döviz alış-satış tablosu, anlık değişim renkleri, geçmiş grafikleri ve elle kur müdahalesi. |
| **Stok Sayımı** | `#/sayim` | `sayfalar/Sayim.tsx` | Barkod/kamera ile stok sayımı, eksik/fazla karşılaştırması ve sayım onayı. |

---

## 2. Muhasebe Çalışma Alanı (Günlük Akış → Banka/POS → Gider/Rapor → Kapanış Sırasıyla)

| Sıra | Ekran | Rota | Ana Dosya | Görevi |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Genel Görünüm** | `#/muhasebe` | `sayfalar/Muhasebe.tsx` | 3B görselli 4 `Olcu` kartı (`ozet-alacak`, `ozet-borc`, `ozet-nakit`, `ozet-satis`), `Son hareketler` ve gerçek veriden türetilen `Bekleyen işler` paneli (`durum-tamam`). |
| **2** | **Kasa ve Gün Sonu** | `#/kasa` | `sayfalar/Kasa.tsx` | Günlük kasa/banka/net satış `OlcuSeridi` özeti, fiziksel ana kasa sayımı, `KS`/`BN` rozetli hesap hareketleri tablosu ve pencerede `+ Kasa hareketi`. |
| **3** | **Cariler (Defter)** | `#/cariler` | `sayfalar/Cariler.tsx` | Müşteri/toptancı TL, döviz ve HAS altın bakiyeleri, tahsilat/ödeme, borç tahsisi ve ekstre (`CariEkstrePaneli.tsx`). |
| **4** | **Fişler, İade ve Değişim** | `#/fisler` | `sayfalar/Fisler.tsx` | Tür filtre hapları ve tarih/numara şeridi, tek katmanlı işlem tablosu (`table.fis-tablosu`), satır içi detay çekmecesi, iade/değişim ve iptal. |
| **5** | **Mal Alışı** | `#/malalisi` | `sayfalar/MalAlisi.tsx` | Toptancıdan tekil veya parti ürün alışı, has/nakit maliyet ve tedarikçi borçlandırma. |
| **6** | **Kasa ve Banka Hesapları** | `#/hesaplar` | `ParaHesapPaneli.tsx` | Pastel varlık kartlarıyla nakit kasalar, banka hesapları ve pencerede hesaplar arası transfer (`Transfer`) / `Hesap ekle`. |
| **7** | **Kart Tahsilatları (POS)** | `#/pos` | `PosPaneli.tsx` | 3B görselli `OlcuSeridi` POS özeti, taksit/komisyon tablosu, banka yatışı ve pencerede `Terminal ekle`. |
| **8** | **İşletme Gelir / Giderleri** | `#/giderler` | `GiderPaneli.tsx` | Seçili ayın `Gelir / Gider / Net` `OlcuSeridi` özeti, `Kayıtlar · Aylık sabit giderler · Kategoriler` sekmeleri, kayıt tablosu + kategori dağılımı ve pencerede `Yeni kayıt` (`SabitGiderPaneli.tsx`, `gelirgider.css`). |
| **9** | **Raporlar** | `#/raporlar` | `sayfalar/Raporlar.tsx` | 4 `Olcu` kartı (`ozet-has`, `kategori-genel`, `ozet-banka`), satır içi oran çubuklu `Has varlığı ve pozisyon dökümü` tablosu, konsantrik SVG halkalı `Stok dağılımı`, birim bazlı `Kasa, banka ve cari bakiye`, `KarRaporu.tsx` ve `MaliyetRaporu.tsx` (`raporlar.css`). |
| **10** | **Stok Sayımı** | `#/sayim` | `sayfalar/Sayim.tsx` | `<Sayfa dar>` ortalanmış sayım başlatma ve geçmiş sayımlar; açık sayımda barkod/kamera okutma ve stok defteri karşılaştırması. |
| **11** | **Dönem Kapanışı** | `#/kapanis` | `KapanisPaneli.tsx` | Tek tarih aralığı kontrolüyle (`Başlangıç` – `Kapanış tarihi`) sayım/ekstre mutabakatı ve tarihli defteri mühürleme. |
| **—** | **Ayarlar** | `#/ayarlar` | `sayfalar/Ayarlar.tsx` | Mağaza bilgileri, görünüm teması, tek başlıklı milyem/grup tabloları, kullanıcı/rol yönetimi, yedekler ve yalnız değişiklik varken alttan çıkan kaydetme çubuğu (`.ayar-alt-popup`). |
