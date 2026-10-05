# Kuyumcu uygulaması — keşif ve araştırma notları

Araştırma tarihi: 29 Eylül 2026. Durum: Ürün keşfine temel; onaylanmış gereksinim veya geliştirme taahhüdü değildir.

## 1. Kullanıcının hedefi ve mevcut kanıt

Kullanıcı, bütün kuyumculara hitap edebilecek kapsamlı bir işletme uygulaması düşünüyor. Fikir, kuyumcu arkadaşının mevcut ürünlerini barkodla takip etmek istemesinden doğdu. Arkadaşına yıllık 150 bin tutarında abonelik teklifi verilmiş; para birimi, sağlayıcı, teklif belgesi, donanım ve hizmet kapsamı bağımsız olarak doğrulanmadı. Bu rakam pazar ortalaması veya ödeme isteği kanıtı değildir.

Kullanıcı sektörün işleyişini bilmiyor ve daha fazla başlangıç bilgisi veremiyor. Sürekli soru sormak yerine araştırmayı bağımsız ilerletmemizi istedi. Hâlen anlama ve keşif aşamasındayız; kodlama, ekran tasarımı, teknoloji seçimi veya satın alma talep edilmedi. Türkiye başlangıç bağlamı olarak alınmıştır; uluslararası kapsam kararlaştırılmadı.

## 2. Kanıtların nasıl değerlendirildiği

- Resmî kurumlar: mesleki kavramlar, ürün standartları ve mevzuat için öncelikli kaynak.
- Üretici kılavuzları: ilgili cihaz modelinin bağlantı ve çalışma özellikleri için kanıt; bütün cihazlara genellenmez.
- Yazılım sağlayıcıları: sunulduğu iddia edilen özellikler için kanıt; sahadaki doğruluk, hız, güvenlik veya müşteri memnuniyetinin bağımsız kanıtı değildir.
- Tasarım çıkarımları: araştırmadan türettiğimiz öneriler; aşağıdaki veri modeli, kontroller ve geliştirme sırası bu kategoridedir.
- Belirsiz kalanlar: saha, gerçek belgeler, cihaz denemesi, ticari sözleşme veya uzman incelemesi gerektirir.

Web araştırmasıyla müşterinin gerçek işleyişi, ödeme isteği veya bütün istisnalar doğrulanmış sayılamaz. Demo hesap açılmadı, ücretli ürün denenmedi, firmalara mesaj gönderilmedi.

## 3. Önceki taslağın önemli düzeltmeleri

### Emanet, tamir ve konsinye birbirinin yerine kullanılamaz

İlk konuşmalarda emanet genel bir modül gibi anıldı. Ticaret Bakanlığının yayımladığı yönetmelik metninde madde 10/3, kuyum işletmesinin kuyum veya başka menkulü emanet almasını/saklamasını yasaklıyor. Madde 10 ayrıca bakım ve onarımı faaliyet konusu olarak sayıyor; başkası nam ve hesabına işlem için de sınırlama içeriyor. Dolayısıyla rakip yazılımda “emanet” veya “konsinye” yazması, her kullanım biçiminin hukuken uygun olduğu anlamına gelmez. [S1]

Öneri: Tamir teslimi, ticari mal kabulü, müşteriye teslim bekleyen satış ve salt saklama ilişkisi açıkça ayrılmalı. Sözleşme ve mülkiyet yapıları uzmanla doğrulanmadan genel saklama/rehin hizmeti ürün kapsamına kesin özellik olarak alınmamalı. Bu, tamir takibini kapsamdan çıkarmak anlamına gelmez.

### Doğal ve sentetik taş ayrımı yalnızca açıklama alanı değildir

24 Haziran 2026 tarihli Bakanlık açıklaması, sentetik taş niteliğinin etiket, sertifika, fatura ve çevrim içi tanıtımlarda açıkça belirtilmesini; doğal ürünlerle ayrı bölümlerde/kategorilerde sunulmasını açıklıyor. Ürün kökeni bilgisi bütün ilgili çıktılara taşınmalı. [S2]

### Saflık, ticari hesap katsayısı ve işçilik ayrılmalı

Darphane, Cumhuriyet altınlarını sikke ve ziynet olarak ayrı ağırlıklarda tanımlıyor. İsim benzerliği aynı ürün demek değil. Örneğin birlik ziynet ile birlik sikke farklı nominal ağırlıktadır. [S3]

