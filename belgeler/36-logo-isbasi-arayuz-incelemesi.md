# Logo İşbaşı referansı: çalışma konforu ve tasarım incelemesi

**Sonraki kullanıcı kararı:** Kullanıcı bu resimlerin yıllar önceye ait olduğunu belirterek Logo referansını bıraktı. Bu belge tarihsel incelemedir; ana tasarım referansı değildir. WOLVOX Cloud görüntüsü ve güncel yurt içi/yurt dışı kaynak araştırma yöntemi [37 numaralı kayıtta](37-guncel-arayuz-arastirma-yontemi.md).

8 Ekim 2026. Kullanıcı üç ekran görüntüsü gönderdi; Logo uygulamasındaki temiz, ferah ve rahat çalışma düzenini kendi uygulamasında istedi. Bu belge inceleme ve tasarım önerisidir; ürün arayüzü henüz bu önerilerle değiştirilmedi. İnceleme, verilen görseller ve resmî kaynaklar ile ilgili mevcut kod/CSS üzerinde yapıldı. Canlı veri veya süreç değiştirilmedi.

## Kanıtın sınırı

Görüntüler Logo **İşbaşı** arayüzüne aittir: alış faturaları listesi, gelen e-faturalar seçme penceresi ve perakende satış faturası formu. Görsellerde 2020 tarihli kayıtlar var; bu, ekranın hangi yazılım sürümünden veya hangi tarihte alındığını tek başına kanıtlamaz. Güncel giriş yapılmış bütün Logo ekranlarına erişilmiş değildir.

Görüntüde görülen yerleşim ile davranış farklıdır. Tablo başlığındaki ok sıralama imkânını düşündürür; gerçek sıralama algoritması test edilmedi. Penceredeki kapanma simgesi görülüyor; Escape, odak kilidi, klavye seçimi veya kaydedilmemiş formu koruma davranışı bu resimlerden doğrulanamaz. Hover/odak rengi, sayfa büyütmesi ve işletim sistemi ölçeklemesi kesin bilinmiyor. Aşağıdaki ölçüler Logo CSS değerleri değil, bizim uygulama için önerilen başlangıç değerleridir.

İkinci görselde ekranın karartılmış olması modal arka planından kaynaklanır. Bu görseldeki soluk arka plan renkleri normal tema paleti olarak örneklenmedi. Kişi/firma/fatura bilgileri tasarımın konusu değildir; belgeye kopyalanmadı. Kullanıcının geçici dosyalardaki ekran görüntüleri Git'e eklenmedi.

## Üç ekrandan çıkan temel ilke

Konforun ana nedeni bütün alanları büyütmek değil, **görevleri düzenli bir yüzeyde bir araya getirmek**. Geniş boşluk, düşük bilgi yoğunluğu anlamına gelmiyor: satırlar kompakt; çalışma alanı geniş; ilgili bilgiler aynı hizaya geliyor. Tekrarlanan yerleşim, kullanıcının her bölümde yeniden arama ihtiyacını azaltıyor. Bu bir tasarım değerlendirmesidir; gerçek kullanıcı süresi ölçümü değildir.

### 1. Alış faturaları listesi

| Görülen ayrıntı | İşe yarayan ilke | Bizim uygulama için karşılık |
| --- | --- | --- |
| Koyu sol menü, açık içerik | Gezinme ile çalışma yüzeyi ayrılıyor | Grafit menü, beyaz çalışma yüzeyi; aktif bağlam belli |
| Alışlar altında alt menü | İlişkili ekranlar aynı yerde | Mevcut Mağaza/Muhasebe ayrımı korunarak ilgili işler birlikte gösterilebilir |
| Kısa başlık üstte | Sayfanın neresi olduğu hemen anlaşılır | Tek ana başlık; büyük slogan veya fazladan adım navigasyonu eklenmez |
| Geniş arama, sağda detaylı arama/yeni kayıt | Sık iş açıkta, ayrıntı gerektiğinde | Arama solda; tek ana işlem sağda; kapsamlı filtreler açılır bölüme |
| Excel aktarımı ayrı işlem | Veri üzerinde işlem ile yeni kayıt ayrışıyor | İndirme ikincil işlem; kapsamı tüm kayıtlar/filtre sonucu açık olmalı |
| Açık gri sütun başlığı | Kolonlar tanımlı, içerik baskın | İnce başlık yüzeyi; gereksiz büyük harf ve harf aralığı azaltılır |
| Tarih, unvan, numara, vade, tutar ayrı kolonlar | Bir bakışta yatay karşılaştırma | Fiş no/tarih/cari/tür/tutar/durum yerleri tüm benzer listelerde tutarlı |
| Tutar ve kalan tutar yan yana | Muhasebe kararına gereken fark açık | Cari alacak/borç/kalan aynı birimde gösterilir; birimler karıştırılmaz |
| Sarı/yeşil metinli durum rozetleri | Önemli durum, küçük yüzeyde ayrılıyor | Bekleyen/iptal/kapalı gibi gerçek durumlar; renk yanında metin |
| Satır içindeki küçük işlem simgeleri | İşlem kayıt bağlamında | Kısa “Detay” / “İşlemler” erişimi; simge tek başına anlaşılmak zorunda değil |
| Sayfa boyutu, sayfalama, kayıt sayısı altta | Liste gezinmesi sabit yerde | Tablo alt çubuğu; açık toplam ve gösterilen aralık |
| Az kayıt olduğunda aşağıda boş alan | Ekran sırf dolsun diye kutu eklenmiyor | Boş alan doğal; anlamsız özet kartı/slogan eklenmez |

