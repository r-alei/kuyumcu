# MİZAN — uygulama ihtiyaçları ve geliştirme planı

3 Ekim 2026 · Güncel işlev kapsamı ve mühendislik incelemesi

**Uygulama güncellemesi:** A paketinin ilk teslimatı yapıldı: ürün–mağaza kuru bağlantısı, gram/has/adet hesabı, seçilebilir TL işçilik ve sepet doğrulaması çalışıyor. Aşağıdaki envanter inceleme başlangıcını gösterir; kur panosunun ürüne bağlı olmadığı tespiti bu teslimatla giderildi. Has/milyem işçilik, ticari varyant modeli ve genel ondalık hassasiyet konusu açık. [Teslimat kaydı](11-urun-kur-baglantisi-teslimati.md).

## 1. Çalışma kararı

Hedef, kapsamlı kuyumcu yönetim uygulamasının günlük işlerini birbirine bağlı çalıştırmak. Barkod sorgusu ana kullanım kolaylığı olarak korunur; kapsam yalnız barkodla sınırlı değildir. Kullanıcı yetkileri, güvenilir yedekleme/geri yükleme, çok cihaz, çok kullanıcı ve şube altyapısı bu işlev geliştirme aşamasında bekleyen sonraki aşamadır. Bunlar şimdi modül geliştirmesinin ön koşulu değildir.

AltınBarkod'un kamuya açık işlevleri ve kullanıcı görüntüsü referanstır. Kapalı uygulamanın bütün ekranlarını, veri modelini ve hesap algoritmalarını incelemedik; birebir iç mimari eşdeğerliği iddia etmiyoruz. Kendi veri ve ekran düzenimizi kuracağız.

Kanıt türleri: **kodda var**, **referansta görülüyor**, **bizim tasarım önerimiz**, **iş kuralı kararı bekliyor**. Menü başlığı bir modülün tamamlandığını kanıtlamaz.

## 2. Elimizde ne var?

| Varlık | İnceleme sonucu | Kullanımı |
| --- | --- | --- |
| Araştırma ve 01–09 belgeleri | Gereksinimler, kavramsal kayıt modeli, hesap ve akış önerileri | Yeniden başlamadan bu planın dayanağı |
| HTML/CSS/JavaScript arayüzü | Ürün, kayıt, etiket, barkod sorgusu, kur, satış, iade, hesap, sayım, gün sonu | Çalışan yerel prototip |
| `engine.js` | Saf iş kuralları; stok/hesap değişikliğini tek yeni durum olarak üretme | Genişletilecek hesap ve işlem çekirdeği |
| Ürün ve etiket | Tek fiziksel parça, benzersiz barkod, gram/milyem, Code 128 | Ürün modülünün temeli |
| Fiyat | Sabit tutar; elle gram fiyatı; has göstergesiyle dinamik okutma | Yeni fiyat politikalarının temeli |
| Kur panosu | 13 elle alış/satış türü; kaynak/zaman/birim | Ürüne bağlanacak fiyat kataloğu |
| İşlem | Satış, eski altın alımı, nakit/kart, açık hesap ve bağlı iade | Genel işlem dosyasına genişletilecek |
| Stok kontrolü | Konum alanı, hareketler, kontrol bekleme, sayım | Transfer ve miktarlı stoka temel |
| Testler | 14 motor + 10 DOM testi | Mevcut davranışların regresyon kontrolü |

**Sınırlar:** Müşteri kartı oluşturma yok; iki örnek müşteri var. Tedarikçi borcu `supplierDebt` içinde, müşteri defteriyle ortak değil. Para hareketleri satış/iade içinde; bağımsız tahsilat/ödeme yok. Ürünler tekil, metal türü açık alan değil. Adet/gram partisi yok. Kur panosu ürün kuralına bağlı değil. Tamir yalnız satışın kısaltma/teslim örneği. Gün sonu canlı özet; açılış kasa, gider, banka mutabakatı ve kapanış kaydı yok. Fotoğraf, ürün varyantı, rezervasyon, sipariş ve has/pozisyon raporu yok.

