# Kuyumcu uygulaması — kapsam ve gereksinimler

**3 Ekim 2026 öncelik güncellemesi:** Kullanıcının kararıyla kullanıcı yetkileri, güvenilir yedekleme ve çok cihaz sonraki aşamada ele alınacak. Aşağıdaki eski “çekirdek” sıralaması bunları güncel işlev geliştirmesinin ön koşulu yapmaz. Güncel uygulama kapsamı ve teslimat sırası: [10 numaralı plan](10-uygulama-ihtiyaclari-ve-gelistirme-plani.md). Kapsamlı mağaza işleri korunur; işçilik tek sabit tutara bağlanmaz.

Sürüm 0.1 · 29 Eylül 2026 · Ürün keşfi taslağı

Bu belge, araştırmayı uygulamanın beklenen davranışlarına dönüştürür. Kullanıcı tarafından onaylanan hedef kapsamlı kuyumcu yönetimidir. Aşağıdaki modül sınırları, kabul koşulları ve geliştirme sırası öneridir; sahada doğrulanmış müşteri gereksinimi olarak sunulmaz. Kod, arayüz veya teknoloji seçimi içermez.

Dayanak: [Kaynaklı araştırma notları](01-arastirma.md). Bu belgedeki kurallar ürün önerisidir; yeni bir mevzuat değerlendirmesi yapılmamıştır.

## 1. Ürünün amacı

Kuyumcu; ürününün nerede olduğunu, hangi işlemlerden geçtiğini, kimden ne alacağı ve kime ne borcu olduğunu aynı sistemden anlayabilmeli. Günlük işlemler yapıldıkça stok, tahsilat, borç–alacak ve teslim kayıtları birbirine bağlı güncellenmeli.

Geniş hedef; tek mağaza, çok şube, taşlı mücevher, toptan ve atölye ihtiyaçlarını kapsayabilen bir ürün ailesidir. İşletmenin kullanmadığı alanlar günlük iş akışında görünmeyebilir. Her işletme için aynı ekran ve aynı fiyatlandırma kuralı zorunlu tutulmaz.

Başarı, özellik sayısıyla değil; fiziksel ürün ile kayıtların tutarlılığı, hesapların açıklanabilirliği ve günlük işlerin tamamlanabilmesiyle değerlendirilecek.

## 2. Durum işaretleri ve öncelik

- **Çekirdek:** İlk kullanılabilir mağaza döngüsünün parçası.
- **Genişleme:** Kapsamda korunur; ortak kayıt düzenine dayanarak eklenir.
- **Doğrulama:** İş kuralı, cihaz veya dış hizmet koşulu netleşmeden kesinleştirilemez.

“Çekirdek” kullanıcının kapsamını daraltmaz; geliştirme bağımlılığını gösterir. “Doğrulama” araştırmayla çözülemeyen bir belirsizliğin kaybolmamasını sağlar.

## 3. Kullanıcı rolleri

| Rol | İş ihtiyacı | Önerilen erişim sınırı |
|---|---|---|
| İşletme sahibi | Tüm şubeler, varlıklar, borç–alacak, rapor ve ayarlar | Kritik değişiklikleri inceleme ve onaylama |
| Mağaza sorumlusu | Kendi mağazasının günlük işlemleri ve sayım | Tanımlı limitlerde indirim/düzeltme |
| Satış çalışanı | Ürün bulma, teklif ve satış hazırlama | Maliyet ve diğer şubeler işletme tercihine bağlı |
| Kasa çalışanı | Tahsilat, ödeme, iade ve gün sonu | Ödeme sonucu ve kasa bazında yetki |
| Stok sorumlusu | Kabul, etiket, yer değiştirme, sayım | Fiyat veya maliyet değiştirme ayrı yetki |
| Atölye çalışanı | Teslim aldığı işler ve malzeme hareketleri | Kendisine atanan işlerle sınırlı |
| Muhasebe sorumlusu | Belge, hesap mutabakatı ve dışa aktarım | Fiziksel stok düzeltmesi ayrı yetki |
| Destek görevlisi | Sorunu inceleme | Süreli, gerekçeli ve kayıtlı destek erişimi |

