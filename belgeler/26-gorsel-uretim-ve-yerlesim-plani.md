# Görsel üretim ve yerleşim planı

Tarih: 7 Ekim 2026. İlk sürüm üretim öncesi plandı. Kullanıcının “devam et” talimatıyla aşağıdaki üretim ve entegrasyon aşaması uygulandı.

## Kullanıcı kararları

- Ürün listesi kompakt kalacak.
- Kullanıcı şimdilik kendi ürün fotoğraflarını kullanmayı planlamıyor.
- Görsel dil, üretilecek gerçek raster görsel dosyalarıyla geliştirilecek. Kodla çizilen kategori SVG'leri geçici; yeterli görsel üretim planı olarak kabul edilmiyor.
- Her sayfa için kullanılacak görseller önce listelenecek; üretim ve sayfalara yerleştirme sonraki aşama.
- Ana palet altın sarısı ve gümüş gri. Ek başlık ve sloganlar geri getirilmeyecek.
- Kategoriler arasında geçişte tablo boyutlarının değişmesi kullanıcı tarafından bildirildi. Yerleşim tutarlılığı ayrıca ele alınacak; görsel eklemek bu sorunu tek başına çözmez.

## Ortak sanat yönü

Öneri: fotoğraf gerçekliğinde nesneler, yumuşak stüdyo ışığı, fırçalanmış gümüş ve sıcak altın malzemeler, sakin açık gri yüzeyler. Aynı ışık yönü, kamera açısı ve gölge yoğunluğu korunacak. İnsan, yazı, logo, fiyat ve rastgele sayı üretilmeyecek. Kategori görselleri temsili olacak; gerçek stok parçasının modeli gibi sunulmayacak.

Kompakt listelerde 40–48 CSS piksel kategori görselleri; işlem sayfalarında yaklaşık 96–144 piksel nesne kompozisyonları; boş durumlarda yaklaşık 160–220 piksel görseller kullanılabilir. Bunlar başlangıç yerleşim hedefleridir. Giriş ekranı daha geniş bir sahne taşıyabilir. Görseller için önceden ayrılmış alan, sabit en-boy oranı ve ortak çerçeve kullanılacak.

## Sayfa envanteri ve üretim listesi

Envanter `uygulama/src/web/App.tsx` içindeki 17 sayfa rotası ve giriş ekranına dayanır. Aşağıdaki yerleşimler öneridir; mevcut özelliklerin tamamlandığı anlamına gelmez.

| Sayfa | Üretilecek görsel | Yerleşim ve amaç |
| --- | --- | --- |
| Ürün ekle | Hassas terazi üzerinde tek altın parça ve boş ürün etiketi | Form yanındaki küçük ürün önizlemesi; kayıt işini tanımlar |
| Ürün listesi | Bilezik, yüzük/alyans, kolye/zincir, küpe, ziynet, has/hurda ve genel ürün olmak üzere 7 ayrı kategori görseli | Satır başında sabit küçük görseller; kategorileri hızlı ayırt ettirir |
| Barkod ve etiket | Markasız etiket yazıcı, beyaz kuyumcu etiketi şeridi ve tek takı | Seçim yokken hazırlık alanı; seçimden sonra gerçek barkod önizlemesi öncelikli |
| Tezgâh | Barkod okuyucu ve tek parçalık takı sunum tepsisi | Boş sepet / okutma alanı; satış başlayınca küçülür veya çekilir |
| Kurlar | Altın külçe ve dolar/euroyu temsil eden küçük metal jeton kompozisyonu | Küçük sayfa motifi; fiyat tablosunun üstünde geniş sahne kullanılmaz |
| Stok sayımı | Bölmeli takı sayım tepsisi, küçük okuyucu ve kontrol kartı | Sayım başlatma alanı ve başlangıç boş durumu |
| Mal alışı | Açık takı teslim kutusu, mühürsüz belge ve terazi | Tedarikçi/teslim bölgesindeki küçük kompozisyon |
| Muhasebe genel görünüm | Açık hesap defteri, altın ve gümüş metal parçalar | Genel görünümü tanımlar; alt bölümlerin küçük görselleri menü kartlarında yeniden kullanılabilir |
| Cari defter | Yan yana iki hesap defteri ve birbirine uzanan metal bağlantı | Cari seçilmemişken detay alanı; gerçek kişi portresi kullanılmaz |
| Kasa ve gün sonu | Açık kasa çekmecesi, sayım tepsisi ve hesap makinesi | Gün sonu karşılaştırmasının yanında küçük motif |
| Kasa ve banka hesapları | Kasa kutusu ile banka kasası arasında metal bağlantı | Hesap/transfer alanındaki küçük motif |
| POS ve taksitler | Markasız POS terminali, kart ve bölümlenmiş ödeme jetonları | Bekleyen tahsilat / POS özeti yanında küçük motif |
| Gelir ve giderler | Hesap makinesi, boş gider belgeleri ve altın/gümüş giriş-çıkış nesneleri | Gelir/gider çalışma alanını tanımlar |
| Dönem kapanışı | Kapatılmış hesap defteri, takvim yaprakları ve küçük kilit | Kapanış özeti yanında; işlemin kilitleme anlamını destekler |
| Raporlar | Hassas terazi, altın külçe ve sade metal analiz blokları | Rapor özeti yanında küçük motif; gerçek grafikler uygulama verisinden çizilir |
| Fişler | Düzenli belge destesi, dosya klipsi ve arşiv tepsisi | Boş işlem listesi veya belge detayındaki küçük motif |
| Ayarlar | Kalibrasyon ağırlığı, ayar düğmesi ve küçük etiket rulosu | Bölüm girişinde küçük motif; kullanıcı/yedek bölümlerine türevler |
| Giriş / ilk kurulum | Sakin kuyumcu çalışma tezgâhı; takı tepsisi, terazi ve etiket rulosu | Giriş formunun yanında daha geniş marka sahnesi |