## 3. Modül ihtiyaç haritası

| Kimlik | Modül | Tamamlanması gereken işler | Dayandığı modül |
| --- | --- | --- | --- |
| M01 | Tanımlar ve kartlar | Ürün grubu, metal/ayar, birim, model, müşteri/tedarikçi, kasa/banka, işçilik türleri | Ortak kayıt sözlüğü |
| M02 | Ürün ve stok | Tekil/adet/gram takip, fotoğraf, ölçü, parti, alış kaynağı, maliyet, konum, kontrol, geçmiş | M01 |
| M03 | Kur ve fiyat | Kur türü/varyant/yönü, mağaza fiyat politikası, kaynağa bağlı barkod hesabı, işçilik, indirim, adet fiyatı | M01–02 |
| M04 | Alış ve satış | Bağımsız alış, satış, değişim, eski altın, karma işlem, fiyat onayı, fiş, düzeltme/iade | M02–03, M05–06 |
| M05 | Defter / cari | Tek taraf kartında müşteri ve tedarikçi rolleri; TL/döviz/metal birimli hesap, ekstre, açılış bakiye, dönüşüm | M01, ortak hareket modeli |
| M06 | Tahsilat ve ödeme | Satıştan bağımsız ödeme, parçalı ödeme, tahsilat dağıtımı, avans/kapora, geri ödeme | M05 |
| M07 | Kasa, banka ve gider | Açılış, giriş/çıkış, iç aktarım, gider, kart alacağı, komisyon/banka aktarımı, sayılan kasa | M06 |
| M08 | Sayım ve stok hareketleri | Konum aktarımı, kapsamlı sayım, fark inceleme, gerekçeli düzeltme, parti miktarı | M02, M04 |
| M09 | Sipariş ve rezervasyon | İstek/ölçü, teklif, fiyatın kesinleşmesi, kapora, tedarik, ayırma, iptal, teslim | M02–06 |
| M10 | Tamir ve atölye | Kabul kartı, müşteriye ait eşya, fotoğraf/gram/durum, talep, aşamalar, parça/ücret, teslim | M01–02, M05–06 |
| M11 | Günlük panel ve hatırlatma | Günlük toplamlar, bekleyen tahsilat/ödeme, sipariş/tamir, vade/teslim görevleri | M04–10 |
| M12 | Raporlar | Stok ve değerleme, işlem, kasa/cari, has, maliyet/kâr, pozisyon; toplamdan kayda geçiş | M02–10, rapor tanımları |
| M13 | Müşteri fiyat panosu | Seçilmiş mağaza kurları, okunabilir TV/vitrin görünümü, veri zamanı ve bağlantı durumu | M03 |
| M14 | Belgeler ve muhasebe aktarımı | İşlem özeti, belge ilişkisi, dışa aktarım, muhasebe eşleştirmesi | M04–07 |
| M15 | Bağlantı / vadeli anlaşma | Taahhüt, vade, teslim/ödeme, açık miktar | Tanım ve kapsam kullanıcıyla netleşecek |
| M16 | Emanet / konsinye iş akışları | Kimden, ne amaçla, hangi sahiplik ve teslim koşuluyla alındığı; ayrı kayıtlar | İş ilişkisi açıklanmadan uygulanmayacak |

M15–16 referansta yer alan işlev ailelerini kaybetmemek için listededir; anlamları tahmin edilerek tek “al/ver” ekranına sıkıştırılmayacak. Müşterinin tamire bıraktığı eşya, tedarikçinin satış için bıraktığı ürün ve metal borcu ayrı ilişkilerdir.

