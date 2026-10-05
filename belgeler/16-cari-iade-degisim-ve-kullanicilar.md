# Cari mutabakatı, iade/değişim ve kullanıcılar

5 Ekim 2026; yerel uygulama şema v7. Kullanım ve mevcut sınırlar.

## Kullanıcı girişi

Uygulamayı localhost adresinden açın. Hesap yoksa ilk yönetici ekranı gelir. Giriş adı 3–40 karakter; Latin harfleri, rakam, nokta, alt çizgi veya tire içerir. Parola 12–128 karakterdir. Parolayı kullanıcı belirler; uygulama hazır yönetici parolası üretmez. Yönetici hesabı varsa normal giriş ekranı açılır.

Yönetici **Ayarlar → Kullanıcılar ve işlem geçmişi** bölümünden hesap ekler, rol değiştirir, kapatır veya yeni parola belirler. Son etkin yönetici kapatılamaz. Kullanıcı bilgisi/rol/parola değişikliği o kullanıcının bütün oturumlarını kapatır. Yönetici kendi hesabını düzenlerse tekrar giriş yapar. Çıkış için menü altındaki **Oturumu kapat** düğmesini kullanın. Oturum 8 saatte biter.

| Rol | Yetki |
| --- | --- |
| Yönetici | Mağaza işlemleri, ayar/kur değişikliği, kullanıcı ve denetim, yedek/kurtarma |
| Muhasebe | Alış/satış, cari/kasa, stok düzeltme, iade/değişim/iptal ve raporlar; kullanıcı/ayar/yedek yönetimi yok |
| Kasiyer | Tezgâh satışları, müşteri kartı oluşturma, kur görüntüleme; iptal/iade, maliyet raporu, fiş arşivi, yedek ve ayar yönetimi yok |

Yetki sunucuda uygulanır. Kasiyer satış yanıtında alış maliyeti bulunmaz. Oturum anahtarı HttpOnly/SameSite=Strict çerezde, veritabanında SHA-256 özetidir. Parola tuzlu scrypt özetidir. Başarısız giriş denemeleri hesap/IP için sınırlandırılır. Origin veya tarayıcının çapraz site bilgisi mağazayla uyuşmuyorsa yazma reddedilir. Varsayılan sunucu yalnız bu bilgisayarı dinler. LAN/TLS kurulum ve dış erişim testi ayrıca tamamlanmalıdır.

Finansal işlemler ve elle kart/ayar/kur değişiklikleri kullanıcı, zaman, API işlemi ve sonuçla denetim geçmişine yazılır. Bu yazı ile mali hareket tek transactiondadır: denetim yazılamazsa mali hareket de kaydolmaz. Aynı işlem anahtarıyla tekrar deneme yeni kayıt üretmez. Parola giriş gövdesi denetim kaydına yazılmaz. Denetim kayıtları SQL UPDATE/DELETE ile değiştirilemez. Otomatik kur, cihaz ve dış servis olaylarının tam denetim kapsamı açık.

## Açık kalem, ödeme ve avans

Cariler'de hesabı seçin. **Açık kalemler ve vadeler**, aktif özgün fişin net cari hareketini her birimde ayrı gösterir. Artı miktar bize alacak; eksi miktar cariye borçtur. Fazla müşteri tahsilatı eksi, fazla tedarikçi ödemesi artı açık avans olabilir. Hesap türü değişirse miktarın yönü değişmez.

Önce Al/Ver ile para/altın hareketini kaydedin. Ardından **Ödeme / avans mahsuplaştır** bölümünde aynı birimde alacak ve borç kalemlerini seçin. Eşleşen miktarı ve açıklamayı girin. Kısmi tahsis yapılabilir; fazla miktar reddedilir. Tahsis ikinci bir para veya stok hareketi oluşturmaz. Toplam cari bakiye tahsis öncesi/sonrası aynıdır; değişen, hangi kalemin ne kadar açık olduğudur. Birimler kendiliğinden birbirine çevrilmez.

Mahsup geçmişinden açıklamayla eşleştirme iptal edilebilir. Ödeme veya borç fişi Fişler'den iptal edilirse bağlı tahsis geçersizleşir; diğer kalem yeniden açık görünür. Tahsis geçmişi silinmez. Cari ödeme API'si `tahsisler: [{fisId,miktar}]` ile ödemeyi ve tahsisi aynı transactionda da kaydedebilir; bu birleşik seçenek şu an Al/Ver formunda yer almaz.