Öneri: Ürün adı/ayar etiketi, beyan edilen veya ölçülen milyem, anlaşılmış ticari hesap katsayısı ve işçilik ayrı alanlar olmalı. Metal miktarı hesabıyla satış fiyatı hesabı birbirine karıştırılmamalı. Ticari katsayıların kullanımı saha örnekleriyle doğrulanmalı.

### Taş raporlarında tek ve değişmez şema yok

GIA doğal taş raporlarında 4C değerlendirmesi sunuyor. Laboratuvar üretimi belirli taşlar için 1 Ekim 2025'te farklı değerlendirme düzenine geçtiğini açıklıyor. Rapor kontrolü, kayıtlı rapor verisini doğrulama imkânı sağlar; fiziksel taşın aynı taş olduğunu tek başına kanıtlamaz. [S4–S6]

Öneri: Laboratuvar, rapor türü, tarih, numara, köken, taş kimliği ve özgün belge ayrı saklanmalı. Her rapora zorla aynı alanlar doldurtulmamalı.

## 4. İşletme ve ürün çeşitliliği

Araştırılacak işletmeler: tek mağaza perakendeci, çok şubeli işletme, taşlı mücevher ağırlıklı mağaza, toptancı/saha satıcısı, üretici/atölye ve çevrim içi satış yapan işletme. Bunlar birbirini dışlamaz; bir işletme birkaçını yapabilir.

M&L ayrı perakende, taşlı ürün ve imalat çözümleri tanımlıyor. Perakendede stok, hesap, gider, tamir ve sipariş; imalatta aşamalar arasında metal, fire ve ramat izleme bulunuyor. Skysoft, üretici/toptancı tarafında fiyat sabitleme, bayi ve fuar süreçlerini açıklıyor. Bunlar kapsamın mağazanın ötesine uzandığına işaret eder. [S7–S10]

Önerilen ürün takibi:

| Takip biçimi | Örnek | Temel ayrım |
|---|---|---|
| Tekil parça | Belirli yüzük, kolye, sertifikalı taş | Her fiziksel parçanın ayrı kimliği ve geçmişi |
| Adet/parti | Aynı nitelikte yatırım ürünleri | Ürün türü, adet; gerekirse seri veya parti |
| Ağırlık/parti | Hurda, külçe, üretim girdisi | Gram, saflık, tartım ve dönüşüm geçmişi |
| Bileşik ürün | Takım, taşlı takı | Bileşen ilişkisi; aynı stoğu iki kez saymama |
| Hizmet | Tamir, ölçü değiştirme | Ücret ile teslim alınan fiziksel ürünün ayrılması |

Ürünün satın alınması, vitrinde bulunması ve satılabilir olması farklı özelliklerdir. Genel envanter yaklaşımındaki mülkiyet/konum ayrımını kuyumculuk rehberleri de vurgular; yabancı rehberdeki ticari uygulamalar Türkiye için doğrudan hukuk dayanağı sayılmaz. [S11]

## 5. Önerilen ortak kayıt düzeni

Bu bölüm teknik mimari seçimi değil, iş kavramlarının haritasıdır.

1. İşletme, şirket, şube ve fiziksel konum: mağaza, kasa, vitrin, atölye, sevkiyat.
2. Taraf: müşteri, tedarikçi, atölye, çalışan; aynı kişi birden fazla rol taşıyabilir.
3. Ürün modeli ile fiziksel parça/parti: aynı modeldeki iki yüzük tek parça değildir.
4. Bileşen: metal, taş, diğer parça; brüt ağırlık ile fiyatlamaya esas metal ağırlığı ayrılır.
5. Stok hareketi: giriş, çıkış, transfer, dönüşüm, sayım düzeltmesi; miktar, birim, taraf, yer ve kaynak işlem.
6. Ticari işlem: alış, satış, iade, değişim, sipariş; satırlar ve aralarındaki bağlar.
7. Ödeme: nakit, banka, kart, mahsup; bekleyen/onaylı/iptal veya iade durumu.
8. Borç–alacak: para birimi veya açıkça tanımlanmış metal birimi, vade ve hangi işlemden doğduğu.
9. Hizmet işi: teslim alınan ürün, talep, fotoğraf, durum, atölye, tahmin ve gerçekleşen ücret, teslim.
10. Belge: ticari kayıtla ilişkili fatura, teslim fişi, taş raporu ve ekler; belge durumları ayrı.
11. Fiyat kaydı: kaynak, zaman, alış/satış yönü, birim, saflık temeli, işçilik ve yuvarlama.
12. İşlem geçmişi: işlemi yapan, onaylayan, zaman ve düzeltme gerekçesi.