Bir çalışan birkaç rolü taşıyabilir. Tek kişilik mağazada rollerin aynı kişide birleşmesi işleri zorlaştırmamalı. Müşteri işletmelerin verileri birbirinden ayrılmalı; şube yetkisi işletmeler arası erişime dönüşmemeli.

## 4. Temel kayıtlar ve gerekli bilgiler

Alanlar, işlem için gerektiğinde zorunlu olur. Yeni ürün oluştururken bütün uzmanlık alanlarını doldurmak zorunlu tutulmaz. Bilinmeyen değer, sıfırdan ve uygulanamaz değerden ayrılır.

| Kayıt | Taşıması gereken bilgiler |
|---|---|
| Ürün modeli | Kategori, model, metal, ölçü/varyant, takip biçimi |
| Fiziksel parça/parti | İç kimlik, tedarikçi kodu, etiket kimliği, adet, ağırlıklar, birimler, saflık bilgisi ve kaynağı, fotoğraf |
| Taş/bileşen | Tür, köken, ağırlık ve birim, rapor veren kuruluş, rapor türü/numarası/tarihi, belge; varsa ürün ilişkisi |
| Sahiplik/konum | İlgili taraf, sahiplik dayanağı, şirket, şube, vitrin/kasa/atölye, teslim durumu |
| Alış/satış satırı | Ürün/hizmet, miktar, hesap yöntemi, fiyat kaynağı ve zamanı, işçilik, indirim, tutar ve para birimi |
| Taraf hesabı | Müşteri/tedarikçi rolleri, hesap birimleri, işlem bağlantısı, vade ve bakiye |
| Ödeme | Yöntem, kasa/banka/POS, tutar, para birimi, zaman, referans, doğrulama durumu ve bağlı işlem |
| Hizmet işi | Müşteri, ürünün kabuldeki durumu, talep, fotoğraf, ağırlık, teslim tarihi, atölye, ücret ve teslim alan |
| Belge | Tür, numara, tarih, ilişkili işlem, gönderim/iptal durumu ve özgün dosya |
| Hareket | Ne değiştiği, önceki/sonraki konum, miktar/birim, kullanıcı, zaman, gerekçe, kaynak işlem |

Müşteri kimlik alanları her işlemde otomatik zorunlu kabul edilmez; ilgili işlem ve doğrulanmış yükümlülüğe göre belirlenir.

## 5. Çekirdek gereksinimler ve kabul koşulları

