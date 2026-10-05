# Mizan — Yerel kuyumcu prototipi

1 Ekim 2026 · Örnek stok ve ödeme verisi; isteğe bağlı gerçek dış gösterge kur bağlantısı.

## Açılış

Proje kökünde `python -m http.server 8765 --bind 127.0.0.1 --directory prototip` komutunu çalıştır; `http://127.0.0.1:8765` adresini aç. Python yoksa `index.html` dosyası doğrudan tarayıcıda açılabilir. HTTP sunucusu yalnız 127.0.0.1 üzerinde dinler; ağdaki diğer cihazlara açılmaz. Sunucuyu Ctrl+C ile durdur.

Çalışırken Node/npm gerekli değildir. `index.html`, `style.css`, `engine.js`, `inventory.js`, `app.js` ve `vendor` klasörü birlikte yeterlidir. JsBarcode 3.12.3 yerel olarak paketlenmiştir (MIT lisansı vendor klasöründe). `baslat.ps1`, aynı yerel sunucuyu başlatan yardımcıdır; çalıştırma politikasını değiştirmek gerekmez, yukarıdaki doğrudan komut kullanılabilir.

## Veri ve sıfırlama

- Veriler bu tarayıcının bu adresindeki localStorage alanına tek JSON olarak yazılır (`mizan-prototip-v1`). Başka tarayıcı/port veya file adresi farklı veri alanıdır.
- Örnek müşteriler, fiyatlar ve açılış stokları kurgusaldır. Gerçek kişisel veri girmeyin.
- Deneme rehberindeki sıfırlama, onay sonrasında yalnız bu prototipin örnek kayıtlarını başlangıca döndürür.
- Aynı ekranda JSON indirme vardır. İçe aktarma ve doğrulanmış kurtarma akışı bu sürümde yoktur. JSON indirme, üretim yedeği olarak sunulmaz.
- Tarayıcı temizliği veya özel mod veri kaybına yol açabilir. Gerçek kayıt için uygun saklama biçimi değildir.
- Sadece bir etkin düzenleme sekmesi kullanın. Diğer sekmede değişiklik fark edilirse kaydetme durur ve yenileme istenir. Eşzamanlı çok kullanıcılı stok garantisi verilmez.

## Prototip kararları ve varsayımlar

- Tek mağaza, tekil parçalar, altın ve TL. Aynı modelde iki fiziksel parça ayrı kimlik taşır. Gram/parti veya adet/parti ticari hareketi uygulanmadı.
- Para kuruş cinsinden tamsayıdır. Girilen örnek tutar iki haneye yuvarlanır; birim başına sabit satış fiyatı kullanılır. Elle fiyat, metal gramı × bu ayara ait TL/g + sabit işçilik ve saf metal gramı × has gösterge TL/g + sabit işçilik vardır. Vergi, ticari katsayı ve kapsamlı maliyet dağıtımı uygulanmadı.
- Ağırlıklar gram; saf metal = metal gramı × milyem / 1000. Saflık örnek beyanıdır, analiz değildir. Brüt gram metal gramına otomatik eşitlenmez.
- Maliyet boşsa null; sıfır maliyet veya kesin kâr üretilmez. Giriş türü mevcut dükkân stoğuysa bilinen maliyet yalnız ürün maliyetidir; yeni borç oluşturmaz. Yeni tedarikçi alımında bilinen kabul maliyeti tedarikçi açık borcudur; kabul sırasında tedarikçiye ödeme yapılmış sayılmaz.
- Sahipliğin kesin satışta müşteriye atanması deneme varsayımıdır; hukuki mülkiyet geçiş kuralı olarak kullanılmaz.
- Sepet rezervasyon değildir. Barkod sorgusu ürünü açar; ayrıca sepete ekleme ve kesinleştirme gerekir. Ürün uygunluğu ve sepetteki sabit fiyat tekrar kontrol edilir.
- İç işlem önce kopya üzerinde hesaplanır, tüm kontrollerden sonra tek localStorage kaydına yazılır. Yazma hatasında bellekte işlem tamamlanmaz. İşlem anahtarının yeniden kullanımı stok/hesap/ödeme hareketini tekrarlamaz. Haricî ödeme idempotensi uygulanmadı.
- Kart ve nakit kullanıcı girdileri örnek doğrulanmış ödeme kabul edilir. Kart nakit kasayı artırmaz. Canlı çekim, belirsiz POS sonucu, banka aktarımı ve komisyon yoktur.
- Açık hesap, satış − müşteriden alış − tahsilattır. Alınan eski altın ayrı ve kontrol bekleyen giriştir.
- Kısaltma örneğinde hizmet ücreti satışa dahildir; ürün müşteriye ait, atölyede, satışa kapalı ve teslim bekliyor görünür. Teslim hesabı değiştirmez. Gerçek tamir kabul iş emri veya ölçü/gram değişikliği uygulanmadı.
- İade ilk satışın bir tam tekil satırına bağlıdır; ilk satış silinmez. Kontrol bekleyen ürün geri gelir. Müşterinin toplam açık hesabı önce azalır; kalan müşteri alacağıdır. Girilen geri ödeme bu alacağı aşamaz. 0 geri ödeme, bekleyen müşteri alacağı bırakır. Eski altın alışını geri çevirmez. Bu mahsup biçimi sahada doğrulanmalıdır.
- Fiziksel sayım vitrin/kasa/atölyeyi kapsar; müşteriye ait fakat teslim bekleyen parçaları da içerir. İşletmenin mülkiyet stok toplamı ayrı gösterilir. Açık sayım güncel kapsamı kullanır; kapanınca sonuç saklanır. Sayım farkı otomatik stok düzeltmez.
- Gün sonu, yerel tarayıcı tarihine göre bugünkü satış/ödeme hareketlerini; tüm kayıtların açık hesaplarını ayrı gösterir. Nakit karşılaştırması açılışı 0 olan örnek gün içindir. Gider, önceki gün kasa devri, kasa transferi ve kilitli kapanış yoktur.
- Belge durumu örnek işlem özeti olarak belirtilir; resmî fatura üretilmez. Güncel örnek fiyat değişse de kesin satış satırları değişmez.

