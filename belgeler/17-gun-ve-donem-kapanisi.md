# Gün ve dönem kapanışı

5 Ekim 2026; şema v8. Kapanış rapor kopyası ve etkin tarih kilidi birlikte çalışır.

## Kullanım

1. Muhasebe veya yönetici hesabıyla **Kasa ve gün sonu** sayfasını açın. Üstten kapanışın bitiş tarihini seçin.
2. **Gün / dönem kapanışı** bölümünde başlangıç tarihini girin. Günlük kapanışta başlangıç ve bitiş aynıdır. Aylık/özel dönem için başlangıcı geri alın. Gelecek tarih kapanamaz.
3. Her görünen kasa/banka biriminin sayılan veya ekstre bakiyesini girin. TL kasa ve bakiyesi sıfır olmayan diğer para hesapları zorunludur. Para birimleri ayrı kalır. Fiziksel kasa negatif sayılamaz; banka ekstre bakiyesi eksi olabilir.
4. Kapanış açıklamasını yazın. Fark varsa ayrıca farkın gerekçesini girin. Farkı deftere düzeltme olarak yazmanız gerekiyorsa önce bugüne kasa hareketi girin, ardından kapanışı yapın. Sayım miktarı tek başına para yaratmaz veya silmez.
5. **Sayımı sakla ve dönemi kapat** düğmesini kullanın. Hesap/birim açılışı, dönem neti ve kapanışı; sayım ve fark; tarih sonu cari/stok miktarları, maliyet raporu ve son günün gün sonu kopyası saklanır. İşlem denetim günlüğünde kullanıcıyla görünür.

Kasa kartları seçilen tarihin son bakiyesini gösterir. Yeni kasa hareketi formu bugüne yazar; rapor tarihi geriye seçilince form geçmişe fiş yazmaz. Eski gün görüntülenirken bugüne sayım farkı yazma düğmesi kapalıdır.

## Kilit ve yeniden açma

Kapalı aralığın etkin tarihine yeni finansal fiş yazılamaz. Satış, iade/değişim, alış, cari açılışı/al-ver, kasa, stok düzeltme/giriş ve ters fiş bu kontrolü kullanır. SQLite tetikleyicisi doğrudan fiş INSERT işleminde de kilidi uygular.

Ertesi gün eski satışın iptali, yeni gün açık olduğu sürece yapılabilir. Ters hareket yeni güne yazılır; önceki günün bakiye/miktarı ve saklanmış kapanış kopyası değişmez. İş günü Europe/Istanbul saatine göredir.

Yalnız yönetici kapanış geçmişinden **Gerekçeyle yeniden aç** düğmesini kullanabilir. Neden zorunludur. Önceki kapanış kopyası silinmez veya değiştirilmez; yeniden açma olayı eklenir. Daha sonra kapatma yeni bir kapanış kaydı üretir.

İç içe kapanışlar olabilir: günlük kapanışın üzerinde ay/dönem kapanışı varsa sadece günlük kapanışı açmak o tarihin kilidini kaldırmaz. Tarihi kapsayan bütün etkin kapanışlar çözülmelidir. Muhasebe hesabı yeniden açma API'sini de kullanamaz; arayüzde düğmeyi gizlemek tek kontrol değildir.

## Saklanan verinin sınırı

Hesaplarda `açılış + dönem neti = kapanış` ayrı birimlerde mutabıktır. Cari alacak/borç veya fiziksel stok para sayımıyla aynı ölçüye çevrilmez. Stok raporu tarihli **miktarı** verir; ad/barkod alanları kopyalama anının ürün kartından gelir. Geçmiş gram/ayar değişikliklerinin metal değeri, tarihsel kur değerlemesi, dengeli resmî yevmiye ve dönem devir belgesi henüz tamamlanmamıştır.

Kapanış ayrıca açılış fişi üretmez: defter sürekli hareket toplamıyla sürer. Aynı bakiyeyi yeniden cari/kasa açılışı olarak girmek bakiyeyi ikinci kez artırır. Yeni deftere resmî dönem devri ayrı kapsamdır.

Kapanış sonrası ürün kartı veya kur yönetimi tamamen kapanmaz; kaydedilmiş rapor kopyası korunur. Güncel canlı raporlar güncel kart ve kur bilgilerini kullanabilir. Bu yüzden kapanış kopyası ile güncel has değerleme raporunun amacı farklıdır.

## Kurtarma ve doğrulama

Kapanışlar ve yeniden açma olayları SQL UPDATE/DELETE ile değiştirilemez. Şema geçişi önce v7 yedeğini alır; v1–v8 yedekler doğrulanır. Kurtarma kopyasında tarih kilidi ve rapor kopyası korunur. Kurtarma defterinde yeniden açma, asıl deftere aktarılmaz.

113 test ve üretim derlemesi geçti. Tarih kilidi, rollback, sonraki gün iptal, Türkiye gece yarısı, aralık bakiyesi, çok birimli sayım, fark gerekçesi, iç içe kapanış, yetki ve mükerrer istek, snapshot değişmezliği ve disk yedeğinden kurtarma test edildi. Gerçek mağazaya test kapanışı yazılmadı. Görsel tarayıcı ve saha doğrulaması açık.


## Para hesabı güncellemesi — 5 Ekim 2026

Şema v9 hesap kartlarıyla kapanış bütün bakiyeli kasa/banka hesaplarını kapsar. Her hesap/birim ayrı sayılır; adlar kapanış kopyasında korunur. Hesap kimlikleri iki nokta içerebilir; ekran anahtarı son birim ayracına göre çözer. [Kullanım](18-para-hesaplari-ve-transfer.md).


## POS güncellemesi — 5 Ekim 2026

v10 kapanış kopyası POS bekleyen brüt defterini ve dönemin gerçek komisyon/net yatış raporunu içerir. POS bekleyen alacağı fiziksel kasa sayımı veya banka ekstre bakiyesi değildir; bu iki toplamın içine tekrar eklenmez. Sonraki gün yatış iptali önceki kopyayı değiştirmez. [POS kullanımı](19-pos-tahsilati-ve-banka-yatisi.md).