Bu görüntünün üst bölümü tam görünmediği için global üst çubuk hakkında bu resimden ayrıca karar çıkarılmadı. Çok dar tutar/durum kolonlarında metin kesilmesi görülüyor; bunu olumlu bir özellik olarak kopyalamıyoruz. Kritik finansal değerlerin kesilmemesi, gerekiyorsa kontrollü yatay kaydırma öncelikli.

### 2. Gelen e-faturalar seçim penceresi

- Pencere tek iş etrafında kurulmuş: kayıtları bulmak ve seçmek. Arkadaki form hâlâ bağlam olarak görünüyor; yeni ayrı ekran gerekmiyor.
- Başlık, kapanma simgesi, kısa sınır açıklaması ve arama/filtre şeridi yukarıda. Tablo gövdesi kendi içinde kayıyor. Seçim alanı ile ana sayfa birbirine karışmıyor.
- “Maksimum 100 kayıt” açıklaması kullanıcıya sınırı görünür kılıyor. Bizde de sayfa boyutu veya baskı işi sınırı açık olmalı; görünmeyen kırpma yapılmamalı.
- İlk kolon onay kutuları, devamında işlemler ve kayıt alanları. Başlık kutusu görülüyor; “tüm kayıtları mı, görünen sayfayı mı seçiyor?” davranışı bilinmiyor. Bizim seçim kapsamı açık yazılmalı.
- “Senaryo” ve “Durum” filtreleri aynı hat üzerinde. Nadir aramalar “Detaylı arama”ya bırakılıyor. Bizim ürün/cari seçicilerinde sık filtrelerin öncelik sırası korunmalı.
- Seçili satır bir arka planla belirtiliyor. Seçim ve fareyle üzerine gelme durumu görsel olarak ayrılmalı; klavye odağı da kaybolmamalı.
- Kabul/ret metinleri okunuyor; renk yalnız yardımcı. Ret notu aynı tablonun içinde yer alıyor.
- Görselin altı kesik; seçim onayı ve footer davranışını gördüğümüzü iddia etmiyoruz.

Bizim aday kullanımımız: ürün, cari, fiş ve ödeme hesabı seçimi. Aynı pencere şablonu kullanılabilir: başlık → arama/filtre → sonuç tablosu → seçili kayıt özeti → onay/vazgeç. Gerekli bilgileri saklamadan aşırı geniş ve uzun seçim ekranları önlenebilir. Bu yeni seçiciler henüz uygulanmış değildir.

### 3. Perakende satış faturası formu

- Üstte global çubuk, altında kısa sayfa yolu/başlık ve sağa hizalı kayıt işlemleri var. Kullanıcı formun neresinde olursa olsun işlem grubunun yeri tahmin edilebilir.
- Üst form iki anlamlı bloğa ayrılmış: müşteri/adres solda; tarih/numara/döviz sağda. Alanları rastgele eşit boyutlu kutulara bölmek yerine aynı konu aynı blokta tutuluyor.
- Nadir bilgiler “Genel / e-Devlet / Diğer” sekmeleri altında. Zorunlu alanların veya hesap uyarılarının görünmez sekmede kaybolmaması gerekir.
- Adres gibi uzun metin geniş, tarih/numara alanı ölçülü. Alanın boyutu beklenen veri uzunluğuyla ilişkili.
- Müşteri ve ürün alanında seçim, temizleme ve düzenleme simgeleri var. Bunların her birinin erişilebilir adı, gerçek odak hedefi ve silme/seçim ayrımı gerekir.
- Alt bölüm geniş bir kalem tablosu: ürün, miktar, birim, fiyat, vergi, indirim, toplam aynı satır üzerinde karşılaştırılıyor. Ayrı ürün kartları yok.
- Ürün alanı geniş; sayısal alanlar dar ve sağa hizalı. Birim, fiyat ve toplamın satır boyunca konumu tutarlı.
- Ekleme düğmesi satırın yanında; silme solda. Bu yakınlık çalışma hızını destekleyebilir; yanlış silmeye karşı gerekçeli/onaylı işlem kuralları gerektiği yerde kalmalı.
- “Kaydet / Kaydet ve Yeni Ekle / Vazgeç” görünür; ancak aynı güçte çok sayıda renkli düğme önceliği zayıflatıyor. Bizde bir baskın ana işlem ve nötr ikincil işlemler daha tutarlı olur.
- Görselin altındaki toplam/ödeme alanı tam görülmüyor; hesap veya ödeme davranışı için çıkarım yapılmadı.