| Kimlik | Gereksinim | Kabul koşulu |
|---|---|---|
| G01 | İşletme ve şube sınırı | Bir işletmenin kullanıcısı diğer işletmenin ürün, dosya, arama veya dışa aktarımına erişemez. |
| G02 | İlk stok ve bakiye aktarımı | Taslak aktarım, hata listesi ve toplam kontrolü vardır; aynı dosyanın tekrarı fark edilmeden ikinci açılış oluşturmaz. |
| G03 | Tekil ve miktarlı stok | Bir yüzük kendi geçmişiyle; adet/gram partisi kendi miktarıyla izlenir. |
| G04 | Barkod kimliği | Aynı aktif tekil kimlik iki ürüne atanmaz; tekrar baskı stok miktarını artırmaz. |
| G05 | Ürün sorgulama | Barkod okutmak ürün bilgisini açabilir; satış onayı olmadan stoktan düşmez. |
| G06 | Mal kabul | Belgedeki miktarla teslim alınan miktar ayrı görülebilir; eksik teslim ayrıca kapanır. |
| G07 | Konum hareketi | Aynı şirket içinde vitrin/kasa hareketi toplam sahip olunan stoğu değiştirmez. |
| G08 | Fiyat hesabı | Hesap girdileri, alış/satış yönü ve kullanılan fiyat zamanı tekrar incelenebilir. |
| G09 | Satış | Kesinleşmiş satış, ilgili stok ve taraf hesabı hareketlerine bağlanır; işlem yarım kalırsa durum açıkça görünür. |
| G10 | Çift satış engeli | İki çalışan aynı tekil ürünü eşzamanlı kesin satamaz; ikinci işlem açıklanabilir şekilde durur. |
| G11 | Müşteriden alış/değişim | Alınan ve satılan ürünler ayrı satırlardır; mahsup aynı görüşme altında izlenir. |
| G12 | Parçalı ödeme | Bir işlem nakit/kart/havale bileşenleriyle kapanabilir; kalan alacak her zaman açıklanabilir. |
| G13 | Belirsiz ödeme | POS yanıtı bilinmiyorsa işlem “ödendi” sayılmaz; kontrol ve eşleştirme yolu bulunur. |
| G14 | Cari hesap | TL ve metal miktarı gibi farklı birimler ayrı bakiyedir; dönüştürme açık bir işlemle yapılır. |
| G15 | İade | İlk satış ve geri ödeme bağlanır; ürün kontrol edilmeden satışa hazır olmaz. |
| G16 | Sayım | Beklenen, bulunan, eksik, fazla ve bilinmeyen kimlik ayrılır; aynı tekil ürün ikinci kez sayılmaz. |
| G17 | Sayım esnasındaki hareket | Sayımın kapsamı/zamanı bilinir; aradaki satış ve transferler fark hesabına dahil edilir. |
| G18 | Sayım düzeltmesi | Fark, gerekçe ve yetki olmadan stok miktarını değiştirmez; yeniden sayım yapılabilir. |
| G19 | Kasa ve gider | Her kasa için açılış, giriş, çıkış, aktarım ve sayılan tutar ayrı izlenir. |
| G20 | Gün sonu | Satış, tahsilat, kart alacağı, banka, açık hesap ve fiziksel sayım ayrı kontrol edilir. |
| G21 | Düzeltme/iptal | Kesin kayıt silinerek yok edilmez; önceki işlem ve düzeltme ilişkisi okunabilir. |
| G22 | Temel raporlar | Rapor toplamından ilgili işleme ve ürüne gidilebilir; filtre ve değerleme zamanı görünür. |
| G23 | Veri taşınabilirliği | Ürünler, hareketler, hesaplar ve ilgili kimlikler kullanılabilir biçimde dışa alınabilir. |
| G24 | Kurtarma | Yedek almakla yetinilmez; örnek veri geri yüklenerek stok ve hesap toplamları doğrulanır. |

Çekirdek sürümde ödeme yönteminin kaydedilmesi ile cihazdan ödeme tahsil edilmesi farklı teslimatlardır. Otomatik POS entegrasyonu hazır değilse kullanıcı kontrollü doğrulama yolu açıkça belirtilir. Benzer şekilde belge kaydı, resmî elektronik belge gönderildiği anlamına gelmez.

## 6. Kapsamda tutulacak genişleme gereksinimleri