## Tamamlayıcı görseller

- Ürün araması sonuçsuz: boş takı tepsisi ve büyüteç.
- Etiket seçimi boş: tek boş etiket ve baskı rulosu; ana etiket görselinden türetilebilir.
- Cari seçimi boş: kapalı hesap defteri; cari kompozisyonundan türetilebilir.
- Fiş veya rapor verisi boş: boş arşiv tepsisi; belge kompozisyonundan türetilebilir.
- Yedekleme: gümüş veri kasası ve altın anahtar.
- Kullanıcı yönetimi: kimlik kartı ve küçük güvenlik anahtarı.

Boş durum görselleri, sayfanın ana kompozisyonuyla aynı anda tekrar tekrar gösterilmeyecek. Menü ikonları ve küçük kontrol simgeleri vektör olarak kalabilir; üretilen görseller nesne ve sahne katmanıdır.

## Gerçek veriden üretilecek arayüz görselleri

Code 128 barkodlar mevcut barkod verisinden üretilecek. Kur grafikleri, stok dağılımı, tahsilat akışı, kâr ve gider grafikleri ancak yeterli gerçek veriyle uygulamada çizilecek. Görsel üretim modelinden barkod, fiyat, tarih, tablo veya finansal grafik alınmayacak.

## Üretim sırası

1. Bilezik, kolye ve etiket çalışma alanı: sanat yönü için ilk örnekler.
2. Aynı sanat yönüyle kalan kategori görselleri; ürün ekle, ürün listesi ve etiket sayfaları.
3. Tezgâh, kurlar, stok sayımı ve mal alışı kompozisyonları.
4. Muhasebe sayfaları, ayarlar ve giriş ekranı.
5. Ana kompozisyonlardan boş durum ve alt bölüm türevleri.

## Yerleşim ve teslim koşulları

- Aynı sayfanın kategori sekmelerinde ortak tablo dış genişliği, araç çubuğu konumu, sütun başlangıçları ve satır ölçüleri belirlenmeli. Farklı iş yapan sayfalardaki sütunlar ayrı değerlendirilmeli.
- Görsel yüklenirken ya da kategori değişirken ayrılan alan değişmemeli. Görsel boyutu, doğal dosya boyutuna bağlı bırakılmamalı.
- Satır içi görseller kare; sahne görselleri ortak en-boy oranında hazırlanmalı. Küçük nesnelerde şeffaf arka plan tercih edilmeli.
- Ana üretim dosyaları korunmalı; kullanım türevleri uygun çözünürlükte WebP/PNG hazırlanmalı, sayfalar arasında tekrar kullanılan dosyalar paylaşılmalı.
- Metinler gerçek arayüzde tutulmalı, görsele gömülmemeli. Küçük ölçekte nesnenin anlaşılması, kontrast ve kırpılma ayrıca kontrol edilmeli.
- Sayfalara entegrasyon öncesinde görseller topluca bir örnek panoda karşılaştırılmalı. Nihai tablolarda ve küçük ekranlarda yerleşim kontrolü tamamlanmadan görsel düzen doğrulanmış sayılmamalı.

## Açık doğrulamalar

Tablo esnemesinin hangi geçişlerde görüldüğü henüz tarayıcıda ölçülmedi. Kaynakta otomatik tablo yerleşimi ve tekil/parti sekmelerindeki farklı sütun sayısı görüldü. Ürün sekmeleri aynı beş sütun ve ortak colgroup ölçülerine geçirildi; kurlarda Altın/Döviz filtreleri ortak sabit sütunları kullanıyor. Ana sayfa genişliği ortaklaştırıldı, kaydırma çubuğu için sabit alan ayrıldı, ürün görselleri ve satırların ölçüleri sabitlendi. Tarayıcıdaki piksel ölçümü ve görsel son kontrol henüz doğrulanmış değildir.