Tek bir “ürün durumu” alanı yerine mülkiyet, konum, rezervasyon, teslim ve hizmet durumu ayrı izlenmeli. Bir kolye satılmış, ödemesi kısmen alınmış ve hâlâ atölyede olabilir.

## 6. Hesaplama ilkeleri

Aşağıdakiler ürün tasarımı için aday kurallardır; resmî muhasebe veya vergi hesap yöntemi yerine geçmez.

- Saf metal karşılığı için temel ilişki: ilgili metal alaşımının net ağırlığı × saflık oranı. Örneğin varsayımsal 10 g metal ve 750 milyem, 7,5 g saf metal karşılığı verir. Taş dahil brüt ağırlığa doğrudan aynı işlem uygulanmamalı.
- Nominal ayar, damga değeri, analiz sonucu ve ticari alış katsayısı aynı alana yazılmamalı.
- İşçilik sabit tutar, gram başına tutar veya başka anlaşma biçiminde olabilir; kesin biçimler gerçek örneklerden doğrulanmalı.
- Değerleme, satın alma maliyeti, satış bedeli, tahsilat ve kâr ayrı kavramlardır.
- TL, USD, EUR veya saf altın gramı birbirine kendiliğinden mahsup edilmez. Dönüşümde kullanılan kur, zaman ve anlaşma korunmalı.
- Fiyat kaynağındaki alış/satış yönü ve birimi açık olmalı. 995/999,9 gibi farklı saflık temelleri sessizce eşdeğer kabul edilmemeli.
- Geçmiş satış ve borç, güncel fiyat değiştiğinde yeniden yazılmamalı. Güncel karşılık ayrıca gösterilebilir.
- Fiyat teklifi, fiyatı sabitlenmiş sipariş ve henüz fiyatı kesinleşmemiş sipariş ayrılmalı.
- Ondalık hassasiyet ve yuvarlama; ağırlık, birim fiyat, satır tutarı ve belge toplamı için açıkça belirlenmeli. Kullanıcıya açıklanabilir farklar üretilmeli.
- Belirsiz alış maliyetinden kesin kâr çıkarılmamalı. İlk veri aktarımında bilinmeyen değer sıfır gibi kabul edilmemeli.

GİB kaynakları altın mamul teslimlerinde özel matrah boyutunun bulunduğunu doğruluyor. “Her kuyum ürününe satış toplamı üzerinden tek oran” yaklaşımı kurulamaz; ürün ve işlem türü bazında güncel belge kuralları ayrıca doğrulanmalı. [S12–S13]

## 7. İş akışları ve doğrulama senaryoları