| Kimlik | Alan | Beklenen davranış | Bağımlılık |
|---|---|---|---|
| G25 | Tamir | Kabul → değerlendirme → işlem → kontrol → teslim; ücret, parça ve ağırlık değişimleri izlenir. | Taraf, ürün, hizmet ve ödeme |
| G26 | Özel sipariş | İstek, ölçü, fiyatın kesinleşme biçimi, kapora, tedarik/üretim ve teslim bağlanır. | G08–G14, G25 |
| G27 | Rezervasyon | Ayrılan ürün başka satışa açık görünmez; süre, bırakma ve iptal kaydedilir. | G03, G10 |
| G28 | Şube transferi | Gönderilen, yoldaki ve teslim alınan miktar ayrılır; kısmi kabul desteklenir. | G01, G07 |
| G29 | Taşlı ürün | Taş kökeni, bileşen ve rapor bilgileri ilgili çıktılara taşınır. | Ürün bileşenleri ve belge |
| G30 | Toptan/saha | Çalışana verilen ürün, müşteriye teslim ve geri gelen ürün mutabakatı yapılır. | Konum, yetki, hesap |
| G31 | Üretim | Girdi ve çıktı partileri, işlemler, metal farkı ve geri kazanım ilişkilendirilir. | Gram/parti takibi |
| G32 | İnternet satışı | Tekil ürün tüm kanallarda aynı rezervasyon ve stok kaydına bağlanır. | G10, G27 |
| G33 | Elektronik belge | Gönderim, hata, tekrar deneme, durum sorgulama ve iptal ilişkileri izlenir. | G09, belge kuralları |
| G34 | Fiyat servisi | Kaynak ve son güncelleme görünür; eski veri ve yetkili manuel giriş ayrılır. | G08, hizmet koşulları |
| G35 | RFID/terazi | Gerçek cihaz ve etiketle doğrulanan modeller desteklenir; hatalı okuma işlem doğurmaz. | G03, G16, cihaz denemesi |
| G36 | Personel işlemleri | Satış katkısı, prim, avans ve masraflar tanımlı kurallarla raporlanır. | Yetki, kasa; bordro kapsamı ayrıca belirlenir |
| G37 | Müşteri ilişkileri | Satış/hizmet geçmişi, tercih ve izinli iletişim kayıtları bağlanır. | Veri amacı ve iletişim izni |
| G38 | İhracat/fuar | Geçici çıkış, dönüş, sevkiyat ve ilgili belgeler uzlaştırılır. | Toptan, belge ve ülke kuralları |

Emanet, konsinye ve rehin başlıkları doğrulama listesindedir. İşlemin adı yerine sözleşme ilişkisi, sahiplik, teslim ve ödeme yükümlülüğü incelenecek. Rakip özellik listesinden otomatik kapsam aktarımı yapılmayacak.

## 7. Değişmez iş kuralları önerisi

1. Bir ürünü aramak veya barkodunu okumak, kendi başına satış değildir.
2. Aynı modelde iki fiziksel parça varsa, tekil takipte iki farklı kimlik vardır.
3. Brüt ağırlık, metal ağırlığı ve taş ağırlığı aynı kavram değildir; birimleri açıkça saklanır.
4. Aynı set ile içindeki parçalar toplam stoğa birlikte iki kez yazılmaz.
5. Satış, ödeme, teslim ve fatura durumları birbirinden ayrıdır.
6. Bir para veya metal bakiyesi, farklı birime çevrilince kullanılan dönüşüm girdileri korunur.
7. Güncel fiyat değişimi geçmişte kesinleşmiş tutarı değiştirmez.
8. Alış maliyeti bilinmiyorsa kesin kâr gösterilmez.
9. İç transfer toplam stok yaratmaz; ayrı şirket hareketi iç transfer sayılmaz.
10. Başarısız veya tekrarlanan gönderim ikinci satış/ödeme üretmez.
11. Sonradan düzeltme, ilk işlemin izini korur.
12. Silinen/pasifleştirilen ürün ve taraf tanımı geçmiş belgeleri anlamsız hâle getirmez.
13. Bir işlem sırasında ayar/fiyat kuralı değiştirilmişse işlemde kullanılan sürüm korunur.
14. Dış servis ve cihazdan gelen bilginin zamanı ve doğrulama durumu bellidir.

## 8. İş akışlarının durumları

| Akış | Önerilen durumlar | Ayrı izlenecek bilgi |
|---|---|---|
| Satış | Taslak → kesinleşti → ilişkili iade/iptal | Ödeme, teslim ve belge durumu |
| Ödeme | Bekliyor → doğrulandı / başarısız / belirsiz → varsa iade | Dış sistem referansı |
| Transfer | Hazırlandı → gönderildi → kısmen/tam teslim alındı | Hasar ve eksik miktar |
| Tamir | Kabul → değerlendirme → onay bekliyor → işlemde → hazır → teslim | Ücret onayı ve tahsilat |
| Sayım | Hazırlık → sayılıyor → fark incelemesi → onaylandı | Düzeltme hareketi ayrı |
| Belge | Taslak → gönderiliyor → kabul/red/belirsiz → varsa iptal | Ticari işlemin kendi durumu |