**Dış bağlantılar:** canlı çoklu kur, gerçek POS, e-fatura ve SMS/e-posta. Ekran ve işlem kayıtları önce kurulabilir; gerçek servis bağlantısı ayrı teslimattır. Sağlayıcı erişimi/sözleşmesi hazır olmadığı için tüm işlev geliştirmesi durmaz. Resmî belge hesap ve gönderim kuralları uygulanacağı aşamada ayrıca doğrulanacak.

## 4. Ortak kayıt ve hesap düzeni

Birbirinden bağımsız modül veritabanları kurmak yerine şu ortak kayıtlar önerilir:

| Kayıt | Temel alanlar / sorumluluk |
| --- | --- |
| Taraf | Kimlik, ad, müşteri/tedarikçi rolleri, iletişim; alış/satış tarafı |
| Ürün modeli ve parça/parti | Model, metal, saflık kaynağı, gram/adet, varyant, fotoğraf, sahiplik, konum |
| Fiyat politikası | Kur türü, yön, fiyat birimi, fiyatlanan miktar temeli, işçilik yöntemi, indirim, yuvarlama sürümü |
| Kur kaydı | Tür/varyant, kaynak, alış/satış, para/miktar birimi, kaynak ve alınma zamanı |
| İşlem dosyası ve satır | Alış/satış/hizmet, taraf, ürün/miktar, hesap girdileri, onaylanan tutar, durum |
| Stok hareketi | Ürün/parti, miktar, kaynak/hedef konum, sahiplik etkisi, bağlı işlem |
| Hesap hareketi | Taraf, hesap birimi, borç/alacak yönü, miktar, vade, dayanak işlem |
| Ödeme ve dağıtımı | Tutar/birim, kasa/banka, yöntem, yön, borca veya avansa bağlantı |
| Hizmet/sipariş | Kabul, aşama, bağlı ürün/taraf, ücret/kapora, hedef ve gerçek teslim |
| Düzeltme | İlk kayda bağlantı, gerekçe, ters/düzeltici hareketler |

Has miktarı = ilgili metal gramı × beyan edilen milyem / 1000. TL ve gram bakiyeleri toplanmaz. Altın ve gümüş saf gramı ayrı birimlerdir. Rapor için anlık değerleme, mevcut borcu otomatik dönüştürmek değildir. İşçilik tutarı/has karşılığı, gram temeli ve kur yönü açıkça seçilir. Birim fiyat işçilik dahilse yeniden işçilik eklenmez.

Parada mevcut kod kuruş tamsayısı saklıyor; fiyat/gram çarpımları JavaScript sayı hesabıyla yapılıyor. Genişletmede gram ve ara hesap hassasiyeti ile yuvarlama politikası tanımlanıp ondalık hesap merkezi hale getirilecek. Geçmiş kayıtlar güncel kurdan yeniden yazılmayacak. Örnek veri geçişleri sürümlü olacak; veri sıfırlama geliştirme yöntemi olmayacak.

## 5. Teknik geliştirme yaklaşımı

Bu aşama için öneri, çalışan prototipi modüllere ayırarak ilerlemek; çerçeve veya sunucu değişikliğini işlevlerin önüne koymamak:

1. **İş kuralları:** fiyat, stok, işlem, cari, ödeme ve hizmetler ayrı modüller; DOM ve dış servisten bağımsız.
2. **Uygulama işlemleri:** kullanıcı eylemi → doğrulama → bağlı hareketler → tek kesinleştirme sonucu. İadeler ve düzeltmeler dayanakla ilişkilendirilir.
3. **Ekranlar:** modüller bazında ayrılır; mevcut `app.js` ve `inventory.js` içindeki uzun HTML/bağlama fonksiyonları büyütülmez.
4. **Saklama katmanı:** mevcut yerel depolama bir adaptör arkasına alınır. Bu aşamada sunucu/çok cihaz şartı yok; ileride aynı iş kuralları farklı depolamayla çalışabilsin.
5. **Dış servis adaptörleri:** kur ve sonraki POS/belge servisleri iş kurallarının içine gömülmez. Testte kontrollü yanıt kullanılır; örnek yanıt canlı veri diye sunulmaz.