Bizim Mal alışı ekranına iki bloklu başlık ve geniş kalem tablosu uyar. Tezgâh için kullanıcının önceki kararı korunur: tek ürün tablosu, “Ödemeye geç”, ayrı ödeme penceresi. Logo fatura formundaki KDV/e-Devlet alanları, bizim uygulamada var olmayan resmî fatura işlevleri gibi eklenmez veya taklit edilmez.

## Mevcut uygulamada kaynak üzerinden görülen farklar

Gerçek tarayıcı yeniden ölçülmedi; bunlar ilgili kod/CSS tanımlarıdır. Sonradan gelen CSS ve ekran genişliği sonucu etkileyebilir.

| Kaynak | Mevcut tanım | Düzenleme yönü |
| --- | --- | --- |
| `tasarim.css` | Sol menü 226 px, geniş ekranda 248 px | Gerçek menü metinleriyle 200–220 px adayı; isimler kesilmeden kontrol |
| `tasarim.css` | Ana alan yatay 36 px, üst 30 px; h1 30 px | Daha kompakt 20–24 px başlık, 20–28 px çevre boşluğu adayı |
| `tasarim.css` | Kur şeridi min-height 74 px | Ortak kur bilgisi korunarak yüksekliği azaltma; tarih/bayatlık uyarısı kalır |
| `calisma.css` | Ürün tablosu satır yüksekliği 74 px | Gerekli küçük görsel/iki satır bilgiyle 52–60 px adayı; finans listesi ayrı yoğunluk |
| `tasarim.css` | Genel tablo hücresinde 16 px dikey padding | Finans listelerinde 40–48 px toplam satır hedefi; dokunmatik kullanım ayrıca |
| `form.css` | Izgara aralığı 18×20 px; alan başına 16 px alt boşluk | Tekrarlanan form yapısını konu bloklarıyla sıkılaştırma |
| `tasarim.css` | Panel transparan ve çerçevesiz | Çok sayıda kutu yerine tek beyaz çalışma yüzeyi; sınırlar hizalama ile belli |
| `sayfalar/Fisler.tsx` | Başlığın sağında başlangıç/bitiş/no/temizleme | Başlık ve arama/filtre araç şeridini ayrı tutma |
| `sayfalar/Cariler.tsx` | Kart, mutabakat, açılış, al/ver, ekstre dikey akıyor | Sık kullanılan özet/ekstre görünür; ikincil işlemler kontrollü açılır bölümler |

“Daha küçük” kendi başına kalite ölçütü değildir. Okunabilir yazı, hata metni, altın hassasiyeti, gerçek kur zamanı, fiş ilişkisi ve rol denetimi azaltılmaz. Mobilde aynı yoğun masaüstü tabloyu zorlamak yerine görünür temel alanlar ve kontrollü detay gerekir.

## Önerilen ortak tasarım sözleşmesi

Bu bölüm uygulama önerisidir; bütün ölçüler gerçek ekran değerlendirmesinden sonra kesinleştirilir.