| Senaryo | Beklenen davranış / kontrol |
|---|---|
| İlk envanter aktarımı | Kaynak kayıt ve açılış tarihi korunur; adet, gram ve sahiplik ayrı doğrulanır. |
| Tedarikçi teslimi | Sipariş, belge ve fiilî teslim farkları kaybolmaz; kısmi kabul mümkündür. |
| Tekil satış | Aynı fiziksel ürün eşzamanlı iki kasadan satılamaz. |
| Eski altın + yeni ürün | Alış ve satış ayrı satırlarda; ödeme farkı ilişkili kaydedilir. |
| Parçalı ödeme | Nakit, kart ve havale ayrı; kalan alacak açıklanabilir. |
| Kart sonucunun belirsizliği | Yeniden deneme mükerrer tahsilat/satış üretmez; sonuç mutabakatı yapılır. |
| Kapora | Tahsil edilen para, teslim ve gelir kavramları birbirine karıştırılmaz. |
| Rezervasyon | Ürün başka satışa açık görünmez; süre sonu/iptal kuralı kayıtlıdır. |
| Satılmış ama teslim edilmemiş ürün | Müşteriye ilişkin teslim yükümlülüğü ve fiziksel yer izlenir. |
| Tamir kabulü | Fotoğraf, mevcut durum, ağırlık, talep ve teslim belgesi bağlanır. |
| Tamir sonrası değişim | Çıkarılan/eklenen parça ve yeniden tartım eski kaydı silmez. |
| İade | İlk işleme bağlanır; fiziksel kontrol ve geri ödeme ayrı izlenir. |
| Şube transferi | Gönderildi/yolda/teslim ayrılır; aynı şirkette toplam stok artmaz. |
| Ayrı şirketler arası hareket | Basit iç transfer varsayılmaz; belge ve hesap yapısı ayrıca ele alınır. |
| Sayımda tekrar okuma | Aynı tekil kimlik birden fazla adet sayılmaz. |
| Sayım sırasında satış | Sayım başlangıcı ve aradaki hareketler hesaba katılır; sahte fark oluşmaz. |
| Bilinmeyen barkod | Otomatik yeni stok yaratılmaz; inceleme için ayrılır. |
| Etiket yenileme | Aynı ürünün ikinci kimliğiyle ikinci stok oluşmaz; eski etiket ilişkisi tutulur. |
| Setin bölünmesi | Set ve parçalar aynı anda iki kez mevcut sayılmaz. |
| Hurdanın eritilmesi | Girdi partileri, çıktı, geri kazanım ve fark ilişkilendirilir. |
| Eksik sevkiyat | Alıcı bütün sevkiyatı zorla kabul etmez; eksik parça ayrıca izlenir. |
| Elektronik belge hatası | Satışın durumu ve belgenin gönderim durumu ayrılır; tekrar gönderim izlenir. |
| Kesinti sonrası senkronizasyon | Tekrar iletilen işlem mükerrer stok/para hareketi doğurmaz. |
| Düzeltme/iptal | Gerekçe ve yetkiyle ters/düzeltici hareket; geçmiş sessizce silinmez. |
| Gün sonu | Nakit farkı, kart alacağı, banka, açık hesap ve stok farkı ayrı görünür. |

Örnek mutabakat: 30.000 TL satış – 18.000 TL müşteriden alış – 7.000 TL kart – 3.000 TL nakit = 2.000 TL kalan alacak. Bunlar piyasa fiyatı değil, işlem bağlantısını sınamak için varsayımsal rakamlardır. Satılan kolye tamirdeyse teslim bekler; müşteriden alınan ürün ayrı stok girişidir. Vergi ve belge uygulaması bu aritmetikten bağımsız ayrıca modellenir.

## 8. Barkod, RFID, yazıcı ve terazi

M&L çözümü yazılım, etiket yazıcısı, etiket/ribon ve okuyucuyu birlikte ele alır. Zebra belgelerinde HID klavye gibi çalışan okuyucuların yanı sıra başka bağlantı modları da var. Bu nedenle “bütün okuyucular tak çalıştır” sözü verilmemeli. [S14–S15]

Önerilen barkod ilkeleri: kimlik kalıcı olmalı; güncel fiyat barkodun kimliği olmamalı; tedarikçi kodu ile iç kimlik ayrılmalı; etiket tekrar basımı denetlenmeli. Kullanım biçimi değişince okuma işlemi de değişir: fiyat sorgulama, satışa ekleme ve sayım aynı otomatik hareketi yapmamalı.

Gerçek cihazlarda denenecekler: küçük/kıvrık etiket, yansıma, yıpranma, baskı çözünürlüğü, Türkçe klavye, önek/son ek, arka arkaya okuma, yanlış odakta giriş, bağlantı kopması ve yazdırma tekrarları.

RFID ayrı bir donanım/etiket çözümüdür. Zebra, takı ve metal yüzeyler için ayrı etiket biçimleri sunuyor. Okuma alanı, yakındaki ürünlerin yanlış dahil olması, metal etkisi ve etiket–ürün eşleştirmesi sahada sınanmalı. Pazarlama sayfalarındaki hızlar garanti olarak aktarılmamalı. [S16]

METTLER TOLEDO kuyum terazisi kılavuzu kararlı ve kararsız ölçüm gönderimlerini ve RS232/MT-SICS haberleşmesini ayırıyor. Öneri: birim, dara, ölçüm kararlılığı ve cihaz kaynağı okunmalı; her ekrandaki rakam otomatik kesin tartım sayılmamalı. Desteklenecek modeller pilotta belirlenecek. [S17]