Ekran eklemek için bütün ayrıştırmanın bitmesini beklemeyeceğiz. Dokunulan modül ihtiyaç oldukça ayrılır; mevcut testler korunur. Bu mimari bizim önerimizdir, AltınBarkod'un iç mimarisine ilişkin iddia değildir.

## 6. Sırayla geliştirme paketleri ve bitiş koşulları

| Sıra | Teslimat | Bittiğini nasıl anlayacağız? |
| --- | --- | --- |
| A | Ürün–kur–işçilik bağlantısı | Bir bilezik ve yüzük bir kez kaydedilir. Mağaza satış kuru değişince aynı barkod yeni fiyat verir. Adetli ziynet gram hesabına girmeden fiyatlanır. Eski satış değişmez. Eksik/yanlış birimde kur hesap üretmez. |
| B | Kartlar ve stok çeşitleri | Kullanıcı müşteri/tedarikçi oluşturur. Tekil yüzük, adetli çeyrek partisi ve gramlı metal partisi girilir; doğru miktar çıkar, barkod tekrarı miktar artırmaz. |
| C | Ortak defter ve bağımsız tahsilat/ödeme | Satış borcu daha sonra tahsil edilir. Tedarikçi alışı ve ödemesi aynı ekstrede görünür. Bir tarafa TL ve has gram hesabı ayrı açılır; dönüşüm ilk hareketleri korur. |
| D | Alış/satış ve kasa döngüsü | Eski altınlı satış, fazla alış bedeli/fark ödemesi, nakit/kart/havale, bağımsız gider, banka aktarımı, iade ve gün sonu toplamları birlikte doğrulanır. |
| E | Sipariş, rezervasyon, tamir | Kaporalı sipariş teslim edilir veya iptal edilir. Ayrılmış ürün normal satışa açık değildir. Müşteri tamir eşyası mağazaya ait stok sayılmaz; kabul ve teslim kaydı eşleşir. |
| F | Raporlar, günlük panel ve müşteri panosu | Stok/cari/kasa raporlarından kayda gidilir. Has, kâr ve pozisyon tanımları örneklerle doğrulanır. Günlük görevler gerçek kayıtlardan gelir; TV panosu seçilmiş mağaza kurlarını gösterir. |
| G | Geniş ticari ilişkiler ve belge akışları | Bağlantı/emanet/konsinye tanımları netleşince ayrı senaryolar tamamlanır; belge/aktarım akışları ilgili işleme bağlanır. |

Bu sıra bağımlılık sırasıdır; kapsam daraltması veya süre taahhüdü değildir. A–G için detaylı görevler modül başında açılır. Yetki, yedekleme ve çok cihaz paketi bunlardan sonra ayrıca planlanır.

## 7. İlk paketin görev listesi

- **A01 — Karar:** Örnek bilezik/yüzük/ziynet hesaplarını yaz; işçiliğin birimi, gram temeli ve fiyat yönünü kesinleştir.
- **A02 — Model:** Ürüne metal türü ve fiyat politikası kimliği; kura tür/varyant/birim alanları ekle. Mevcut sabit/has ürünleri koruyan veri geçişi tanımla.
- **A03 — Hesap:** Mağaza kuru üzerinden gram/adet fiyatı; seçilmiş işçilik ve yuvarlama. Yanlış metal/ayar/birim eşleşmesini reddet.
- **A04 — Ekran:** Ürün kaydında kısa fiyat seçimi; gelişmiş ayrıntıları kapalı tut. Örnek “22 ayar bilezik satış kuru” bağlantısı anlaşılır görünsün.
- **A05 — Satış:** Onay adayı kur/tutarını sakla; kaynak veya fiyat kuralı değişince yeniden onay davranışını tanımla. Geçmiş satış sabit kalır.
- **A06 — Doğrulama:** Kur değişimi, işçilik dahil fiyat, gram/adet farkı, boş/eski veri, iade ve aynı ürünün tekrar okutulmasını sınayan anlamlı testler ve kullanıcı denemesi.