İade veya tamir sonrası eski ürün durumuna körlemesine dönülmez. Ürün kontrolü, sahiplik ve tekrar satışa uygunluk yeniden değerlendirilir.

## 9. İlk kurulum ve günlük kullanım

Kurulumda işletme/şube tanımı, takip edilen ürün grupları, kullanıcılar ve mevcut cihazlar belirlenir. Ürün ve açılış bakiyeleri taslak olarak içeri alınır. Fiziksel sayımla karşılaştırılıp kayıtlar doğrulanır; etiketler basılır. Geçiş anından önceki ve sonraki hareketler ayrılır. Eski sistemden aynı gün gelen hareketler ikinci kez yazılmamalı.

Günlük kullanımda çalışan, ürün bulma ve fiyat verme işleminden satışa veya hizmet kabulüne geçebilir. Para hareketleri kendi kasasına/hesabına bağlanır. Gün sonunda açık teslimler, bekleyen ödemeler, belge hataları ve stok farkları görünür. İşletme sahibi toplamdan sorunlu kayda inebilir.

Teknik kurulum ayrıntıları müşterinin satış işleminin içine taşınmaz. İşlem başarısızsa, çalışana ne olduğu ve hangi adımla çözebileceği açıkça söylenir.

## 10. Raporların cevaplaması gereken sorular

- İşletmeye ait, fiziksel olarak mağazada bulunan ve satışa açık ürünler ayrı ayrı ne kadar?
- Ürünler kategori, ayar, adet, gram ve konum açısından nasıl dağılıyor?
- Bugün ne satıldı; ne kadar tahsil edildi; ne kadar teslim bekliyor?
- Müşteri ve tedarikçi bazında hangi birimde ne kadar borç/alacak var?
- Beklenen nakitle sayılan nakit neden farklı?
- Kartla tahsil edilen tutarın ne kadarı henüz bankaya geçmedi?
- Hangi ürünler uzun süredir elde; hangi tamir/siparişler gecikti?
- Bilinen maliyetlerle işlem kârı ne; maliyeti eksik kayıtlar hangileri?
- Sayım farkının son hareketi ve işlem geçmişi ne?
- Hangi işlem hangi kullanıcı tarafından değiştirildi?

Bu raporların muhasebe kârı, vergi matrahı veya resmî mali tabloyla aynı olduğu varsayılmaz. Değerleme yöntemi ve rapor zamanı açık olur.

## 11. Geliştirme ve doğrulama sırası

| Aşama | Somut teslimat | Sonraki aşamaya geçiş koşulu |
|---|---|---|
| 1 — İş kuralları | Örnek ürünler, hesap girdileri, işlem sözlüğü ve beklenen sonuçlar | Aynı örnek için stok, ödeme, bakiye ve teslim sonuçları tutarlı |
| 2 — Mağaza döngüsü | Açılış, ürün, barkod, alış/satış, ödeme, iade, sayım, gün sonu | G01–G24 kabul koşulları örnek veride sağlanıyor |
| 3 — Gerçek cihaz ve pilot | Seçilen cihazlarda uçtan uca deneme, veri aktarımı ve geri dönüş | Sayım/hesap mutabakatı, tekrar işlem ve kurtarma kontrolleri geçiyor |
| 4 — Hizmet ve çok şube | Tamir, sipariş, kapora, rezervasyon, transfer | Açık teslim ve hesaplar izlenebiliyor; şube toplamı tutuyor |
| 5 — Uzmanlık ve kanallar | Üretim, toptan, taş, çevrim içi satış ve dış bağlantılar | Her modül kendi işlem örnekleri ve hata senaryolarını karşılıyor |

Elektronik belge gibi canlı kullanım için gerekli bir bağlantı varsa pilot öncesine alınır. Sıra takvim tahmini değildir. Süre ve maliyet, ekip/cihaz/entegrasyon kapsamı belli olmadan verilmez.

## 12. Örnek kabul paketi

