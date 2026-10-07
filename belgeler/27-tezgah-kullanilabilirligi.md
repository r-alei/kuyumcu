# Tezgâhın ürün seçimi ve ödeme düzeni

7 Ekim 2026. Kullanıcının son isteğine göre, uzun sağ ödeme paneli kaldırıldı. Sol menüde Tezgâh ilk sırada; ürün ekleme, ürün listesi ve etiket bağlantıları arka arkaya korunur. Varsayılan açılış rotası değiştirilmedi.

## Son yerleşim

- Ana ekranda barkod girişi, tek yüzeyde ürün tablosu ve alt işlem şeridi vardır. “Satılacak ürünler” başlığı ve birbirinden ayrı ürün kartları kaldırıldı. Satırlar ürün görseli/adı/barkodu, gram/ayar, miktar, tutar ve çıkarma işlemini ortak sütunlarda gösterir.
- Alt şeritte ürün sayısı, temizleme işlemi, toplam ve “Ödemeye geç” düğmesi bulunur. Temizleme, onaylanana kadar girişleri korur.
- Ödeme, yerel HTML dialog ile ayrı pencerede açılır. Sol tarafta büyük Nakit/Kart/Havale seçenekleri ve ödeme girişleri; sağda toplam, tahsilat, kalan/para üstü ve hata açıklamaları vardır. Pencerenin başlığı ve alt düğmeleri kaydırılabilir içerikten ayrıldı.
- Müşteri hesabı ve hurda takası gerektiğinde açılır. Parçalı ödeme ve döviz desteklenmeye devam eder. Dar ekranda ödeme alanları aynı pencere içinde tek sütuna geçer.
- Pencere kapatılınca ürün, müşteri, hurda ve ödeme girişleri korunur. Escape ve “Ürünlere dön” satış kaydetmez. Enter ile ödeme formunun gönderilmesi de satış oluşturmaz; kayıt açıkça “Satışı tamamla” düğmesiyle yapılır.

## Korunan ve iyileştirilen davranışlar

- Barkod okutmak satış taslağına ekler; stoktan düşme satış kaydedildiğinde gerçekleşir. Tekil parça tekrar okutulunca çoğaltılmaz, fiyatı yenilenir. Adet ürünlerinde tekrar okutma stok miktarını aşmaz.
- Sepet fiyatı okutma anının fiyatıdır. Hesap ayrıntısında bu açıklanır. Sunucunun fiyat değişikliği kontrolü korunur; hata sonrasında girişler kaybolmaz ve aynı barkod tekrar okutularak yenilenebilir.
- Hızlı ödeme seçenekleri kalan TL tutarını doldurur. Döviz birimi değişince eski tutar yeni para biriminde sessizce kullanılmaz; tutar yeniden girilir.
- Dolu kart ödemesinde POS terminali, nakit/havalede uygun hesap seçimi kayıt öncesinde tarayıcıda da doğrulanır. Boş ödeme/hurda satırları mevcut API kuralına göre atlanır.
- Kayıt sırasında pencere kapatılamaz ve girişler değiştirilmez. İstemci kilidi çift tıklamada ikinci istek göndermeyi engeller; mevcut sunucu tekrar koruması korunur.
- Başarılı işlemde taslak temizlenir, sonuç ana ekranda gösterilir ve barkod alanına dönülür. Gerçek kullanıcı verisi veya yedekler bu düzenleme kapsamında değiştirilmedi.

## Doğrulama

Bellek içi mağaza ve gerçek API ile nakit/para üstü, POS/taksit, havale/nakit, döviz/nakit, fiyat değişikliği ve toparlanma, temizleme onayı, ödeme penceresini kapatıp açma ve çift tıklama kontrol edilir. Mevcut arayüz testleri hurda/döviz/cari has dönüşümünün doğru gövdeyle gönderilmesini ve ürün/etiket akışını da kontrol eder.

Son doğrulama: `npm run build` başarılı. `npm test` ile 31 dosyada 270 test geçti. Ödeme penceresinin açılması, kapanınca girişlerin korunması, Escape ile kapanması ve form gönderiminin kendiliğinden satış oluşturmaması da test edildi.

Tarayıcı otomasyonu erişilebilir olmadığından gerçek ekranın piksel, kaydırma, mobil klavye ve görsel son kontrolü tamamlanmış sayılmaz. DOM/API testleri bu görsel kontrollerin yerine geçmez. Önceden bulunan 500 kB JavaScript paket uyarısı ayrı bir açık çalışma olarak sürer.