Canlı sağlayıcı seçilene kadar A paketi elle mağaza kurlarıyla eksiksiz sınanabilir. Gerçek bağlantı daha sonra aynı kur modeli üzerinden eklenir.

## 8. Kullanıcıdan gereken kararlar / örnekler

**3 Ekim kullanıcı yanıtı:** “Bilmiyorum, sabit olmasın ama.” Kesin karar: bütün ürünleri tek sabit işçilik tutarına bağlamayacağız. Öneri: ürün grubu/ürün başına seçilebilen işçilik yöntemi. Adaylar gram başına TL, has altına bağlı gram/milyem işçilik ve isteğe bağlı elle fiyat. Sabit ek bedel ancak ayrıca seçilen bir seçenek olabilir; zorunlu temel değildir.

Kullanıcı yanıtı belirli bir formülün onayı sayılmaz. Gram başına TL yönteminde ağırlık temeli; has/milyem yönteminde katsayı, metal temeli ve kur yönü örnek hesapla kesinleştirilecek. Örneğin **metal gramı × TL/g işçilik** ile **tanımlı has işçilik gramı × has TL/g** ayrı yöntemlerdir. İkinci yöntemde kur değiştikçe TL işçilik de değişir. İşçilik dahil alış/satış fiyatından ikinci kez ücret türetilmez. Önce mevcut kayıtları bozmayan esnek politika modeli, sonra örnekle doğrulanan hesap uygulanacak.

**A paketi için:** Tercihen 1 bilezik, 1 yüzük ve 1 adet ziynet örneği: metal gramı, milyem, hangi alış/satış kuru, işçilik ve beklenen fiyat. Gerçek müşteri adı gerekmez; örnek sayılarla konuşabiliriz.

**İlgili pakete gelince:** Has defteri neyi temsil ediyor? Maliyet tekil alış bedeli mi yoksa başka yöntem mi? Tamirde gram farkı nasıl açıklanıyor? Siparişte fiyat kayıt anında mı teslimde mi kesinleşiyor? “Pozisyon”, “bağlantı” ve “emanet” hangi somut işlemleri kapsıyor? İade ve kapora iptalinde hangi tutar geri ödeniyor?

Bu sorular tek seferde kullanıcıya yığılmayacak. Basit ekran/renk düzenini ben ilerletebilirim; bakiyeyi, sahipliği veya fiyatı değiştiren belirsiz iş kuralını kullanıcıya soracağım. Her modül için bir normal senaryo, bir düzeltme/iptal ve bir eksik veri senaryosu ortak kontrol edilecek.

## 9. İnceleme kaynakları ve doğrulama

- Kullanıcının paylaştığı AltınBarkod panel görüntüsü: menü ve bildirim ihtiyaçları.
- [AltınBarkod resmî ürün açıklaması](https://www.altinbarkod.com/): piyasa, fiyat panosu, stok, defter, has/pozisyon ve muhasebe işlev aileleri; kapalı işleyiş kanıtı değildir.
- [Yayıncının Google Play açıklaması](https://play.google.com/store/apps/details?hl=tr&id=com.altinbarkod): günlük işler, bakiye, stok, cari ve muhasebe kapsamı.
- Yerel `engine.js`, `app.js`, `inventory.js`, testler ve 01–09 belgeleri: mevcut durum tespiti.

Plan mevcut uygulamaya yeni işlev eklediği iddiasında değildir. Görsel tarayıcı kontrolünün önceki araç engeli ve cihaz denemesi ayrı kontrol işleri olarak kalır.
