# Mal alışı ve satış maliyeti

5 Ekim 2026 — tekil ürün ve ziynet/has/hurda partileri için mal alışı, FIFO maliyeti ve iade desteği.

## Mağazada kullanımı

1. Cariler'de türü **Toptancı** veya **Müşteri + toptancı** olan kartı seçin/oluşturun.
2. Menüde **Mal alışı** sayfasını açın. Tedarikçi, alış/borç birimi, belge numarası ve açıklama girin.
3. Yeni tekil ürün veya mevcut ziynet/has/hurda stok partisini seçin. Tekil üründe her fiziksel parça için ayrı satır ekleyin; partide alış miktarını girin. Gram, ayar, mal bedeli ve alış işçiliğini girin. İşçilik satırdaki parçanın toplam işçiliğidir; gram başına değildir. Boş barkod otomatik oluşturulur.
4. Satış yöntemini ayrıca belirleyebilirsiniz. Alış bedeli ile satış fiyat değeri ayrı alanlardır; biri diğerinin yerine kullanılmaz.
5. Ödenen miktarı girin. Ödenmeyen tutar aynı birimde tedarikçi borcudur. Ortak alış masrafını TL olarak girip ödendiği hesabı seçin.
6. Kaydedince tek mal alışı fişi, ürünler, stok, tedarikçi borcu/ödemesi ve maliyet kayıtları birlikte oluşur. Bir satır veya ödeme hatalıysa hiçbir parça kaydedilmez. Aynı işlem tekrar gönderilirse yeni fiş oluşturulmaz.
7. Ürünleri **Ürünler ve etiket** sayfasından etiketleyip Tezgâh'tan satın. Fiş ayrıntısında satış anındaki alış maliyeti; **Raporlar** altında satış/maliyet dökümü görülür.

Örnek: bir parça 900 TL mal + 100 TL işçilik, ikinci parça 1.800 TL mal + 200 TL işçilik; ortak masraf 30 TL. Maliyetler 1.010 TL ve 2.020 TL olur. Tedarikçiye 500 TL ödendiyse borç 2.500 TL; kasa çıkışı ödeme + masraf = 530 TL olur. İlk parça 1.400 TL'ye satıldığında alış maliyetine göre brüt fark 390 TL'dir.

## Birim ve kur politikası

Bir mal alışı fişindeki bütün satırlar tek alış/borç birimini kullanır: TRY, USD, EUR veya HAS. Para miktarı en fazla iki, has miktarı üç ondalık basamakla girilir. Döviz/has maliyeti fiş anındaki geçerli **satış kuruyla** TL'ye çevrilip saklanır. TRY için kur 1'dir. Kur eksik/eskiyse alış kaydedilmez. Cari borç kendi biriminde kalır; sonraki kur değişikliği tarihsel TL alış maliyetini değiştirmez.

Has ödemesi fiziksel has stokundan düşer; banka ile has ödemesi yoktur. Fiziksel has yetersizse bütün alış geri alınır. Para ödemesi kasa veya bankadan düşer. Ödeme toplam mal+işçiliği aşamaz; avans/karma birimli mahsuplaşma bu formda yoktur. Ortak masraf tedarikçi borcuna eklenmez; seçilen hesaptan TL çıkışı yapar ve ürün maliyetine eklenir.

Ortak masraf satırların mal+işçilik tutarlarına oranla dağıtılır. Kuruş farkları en büyük kalan yöntemiyle dağıtılır; eşit kalanda önceki satır önceliklidir. Satır maliyetlerinin toplamı fişin TL maliyetini tam tutar. Döviz dönüşümünün kuruş farkı da aynı yöntemle dağıtılır. Maliyete eklenen alış masrafı, bu brüt fark hesabında ikinci kez gider olarak düşülmez.

## Geçmiş maliyetin korunması

Alış maliyeti ilgili stok girişine bağlı, SQLite'da güncellenemeyen/silinemeyen kayıttır. Satış fişi bu maliyetin anlık kopyasını saklar. Sonraki ürün fiyatı, gram, ayar veya kur değişikliği geçmiş satışın maliyetini değiştirmez.

