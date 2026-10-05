# POS tahsilatı ve banka yatışı

5 Ekim 2026 — şema v10. Yerel kayıt ve mutabakat; banka veya POS cihazına komut göndermez.

## Terminali tanımlama

Yönetici Kasa → POS tahsilatları → Terminal ekle ile ad, TL destekli etkin banka hesabı, beklenen komisyon yüzdesi, ilk bloke takvim günü ve etkinlik seçer. %0–100, en fazla dört ondalıklı yüzde desteklenir. Terminal düzenlenince yeni tahsilat yeni koşulu kullanır; önceki tahsilatın koşul kopyası değişmez.

Tezgâhta **POS / kart** yöntemini, terminali, TL tutarı ve 1–36 taksiti seçin. Kalanı POS düğmesi tutarı doldurur; terminal seçilmelidir. **Banka / havale** doğrudan banka hareketidir; kart çekimi için POS seçin. Eski banka/POS hareketleri tahminle başka deftere aktarılmaz.

POS yalnız TL satış ödemesidir; döviz ve fiziksel altınla POS oluşturulamaz. Yeni tahsilat bankaya net yatmış gibi gösterilmez; ayrı POS bekleyen brüt alacağı oluşturur. Karma nakit/POS ödemesi caride borcu doğru kapatır.

## Taksit beklentisi

Brüt ve toplam beklenen komisyon taksitlere bölünür; kuruş artığı son taksitte korunur. Her taksit en az bir kuruş olmalıdır. İlk beklenen yatış satış tarihine bloke takvim günü eklenerek, sonraki taksitler aylık hesaplanır. Örneğin 31 Ocak → 28 Şubat → 31 Mart. Banka iş günü/tatil kaydırması, taksit sayısına göre tarife veya bankanın farklı bloke sözleşmesi otomatik uygulanmaz. Ekrandaki tarih/komisyon/net bir tahmindir.

## Gerçek yatışı kaydetme

Muhasebe veya yönetici Kasa → POS tahsilatları listesinden **Yatış kaydet** seçer. Ekstreyle kapanan brüt tutar, gerçekten kesilen komisyon, net tutarı alan banka hesabı ve ekstre referansı girilir. Net = brüt − komisyon; banka yalnız net kadar artar. Komisyon ayrı değişmez yatış kaydında saklanır. Beklenen komisyon otomatik gerçek gider sayılmaz; ekstreye göre değiştirin.

Kısmi yatış desteklenir. Brüt tutar taksitin kalanından, komisyon brütten büyük olamaz; negatif komisyon reddedilir. Kayıt bugünün etkin tarihiyle yazılır. Geçmiş ekstre için tarihe geri yazma sunulmaz. Kapalı bugüne yatış kaydedilemez.

## İptal ve ürün iadesi

Fişler sayfasında yatış gerekçeyle iptal edilir. Ters fiş banka netini geri alır, brütü POS bekleyene geri açar, gerçekleşen komisyonu iptal gününde eksi düzeltir. Banka parası harcanmışsa ve negatif izin kapalıysa iptal reddedilir. Bankaya yatmış tahsilatı olan satışın iptalinden önce ilgili yatışlar iptal edilmelidir.

Nakit ürün iadesi müşteriye gerçek kasa çıkışıdır; bankanın özgün kart çekimini daha sonra yatırması hâlâ beklenir. İade POS alacağını kendiliğinden silmez. Gerçek karttan iade, chargeback ve cihaz iptali bu sürümde banka/terminalle bağlantılı değildir. Yerel fiş iptali dışarıdaki kart çekimini geri almaz.

## Rapor ve yedek

POS raporu bekleyen brüt, yatan brüt, gerçek komisyon ve net banka yatışını ayrı verir. Tarihli rapor iptali etkin iptal gününde gösterir; geçmiş kapanış kopyası değişmez. Has varlık raporunda bekleyen POS brütü ayrı kalemdir; banka toplamına dahil edilmez. Gerçek komisyon net banka tutarını azaltır; satış maliyet ekranı henüz net kâr değildir.

Terminal, tahsilat koşulları, taksitler ve yatış kayıtları doğrulanmış yedek/kurtarmada korunur. Kasiyer terminal adı seçebilir; POS bakiyelerine ve terminal komisyon koşullarına erişemez. Test finansal işlemleri gerçek deftere yazılmaz.

Mevcut cari borcun POS ile tahsilatı, banka dosyası aktarımı, iş günü/sözleşme tarifesi ve gerçek cihaz/servis entegrasyonları açık kapsamdır.
