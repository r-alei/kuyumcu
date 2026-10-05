# İşletme giderleri ve faaliyet sonucu

5 Ekim 2026 — şema v11.

## Kaydetme

Kasa sayfasındaki İşletme gelirleri ve giderleri formunda kategori, ödeme/tahakkuk yöntemi, birim, hesap veya cari, tutar, belge no/tarihi ve açıklama seçin. Kira, personel, fatura, diğer işletme gideri ve diğer gelir başlangıç kategorileridir. Yönetici kategori ekler/düzenler; türü değiştirilemez, silinmez, kapatılabilir. Eski kayıtlar kendi kategori adı kopyasını korur.

Kasa/banka seçimi şimdi para hareketi yazar. Vadeli cari seçimi gider için borç, diğer gelir için alacak oluşturur. Daha sonra Cariler → Al/Ver ile ödeme/tahsilat yapılır; bu hareket aynı tutarı ikinci gider/gelir olarak rapora sokmaz. Fiş bugünün etkin tarihiyle yazılır; belge tarihi referanstır ve geriye fiş yazmaz.

Mal alışı masrafını Mal alışı formunda girin: ürün maliyetine dağıtılır. Burada tekrar işletme gideri olarak girmeyin. POS komisyonu gerçek yatışta ayrı saklanır; işletme gideri formuna otomatik tekrar eklenmez.

TRY karşılığı 1'dir. USD/EUR giderinin TL karşılığı işlem anındaki güncel satış, diğer gelirin karşılığı alış kuru ile alınır. Belgede belirli TL kuru varsa girin; dayanak ve açıklama korunur. Bayat/eksik kurla boş kur seçimi reddedilir. Kayıt sonraki kur değişiminde yeniden hesaplanmaz. Bu tutar belge/işlem karşılığıdır; sonraki ödeme veya dönem değerleme kur farkı henüz hesaplanmaz.

## Faaliyet sonucu

Raporlar → Faaliyet sonucu tarih aralığını kullanın. Satış/iade/iptal tutarından saklanan alış maliyeti çıkarılır; diğer gelir eklenir, işletme gideri ve gerçekleşen POS komisyonu düşülür. Beklenen POS komisyonu gerçekleşmiş gider değildir. Açılış, transfer, sayım farkı ve cari ödeme/tahsilatı yeni faaliyet geliri/gideri sayılmaz.

Eksik maliyet veya sınıflandırılmamış eski gelir/gider varsa eksiksiz sonuç verilmez; bilinen bölüm ayrı gösterilir. Kur/değerleme farkı, amortisman ve vergi kapanışı dahil olmadığından bu ekran tam net kâr raporu değildir.

## Eski hareketleri sınıflama

Faaliyet sonucu altındaki eski hareket listesinde Sınıflandır seçin. Kategori türü özgün fişle aynı olmalı; belge ve dayanak açıklaması gerekir. Eski USD/EUR fiş için özgün belgenin TL kuru zorunludur, bugünün kuru kullanılmaz. Sınıflama para hareketini değiştirmez ve tek kez yapılabilir. İptal fişi de varsa özgün fiş sınıflanır; iki taraf aynı kopyayla hesaplanır.

Özgün veya iptal tarihi kapalıysa sınıflama engellenir; yönetici dönem yeniden açma akışını kullanmalıdır. Eski kapanış kopyası değişmez. Yeni sınıflama için yeni kapanış kopyası oluşturun. Yanlış sınıflama sessizce düzenlenmez; kontrollü düzeltme akışı ayrıca geliştirilecektir.

## İptal, yetki ve yedek

Gelir/gider fişi Fişler'de gerekçeli ters fişle iptal edilir. İptal kendi gününe eksi gider/gelir yazar; önceki kapanışı değiştirmez. Giderin sonra ödendiği cari durumda özgün tahakkukun iptali caride geri alacak/avans bırakabilir; ödeme ayrı fiştir.

Muhasebe/yönetici gelir-gider ve sınıflama yapabilir; kategorileri yönetici değiştirir. Kasiyer rapor ve bu işlemlere erişemez. Kategori, belge/kur kopyası ve sınıflama kayıtları yedek/kurtarmada korunur. Finansal testler gerçek mağazaya yazılmaz.

Belge dosyası eki, işletme masraf dağılımı, gerçekleşen kur farkı ve tam net kâr açık işlerdir. Bu sürüm belge no/tarihini saklar, resmî belge veya vergi hesaplaması üretmez.


## Sabit gider güncellemesi

v12 ile taslak/onaylı aylık plan, gerçek tutar, dönem tekrar koruması, plan sürümü ve cari vade bağlantısı eklendi. [Kullanım](21-aylik-sabit-gider-planlari.md).