## 9. Entegrasyon ve işletme güvenilirliği

Altınkaynak resmî servis sayfası altın ve döviz veri uçlarını yayımlıyor. Erişilebilir bir servis bulunması; ticari yeniden yayın hakkı, güncelleme sıklığı, garanti veya ücretsiz sınırsız kullanım kanıtı değildir. Sözleşme ve teknik koşullar doğrulanmalı. [S18]

Önerilen entegrasyon ilkeleri:

- Fiyat kaynağı değiştirilebilir; son güncelleme zamanı ve eski veri durumu görünür.
- Yetkili manuel fiyat girişi gerekçe ve kullanıcıyla kaydedilir.
- Banka/POS'taki kesin ödeme sonucu, uygulamada butona basılmasından ayrıdır.
- Elektronik belge ve resmî muhasebe bağlantıları gerekli hizmetleri karşılayabilir; hepsini sıfırdan yazmak şart değildir.
- Çevrim içi satışta aynı tekil parça için rezervasyon ve stok eşzamanlılığı gerekir.
- Dış servis hatası görülebilir, tekrar denenebilir ve mutabakatla kontrol edilebilir olmalı.

Güvenilirlik için aday gereksinimler: işletmeler arasında veri ayrımı; kullanıcı ve şube bazlı erişim; maliyet/indirim/iptal/dışa aktarma yetkileri; kritik hesaplar için güçlü kimlik doğrulama; işlem izi; yedekten geri dönüş denemesi; veri dışa aktarımı; çalışan ayrılınca erişimi kapatma; destek erişimini sınırlama. KVKK, tedbirlerin işlenen veriye ve riske göre belirlenmesini açıklar. Bu maddeler tek başına “KVKK uyum sertifikası” oluşturmaz. [S19]

Çevrimdışı çalışma kararı açık: yalnızca ürün görüntüleme ve sayım mı, satış ve ödeme de mi? Tam çevrimdışı satış eşzamanlı stok, belge ve ödeme uyuşmazlığı üretme riski taşır. Karar cihaz ve kesinti ihtiyaçlarına göre alınmalı.

## 10. Mevzuat keşfinin sınırı

MASAK'ın sektör rehberi ve soru–cevapları müşteri tanıma ve bildirim süreçlerinin varlığını gösteriyor. Eski rehberdeki parasal değerler güncel kabul edilmedi; bu araştırmada uygulamaya sabit yazılacak eşik, ceza veya saklama süresi belirlenmedi. Yazılımdaki bir uyarı tek başına yükümlülüklerin tamamını karşılamaz. [S20–S21]

Canlıya geçmeden işaretlenecek doğrulamalar: müşteri kimlik tespiti koşulları ve bağlantılı işlemler; kişisel veri amacı/erişim/saklama; ürün türüne göre vergi ve belge; tüketiciden alım belgeleri; kart/taksit kuralları; emanet/konsinye sözleşme yapısı; şirketler arası hareketler. Bunlar yazılım satıcısının blogundan nihai kurala dönüştürülmemeli.

## 11. Rakiplerden alınabilecek ve alınamayacak sonuçlar

| Kaynak | Doğrulanabilen beyan | Bundan çıkarılamayan sonuç |
|---|---|---|
| M&L | Perakende, taşlı ürün, imalat ve donanım modülleri | Kullanıcı deneyiminin iyi/kötü olduğu veya fiyatı |
| Kuyum Plus | Karma ödeme, stok, cari, şube ve mobil çalışma özellikleri | Her özelliğin sahada sorunsuz çalıştığı |
| Skysoft | B2B, fiyat sabitleme, üretici/ihracatçı süreçleri | Her perakendecinin bunlara ihtiyaç duyduğu |
| Gem Logic | Mülkiyet/konum ve tekil ürün takibi üzerine rehber | Türkiye mevzuatına uygunluk |
| DİA | Genel mağaza, muhasebe ve servis bağlantıları | Kuyumculuğa özgü bütün hesapların hazır olduğu |

Kaynaklar: [S7–S11, S22–S23].