Satış iptali orijinal maliyet kopyasını stoktaki ürün için geri getirir. Yeniden satış aynı maliyeti kullanır. Manuel sayım girişinin önceki maliyeti otomatik miras alması engellenmiştir; bu girişin maliyeti bilinmiyor olarak görünür. Eski açılış ve eski toptancı girişlerinin maliyeti geriye dönük tahmin edilmez.

Mal alışı iptali bütün stok/borç/ödeme/masraf hareketlerini tersler. Alınan ürünlerden biri satılmışsa stok yetersizliği iptali engeller; öncelikle ilgili satışın stok geri gelişi çözülmelidir. Maliyet kaydı ve asıl fiş denetim izi olarak korunur.

## Satış/maliyet raporu

Rapor tarih aralığıyla çalışır. Satışlar satış tarihinde; satış iptalleri iptal tarihinde eksi satış ve eksi maliyet olarak hesaba katılır. Vadeli satış da tahsilat beklenmeden satış tarihinde rapora girer.

Maliyeti bilinen satırlar için satış tutarı, alış maliyeti ve brüt fark ayrı gösterilir. Maliyeti bilinmeyen satırlar sıfır maliyetli kabul edilmez; eksik satır sayısı ve ilgili net satış tutarı belirtilir, bütün satışların tam brüt farkı verilmez.

Bu değer **net işletme kârı değildir**: POS komisyonu, genel giderler, tedarikçi döviz/has borcunun sonraki kur farkı ve diğer değerleme farkları henüz hesaplanmaz. Has varlık raporu da bu satış farkından ayrı tutulur.

## Kapsam ve kalan işler

Tekil ve mevcut ziynet/hurda/has lotlarında FIFO uygulanır. Boş hurda partisi ayar/gerçek milyemiyle tanımlanabilir. Maliyeti bilinmeyen eski giriş FIFO sırasından atlanmaz. Satılmış alışın iptalinde başka alışın stoğu kullanılamaz. Kısmi iade ve bedeli tamamen ödenmiş satışta birlikte değişim eklendi; cari ödeme/avans eşleştirmesi Cariler ekranındadır. Müşteri malı/konsinye, genişletilmiş taş/saat/gümüş modeli ve dönem kilidi açık. Eski ürün giriş ekranı uyumluluk için korunur; yeni maliyetli tekil alışlar Mal alışı ekranından girilmelidir.

Kasa/banka negatif bakiye politikası önceki çekirdeğin davranışını korur; banka hesapları ve kasa ödeme kontrolleri ayrıca geliştirilmelidir. Resmî fatura, vergi hesabı veya muhasebe yevmiyesi bu belge numarasıyla oluşmaz.

## Teknik doğrulama

v3 geçişi eski defteri değiştirmeden önce v2 yedeği alır. Yeni `alis_maliyeti` tablosu stok hareketine bağlanır; eski ürünlere maliyet uydurulmaz. Yedek doğrulama/kurtarma v1–v7 destekler; maliyet, iade/değişim ve cari eşleştirme bağlantılarını da korur.

Güncel toplam 104 otomatik test ve üretim derlemesi geçti. Çoklu alış, işçilik/masraf dağılımı, borç/ödeme mutabakatı, TL/döviz/has, bayat kur, yetersiz has, mükerrer istek, tüm işlemin geri alınması, alış maliyeti değişmezliği, satış iptali/yeniden satış, ertesi gün iptal, eski stokta bilinmeyen maliyet, manuel stok girişi ve v3 yedek/kurtarma senaryoları test edildi. Tarayıcı görsel kontrolü bu teslimatta yapılmadı.

Kısmi iade özgün satış fiyatı/maliyet aralığını kullanır; ara iade iptal edilince aynı maliyet dilimi tekrar kullanılabilir. Has iadesi özgün kur ve satış toplamının yuvarlama dilimini korur. İade ve iptal etkin tarihte satış/maliyet raporuna yansır. Ayrıntılı kullanım [Cari, iade/değişim ve kullanıcılar](16-cari-iade-degisim-ve-kullanicilar.md) belgesindedir.


## Para hesabı güncellemesi — 5 Ekim 2026

Mal alışı ödemesi ve ortak masraf için ayrı kasa/banka hesabı seçilebilir. Seçilen birim/tür/etkinlik ve negatif bakiye politikası sunucuda denetlenir. [Kullanım](18-para-hesaplari-ve-transfer.md).