Rakamlar örnek içindir; gerçek fiyat veya vergi hesabı değildir.

**Örnek A — Karma alış/satış:** 30.000 TL kolye satışı, 18.000 TL müşteriden ürün alımı, 7.000 TL kart ve 3.000 TL nakit. Beklenen kalan alacak: 2.000 TL. Alınan ürün ayrı stoğa girer. Kolye kısaltılacaksa satışa kapalı ve teslim bekliyor görünür.

**Örnek B — Transfer:** A şubesindeki 1 tekil ürün B'ye gönderilir. Yoldayken A'nın fiziksel stoğunda ve B'nin teslim alınmış stoğunda sayılmaz; işletmenin sahip olduğu toplamda bulunur. B kabul edince yalnız konumu değişir.

**Örnek C — Etiket:** Aynı ürünün etiketi ikinci kez basılır. Ürün adedi değişmez. Sayımda iki etiket de okunursa tek ürün sayılır ve tekrar okuma bildirilir.

**Örnek D — Eski fiyat:** Dün kesinleşen satışın fiyatı, bugünkü kur güncellendiğinde değişmez. Güncel stok değeri farklı olabilir; hangi raporun hangisini kullandığı görünür.

**Örnek E — Belirsiz tahsilat:** POS'a istek gönderildiğinde bağlantı kopar. Sistem ikinci çekimi otomatik başlatmaz; ilk işlemin sonucunu sorgulama veya doğrulama yoluna yönelir. Kesin sonuç bulununca aynı ödemeyle eşleştirir.

**Örnek F — Maliyet eksikliği:** Aktarılan yüzüğün gramı ve alış tarihi var, alış bedeli yok. Ürün takip edilir; kesin kâr hesaplanmaz ve eksik maliyet raporunda görünür.

**Örnek G — Kısmi iade:** Üç satırlık satışın bir satırı iade edilir. Diğer iki ürünün satışı ve ödemeleri bozulmaz; geri ödeme tutarı ilgili iadeye bağlanır.

**Örnek H — Kurtarma:** Yedek ayrı bir deneme ortamına geri alınır. Örnek tarihteki ürün, hareket ve birim bazlı hesap toplamları karşılaştırılır. Dosya ekleri ve ürün fotoğraflarının da geri geldiği kontrol edilir.

## 13. Açık kararlar ve çözüm yolu

| Konu | Şimdiki durum | Kararı verecek kanıt |
|---|---|---|
| İnternet kesintisi | Tam çevrimdışı satış kararlaştırılmadı | Kesinti sıklığı, cihaz sayısı ve eşzamanlı işlem ihtiyacı |
| Hesaplama çeşitleri | Esnek kural ihtiyacı var; biçimler kesin değil | Gerçek alış/satış ve tedarikçi hesap örnekleri |
| Maliyet yöntemi | Seçilmedi | Ürün takip biçimi ve mali müşavir görüşü |
| Hukuki ilişki türleri | Emanet/konsinye/rehin tek modül kabul edilmiyor | İşlem sözleşmesi ve uzman değerlendirmesi |
| Cihaz uyumluluğu | Evrensel destek sözü yok | Model, protokol, etiket ve gerçek deneme |
| Fiyat hizmeti | Sağlayıcı seçilmedi | Lisans, kaynak birimi, gecikme ve hizmet şartları |
| Belge/POS bağlantısı | Gereksinim belli, sağlayıcı belirsiz | Entegrasyon koşulları ve işletmenin kullandığı hizmet |
| Fiyatlandırma | Ürün abonelik tutarı belirlenmedi | Teklif kapsamı, destek maliyeti ve kullanıcı denemesi |
| Platform | Web/masaüstü/mobil seçilmedi | Tezgâh, cihaz ve kesinti ihtiyaçları |

Bu kararlar için kullanıcıdan şimdi tek tek yanıt beklenmez. Bağımsız yapılabilecek planlama tamamlanmıştır; iş kuralları örnekleri, sahada doğrulanması gereken boşluklar ve geliştirme bağımlılıkları görünür durumdadır.
