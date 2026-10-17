---
baslik: 17 Ekran ve Moduller Haritasi
kategori: Ekranlar
guncelleme: 2026-10-17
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
| **Ürün Listesi** | `#/urunler` | `sayfalar/Urunler.tsx` | Stoktaki ürünleri filtreleme, düzenleme, ölçü düzeltme fişi ve Excel/CSV toplu aktarım (`UrunAktarimPaneli.tsx`). |
| **Barkod & Etiket** | `#/etiketler` | `Etiket.tsx`, `EtiketKuyrugu.tsx` | Code 128 veya QR Kod etiket tasarımı, mm ölçülü önizleme ve baskı kuyruğu. |
| **Kurlar** | `#/kurlar` | `sayfalar/Kurlar.tsx` | Canlı altın/döviz alış-satış tablosu, anlık değişim renkleri, geçmiş grafikleri ve elle kur müdahalesi. |
| **Stok Sayımı** | `#/sayim` | `sayfalar/Sayim.tsx` | Barkod/kamera ile stok sayımı, eksik/fazla karşılaştırması ve sayım onayı. |

---

## 2. Muhasebe Çalışma Alanı (Finans, Cari & Rapor)

| Ekran | Rota | Ana Dosya | Görevi |
| :--- | :--- | :--- | :--- |
| **Muhasebe Özeti** | `#/muhasebe` | `sayfalar/Muhasebe.tsx` | Tüm muhasebe modüllerine hızlı erişim merkezi. |
| **Cariler** | `#/cariler` | `sayfalar/Cariler.tsx` | Müşteri/toptancı TL, döviz ve HAS altın bakiyeleri, tahsilat/ödeme, borç mahsubu ve tarih filtreli Excel/CSV ekstre (`CariEkstrePaneli.tsx`). |
| **Kasa** | `#/kasa` | `sayfalar/Kasa.tsx` | Günlük kasa/banka özeti, hareketler, fiziksel kasa sayımı ve bakiye mutabakatı. |
| **Hesaplar** | `#/hesaplar` | `ParaHesapPaneli.tsx` | Nakit kasalar, banka hesapları ve hesaplar arası transfer (virman). |
| **POS / Kart** | `#/pos` | `PosPaneli.tsx` | POS terminalleri, taksit/komisyon oranları, bekleyen kart alacakları ve hesaba geçiş. |
| **Giderler** | `#/giderler` | `GiderPaneli.tsx` | Dükkân işletme giderleri ve aylık sabit gider planları (`SabitGiderPaneli.tsx`). |
| **Mal Alışı** | `#/malalisi` | `sayfalar/MalAlisi.tsx` | Toptancıdan tekil veya parti ürün alışı, has/nakit maliyet ve tedarikçi borçlandırma. |
| **Raporlar** | `#/raporlar` | `sayfalar/Raporlar.tsx` | Toplam has altın varlığı, altın pozisyonu, FIFO maliyet (`MaliyetRaporu.tsx`) ve kâr raporu (`KarRaporu.tsx`). |
| **Gün Sonu / Kapanış** | `#/kapanis` | `KapanisPaneli.tsx` | Tarihli defter, gün sonu kapanış mühürleme ve kontrollü yeniden açma. |
| **Fişler** | `#/fisler` | `sayfalar/Fisler.tsx` | Tüm işlem geçmişi, fiş yazdırma, iade (`IadeFormu.tsx`), değişim (`DegisimFormu.tsx`), ters fiş ve belge ekleri. |
| **Ayarlar** | `#/ayarlar` | `sayfalar/Ayarlar.tsx` | Mağaza bilgileri, kullanıcı/rol yönetimi, yerel yedekler ve bulut/senkronizasyon ayarları. |
