# AltınBarkod görüntüleri ile uygulamamızın karşılaştırması

5 Ekim 2026. Dayanak: kullanıcının paylaştığı altı görüntü ve `uygulama/src` kaynak kodu. Son iki görüntü aynı ekranı gösteriyor. Masaüstü görüntülerinde 2021, mobil fiyat panosunda 2019 tarihi var. Bu belge güncel AltınBarkod sürümünün eksiksiz incelemesi veya kapalı yazılımın iç hesap algoritmalarının doğrulaması değildir.

## İşlev farkları

| Konu | Paylaşılan AltınBarkod görüntülerinde | Bizim uygulamada | Fark / ihtiyaç |
| --- | --- | --- | --- |
| Fatura ve muhasebe | Giriş/çıkış faturaları, fatura hareketi, resmî stok, e-fatura portalı; matrah, KDV, ticari fatura alanları | İşlem fişleri, iptal için ters fiş | Fiş ile fatura farklı işlerdir; fatura ve e-fatura işlevi yok |
| Satış hesabı | Stok ve işçilik ayrı satırlar; miktar, işçilik toplamı, banka komisyonu, taksit seçimi | Milyem veya TL işçilik, hurda mahsubu, nakit/kart/havale, kalan TL/has | Taksit/komisyon ve ayrıntılı fatura satırları yok |
| Stok raporu | Altın, hurda, sarrafiye ve kasa listeleri tek raporda; miktar, has, toplam işçilik, maliyet sütunları | Tekil/ziynet/hurda miktarı ve has karşılığı, cari/kasa/banka dökümü | Maliyet ve stok işçiliği dökümü yok; bizim has raporu tarihsel kâr tablosu değildir |
| İşlem listesi | Altın, ziynet, hurda, adetli, saat, pırlanta, veresiye, POS, nakit ve grafik sekmeleri; çok sütunlu filtre | Fişler, tarih filtresi, hareket detayı ve ters fiş | Kategori/ayar/ürün/işlem yapan filtreleri ve maliyet/kâr sütunları yok |
| Ürün çeşitleri | Saat, pırlanta, adetli ürünler ve farklı sarrafiye türleri için sekmeler görünüyor | Altın tekil ürün, belirli ziynet türleri, hurda/has partileri | Her ürün sınıfına özgü alanlar ve geniş sarrafiye çeşitleri yok |
| Döviz | Kasa raporunda CAD, CHF, EUR, GBP, SAR, TL, USD görünüyor | TL, USD, EUR ayrı bakiyeler | Diğer döviz birimleri tanımlı değil |
| Cari defter | Defter ve kartlar menüsü, işlem tablosunda cari adı | Müşteri/toptancı kartı, ekstre, TL/döviz/has/ziynet bakiyesi ve Al/Ver | Ortak bir temel var; AltınBarkod'un defter kurallarının birebir aynı olduğu kanıtlanmadı |
| Sipariş/tamir | Ana bildirim penceresinde ayrı sipariş ve tamir sayaçları | Yok | Kabul, kapora, teslim tarihi, aşama ve hatırlatma akışları gerekli |
| Bildirim/hatırlatma | Tahsilat, ödeme, sipariş, tamir, hata kontrolü, hatırlatma/SMS menüleri | İşlem sonucu bildirimleri ve kur/bağlantı uyarıları | Vade, görev, SMS ve merkezi hata kontrolü yok |
| Mobil fiyat panosu | Alış/satış, dünkü kapanış, eski ziynet ve ayar satırları; katalog/pano/FX/hesaplar menüsü | Tarayıcıda uyarlanan kur ekranı, kaynak bağlantısı ve kur geçmişi API'si | Ayrı müşteri panosu, dünkü kapanış arayüzü, katalog ve mobil uygulama yok |
| Etiket/barkod | Menü ve alt çubukta barkod işlevi adı görünüyor; etiket ayrıntısı görünmüyor | Code 128 etiket, ürün kaydı, barkodla sorgu/satış | Gerçek yazıcı/okuyucu uyumluluğu ekran görüntülerinden karşılaştırılamaz |
| Yetki ve izleme | İşlem yapan ve tezgâhtar alanları görünüyor | Kullanıcı girişi/rol/işlemi yapan kaydı yok | Alanların görünmesi yetki modelini kanıtlamaz; bizim kullanıcı izleme eksik |

İlk kullanıcı deneyimi farkı: AltınBarkod masaüstü ekranları aynı anda çok sayıda veriyi yoğun tablolarla gösteriyor. Bizim önceki arayüz aynı işi daha az veriyle ama çok sayıda ayrı kart/panel ile bölüyordu. Referansı birebir görsel olarak kopyalamak kutu sorununu çözmez; mobil panonun açık satır düzeni bu açıdan daha iyi bir yön verir.

## Uygulanan görsel dil

- Koyu yeşil menü, kırık beyaz ortak zemin, ölçülü altın vurgular.
- Menüde tutarlı SVG çizgi ikonları; projeye ait monogram.
- Tezgâh başlığında uygulama için üretilmiş kuyumcu atölyesi fotoğrafı. Bu dekoratif görseldir; stok ürününü temsil etmez.
- Kur fiyatları bağımsız kapsüller yerine tek şeritte ince ayırıcılarla görünür.
- Tezgâhta barkod, ürünler ve ödeme birbirini takip eden tek çalışma yüzeyidir.
- Rapor/kasa özetlerinde bağımsız kart, arka plan ve gölge yerine tipografi ve ayırıcılar kullanılır.
- Cari bakiye alanlarında renkli büyük kutular yerine açık metin düzeni kullanılır.
- Form alanları alt çizgiyle ayrılır; gerekli seçim ve giriş kontrolleri korunur.
- Tablo satırları daha sakin çizgilerle ayrılır; telefon genişliğinde kolonlar alt alta gelir ve geniş tablolar kendi bölümünde kayar.

Bu teslimat görsel düzeni değiştirir; eksik fatura, sipariş, tamir, yetki ve maliyet modüllerini tamamladığı anlamına gelmez. Önceki incelemedeki cari açılışı, hurda milyemi ve eski kurla rapor hesaplama sorunları da bu tasarım çalışmasının kapsamında giderilmedi.

## Doğrulama

Otomatik iş kuralı testleri ve TypeScript/Vite derlemesi çalıştırılır. Canlı tarayıcı görsel kontrolü, yönetici politikasının doğrulanamaması nedeniyle bu ortamda engellendi. Bu nedenle gerçek tarayıcıda piksel yerleşimi, bütün ekran genişlikleri ve baskı çıktısı görsel olarak doğrulanmış sayılmaz.

Görsel dosyaları ve üretim istemi: `uygulama/src/web/assets/README.md`. Ana stil: `uygulama/src/web/tasarim.css`.