Fiyat avantajı, basit kullanım veya daha hızlı sayım henüz kanıtlanmış rekabet avantajı değildir. Değer önerisi hipotezleri: ilk stok girişini kolaylaştırma; anlaşılır gram/para hesapları; hızlı ve hataya dayanıklı tezgâh işlemleri; açıklanabilir sayım farkları; erişilebilir destek; veriyi geri alabilme. Gerçek kullanıcı denemesiyle ölçülmeli.

## 12. Kapsamı koruyan geliştirme sırası önerisi

Bu sıra kullanıcı adına alınmış uygulama kararı değildir; bağımlılıklara göre araştırma çıkarımıdır.

1. Ortak iş kuralları: ürün kimliği, birimler, taraflar, hareketler, hesap ve yetki.
2. Uçtan uca mağaza döngüsü: mevcut stok girişi → etiket → alış/satış → ödeme → iade → sayım → gün sonu.
3. Hizmet ve teslim süreçleri: tamir, özel sipariş, rezervasyon, kapora; hukuki niteliği doğrulanmış ticari ilişkiler.
4. Şube ve kanallar: transfer, merkezi kontrol, çevrim içi satış, mali müşavir/elektronik belge bağlantısı.
5. Uzmanlık süreçleri: taş detayları, saha satışı, üretim, fire/ramat, rafineri ve ihracat.

Her aşamada kayıt geçmişi, veri ayrımı ve geri dönüş baştan yer almalı. “Sonradan güvenlik ekleme” veya stok bittikten sonra para hesabını tamamen ayrı kurma yaklaşımı önerilmiyor. Geniş kapsam, her ekranın ilk sürümde yapılmasını gerektirmez.

## 13. Sahada doğrulanacak kanıt paketi

Kullanıcıdan şimdi yanıt istenmiyor. İleride izinli ve kişisel verilerden arındırılmış örneklerle doğrulanacaklar:

- Gerçek ürün etiketi, tedarikçi teslimi, alış ve satış hesap örnekleri.
- Ürün türleri, ürün sayısı, günlük hareket ve sayım süresi.
- Hangi hesapların gram/has, hangilerinin para üzerinden tutulduğu.
- Maliyet, işçilik, fiyat sabitleme ve yuvarlama örnekleri.
- Tamir teslimi, iade, kapora ve kısmi teslim örnekleri.
- Okuyucu, yazıcı, etiket ve terazi modelleri; internet kesinti koşulları.
- Mevcut program veya defterden dışa aktarılabilen veri.
- Yıllık 150 binlik teklifin kalemleri, dahil hizmetleri ve yenileme koşulları.

Pilot başarı ölçütleri: kayıtlı/fiilî stok mutabakatı; ödeme ve hesap tutarlılığı; tekrar işlemde mükerrerlik olmaması; görev tamamlama süresi; etiket okuma başarısı; bulunamayan ürünün izlenebilirliği; yedekten dönüş ve dışa aktarım başarısı. Sayısal hedefler başlangıç ölçümü yapılmadan uydurulmayacak.

## 14. Araştırmanın vardığı nokta

Ürün keşfi ve gereksinim taslağı için yeterli masa başı bağlam toplandı. Yeni genel bloglar taramanın ek değeri sınırlı; kalan en önemli belirsizlikler işletme örnekleri, cihaz denemeleri ve muhasebe/hukuk doğrulamasından kaynaklanıyor. Hiçbir teknoloji, süre, fiyat, sağlayıcı veya nihai kapsam kararı verilmedi.

Bir sonraki somut çıktı, bu notlardan türetilen kaynak/varsayım ayrımlı gereksinim belgesi olabilir. Kullanıcının yalnızca anlama aşamasında kalma tercihi devam ediyor.

## Kaynak dizini

Erişim/araştırma tarihi: 29 Eylül 2026. Tam metin erişimi sınırlı kaynaklarda arama dizini ve erişilebilen bölümler kullanıldı. Mevzuat.gov.tr bağlantısı araçla açılamadı; Bakanlık yayını ve güncel konsolide metin karşılaştırıldı. Eski belgeler yalnız uygun kapsamda kullanıldı.