## Testler ve açık kapsam

Testler için Node ve npm gerekir: bu klasörde `npm ci`, sonra `npm test`. jsdom yalnız geliştirme/test bağımlılığıdır; uygulamanın çalışma bağımlılığı değildir.

22 test ve yerel HTTP yanıtı doğrulandı. [Ayrıntılı sonuç](TESTLER.md). Görsel gerçek tarayıcı testi güvenlik politikası erişim engeli nedeniyle açık.

Kimlik doğrulama, kullanıcı rolleri, çok işletme izolasyonu, tam çevrimdışı senkronizasyon, toplu aktarım, rezervasyon, parti stok, transfer, metal hesap, ek tahsilat, tamir kabulü, sipariş, şube, toptan, üretim, RFID, terazi ve entegrasyonlar yoktur. Evrensel cihaz desteği veya mevzuata uygunluk iddiası yoktur. Genel emanet/rehin saklama hizmeti eklenmedi.

## Sonraki denemenin amacı

Gerçek kuyumcuya örnek işlemi yaptırıp kullandığı terimleri, gereken alanları, ödeme/teslim ilişkisini ve hatalı girişte ne beklediğini kaydedin. Belgelerdeki varsayımları onaylanmış sektör kuralı saymayın. Prototip, bu görüşmeyi somutlaştırır; canlı kullanıma geçiş için gerekli çalışmalar çalışma planında açıktır.

## Barkod, fiyat etiketi ve güncel kur

Ana ekran ürün kaydı ve okutmaya odaklanır. Okuyucu mevcut barkodu klavye + Enter gibi girebilir; fiziksel uyumluluk henüz denenmedi. Barkod yoksa uygulama benzersiz MZ kodu hazırlar. Bilinmeyen okutma yalnız form açar; kayıt onayı olmadan stok yaratmaz.

Etiket Code 128, ürün adı, brüt gram, milyem, varsa taş kökeni, isteğe bağlı fiyat ve örnek ibaresi içerir. Tasarım 60 × 32 mm; basılan etiketin gerçek okuyucuyla okunması ve yazıcı kağıt profili doğrulanmalıdır. Baskı düğmesi tarayıcı yazdırma penceresini çağırır; geçmişe başarılı baskı değil, sonucu doğrulanmamış yazdırma isteği kaydeder. Barkod kalıcıdır; fiyat değişirse basılı etiketi yeniden hazırlaman gerekir.

Üç fiyatlandırma yöntemi:

1. Elle belirlenmiş sabit TL tutarı.
2. Metal gramı × kullanıcının bu milyeme ait TL/gram satış fiyatı + sabit işçilik.
3. Metal gramı × milyem / 1000 × XAUS has altın TL/gram göstergesi + sabit işçilik.