## Vade

**Vade belirle / değiştir** bölümünde açık fiş/birim seçip tarih ve neden girin. Vade fiş tarihinden önce olamaz. Yeni tarih son geçerli vade olur; önceki tarihler geçmişte kalır. Kalanı sıfır olmayan ve vadesi geçmiş kalem kırmızı görünür. Vade bakiyeyi değiştirmez. Faiz, taksit planı ve otomatik SMS gönderimi bu ekrandan oluşmaz.

## Ürün iadesi

Fişler'de satışın ayrıntısını açıp **Kısmi / tam ürün iadesi** formuna miktar girin. Özgün satış bedeli, maliyet dilimi ve ürün miktarı esas alınır. Önceki aktif iadeleri aşan miktar reddedilir. Ödeme kasadan/bankadan TL veya ilgili cari hesapla karşılanır. Satışın kalanı has yazılmışsa cari iade özgün has kuru ve satış toplamının yuvarlama dilimiyle yapılır. Kısmi iadeler sonunda yuvarlama kalıntısı bırakılmaz.

Aktif iadesi olan satış bütünüyle iptal edilemez. İade edilen stok yeniden kullanılmışsa iade iptali engellenir. İade ve iade iptali kendi etkin gününün satış/maliyet raporuna yansır. Ara iadenin iptali, özgün miktar aralığındaki boşluğu açar; daha sonraki iade doğru kuruş/maliyet aralığını kullanır.

## Ürün değişimi

Bedeli tamamen ödenmiş satışın ayrıntısında **Ürün değişimi** formunu açın. Geri alınan miktarları, yeni ürünleri, ek TL tahsilatını ve nedeni girin. Daha pahalı ürün için ek tahsilatı tamamlayın. Daha ucuz üründe fark kasadan ödenir. Bankadan alınan ek fark yeni satışta bankaya, iade bedeli ve para üstü kasaya yazılır. İade bedelinin yeni satışa aktarımı net sıfırdır; fiziksel para hareketi yalnız farktır.

Kaydetme tek transactiondır; yeni ürün yoksa veya ödeme eksikse iade de kaydolmaz. İki fiş değişim bağıyla görünür. **Değişimi iptal et** düğmesi ikisini birlikte tersler. Fişlerden biri ayrı iptal edilemez. Ürün sonraki işlemlerde kullanılmışsa gerekli stok geri gelişi çözülmeden iptal olmaz.

Vadeli satış, has/döviz farkı ve karma hurda değişimi bu birleşik formda desteklenmez. Mevcut ayrı cari iade + yeni satış akışı kullanılabilir; daha geniş atomic değişim hâlâ geliştirme kapsamındadır. Önizleme geçmiş kısmi iadeleri tahminle düşmez; nihai sınır ve kuruş dağılımı sunucuda doğrulanır.

## Yedek ve kalan doğrulama

Şema v7 kullanıcı/oturum/denetim ile vade/mahsup ve değişim bağlantılarını içerir. Eski defter yükselmeden önce tutarlı yedek alınır. [Yedekleme ve kurtarma](14-yedekleme-ve-kurtarma.md) ayrı çalışma klasörüne kurtarma akışını açıklar. Yedek parola özetlerini ve oturum kayıtlarını da taşır; geri yüklemede otomatik oturum sıfırlama ve yönetici parolası kurtarma henüz yoktur.

104 otomatik test ve üretim derlemesi geçti. Tarayıcı görsel kontrolü, gerçek cihaz, ağ/TLS ve saha mutabakatı açık. Dönem kilidi, banka/POS, gider/net kâr, stok konumu/sayım/sahiplik, hizmet ve dış entegrasyon hedefleri devam ediyor.

Güncelleme: v8 gün/dönem kapanışı ve tarih kilidi eklendi. [Kapanış kullanımı](17-gun-ve-donem-kapanisi.md). Güncel doğrulama toplamı 113 testtir.


## Para hesabı güncellemesi — 5 Ekim 2026

Para işlemleri seçilen kasa/banka kartını kullanır; cari fiziksel altın işlemi para hesabına yazılmaz. Birleşik değişim son bakiyesi kontrol edilir. Hesap kartı yönetimi yalnız yönetici, transfer muhasebe/yönetici içindir. [Kullanım](18-para-hesaplari-ve-transfer.md).