1. Renk: grafit sol menü; hafif gümüş sayfa arka planı; beyaz çalışma yüzeyi; mevcut altın `#d4af37` yalnız aktif seçim ve birincil işlem. Logo'nun kırmızısı kullanıcı tercihi olarak kabul edilmedi.
2. Başlık: tek kısa sayfa adı; gerekliyse kısa geri yolu. Her sayfaya üstte üçlü adım şeridi, büyük görsel veya slogan eklenmez. Mevcut raster görseller yeniden çizilmez; küçük ve işlevi gölgelemeyen kullanımı değerlendirilir.
3. Araç şeridi: solda arama; yanında sık kullanılan filtre; detaylı filtre açılır. Sağda bir ana işlem, ikincil indirme/diğer işlemler. Filtre uygulandığında aktif filtre ve sonuç sayısı görünür.
4. Tablo: aynı başlık/row/hover/selected/focus dilini paylaşır. Kimlik alanı geniş; para ve gram sağda; sayı karakterleri eşit genişlikte; birim ve işaret açık. Yalnız renk değil durum metni de vardır. Tablo toplamı farklı birimleri toplamaz.
5. Form: üst bölüm konuya göre iki blok; alt bölüm kalem tablosu; gerekli hesap özeti ve onay işlemi aynı yerde. Label/hata/yardım metni için sabit ve tutarlı alan kullanılır.
6. Pencere: odak, Escape, kaydırma, başlık/alt işlem alanı ve kapanışta veri koruma ortak kurallara bağlanır. Sadece güzel görünen bir kutu yeterli değildir.
7. İşlem güvenliği: yükleniyor/boş/hata ayrı durumlar; çift gönderme engeli; sonucu belirsiz işlem taslağı korunur; hesap/kur değişiminde onay istenir. Bunlar tasarımla birlikte görünür kalır.
8. Erişilebilirlik: anlamlı ad, klavye sırası, görünen odak, yeterli kontrast ve dokunma hedefi. Ekran görüntüsündeki küçük ikon veya soluk yazı aynen ölçüt alınmaz. Bu belge bir erişilebilirlik testinin geçtiğini iddia etmez.

## Yeniden tasarımın uygulanma sırası ve kabulü

İlk uygulama adayı **Fişler**: gerçek muhasebe tablosu, tarih filtreleri, durumlar ve detay işlemleri bulunduğu için ortak liste dilini somut olarak değerlendirmek kolay. Bunun ardından Cariler; sonra Mal alışı ve diğer muhasebe listeleri. Ortak dil kabul edildikten sonra ürün/etiket/Tezgâh aynı sistemle uyumlandırılır. 17 ekranı aynı anda değiştirip kıyaslamayı zorlaştırmak yerine bir temsilci liste ve bir temsilci form üzerinde sonuç görülür.

Bir ekranın kabulü: gerçek kayıtta tutarlar kesilmez; başlık/filtre/ana işlem hemen bulunur; boş/hata/yükleme durumu tutarlı; uzun isim ve negatif bakiyede bozulmaz; ekran daralınca kontroller üst üste binmez; klavye işlemi ve korunması gereken taslak çalışır. Kod/API/DOM kanıtı ile gerçek tarayıcı piksel/dokunma değerlendirmesi ayrı raporlanır. Önceki tarayıcı otomasyonu engeli dolanılmaz.

## Yararlı ek ekran görüntüleri

Her kategori için bir görüntü yararlı, ancak sadece ilk sayfayı göstermek bütün davranışı anlatmaz. Öncelikli referanslar:

- Müşteri/tedarikçi listesi ve bir cari detay/ekstre ekranı.
- Kasa/banka listesi ve tahsilat/ödeme formu.
- Stok/ürün listesi ve ürün kartı.
- Alış formunun tamamı, özellikle toplam ve ödeme bölümü.
- Rapor ekranı ve açılmış detaylı filtre bölümü.
- Bir doğrulama hatası, boş liste ve mümkünse dar ekran görünümü.

Bu üç ekran, ortak liste/forma ilk yönü vermek için yeterli; ek görseller bunun ayrıntılarını doğrular. Diğer kategorilerin arayüzünü internetten gördüğümüzü varsaymıyoruz.

## Resmî araştırma

[Logo'nun resmî İşbaşı ürün sayfası](https://www.logo.com.tr/urun/logo-isbasi) fatura yönetimi, cari/Excel/ekstre ve stok işlevlerini anlatıyor. Bu bilgiler ürünün iş alanlarını doğrular; ekranın bütün etkileşimlerini veya güncel piksel yerleşimini doğrulamaz. Pazarlama sayfasının kolay kullanım iddiaları bağımsız kullanıcı testi olarak alınmadı.

[Logo destek sayfası](https://www.logo.com.tr/logo-destek-merkezi/satis-destegi) İşbaşı için resmî siteyi işaret ediyor. `isbasi.com` ana sayfa ve bir eğitim içeriği bu araştırmada web okuma aracıyla açılamadı. Bu yüzden o sayfalardaki bütün içeriğin okunduğu veya güncel kapalı ekranların incelendiği iddia edilmez. Resmî ürün sayfasındaki kamuya açık bilgilerle kullanıcı görselleri ayrı kanıt olarak tutuldu.

Bu görev salt inceleme/belge düzenlemesidir. Başarılı 43 dosya/318 test paketi yeniden çalıştırılmadı; yeni test/build sonucu ileri sürülmez. Yeni arayüz kodu yazılmadı. Kullanıcının sürekli commit talimatı gereği inceleme ve devir güncellemesi commit edilir.