[XAUS API açıklaması](https://xaus.com/api/) uyarınca bu veri gösterge spot fiyattır; kuyumcu alış/satış kotasyonu değildir. Deneme hesabı içindir; gerçek satış/ödeme veya sözleşme değerlemesinde kullanılmaz. Altın verisi 60 saniye, TL dönüşümündeki döviz verisi 12 saate kadar önbelleklenebilir. Bu nedenle bütünüyle anlık TL kuyumcu kuru olduğu söylenmez. Ticari kullanımdaki gerçek kaynak ve sözleşme seçimi açık kalır.

“Güncel gösterge kurunu getir” bir HTTPS GET isteği gönderir. Ürün/müşteri verisi gönderilmez; tarayıcının olağan ağ bilgileri servise gider. Referer gönderilmez, kimlik bilgisi/anahtar yoktur. Manuel yöntemler internetsiz çalışır. Birim, veri durumu ve zaman kontrol edilir; bayat/belirsiz veri reddedilir. 5 dakikadan eski kurla yeni hesap kaydedilmez; veri uydurulmaz. Bu süre prototip politikasıdır.

Güncel kur yönteminde her okutma otomatik geçici fiyat hesaplar. İlk kayıt fiyatı yeniden yazılmaz. Kullanıcı gram, saflık veya işçilik kuralını değiştirmek isterse Fiyatlandır ekranından bir kez kaydeder. Elle ve gram fiyatı yöntemleri sabit kalır. Hesap girdileri ve kullanılan kur anlık görüntüsü ürün/giriş kaydında, satış kesinleşince satış satırında saklanır. Sonradan kur değişimi geçmiş satışları değiştirmez.

## Tek okutma standardı — 2 Ekim 2026

**3 Ekim güncellemesi:** Kur panosu artık seçilmiş ürünün fiyat hesabına bağlanabilir. Ürün formunda **Mağaza satış kuruna bağla** seç; ilgili kur ve işçilik yöntemini belirle. Ayarlı gram, has gram ve tek adet ziynet hesapları ayrıdır. İşçilik dahil, metal gramı başına TL veya isteğe bağlı ürün başına ek TL seçilir. Kur değişince yeniden okutma yeni fiyat verir. Eski kayıtlar otomatik taşınmaz. [Teslimat ve sınırlar](../belgeler/11-urun-kur-baglantisi-teslimati.md). Aşağıdaki 2 Ekim notları önceki durumdur.

Kur panosu ve görünüm güncellendi: gece mavisi gezinme, sıcak zemin, kehribar ana butonlar. Metal, ziynet ve döviz için 13 alış/satış satırı var. **Kur gir** ile elle mağaza fiyatı kaydedilir. Birim ve kayıt zamanı görünür. Ana ekran bilezik, çeyrek ve dolar satışını özetler. Mağaza panosu ürün fiyat kuralını değiştirmez; canlı çoklu piyasa kaynağı henüz bağlı değil. Ayarların has göstergeden hesap karşılığı ayrı açılır bölümdedir. [İhtiyaç ve tasarım kararları](../belgeler/09-kur-panosu-ve-tasarim-dili.md).

Yeni ürün formu güncel kur yöntemini varsayılan seçer. Metal gramı, milyem ve sabit TL işçilik ürüne bir kez kaydedilir. Ürün çalışma alanında barkod + Enter ile aynı kayıt bulunur ve güncel kur hesabı, kaynak zamanı ve tutar otomatik gösterilir. Sonuç ana ekranda görünür; giriş alanı sonraki ürüne hazır olur. Eski kayıtlı fiyat güncel hesap yerine sunulmaz.

Eski manuel/gram fiyatlı kayıtlar korunur; işçilik tahmin edilmez. Bunları Fiyatlandır ekranından bir kez güncel kur yöntemine geçir. Sabit fiyat isteyen ürünün yöntemi açıkça ayrı kalır.

Gösterge veri en fazla 60 saniye ortak önbellekten paylaşılır; veri zamanı yine kontrol edilir. Kur servisi yanıtı veya fiyat kuralı geçerli değilse güncel fiyat ve bu fiyatla sepet eylemi durur. Arka arkaya okutmalarda geciken eski yanıt son okutulan ürünü değiştiremez. Sorgu stok, müşteri hesabı ve kayıt fiyatını değiştirmez.

Dinamik fiyatlı etikette tutar varsayılan kapalıdır. Açarsan basılan tutar kayıt anı fiyatı olarak belirtilir; kağıttaki fiyatın güncel kurla değişmesi mümkün değildir.

Sepete alınan hesap onay adayıdır. Kesinleştirmede ürün uygunluğu, fiyat kuralının değişmemesi, hesap tutarı ve kurun 5 dakikadan eski olmaması kontrol edilir. Süresi geçmiş satır yeniden okutulmalıdır; fiyat sessizce değiştirilmez. Kesinleşmiş satış kullanılan kur/işçilik/tutarı saklar. Saha ve ticari kur kaynağı doğrulaması açık kalır.