## Üretim ve entegrasyon kaydı

- Yerleşik image_gen aracıyla 27 ayrı görsel üretildi: 7 kategori, ürün listesi dışındaki 16 uygulama sayfası, giriş, arama boş durumu, yedek ve kullanıcı yönetimi.
- Ürün listesi genel tepsi görselini başlıkta, kategori görsellerini satırlarda kullanır. Muhasebe bölüm bağlantıları ilgili sayfanın kompozisyonunu yeniden kullanır. Ayarların kullanıcı/yedek bölümleri kendi görsellerini kullanır.
- Raster görseller tüm 17 sayfa rotasının başlık bileşenine bağlandı. Giriş ekranına ayrı sahne ve küçük ekrana uyumlu yerleşim eklendi. Ek başlık veya slogan eklenmedi.
- Görseller topluca `output/gorsel-uretim/gorsel-panosi.jpg` üzerinde incelendi. Kaynaklar `output/gorsel-uretim/kaynaklar/`, tam istemler ve yollar `output/gorsel-uretim/manifest.json`, ölçümler `dosya-olculeri.json` içindedir.
- Arayüzde kullanılan 27 WebP dosyası toplam 639.412 bayt. Kategoriler 128 piksel, sayfa kompozisyonları 384 piksel, giriş 800 piksel. Kaynak PNG'ler üretim paketine alınmaz. Alfa kanalının şeffaflığı kaynaklarda ve türevlerde kontrol edildi.
- Kodla çizilen takı SVG'leri raster kategori görselleriyle değiştirildi. Gerçek barkod üretimi ve veriden çizilen kur grafikleri korundu.
- Tarayıcı otomasyonuna erişim bulunmadığından gerçek uygulama ekranının görsel/piksel doğrulaması tamamlanmış sayılmadı; dosya, derleme ve DOM akış kontrolü ayrı raporlanır.
- Son doğrulama: `npm run build` geçti. `npx vitest run --maxWorkers=2` ile 30 dosyada 263 test geçti; ürün sekmesi geçişlerinde sütun şablonu ve etiket seçiminin korunması da kapsamda. Normal test çalışmasında 11 test yalnız 5 saniyelik süre sınırına takılmıştı. Test süre sınırları korunarak varsayılan işçi sayısı 2 yapıldı.
- 27 kullanım dosyasının tamamı Vite'ın `/assets/gorseller/` yollarında HTTP 200 ve `image/webp` içerik türüyle kontrol edildi. Önceki `/src/web/assets/` denemeleri Vite kökü nedeniyle HTML döndürdü; bu yanıtlar görsel doğrulaması olarak kabul edilmedi.
- Üretim JavaScript paketi 517,78 kB; daha önce de bulunan 500 kB paket uyarısı devam ediyor. Görsel dosyalarının küçültülmesi bu ayrı JavaScript bölümleme ihtiyacını kapatmaz.

## Ürün çalışma alanının sadeleştirilmesi — 7 Ekim 2026

- Kullanıcı isteğiyle üç adımlı yatay ürün navigasyonu kaldırıldı. Ürün ekle, ürün listesi ve barkod/etiket geçişleri sol menüden yapılır. Başlıklardaki yinelenen geçiş ve yazdırma düğmeleri kaldırıldı; etiket yazdırma önizleme alanında kalır.
- Ürün formu ürün bilgileri, ölçü/satış ve stok girişi sırasına düzenlendi. Geniş ekranda ürün adı/grup/barkod aynı satırda; ayar/gram ve fiyat yöntemi/değer ikili satırlardadır. Toptancı alanları yalnız ilgili kaynak seçilirse açılır.
- Temsili kategori görseli, girilen ürün bilgileri ve gerçek kurdan hesaplanan fiyat sağdaki özette gösterilir. Dar ekranda özet formun altına geçer. Otomatik barkod kaydedilmeden gerçek bir barkod gibi gösterilmez.
- Kaydet, temizle/kapat ve silme işlemleri formun ortak alt alanında toplandı. Son kayıt durumu burada gösterilir; kaydedilen ürünü silme ve etiket seçiminin korunması devam eder.
- Fiyat yöntemi ve varsayılan değer açıklaması artık gram girilmeden de seçilen gruba göre belirlenir.
- Derleme ve ürün ekleme/düzenleme/silme/etiket dahil 18 arayüz testi geçti. Tarayıcıda gerçek piksel ve küçük ekran görsel kontrolü hâlâ açık doğrulamadır.