- S1 — [Samsun Ticaret İl Müdürlüğü, yönetmelik hükümleri](https://samsun.ticaret.gov.tr/basvurular/kuyum-ticareti-hakkinda-yonetmelik-hukumleri-dogrultusunda-kuyum-ticareti-alanind). Ayrıca [Bakanlık mevzuat giriş sayfası](https://www.ticaret.gov.tr/ic-ticaret/kuyum-ticareti) ve [24 Haziran 2026 sürümü konsolide metin](https://www.lexpera.com.tr/mevzuat/yonetmelikler/kuyum-ticareti-hakkinda-yonetmelik).
- S2 — [Ticaret Bakanlığı, sentetik taş düzenlemesi, 24 Haziran 2026](https://koop.ticaret.gov.tr/haberler/ticaret-bakanligindan-kuyumculuk-sektorunde-tuketiciyi-koruyacak-yeni-duzenleme-sentetik-kiymetli-tas-iceren-urunlerin-etiket-sertifika-fatura-ve-satis-alanlarinda-urunlerin-sentetik-oldugunun-acikca-belirtilmesi-zorunlu-hale-getirildi).
- S3 — [Darphane, Cumhuriyet Altını Üretimi](https://www.darphane.gov.tr/cumhuriyet-altini-uretimi).
- S4 — [GIA, Natural Diamond Reports](https://www.gia.edu/gem-lab-service/diamond-grading).
- S5 — [GIA, laboratuvar üretimi taş değerlendirmesi değişikliği](https://www.gia.edu/gia-news-press/updated-laboratory-grown-diamond-services-to-launch-october-1).
- S6 — [GIA, Report Check](https://my.gia.edu/report-check-landing).
- S7 — [M&L Perakende](https://www.mlyazilim.com/ml_perakende.html).
- S8 — [M&L İmalat](https://www.mlyazilim.com/ml_imalat.html).
- S9 — [M&L Diamond](https://www.mlyazilim.com/ml_diamond.html).
- S10 — [Skysoft kuyumculuk çözümleri](https://www.skysoft.com.tr/sektorler/kuyumculuk.html).
- S11 — [Gem Logic kuyumculuk envanter rehberi](https://www.gem-logic.com/tr/articles/how-to-do-inventory-for-a-jewelry-store/).
- S12 — [GİB, KDV Kanunu; madde 23](https://malatya.gib.gov.tr/mevzuat/kanun/436).
- S13 — [GİB Defter-Beyan, gelir kayıtları; soru 56](https://www.defterbeyan.gov.tr/tr/yardim/gelir-muhasebe-kayitlari).
- S14 — [M&L barkod sistemi](https://www.mlyazilim.com/barkod_etiket_sistemleri.html).
- S15 — [Zebra, USB Device Type](https://docs.zebra.com/us/en/scanners/general/sm72-ig/usb-interface/usb-parameter-defaults/usb-device-type-.html).
- S16 — [Zebra RFID etiket çözümleri](https://www.zebra.com/content/dam/zebra_dam/en/brochure/portfolio/printer-supplies-brochure-rfid-labeling-digital-en-us.pdf).
- S17 — [METTLER TOLEDO, Jewelry Balances kılavuzu](https://www.mt.com/dam/LabTec/documents/jewelry/op/OI_JE_en.pdf).
- S18 — [Altınkaynak resmî servis sayfası](https://www.altinkaynak.com/Araclar/Servisler).
- S19 — [KVKK, Veri Güvenliğine İlişkin Yükümlülükler](https://www.kvkk.gov.tr/Icerik/2040/Veri-Guvenligine-Iliskin-Yukumlulukler).
- S20 — [MASAK kıymetli maden/taş sektörü rehberi; eski tarihli](https://ms.hmb.gov.tr/uploads/2020/11/kiymetlitasmadenalimsatim.pdf).
- S21 — [MASAK sık sorulan sorular](https://masak.hmb.gov.tr/sikca-sorulan-sorular).
- S22 — [Kuyum Plus, sağlayıcının uygulama açıklaması](https://play.google.com/store/apps/details?hl=tr&id=com.kuyumplus.app).
- S23 — [DİA mağaza yönetimi](https://www.dia.com.tr/cozum/magaza-programi/).
- S24 — [MYK Kuyumcu Perakende yeterliliği; ATSO nüshası](https://www.atsomesem.org.tr/kp/yukleme/dosya/16c3f2279b97c6a46124d071634b8a75.pdf).
- S25 — [MEB kuyumculuk atölye materyali](https://meslek.meb.gov.tr/upload/dersmateryali/pdf/KUY2024ATLY0901.pdf).
