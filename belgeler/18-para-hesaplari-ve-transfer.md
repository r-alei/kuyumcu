# Para hesapları ve transfer

5 Ekim 2026 — şema v9.

## Hesap açma

Kasa sayfasında Para hesapları bölümünü kullanın. Yönetici kasa veya banka kartını ad, para birimleri ve negatif bakiye politikasıyla oluşturur. Hesap türü sonradan değişmez. TRY, USD ve EUR desteklenir; birimler kendiliğinden birbirine çevrilmez.

Yeni kartlarda negatif izin kapalıdır. Eski Ana kasa ve Eski banka / POS kartlarında geçmiş davranışı korumak için izin başlangıçta açıktır. Negatif bakiye varken izin kapatılamaz. İşletmenin gerçek sayım/ekstre ve dayanaklı düzeltmeleriyle mutabakat sağlandıktan sonra yönetici izni kapatabilir.

Bakiyesi olan hesap kapatılamaz. Hareket görmüş birim karttan kaldırılamaz. Kartlar silinmez; ad değişikliği yeni işlemlerde kullanılır, eski fişin saklanan hesap adı değişmez. Önceki sürümlerdeki fişlere hesap adı tahminle eklenmez.

## Hesap seçimi

Tezgâhta her nakit/banka ödemesi ayrı hesaba bağlanır; para üstü için kasa seçilir. Cari Al/Ver, Mal alışı ödeme ve masrafı, kasa hareketi ve satış iadesinde de hesap seçilir. Fiziksel has/altın işlemleri para hesabı kullanmaz. Etkin olmayan veya birim/türü uyuşmayan seçim reddedilir.

Birleşik değişimde aynı kasa üzerinden iade karşılığı yeni satışa aktarılır. Sistem birleşik işlemin gerçek son bakiyesini kontrol eder; eşit bedelli aktarım sıfır bakiyeyle yapılabilir. Müşteriye gerçek para üstü verilecekse seçilen kasada yeterli bakiye gerekir. Normal iade tek başına gerçek çıkıştır ve aynı bakiye politikasına tabidir.

## Transfer

Kasa sayfasında Transfer bölümünden kaynak, hedef, ortak birim, miktar ve açıklama girin. Transfer bugünün tarihine iki zıt hareket yazar; gelir/kâr, cari borcu veya stok oluşturmaz. Kaynak ve hedef farklı olmalıdır. Tekrar gelen aynı API isteği ikinci aktarım üretmez.

İptal Fişler sayfasında gerekçeyle ters fiş oluşturur. Aktarılan para hedef hesapta tüketilmişse iptal, negatif izin kapalı olduğunda reddedilir. Kapalı tarihe yeni transfer yazılamaz. Önceki fişin bugünkü iptali önceki kapanış kopyasını değiştirmez.

## Rapor ve kapanış

Kasa/banka toplamları bütün hesap kartlarından hesaplanır. Gün sonu seçilen tarih sonundaki hesap bakiyelerini gösterir. Kapanışta bakiyesi olan her hesabın her birimi için sayım/ekstre bakiyesi gerekir; sıfır bakiyeli ana TL kasa da sayılır. Sayım farkı kendiliğinden finansal hareket üretmez. Hesap kartları, bakiyeler ve negatif izin politikası doğrulanmış yedekte korunur.

Kart yönetimi yalnız yönetici; transfer muhasebe veya yönetici içindir. Kasiyer satışta etkin hesap adını seçebilir, para hesapları listesindeki bakiyeleri göremez.

## Açık kapsam

v10 ile satışın POS terminal/taksit/komisyon ve banka yatışı ayrımı eklendi: [POS kullanımı](19-pos-tahsilati-ve-banka-yatisi.md). Banka/havale yöntemi doğrudan banka hareketidir. Eski banka/POS kayıtları geçmişte hangi tahsilatın henüz yatmadığını kanıtlamadığından otomatik ayrıştırılmamıştır. Gerçek cihaz entegrasyonu, döviz çevrimi, gider kategorileri ve net kâr ayrıca geliştirilecektir.
