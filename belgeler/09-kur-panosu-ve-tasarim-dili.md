# Kur panosu ve MİZAN tasarım dili

2 Ekim 2026 · AltınBarkod referansı üzerinden ihtiyaç incelemesi.

Görüntüde alış/satış, günlük işlemler, masraf, bankalar, hatırlatmalar, kurlar, fiyat panosu, defter, SMS, raporlar, stoklar ve muhasebe var. Tahsilat, ödeme, sipariş ve tamir bildirimleri gösteriliyor. Bunlar ihtiyaç ipucudur; görüntü işleyişin doğruluğunu kanıtlamaz.

[AltınBarkod'un resmî sayfası](https://www.altinbarkod.com/) stok, fiyat panosu, defter, has raporu, pozisyon ve muhasebe özelliklerini açıklıyor. Bunlar üreticinin ürün beyanlarıdır. Bizim önceliklerimiz:

| İhtiyaç | MİZAN'da bugünkü durum |
| --- | --- |
| Barkod okutma, gram/ayar ve fiyat | Çalışan yerel prototip; ana görev |
| Tekil stok, etiket, konum ve sayım | Prototip; okuyucu/yazıcı denemesi açık |
| Farklı alış/satış kurları | 13 türde elle mağaza fiyatı, canlı has göstergesi |
| Alış, satış, eski altın ve iade | Birbirine bağlı örnek kayıtlar |
| Tahsilat ve müşteri borç/alacağı | Örnek TL hesapları; genel ödeme ekranı yok |
| Günlük kasa, gider, banka/POS | Nakit/kart özeti var; gider ve gerçek bağlantılar sonraki aşama |
| Sipariş, tamir, hatırlatma | Yalnız satışa bağlı örnek kısaltma/teslim; tam modüller sonraki aşama |
| Has, pozisyon ve kârlılık | Tam raporlar yok; bilinmeyen maliyet sıfır sayılmaz |
| Vitrin/TV fiyat panosu | Sonraki aşama |
| Yetki, yedekleme, muhasebe/e-belge | Üretim aşaması |

SMS, sipariş/tamir akışı netleşince değerlendirilecek. İlk ürünün merkezinde **kaydet → barkodla → okut → fiyatı gör** kalacak. Menü bulunması çalışan modül anlamına gelmeyecek.

## Kur standardı

- **Gösterge has altın:** XAUS TRY/gram; kaynak zamanı ve erişim durumu görünür. Perakende alış/satış kotasyonu sağlamaz.
- **Ayar hesap karşılığı:** Gösterge × milyem / 1000. 999,9 / 916 / 750 / 585 prototip referansları kullanılır; gerçek ürünün beyan edilen milyemi ürün kaydında saklanır. İşçilik ve piyasa farkı dahil değildir; bölüm varsayılan kapalıdır.
- **Mağaza alış/satış:** Has, 24/22/18/14 ayar, gümüş, 1 gram 995, çeyrek/yarım/tam ziynet, Cumhuriyet sikke, USD ve EUR ayrı satırlardır. Kullanıcı fiyatı girer; kaynak ve kayıt zamanı saklanır. Sikke ve ziynet birbirine dönüştürülmez.
- Gram fiyatı ile bir adet çeyrek aynı birimde hesaplanmaz. Yeni/eski tarih veya varyant kısa notla belirtilir. Ticari aşamada varyantlar ayrı kimlikli türler olacak.
- Boş fiyat **—** gösterilir. Elle fiyat canlı diye etiketlenmez; zaman son kayıt zamanıdır, güncellik garantisi değildir.
- Pano kaydı stok, satış geçmişi ve ürün fiyat kuralını değiştirmez. Hatalı giriş yarım kayıt üretmez; kur değişikliklerinin geçmişi yerel veride korunur.
- Barkod hesabı bugün ürünün sabit fiyat / gram fiyatı / has gösterge kuralını kullanır. Panoya bağlı dinamik fiyat kuralı henüz uygulanmadı. Bunun için kur türü, yönü, gram/adet miktarı, varyant, işçilik kapsamı ve geçerlilik süresi tanımlanmalı.
- Canlı çoklu piyasa için ticari kullanım ve panoda yayınlama koşulları doğrulanmış sağlayıcı seçilecek. Kaynak, birim, alış/satış ve zaman ayrı tutulacak; bayat veri durumu görünür olacak.

## Kendimize ait dil

**MİZAN: sakin bir tezgâh.** Geniş boşluk, net ürün adı, belirgin fiyat ve bir ana eylem. Karşılaştırma için kur tablosu; barkod ekranında tek ürün.

| Öğe | Karar |
| --- | --- |
| Çerçeve | Gece mavisi `#182B40` |
| Zemin | Sıcak açık `#F6F4EF`, beyaz içerik |
| Ana buton | Kehribar `#E8B454`, koyu yazı |
| Fiyat | Koyu mavi, büyük rakamlar |
| İkincil eylem | Açık zemin, ince çerçeve |
| Hata ve odak | Metinli hata; belirgin mavi klavye odağı |
| Dil | Ürün ekle, Kur gir, Kuru kaydet, Satışa ekle |
| Ayrıntı | Kaynak ve hesap bilgisi açılır bölümde |

Referansın menü dizilimi, renkli kartları ve marka öğeleri alınmadı. Sahte grafik veya tanımsız pozisyon göstergesi kullanılmadı. Sipariş/tamir çalışır hale gelmeden bildirim kartı eklenmeyecek.

## Doğrulama

24 yazılım testi geçti: kur birimi, alış/satış doğrulaması, kalıcı kayıt, filtreler, ana ekran özeti ve barkod akışı dahil. HTTP 200 yanıtı verdi. Tarayıcı aracı yönetici güvenlik politikasını doğrulayamadığı için görsel kontrol engellendi; yerleşim, dokunmatik kullanım ve cihaz testi henüz doğrulanmadı.
