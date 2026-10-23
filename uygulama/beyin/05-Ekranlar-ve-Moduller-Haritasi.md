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
| **Barkod & Etiket** | `#/etiketler` | `Etiket.tsx`, `EtiketKuyrugu.tsx` | Code 128 veya QR Kod etiket tasarımı, mm ölçülü önizleme, baskı kuyruğu ve alttan pop-up hızlı yazdırma barı. |
| **Kurlar** | `#/kurlar` | `sayfalar/Kurlar.tsx` | Canlı altın/döviz alış-satış tablosu, anlık değişim renkleri, geçmiş grafikleri ve elle kur müdahalesi. |
| **Stok Sayımı** | `#/sayim` | `sayfalar/Sayim.tsx` | Barkod/kamera ile stok sayımı, eksik/fazla karşılaştırması ve sayım onayı. |

---

## 2. Muhasebe Çalışma Alanı (Günlük Akış → Banka/POS → Gider/Rapor → Kapanış Sırasıyla)

| Sıra | Ekran | Rota | Ana Dosya | Görevi |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Genel Görünüm** | `#/muhasebe` | `sayfalar/Muhasebe.tsx` | 4 pastel özet kartı, 3 hızlı işlem kartı, kutusuz son hareketler ve muhasebe modül dizini. |
| **2** | **Kasa ve Gün Sonu** | `#/kasa` | `sayfalar/Kasa.tsx` | Günlük kasa/banka özeti, fiziksel ana kasa sayımı ve `KS`/`BN` rozetli hesap hareketleri tablosu. |
| **3** | **Cariler (Defter)** | `#/cariler` | `sayfalar/Cariler.tsx` | Müşteri/toptancı TL, döviz ve HAS altın bakiyeleri, tahsilat/ödeme, borç tahsisi ve ekstre (`CariEkstrePaneli.tsx`). |
| **4** | **Fişler, İade ve Değişim** | `#/fisler` | `sayfalar/Fisler.tsx` | Tür filtre hapları, 3 sütunlu `bitepoint` Fiş Kartları Izgarası (`.fis-siparis-karti`), işlem tablosu, iade/değişim ve iptal. |
| **5** | **Mal Alışı** | `#/malalisi` | `sayfalar/MalAlisi.tsx` | Toptancıdan tekil veya parti ürün alışı, has/nakit maliyet ve tedarikçi borçlandırma. |
| **6** | **Kasa ve Banka Hesapları** | `#/hesaplar` | `ParaHesapPaneli.tsx` | Pastel varlık kartlarıyla nakit kasalar, banka hesapları ve hesaplar arası transfer (virman). |
| **7** | **Kart Tahsilatları (POS)** | `#/pos` | `PosPaneli.tsx` | Banka hesaplarının hemen altında; POS terminalleri, taksit/komisyon oranları, bekleyen alacaklar ve banka yatışı. |
| **8** | **İşletme Gelir / Giderleri** | `#/giderler` | `GiderPaneli.tsx` | Dükkân işletme giderleri, gelirler ve aylık sabit gider planları (`SabitGiderPaneli.tsx`). |
| **9** | **Raporlar** | `#/raporlar` | `sayfalar/Raporlar.tsx` | `DealDeck` (`referans/rapor.jpg`) Bento analitik paneli: 2×2 KPI kartları, dikey sütun grafikli has dökümü, konsantrik SVG halka stok dağılımı, balon kümesi + çubuklu kasa/cari dağılımı, `KarRaporu.tsx` ve `MaliyetRaporu.tsx`. |
| **10** | **Stok Sayımı** | `#/sayim` | `sayfalar/Sayim.tsx` | Dönem kapanışı öncesi barkod/kamera ile fiziksel stok sayımı ve stok defteri karşılaştırması. |
| **11** | **Dönem Kapanışı** | `#/kapanis` | `KapanisPaneli.tsx` | Tüm kontroller tamamlandıktan sonra tarihli defteri mühürleyen en son adım. |
| **—** | **Ayarlar** | `#/ayarlar` | `sayfalar/Ayarlar.tsx` | Mağaza bilgileri, görünüm teması, milyem/gruplar, kullanıcı/rol yönetimi, yedekler, bulut senkronizasyonu ve alttan pop-up kaydetme çubuğu (`.ayar-alt-popup`). |
