# Kuyumcu Yönetim — mühendislik eksik listesi ve yol haritası

5 Ekim 2026. Bu belge kaynak kod incelemesi, bellek içi denemeler, mevcut testler ve kullanıcının paylaştığı AltınBarkod görüntüleri üzerinden hazırlanmıştır. Geliştirme önerileri tamamlanmış özellikler değildir. Uygulanan ilk mühendislik paketi aşağıdaki güncellemede ayrıca belirtilmiştir. AltınBarkod'un kapalı iç algoritmaları veya güncel bütün kapsamı hakkında eşdeğerlik iddiası yoktur.

## 1. Şu an hangi noktadayız?

**Durum: Faz 1, yerel çalışan alfa.** Görsel prototipten ileri; günlük mağaza denemesine temel olacak bir işlem çekirdeği var. Eksiksiz ön muhasebe, resmî muhasebe veya üretim kullanımı için tamamlanmış ürün değil. Kanıtsız tamamlanma yüzdesi vermiyoruz.

| Alan | Mevcut gerçek durum | Sınır |
| --- | --- | --- |
| Mimari | React + TypeScript arayüz, Fastify sunucu, SQLite; ortak fiyat/fiş/rapor fonksiyonları | Kullanıcı/rol ve oturum katmanı eklendi; şube ve üretim dağıtımı açık |
| Ürün/stok | Tekil barkodlu altın, sabit ziynet türleri, hurda/has partileri; stok girişi/düzeltme, Code 128 etiket | Tekil ve ziynet/has/hurda alışında FIFO maliyeti eklendi; konum, sahiplik, sayım oturumu, taş/saat modeli açık |
| Satış | Güncel fiyat, karma ödeme, hurda, cari kalan TL/has, para üstü | Kısmi iade ve bedeli ödenmiş satışta birlikte değişim eklendi; vadeli değişim ve iskonto açık; satış POS tahsilat/taksit/yatış mutabakatı eklendi |
| Cari | Müşteri/toptancı, ekstre, çok birimli bakiye, Al/Ver | Bağımsız açılış, vade, açık kalem, avans/tahsilat eşleştirmesi eklendi; tarihli ekstre/çıktı ve dönem devri açık |
| Para | Çoklu kasa/banka hesap kartları; TRY/USD/EUR, hesap seçimi, transfer, negatif bakiye politikası | Kapanış her hesabı içerir; satış POS bekleyen tahsilat/taksit/gerçek komisyon ve net yatış eklendi; banka/terminal cihaz entegrasyonu açık |
| Rapor | Has varlık, altın pozisyonu, gün sonu | FIFO maliyetli satış/iade dökümü ve brüt fark eklendi; Tarihli hesap/stok miktarı ve kapanış kopyası eklendi; kategorili gider/gelir ve gerçek POS sonrası faaliyet sonucu eklendi; genel kur farkı/net kâr, tarihsel metal değerlemesi ve mizan açık |
| Kur | Bingöl kaynağından 6 kur, 5 dakika kaynak yenilemesi; elle giriş, geçmiş API'si | Yayın zamanı kaynakta yok; geçmiş grafik/dünkü kapanış arayüzü yok |
| Güvenilirlik | Yazma işlemleri transaction içinde; hareket güncelleme/silme engelleri | Finansal istek tekrar koruması, fiş değişmezliği ve v1→v2 geçiş yedeği eklendi; günlük/elle yedek, doğrulama, indirme ve ayrı klasöre kurtarma eklendi; kullanıcı/rol yetkisi eklendi; harici yedek aktarımı açık |
| Doğrulama | Güncel teslimatta 170 otomatik test ve tür kontrolü/derleme geçti | Tarayıcı görsel testi, gerçek yazıcı/okuyucu, saha hesap mutabakatı yapılmadı |

**Has raporu kâr raporu değildir.** Güncel varlık/borç değerinin has karşılığını gösterir. Satış kârı için alış maliyeti, işçilik, komisyon, giderler ve değerleme politikasının kaydı gerekir. UI açıklaması bu ayrımı belirtecek şekilde düzeltildi.

## 2. Bu istekte uygulanmış arayüz teslimatı

- Üst şerit daha büyük, koyu zeminli, beş fiyatlı bir pano oldu.
- Satış fiyatı önceki okunan fiyattan yükselirse yeşil, düşerse kırmızı, aynı fiyata yeni zaman geldiyse nötr efekt; toplam 2,4 saniyede iki yumuşak darbe.
- İlk açılışta değişim uydurulmaz; aynı kayıt tekrar gelince efekt oynatılmaz. Fark ve yüzde **bu oturumda önceki okumaya** göredir; günlük değişim değildir. Kalıcı önceki gün kapanışı henüz yok.
- Hareket azaltma tercihi olan cihazlarda animasyon kapalı; yön oku ve metin korunur.
- Arayüz durum kontrolü 10 saniye, dış kur kaynağı varsayılan 5 dakika. Bunlar ayrı işlemlerdir; saniyelik piyasa akışı iddiası yoktur.
- Inter Variable fontu yerel dosyalarla sunulur. Başlık, bölüm ve sayısal toplam ağırlıkları ayrıldı; serif başlıklar kaldırıldı.
- Kur tablosunda alış/satış sütunları aynı genişlikte, başlık ve girdiler aynı sağ kenarda, rakamlar eşit karakter aralıklı. Kaynak tablosu da sağ hizalı.
- Mağazanın mevcut verisi, hesap modeli ve açık temel hatalar bu UI teslimatıyla düzeltilmiş sayılmaz.

## 3. Önce kapatılacak doğruluk açıkları (P0)

P0: yeni finansal modüllerin üzerine kurulacağı çekirdekteki veri/hesap sorunu. P1: kapsamlı tek mağaza sürümünün gerekli işlevi. P2: geliştirilmiş işlev/entegrasyon. P3: ileri aşama. P0 kayıtları yalnız görünüm düzeltmesiyle kapanmaz.

| Kimlik | Kanıt / mevcut sorun | Önerilen çözüm | Bitti sayılma koşulu |
| --- | --- | --- | --- |
| C01 | Bellek içi deneme: `sayi('0.036')` → `36`. Noktalı üç ondalıklı girdi binlik kabul ediliyor | Kullanıcı yerel sayı girişi ile API/veritabanı kanonik ondalığı ayrı ayrıştırılmalı; birim ve hassasiyet açık olmalı | `0.036` → 0,036 has; `1.500` anlamı arayüzde açık; JSON kanonik metni binlik olarak yorumlanmaz; negatif/sınır/yuvarlama testleri |
| C02 | Eski 10.000 TL müşteri alacağını önerilen Al/Ver ile girince kasa −10.000 TL oluyor | Bağımsız cari açılış fişi; yalnız cari ve açılış karşılığı etkilenir | Eski bakiye ekleme kasa ve fiziksel stoku değiştirmez; ters fiş sıfırlar |
| C03 | 10 g hurda 900 milyemle alındığında cari 9,000 has, stok 9,160 has | Parti seviyesinde gerçek milyem/has; farklı ölçümlerin karışmasını önleyen lot modeli | Giren fiziksel has doğru; lot birleşmesi/ağırlıklı milyem politikası açık; gönderme ve iptal tam tutar |
| C04 | `hasKarsiligi` kurun yaşını kontrol etmiyor; eski kurla rapor üretilebiliyor | Raporun değerleme zamanı, kur geçerliliği ve eksik/bayat sonucu ayrılmalı | Bayat kurda tam rapor geçerli görünmez; satır ve toplam belirsizliği belirtilir |
| C05 | Hareketler kilitli fakat `UPDATE fis SET ozet=...` başarılı | Fiş başlık/satır/kurlar değişmezliği; yalnız kontrollü iptal bağlantısı güncellenebilir | Normal UPDATE/DELETE reddedilir; ters fiş çalışır; uygulama ve DB testleri |
| C06 | Yazma uçlarında istek anahtarı yok; yeniden gönderim ikinci cari/kasa işlemi oluşturabilir | `Idempotency-Key`, istek gövdesi özeti ve aynı transaction içinde sonuç kaydı | Aynı anahtar aynı sonucu döndürür; farklı gövdeyle anahtar tekrarına hata; ağ yanıtı kaybolması testi |
| C07 | Gün sonu satış toplamı `fisler(limit:1000)` listesinden hesaplanıyor | Tam veri üzerinden toplama; sayfalama yalnız liste sunumunu sınırlar | 1.001 ve daha fazla işlemde toplam eksiksiz; liste limiti toplamı değiştirmez |
| C08 | Önceki günün satışı sonraki gün iptal edilince eski satış gününün toplamından çıkarılıyor; kasa tersi iptal gününe yazılıyor | İptal etkin tarihi ve dönem rapor politikası; kapalı gün değişmezliği | Satış/iptal/gün sonu aynı dönem mantığıyla mutabık; kapalı gün sonradan sessizce değişmez |
| C09 | Sunucu/API türleri çoğunlukla cast/`any`; istek şeması yok | Her uçta çalışma zamanı doğrulama; uzunluk, enum, miktar, limit ve tarih sınırları | Bozuk gövde kontrollü 400; 500 ve kısmi kayıt yok; negatif/taşma/çok büyük istek testleri |

Mevcut DB'de bu hatalardan etkilenmiş kayıt bulunup bulunmadığı incelenmedi. Düzeltme öncesi tutarlı yedek ve salt okunur etki raporu gerekir; geçmiş fişleri tahminle yeniden yazmak uygun değildir. Yanlış eski kaydın düzeltmesi dayanak ve açıklamayla yapılmalıdır.

## 4. Kapsamlı tek mağaza sürümü için iş listesi

| Kimlik | Öncelik | Eklenecek iş | Bağımlılık | Kabul koşulu |
| --- | --- | --- | --- | --- |
| D01 | P0 | Sürüm kontrollü DB migration, ileri sürüm kontrolü, geçiş öncesi yedek | C01–C05 tasarımı | Dolu eski DB veri kaybetmeden yükselir; yarım migration geri alınır |
| D02 | P1 | Otomatik tutarlı yedek, saklama süresi, geri yükleme ekranı ve deneme | D01 | WAL açıkken tutarlı yedek; başka boş ortamda geri yükleme ve toplam mutabakatı |
| D03 | P1 | Kullanıcı, oturum, roller; kritik işlem yetkileri | C09 | Kasiyer ayar/iptal gibi izinsiz API işlemini yapamaz; yalnız UI gizleme kullanılmaz |
| D04 | P1 | Kim, ne zaman, hangi işlem, neden: değişiklik günlüğü | D03,C05 | İşlem/iptal/kur/ayar/devir kullanıcıyla izlenir; kayıtlar sessizce silinmez |
| D05 | P1 | Kasa/banka hesap kartları, hesaplar arası transfer | C01,C06 | Transfer kaynakta eksilir hedefte artar; gelir/kâr üretmez |
| D06 | P1 | Dönem ve gün kapanışı, açılış/devir, kontrollü yeniden açma | C08,D03 | Kapanış sayımı ve mutabakat saklanır; kapalı döneme yetkisiz işlem yazılmaz |
| D07 | P1 | Arama/filtre/sıralama, sunucu sayfalama, dışa aktarım | C07,C09 | Cari, ayar, ürün, tür, kullanıcı, tarih aralığı filtreleri; liste/export toplamı aynı |
| D08 | P1 | İşletim: hata kimliği, yapılandırılmış log, durum kontrolleri | C09 | Hata kullanıcıya anlaşılır; ayrıntı logda; DB yolu/teknik hata UI'ya sızmaz |
| D09 | P1 | Kur kaynağı tek etkin çekim, çakışma/timeout/yeniden deneme | C04,C09 | Manuel ve zamanlayıcı çekimleri yarışmaz; eski yanıt yeni fiyatı ezmez |
| D10 | P2 | Kullanım kılavuzu, ilk kurulum, sürüm bilgisi, güncelleme paketi | D01,D02 | Node komutu bilmeden açılış; sürüm yükseltme ve geri dönüş süreci belli |
| S01 | P1 | Tam mal alışı: tedarikçi, çok ürün, işçilik, para/has borcu, masraf | C02,C03,C06 | Mal girişi, maliyet ve tedarikçi defteri aynı transaction içinde |
| S02 | P1 | Ürün/lot alış maliyeti ve satış anı maliyet kopyası | S01 | Gelecek kur/ürün değişikliği geçmiş satış maliyetini değiştirmez |
| S03 | P1 | Kısmi iade ve değişim; orijinal satışa bağlantı | C05,C06,S02 | İade miktarı satılanı aşmaz; stok/ödeme/cari/maliyet birlikte düzelir |
| S04 | P1 | İskonto, pazarlık, son tutar onayı ve yetki sınırı | D03,C01 | İndirim gerekçesi ve orijinal fiyat saklanır; tekrar işçilik eklenmez |
| S05 | P1 | Stok konumu, tepsi/kasa/vitrin, konum transferi | C03 | Konum toplamı mağaza toplamıyla tutar; transfer mal alışı/satış üretmez |
| S06 | P1 | Sayım oturumu: barkod, beklenen/sayılan, fark, onay | S05,D03 | Aynı barkod iki kez sayılmaz; sayım farkı taslak iken stok değişmez |
| S07 | P1 | Emanet/konsinye, müşteri malı, şirket malı sahipliği | C03,S05 | Müşteriye ait fiziksel altın mağazanın özvarlığına yanlış eklenmez |
| S08 | P2 | Ziynet kataloğu: eski/yeni, Reşat, beşli; configurable gram/adet türleri | C01,S02 | Her türün kur, has, stok birimi ayrı; önceki tür kodları bozulmaz |
| S09 | P2 | Saat/pırlanta/gümüş, taş ağırlığı, net metal, sertifika/seri | S02,S08 | Fiyat/has hesabında taş gramı metal sayılmaz; gümüş hası altına toplanmaz |
| S10 | P2 | Ürün fotoğrafı, model/ölçü, rezervasyon, belge eki | S05,D03 | Dekoratif görsel ile gerçek ürün fotoğrafı ayrılır; rezervasyon çift satışa izin vermez |
| A01 | P1 | Vade, açık borç, avans/kapora ve tahsilat dağıtımı | C02,C06,S01 | Tahsilat hangi borcu kapattığını gösterir; kalan ve avans mutabık |
| A02 | P1 | Cari mutabakat, ekstre PDF/CSV, tarih aralığı, dönem devri | A01,D06,D07 | Hareket + başlangıç = kapanış; rapor anı ve birim açık |
| A03 | P1 | POS terminali, taksit/komisyon, beklenen ve gerçek banka yatışı | D05,S02 | Kart tahsilatı bankaya anında para yatmış gibi sayılmaz; komisyon ayrı gider |
| A04 | P1 | Gider kategorileri, belge, sabit gider ve masraf dağılımı | D05,S02 | Gider banka/kasa ve kâr raporuna tek kez yansır |
| A05 | P1 | Gerçekleşen brüt/net kâr, işçilik ve kur/değerleme farkı ayrımı | S02,S03,A03,A04 | Satış eksi maliyet/komisyon/gider fixture'ıyla doğrulanır; stok değeri kâr diye sunulmaz |
| A06 | P1 | Tarihsel stok/cari/kasa ve ayar/ürün bazlı rapor | C04,C08,D06,S02 | Sonraki iptal/ayar değişikliği geçmiş dönem raporunu sessizce değiştirmez |
| A07 | P2 | Ön muhasebe hesap planı, dengeli yevmiye, mizan, mali müşavir aktarımı | D05,D06,S01,A04 | Her kayıt tanımlı muhasebe ölçüsünde borç/alacak dengeli; altın defteri ayrı mutabık |
| A08 | P2 | Genişletilebilir döviz birimleri ve değerleme politikası | C01,C04,D05 | Birimler birbirine kendiliğinden çevrilmez; dönüşüm yönü ve kur saklanır |
| H01 | P1 | Tamir kabulü, fotoğraf/gram, müşteri sahipliği, ücret, teslim | S07,A01 | Giriş gramı, dışarı giden gram ve teslim farkı açıklanabilir |
| H02 | P1 | Sipariş, model/ölçü, kapora, termin, durum, teslim satışı | S10,A01 | Kapora ve son ödeme ikinci kez gelir sayılmaz; teslim satışa bağlı |
| H03 | P2 | Usta/atölye defteri, hurda eritme/üretim, fire | C03,S07,H01 | Gönderilen/geri alınan has ve fire dengesi açıklanır; müşterinin malı karışmaz |
| H04 | P2 | Görev/hatırlatma, vade ve teslim bildirimleri, SMS adaptörü | A01,H01,H02,D03 | Başarısız ileti tekrarında çift SMS yok; gönderimler izlenebilir |
| F01 | P2 | Fatura taslağı, taraf/vergi/belge satırları, numara ve iptal | S01,S03,A07 | Fiş ile belge birbirine bağlı ama yaşam döngüsü ayrı; güncel kur geçmiş belgeyi değiştirmez |
| F02 | P2 | e-fatura/e-arşiv sağlayıcı adaptörü, durum sorgulama | F01,D03,D08 | Deneme ortamında gönderim/ret/timeout/tekrar ve belge dönüşü senaryoları tamam |
| F03 | P2 | Ödeme ve belge için dış entegrasyon olay kuyruğu | C06,F02 | Yerel işlem kesinleşmesi ile dış servis sonucu ayrı; tekrarlar mükerrer kayıt oluşturmaz |
| P01 | P2 | Kur geçmişi grafiği, dünkü kapanış, kaynak sağlığı | C04,D09 | Referans kapanış zamanı açık; veri yoksa değişim uydurulmaz |
| P02 | P2 | Müşteriye dönük TV/mobil fiyat panosu, katalog | S08,P01,D03 | Salt okunur ayrı görünüm; müşteri ekranından cari/mağaza verisi erişilemez |
| P03 | P2 | Barkod okuyucu, termal yazıcı, terazi cihaz adaptörleri | S06,C01 | Gerçek cihazda okutma/baskı; tekrar baskı stok artırmaz; terazi birimi doğrulanır |
| X01 | P3 | Çok mağaza/şube, transfer, ağ erişimi | D02,D03,S05,S07 | Şubeler arası sahiplik/stok mutabakatı, erişim izolasyonu |
| X02 | P3 | Çok cihaz çatışma yönetimi ve gerekirse çevrimdışı kuyruk | C06,D03,X01 | Aynı tekil parça iki kez satılamaz; çevrimdışı iki satış sessizce birleşmez |

F01/F02 vergi oranı veya resmî belge uygunluğu için bu belge bir mevzuat kararı vermez. Gerçek uygulamada iş kuralı, güncel resmî teknik şartname, işletmenin belge türleri ve mali müşavir/sağlayıcı doğrulamasıyla kesinleştirilir. Her faturaya varsayılan tek KDV oranı uygulamak önerilmiyor.

## 5. Teknik tasarım: mevcut temeli koruyarak büyütme

**Öneri: modüler tek uygulama.** Bu ölçekte sırf kapsam büyüdü diye mikroservis veya bütün projeyi yeniden yazma gerekmiyor. SQLite yerel tek mağazada korunabilir; ağ/şube yükü, kilit ve eşzamanlılık ölçümleri farklı veritabanına geçişi gerektirirse ayrıca karar verilir.

Modül sınırları: fiyat/kur; ürün/lot/sahiplik; satış/iade/alış; cari; kasa/banka/POS; maliyet/ön muhasebe; sipariş/tamir; belge/entegrasyon; kimlik/denetim; rapor. Arayüz aynı modülleri yansıtır, hesap fonksiyonları sunucudan bağımsız test edilir. Sunucu son karar ve yazma noktasıdır.

Yeni ana kayıtlar (taslak, migration kodu değil):

| Kayıt | Kritik alanlar |
| --- | --- |
| İşlem | Kimlik, tür, durum, etkin tarih, kayıt zamanı, kullanıcı, kaynak işlem, istek anahtarı |
| İşlem satırı | Ürün/lot, miktar/birim, metal gramı, milyem, işçilik kuralı, fiyat/kur ve maliyet anlık kopyası |
| Lot | Metal, miktar, gerçek milyem/has, sahiplik, konum, kaynak alış ve maliyet yöntemi |
| Para hesabı | Kasa/banka/POS türü, para birimi ve hesap sahipliği |
| Açık borç / tahsilat dağıtımı | Cari, dayanak, vade, birim, kalan, ödeme bağlantısı |
| Muhasebe kaydı | Başlık/satır, hesap, borç/alacak, para ölçüsü, altın miktarı için ayrı yardımcı defter |
| Dönem kapanışı | Mağaza, tarih, beklenen/sayılan, fark, onaylayan, kapanış anı ve rapor sürümü |
| Hizmet | Tamir/sipariş, müşteri malı, durum, hedef tarih, kapora, teslim bağlantısı |
| Belge | Numara, taraf, satırlar, vergi/özel hesap kuralı, sağlayıcı durumu ve kimliği |
| Entegrasyon işi | İşlem kimliği, tür, deneme sayısı, sonraki deneme, sonuç; benzersiz dış istek anahtarı |

Kurallar:

1. API/veritabanında ondalık metin noktalı ve binlik ayırıcısız; kullanıcı girişi ayrı yerel format. Gram, adet, TL ve has farklı türlerdir. Sayısal hassasiyet ve son yuvarlama tek merkezden yönetilir.
2. Metal has = net metal gramı × gerçek milyem / 1000; satış işçiliği bu fiziksel hası değiştirmez. Müşteri emanetinin fiziksel varlığı ile şirket mülkiyeti ayrılır.
3. Stok/cari/para/maliyet bağlı yazıları tek transaction; başarısız işlem hiçbir yan kayıt bırakmaz. Her finansal komut tekrar güvenli olmalıdır.
4. Kesinleşmiş kayıtlar güncel ayar veya kurdan yeniden hesaplanıp değiştirilmez. İptal/iade/düzeltme bağlantılı yeni kayıt üretir.
5. Ekranda liste limiti, raporun hesap kümesini sınırlandırmaz. Filtre, toplam, dışa aktarım ve kapanış aynı tanımlı kapsama dayanır.
6. Kayıt zamanı ile etkin iş günü ayrı; iş günü açık Europe/Istanbul kuralıyla ele alınır. Geç tarihli giriş, sonraki gün iptal ve kapanış senaryoları tanımlıdır.
7. Dış belge/SMS/POS çağrısı yerel DB transaction'ını açık tutmaz. Yerel kayıt sonrası görev kuyruğu ve tekrar koruması kullanılır.
8. Yetki sunucuda doğrulanır. Başarısız yazmayı gizleyip başarı mesajı vermek, ağ hatasında ikinci fiş üretmek ve geçmişi silmek kabul edilmez.

## 6. Uygulama sırası ve teslimat kapıları

| Paket | İçerik | Başlamadan gereken | Çıkış koşulu |
| --- | --- | --- | --- |
| T0 — görünürlük | Bu teslimattaki kur bandı, hizalama, font | Mevcut frontend | 31 test/derleme; gerçek tarayıcı görsel kontrolü ayrıca açık |
| T1 — hesap çekirdeği | C01–C09, D01, yedek temeli | Dolu DB yedeği, örnek mağaza işlemleri | Üçlü mutabakat ve hata/tekrar testleri; migration denemesi |
| T2 — ticaret döngüsü | S01–S07, A01–A04, D03–D07 | T1 | Alış → stok → satış → tahsilat → kısmi iade → sayım → kapanış baştan sona |
| T3 — yönetim raporları | A05–A07, tarihsel rapor ve mali müşavir aktarımı | Satış maliyeti ve kapanış kayıtları | Kâr/maliyet/varlık ayrımı; fixture sonuçları ve dönem mutabakatı |
| T4 — hizmet/katalog | H01–H04, S08–S10, pano/cihazlar | Sahiplik, kapora, ürün/lot modeli | Tamir/sipariş kabul–teslim; gerçek cihaz ve müşteri pano erişim testi |
| T5 — resmî belge | F01–F03 | Ticari işlem + muhasebe + sağlayıcı kuralları | Deneme ortamı belge yaşam döngüsü, hata ve mükerrer gönderim kontrolü |
| T6 — şube/çok cihaz | X01–X02 | T1–T5 stabil veri sözleşmesi | Yük/çatışma/yetki/geri yükleme senaryoları |

Her paket küçük inceleme birimleriyle teslim edilir; hiçbir paket sırf menü adı göründüğü için tamamlanmış sayılmaz. Tahmini gün/hafta şu aşamada verilmedi: veri geçişi ve işletme kararları çözülmeden güvenilir takvim çıkmaz. Paketler özerk teknik işler, entegrasyon işi ve iş kuralı kararı olarak ayrıca boyutlandırılmalıdır.

## 7. Karar verilmesi gereken iş kuralları

Bu sorular planın açık kararlarıdır; görünüm teslimatını engellemez. İlgili modülü yazmadan önce örnek işlem üzerinden kesinleştirilecek.

- Has/döviz borcu oluşurken ve kapatılırken hangi alış/satış kuru, hangi hassasiyet uygulanıyor?
- Stok maliyeti tekil gerçek alış, parti ağırlıklı ortalama veya FIFO mu? Finansal TL maliyeti ve has maliyeti birlikte tutulacak mı?
- Hurda fiziksel milyemi ile hurda ödeme milyemi farklıysa farkın ticari hesabı nasıl tutulacak?
- Emanet/konsinye hangi tarafın malı; has pozisyonunda hangi borç ve stok grupları dahil?
- Cari seçili fazla ödeme para üstü mü, avans mı? Kullanıcı seçimi ve yetki gerekli mi?
- Negatif kasa engel mi, uyarı mı; banka limiti farklı mı?
- Kısmi iade hangi satış fiyatı/maliyet ile, kapalı dönem iadesi hangi iş gününde işleniyor?
- POS komisyonu işletme gideri mi müşteriye bedel mi; taksit ve yatış takvimi nasıl?
- Fiziksel sayım sürerken satışa izin var mı; sayım baz zamanı ve hareket farkı nasıl yönetiliyor?
- Gerçek cihazlar, etiket ölçüleri, faturanın sağlayıcısı ve işletmenin belge türleri hangileri?

## 8. Mühendislik doğrulama planı

Testler yalnız fonksiyon çıktısını değil mağaza döngüsünü ve hata toparlamasını doğrulamalı.

| Test grubu | Asgari senaryolar |
| --- | --- |
| Sayısal/kur | Türkçe giriş ve kanonik ondalık; 3+ haneli gram/has; çok küçük miktar, pozitif/negatif, son yuvarlama; kur eski/eksik ve yeniden okuma |
| İşlem mutabakatı | Alış/satış/hurda/döviz/kart/avans/cari; stok ve defter toplamı; kısmi iade/ters fiş |
| Hata dayanımı | Aynı anahtar iki istek, aynı tekil ürünü iki cihaz; DB yazısı yarıda hata; kaynak timeout; cevap kaybından sonra tekrar |
| Tarih/dönem | 1.001 satış; gece yarısı; geçmiş tarihli işlem; sonraki gün iptal; kapalı dönem ve yeniden açma |
| Migration/backup | Dolu eski sürüm, sürüm atlama, işlem ortasında kesinti; WAL tutarlılığı; boş farklı ortamda geri yükleme |
| Yetki/denetim | API'ye doğrudan yetkisiz çağrı, rol sınırı; kullanıcı/işlem/gerekçe kaydı |
| Arayüz/cihaz | 1366×768 ve dar telefon; uzun fiyat/isim; klavye/barkod odak; gerçek termal etiket ve terazi; animasyonun yalnız güncellenen kurda oynaması |
| Entegrasyon | Belge kabul/ret/timeout; tekrar; kapora/teslim; dış durum yerel kayıttan kopmadan izlenir |

Performans hedefi önerisi: tanımlı referans mağaza verisiyle (ör. 10.000 ürün, 100.000 hareket) normal barkod/API sorgusu p95 < 300 ms, standart rapor p95 < 2 s. Bu hedef henüz ölçülmüş sonuç değildir; cihaz, veri seti ve soğuk/sıcak koşullar testte kaydedilmeli. Mevcut tüm hareketleri tekrar okuyarak bakiye hesaplayan yapı ölçümden sonra projeksiyon/indeks ve sayfalama ile iyileştirilebilir; önbellek defterin yerine geçmez.

## 9. Son teslimat kaydı

Kur şeridi/hizalama/font kodu eklendi. `kurDegisimi.test.ts` ilk yükleme, tekrar okuma, yükselme/düşme, aynı fiyat yeni okuma ve yalnız alış değişimini kapsar; 31 test geçti. Çalışma zamanı tarayıcı görsel doğrulaması önceki politika engeli nedeniyle açık kalmaktadır. Font ve fiyat değişim mantığının test edilmesi, eksik muhasebe modüllerinin tamamlandığı anlamına gelmez.

Bir sonraki somut paket **T1**: sayısal giriş, doğru cari açılışı, gerçek hurda lotu, rapor kur geçerliliği, fiş değişmezliği, istek tekrarı ve eksiksiz/tarihi tutarlı gün sonu. Yeni maliyet ve muhasebe modülleri bundan sonra güvenilir biçimde kurulabilir.


## 9. İlk mühendislik paketi — 5 Ekim 2026 güncellemesi

Kaynak kod, çalışan yerel API ve otomatik testler üzerinden doğrulandı. Tamamı bitmiş bir T1 veya kapsamlı muhasebe ürünü olarak değerlendirilmemeli.

| Madde | Teslim edilen | Kalan sınır |
| --- | --- | --- |
| C01 | Tek nokta ondalık; 0.036 doğru. Ürün ve ayarların Türkçe ondalıkları kayıt öncesi kanonikleştirildi | Birim hassasiyeti/üst işlem tutarı politikası bütün uçlarda tamamlanmadı. 1.500 = 1,5; 1500 TL için 1500 veya 1.500,00 |
| C02 | Ayrı cari açılışı API ve cari detay ekranında; yalnız cari hareketi, iptal edilebilir | Dengeli yevmiye karşı hesabı gelecekteki hesap planına bağlı |
| C03 | Yeni hurda partileri ayar+milyemle ayrılır; çıkış mevcut partiden yapılır | Eski hurda kayıtları değiştirilmedi. Geçmiş yanlış milyem varsa defter/ölçüm ile kontrollü düzeltme gerekir; eritme/birleştirme yok |
| C04 | Eski/eksik kurda para satırı ve has toplamı null; altın pozisyonu ayrı çalışır | Raporun kur zamanı dökümü ve tarihsel değerleme ekranı açık |
| C05 | SQLite fiş başlık/özet/kur kilidi, kontrollü tek iptal bağlantısı; iptal kontrolü transaction içinde | Yetki/denetim kullanıcı modeli D03 ile gelecek |
| C06 | Fişler ve ürün girişi için zorunlu Idempotency-Key; gövde/kapsam/sonuç aynı transaction; ağ hatasında tarayıcı anahtarı saklar | Cari kartı oluşturma tekrar koruması, bekleyen işlem uzlaştırma ekranı ve anahtar saklama politikası açık |
| C07 | Gün sonu bütün fişlerden hesaplanır; 1000 sınırı kaldırıldı | Genel liste sayfalaması D07 kapsamında |
| C08 | Satış brütü satış gününde; satış iptali iptal gününde; net/brüt/iptal ayrı gösterilir | Dönem kapama/kilit ve tarihsel kapanış bakiyeleri D06/A06 kapsamında |
| C09 | Satış/cari/kasa/stok düzeltme/iptal/ürün girişinde JSON şemaları, uzunluk/enum/dizi sınırı; tür dönüştürme ve fazladan alan kabulü kapalı; 500 ayrıntısı UI'ya sızmaz | Ayar, cari kart düzenleme, ürün düzenleme, sorgu/tarih/limit uçlarının tüm şemaları henüz tamamlanmadı |
| D01 | v1→v2 transaction; ileri sürüm reddi; eski DB için VACUUM INTO geçiş yedeği; tekrar açılışta yeniden migration yok | Düzenli yedek, geri yükleme ekranı ve sürüm geri dönüş iş akışı D02/D10 kapsamında |

Doğrulama: **42 test geçti**, TypeScript ve Vite üretim derlemesi geçti. Aynı anahtarın eşzamanlı tekrarı, başarısız işlem sonrası geri alma/yeniden deneme, istemci ağ yanıtı kaybı, iki farklı hurda milyemi, cari açılış/iptal, eski kur, fiş değişmezliği, 1001 işlem ve ertesi gün satış iptali test edildi. Dolu v1 örneğinin yedeği tekrar açılıp kayıt ve sürümü doğrulandı.

Çalışan uygulama v2 geçişini yaptı; `uygulama/veri/yedekler/` içinde v1 yedeği oluştu. Yerel `/api/gunsonu` yeni brüt/net/iptal alanlarını döndürüyor. Mağazaya deneme finansal işlem eklenmedi. Tarayıcıda görsel kontrol ve saha mutabakatı bu pakette yapılmadı.

Sonraki adım: açık T1 sınırları (birim hassasiyeti, tüm API sözleşmeleri, geçmiş veri kontrolü), düzenli yedek/geri yükleme, ardından mal alışı ve maliyet kaydı. Maliyet kaydı kurulmadan gerçekleşmiş kâr raporu eklenmemeli.


## 10. İkinci mühendislik paketi — API sözleşmeleri ve yedekleme

- C09: ayar, cari kartı, ürün düzenleme, kur kaydetme/kaynak deneme, yedek uçları ve liste sorgularına çalışma zamanı doğrulama eklendi. Parametre uzunlukları, bilinmeyen alanlar, gerçek takvim tarihi, limit 1–1000 ve kaynak/kur enumları kontrol ediliyor. Bozuk gövde kontrolsüz kayıt üretmiyor; doğrulama mesajları kullanıcıya Türkçe gösteriliyor.
- C01: manuel para miktarları en fazla 2, has/gram miktarları 3 ondalık; ziynet/tekil adetleri tam sayı. Fazla hassasiyet sessizce yuvarlanmıyor. Sayısal kullanıcı girdisi mutlak 1 trilyonla sınırlı. Hesaplanan fiyat/has değerleri mevcut açık yuvarlama politikasıyla hesaplanıyor. Çok küçük kurun sıfıra yuvarlanması ve yinelenen kur kodları reddediliyor.
- C06: cari kartı oluşturma da Idempotency-Key korumasına dahil edildi. Bekleyen işlemler için ayrı uzlaştırma ekranı ve saklama politikası hâlâ açık.
- D02: başlangıçta ve saatte bir günlük yedek kontrolü; Türkiye günü başına bir otomatik yedek; son 30 doğrulanmış otomatik yedeğin saklanması. Elle ve geçiş yedekleri silinmez. Zamanlayıcı uygulama kapalıyken çalışmaz.
- Ayarlar'a yedek listeleme, doğrulama durumu, kayıt sayıları, elle yedek alma, indirme ve kurtarma kopyası oluşturma eklendi. Kurtarma kaynakla dosya özeti/bakiye mutabakatı yapıp ayrı klasöre açar; mevcut defteri ezmez. Kopyayla çalışmak için sunucu bu veri klasörüyle yeniden başlatılır.

**55 otomatik test ve üretim derlemesi geçti.** Dolu disk veritabanı, WAL, yedeği ayrı ortama açma ve rapor API'si üzerinden kontrol, bozuk/uyumsuz yedek, sınır dışı yol, saklama kuralı ve hata bildirimi test edildi. Çalışan mağazanın otomatik ve geçiş yedekleri doğrulandı. Aktif mağazaya test fişi girilmedi. Tarayıcı görsel kontrolü yapılmadı.

Kullanım notları: [Yedekleme ve kurtarma](14-yedekleme-ve-kurtarma.md).

Açık sınırlar: harici disk/buluta otomatik kopyalama, şifreleme, kullanıcı/rol yetkisi, büyük veri performansı ve tıklamayla aktif defteri değiştirme yok. Geçmişte yanlış girilmiş milyem/hesap kayıtları otomatik değiştirilmedi. Dönem kilidi, tarihsel değerleme ve kullanıcı denetim kaydı sonraki paketlerdir. Ticaret döngüsünün bir sonraki temel işi mal alışı ve alış maliyetini satış anında koruyacak veri modelidir; gerçekleşen kâr raporu buna bağlıdır.


## 11. Üçüncü mühendislik paketi — tekil mal alışı ve maliyet

S01/S02'nin ilk uygulanmış kapsamı: barkodlu tekil ürünler. Çok satırlı tedarikçi alışı, TRY/USD/EUR/HAS borç, parça başı işçilik, aynı birimde kısmi ödeme ve ortak TL masrafının maliyete dağılımı tek transaction içinde yazılır. Alıştan doğan borç ve ödeme cari defterde, para/has ödemesi kasa/banka/fiziksel stokta görünür.

Satır maliyetleri güncellenemeyen/silinemeyen stok girişi kayıtlarına bağlanır. Satış kendi maliyet kopyasını taşır; sonraki kur/ürün değişikliği geçmiş maliyeti değiştirmez. Satış iptalinden sonraki yeniden satış özgün maliyeti korur. Manuel sayım girişi ve eski açılış için maliyet tahmin edilmez.

Menüde **Mal alışı**, Raporlar altında **Satış ve alış maliyeti** ve fiş ayrıntısında maliyet dökümü eklendi. Tarihli brüt fark raporu bilinen maliyetleri ayrı toplar; eksik maliyet varsa tam toplamı üretmez. Satış iptali iptal gününde eksi maliyet ve eksi gelir olarak görünür. Bu rapor A05 kapsamındaki net kâr değildir.

**69 test ve üretim derlemesi geçti.** Alış/satış/iptal/yeniden satış, TL/döviz/has mutabakatı, masrafın kuruş dağılımı, bayat kur, yetersiz fiziksel has, başarısız/mükerrer istek, bilinmeyen maliyet ve v3 yedek/kurtarma doğrulandı. Çalışan defter v3'e geçti; v2 geçiş öncesi yedeği doğrulandı. Aktif mağazaya test fişi eklenmedi; mevcut fiş sayısı 1, maliyet kaydı 0 olarak korundu. Görsel tarayıcı kontrolü yapılmadı.

Kullanım ve veri politikası: [Mal alışı ve satış maliyeti](15-mal-alisi-ve-maliyet.md).

Sonraki işler: ziynet/hurda lotunda maliyet ve parti politikası, kısmi iade/değişim, ödeme/avans mahsuplaşması, kullanıcı/rol ve dönem kilidi. POS komisyonu/genel gider ve kur farkları olmadan net kâr tamamlanmış sayılmayacak. Kasa/banka negatif bakiye politikası, rapor sayfalama/büyük veri performansı ve eski verinin kontrollü maliyet devri de açık.


## 12. Sürekli hedef — FIFO ve kısmi iade, 5 Ekim 2026

Kullanıcı bütün eksikleri bitirene kadar çalışmayı sürdürmeyi istedi; hedef aktiftir. Kapsam tamamlandı olarak işaretlenmedi.

- Mevcut ziynet, has ve hurda stok partilerinin alış miktarı ve toplam bedeli Mal alışı ekranına eklendi. Fiziksel giriş sırasına göre FIFO maliyet katmanları oluşur. Bilinmeyen maliyetli eski giriş sıradan atlanmaz; satılmış/tüketilmiş bir alışın iptalinde başka alışın stoğu kullanılamaz.
- Çıkış maliyeti tahsisleri değişmez kayıtla korunur. İptal aynı maliyet/parti bağını geri getirir. Gram/adet bölünmesinde kuruş artığı kalan stokta korunur. Şema v5, stok maliyetleri ve özgün satışa bağlı iade kayıtlarını içerir; her sürüm geçişi önce eski sürüm yedeğini alır.
- Fiş detayında kısmi/tam ürün iadesi eklendi. Özgün satış fiyatı ve maliyet dilimi kullanılır; aktif iadelerin toplamı satılan miktarı aşamaz. Kasa/banka TL iadesi veya cari hesaba mahsup seçilir. Has cari kalanı için özgün satış has kuru kullanılır.
- Aktif iadesi olan satışın tümden iptali engellenir. İade stoğu yeniden satılmışsa iade iptali engellenir; bağlı satış geri alındığında doğru giriş bağı geri gelir. İade ve iade iptali gün sonu ve maliyet raporuna etkin günde yansır.
- Değişim şimdilik iade ve yeni satış olmak üzere iki kullanıcı adımıdır; tek transaction içinde değişim/mahsup hedefi açık. Yeni hurda parti oluşturma ekranı, lot sahipliği, cari vade/avans tahsisleri ve diğer büyük modüller henüz tamamlanmadı.

**79 test ve derleme geçti.** FIFO karışık maliyet, bilinmeyen eski giriş, tüketilmiş partinin iptali, gram/kuruş artığı, üç kısmi iadede tam maliyet mutabakatı, tekrar sınırı, özgün has kuru, yeniden satış/iptal zinciri ve tarihli rapor test edildi. Gerçek mağazaya test fişi yazılmadı. Tarayıcı görsel kontrolü açık.

Bir sonraki mühendislik adımları: ayrı hurda parti tanımı, atomic değişim, cari borç/tahsilat mahsuplaşması, kullanıcı/rol denetimi ve dönem kilidi. Sonrasında banka/POS, gider/net kâr, stok konumu/sayım/emanet, tamir/sipariş, belge çıktıları ve işletim eksikleri devam eder.


## 13. Sürekli hedef — değişim, cari mutabakatı ve kimlik, 5 Ekim 2026

- S03: bedeli tamamen ödenmiş satışlarda iade ve yeni satış tek transactionda bağlanır; kasadan iade karşılığı yeni satışa aktarılır, yalnız ek TL tahsilatı/para üstü gerçek farktır. Kasiyer bu işlemi yapamaz. Değişim fişlerinden birinin tek başına iptali engellenir; ikisi birlikte iptal edilir. Vadeli satışın atomic değişimi açık; mevcut cari iade + yeni satış yolu kullanılabilir.
- İadede aktif miktarın toplamını esas almak yerine özgün satış/maliyet aralığındaki boşluklar saklanır. Ara iade iptal edilince doğru kuruş dilimi tekrar kullanılabilir. Kısmi has iadelerinde ve farklı ürün satırlarında özgün satış toplamının yuvarlama farkı korunur.
- S01/S02: yeni hurda ayar/milyem partisi boş katalog kaydı olarak tanımlanabilir; miktar/maliyet mal alışıyla girilir. Var olan parti metadata alanları arayüzde kilitli; alış satırı mevcut ürünün gerçek ayarını kullanır.
- A01: fiş/birim bazlı net açık kalemler, kısmi ödeme/avans mahsubu, bakiye mutabakatı ve değişmez vade geçmişi eklendi. Mahsup aynı cari/birimde zıt yönlü aktif fişleri eşleştirir; miktar iki kalanın da üstüne çıkamaz. Mahsup para hareketi üretmez. Bağlı fiş veya mahsup iptalinde kalem yeniden açılır; tarihçe korunur. Vadesi geçmiş miktar gösterilir. Cari ödeme API'si aynı transactionda tahsis listesi alabilir; ekrandaki eşleştirme mevcut ödemeler üzerinden ayrıca yapılır.
- D03: gerçek sunucu kullanıcı girişini zorunlu tutar. İlk yönetici yalnız localhost üzerinden kurulur; kullanıcı kendi parolasını belirler. Parolalar tuzlu scrypt özeti; oturum anahtarı DB'de SHA-256 özeti; HttpOnly/SameSite=Strict çerez, 8 saat süre, çıkış ve kullanıcı güncellemesinde oturum iptali. Giriş deneme sınırı ve Origin kontrolü eklendi. Yönetici/muhasebe/kasiyer yetkileri API'de uygulanır; kasiyer iptal, maliyet raporu, yedek, ayar ve fiş arşivine erişemez; satış yanıtından maliyetler çıkarılır. Son etkin yönetici kapatılamaz.
- D04: finansal komutlar ve kart/ayar/elle kur değişiklikleri, kullanıcı ve sonuçla aynı transactionda değişmez denetim kaydı üretir. Denetim hatası mali işlemi de geri alır; tekrar isteği yeni denetim kaydı üretmez. Kullanıcı yönetimi ve oturum açma/çıkma/giriş hataları da izlenir. Otomatik kur/cihaz/dış entegrasyon ve kapsamlı erişim günlüğü ayrıca açık.
- Şema v7. Geçiş öncesi v6 yedeği alınır; v1–v7 yedekler doğrulanır. Kullanıcı, denetim, vade/mahsup, değişim ve maliyet bağlantı sayıları kopya özetinde yer alır. Yeni tabloların geri yükleme senaryosu test edildi. Aynı gün yedeklerin 32 gün boyunca disk üzerinde kontrolü için ilgili testin zaman sınırı 20 saniyedir; test yükü ve veri büyüdükçe yedek listeleme performansı ayrıca ölçülmeli.

**104 test ve üretim derlemesi geçti.** Atomik değişim/geri alma, eksik ödeme ve stokta olmayan ürün, aynı ürünün iade/yeniden satışı, daha ucuz ürüne nakit fark, mükerrer API; cari ödeme/avans/mahsup/iptal/vade; oturum/yetki, kasiyer maliyet gizleme, hesap kapatma, son yönetici koruması, cross-origin reddi ve denetim yazma hatasında mali kayıt rollback test edildi. Gerçek defterde fiş sayısı 1, quick_check temiz, foreign_key_check boş. Yerel sunucu kimlik kontrolüyle çalışıyor. Gerçek mağazaya test finansal fişi eklenmedi. Tarayıcı görsel kontrolü açık.

Kullanım: [Cari, iade/değişim ve kullanıcılar](16-cari-iade-degisim-ve-kullanicilar.md).

Hedef hâlâ aktiftir. Sıradaki işler: kapanış ve dönem kilidi; hesap kartları/transfer ve POS bekleyen tahsilatı; gider/net kâr; stok konumu/sayım/sahiplik; hizmet/atölye; filtre/çıktı, entegrasyon ve işletim. Yönetici parolası kurtarma, CSRF/oturum politikasının ağ/TLS kurulumuyla doğrulanması ve kapsamlı görsel/saha testleri de açık.


## 14. Sürekli hedef — gün/dönem kapanışı, 5 Ekim 2026

- D06/C08: günlük veya tarih aralıklı kapanış; kasa sayımı/banka ekstre bakiyesi, fark ve gerekçesi, hesap açılışı/dönem neti/kapanışı, cari ve stok miktarı, maliyet raporu kopyası saklanır. Sayım farkı defteri otomatik değiştirmez. Bakiyesi olan bütün kasa/banka birimleri ve TL kasa sayılmalıdır; eksik, tekrarlı, fazla hassasiyetli ve negatif fiziksel kasa sayımı reddedilir.
- Yeni fişin etkin tarihi kapalı aralıktaysa hem servis hem SQLite INSERT tetikleyicisi reddeder. Satış, iade, mal alışı, para/cari/devir, stok ve iptal bu ortak yazma noktasından geçer. Ürün girişi başarısızsa katalog yan kaydı da rollback olur. Kapanış bir fiş üretmez; kendi değişmez kaydı ve denetim kaydı vardır.
- Kapanış muhasebe/yönetici tarafından yapılabilir; yeniden açma yalnız yöneticiye ve gerekçeye bağlıdır. Yeniden açma eski kopyayı değiştirmez; yeni olay eklenir. Yeniden kapatırken yeni kapanış kopyası oluşur. Gün ve üst dönem birlikte kilitliyse yalnız günün açılması üst kilidi kaldırmaz.
- A06'nın ölçü/bakiye bölümü: seçilen tarihe kadar etkin hareketlerden stok miktarı ve hesap bakiyeleri alınır. Sonraki gün iptal eski günün bakiyesini azaltmaz. Kasa ekranında seçilen tarihin son bakiyesi ayrı gösterilir; eski günü görüntülerken bugüne sayım farkı yazılması engellenir. Yeni kasa hareketi formu bugüne yazıldığını açık belirtir.
- Tarihli stok raporunun ad/barkod alanları görüntüleme/kopyalama anının kart bilgisidir; geçmiş metal gramı/ayar/kur değerlemesi tamamlanmış değildir. Kapanış kopyası alındıktan sonra değişmez. Tam tarihsel metal/maliyet değerlemesi ve dönem devrinin resmî muhasebe karşılığı A06/A07 kapsamında açık.
- Şema v8; v7 yedeği geçişten önce alınır. Kapanış/kapanış olayları yedek özetine dahil; v1–v8 kopyaları doğrulanır. Kurtarma kopyasında tarih kilidi ve snapshot korunur; kopyayı açmak aktif mağazanın kapanışını değiştirmez.

**113 test ve üretim derlemesi geçti.** Kapalı güne tümden işlem reddi/DB tetikleyicisi, bir sonraki gün iptal, Türkiye gece yarısı, açılış + dönem neti = kapanış, sayım farkı, çok birimli sayım zorunluluğu, üst dönem kilidi, snapshot değişmezliği, muhasebe/yönetici yetkisi, idempotent kapanış ve disk yedeğinden kilidin geri gelmesi doğrulandı. Gerçek mağazanın şeması v8; fiş sayısı 1 ve kapanış sayısı 0 korundu. quick_check temiz, foreign_key_check boş. Gerçek deftere deneme kapanışı veya finansal fiş yazılmadı. Görsel tarayıcı kontrolü açık.

Kullanım: [Gün ve dönem kapanışı](17-gun-ve-donem-kapanisi.md).

Hedef aktiftir. Bir sonraki bağımlılık para hesap kartları ve gelir üretmeyen transfer; ardından POS bekleyen tahsilatı/komisyon ve gider/net kâr. Stok konumu/sayım/emanet, hizmet/atölye, çıktı/filtre, entegrasyon ve işletim kapsamı devam eder. Kapanış geçmişi sayfalama/ayrıntı yükleme ve büyük veri performansı D07 ile tamamlanmalıdır.


## 15. Sürekli hedef — para hesapları ve transfer, 5 Ekim 2026

- D05: çoklu kasa/banka kartı, desteklenen para birimleri, etkinlik ve negatif bakiye izni eklendi. Yeni kartlar varsayılan olarak negatif bakiyeye izin vermez. Eski KASA/BANKA kartları mevcut defteri korumak için izinli gelir; geçmiş işlemler başka hesaplara tahminle aktarılmaz. Yönetici bakiyeleri düzelttikten sonra izni kapatabilir.
- Satışın her para ödemesi ve para üstü, cari tahsilat/ödeme, mal alışı ödemesi ve ortak masrafı, kasa/banka işlemi ve satış iadesi seçilen hesaba yazılır. Hesap türü/birimi/etkinliği sunucuda doğrulanır; fiziksel altın ödemesi para hesabına yazılmaz.
- Transfer aynı birimde iki zıt hareket oluşturur; stok, cari, satış geliri veya maliyet üretmez. Yetersiz kaynak ve hedefte tüketilmiş aktarımın iptali, negatif izin kapalıysa bütün işlemle reddedilir. Döviz transferi kur dönüşümü değildir; TL karşılığı uydurulmaz.
- Birleşik değişimde geçici iade/yeni satış aktarımından sonra gerçek son bakiye kontrol edilir. Eşit bedelli değişim boş kasayla yapılabilir; gerçek para üstü için kasa yeterli olmalıdır. Başarısızlıkta iki fiş, stok, maliyet ve bağlantı birlikte geri alınır.
- Hesap kimliği/türü değiştirilemez, kayıt silinemez; bakiyesi olan hesap kapatılamaz, hareket görmüş birim kaldırılamaz. Yeni fişler hesap adını değişmez kopyayla korur. Raporlar kasa ve banka hesaplarını türüne göre toplar; kapanış bütün bakiyeli hesapları içerir.
- Şema v9, geçiş öncesi v8 yedeği; hesap kartları ve politikası yedek/kurtarmada korunur. Kart yönetimi yöneticiye, transfer muhasebe/yöneticiye ayrıldı. Kasiyer hesap adını seçebilir, kart uç noktasında para bakiyelerini göremez; cari bakiyesi görünürlüğü korunur.

**126 test ve üretim derlemesi geçti.** Hesap/birim/tür sınırları, bakiye politikası ve iptal, bağlı değişim son bakiyesi/rollback, tüm temel ödeme yolları, transfer idempotency/yetkileri, ad değişiminde eski fişin korunması ve v9 yedek/kurtarma doğrulandı. Finansal testler bellek içinde veya ayrı geçici dizinde yapılır. Görsel tarayıcı ve gerçek cihaz/saha mutabakatı açık.

Kullanım: [Para hesapları ve transfer](18-para-hesaplari-ve-transfer.md).

Hedef aktiftir. A03 POS bekleyen tahsilat/komisyon, A04 gider kategorileri ve A05 net kâr tamamlanmadı. Eski “banka / POS” yöntemi doğrudan banka hareketidir; gerçek kart tahsilatı ile banka yatışı ayrımı bir sonraki paketin işidir. Stok konumu/sayım/emanet, tamir/sipariş/atölye, çıktı/filtre ve işletim/entegrasyon işleri devam eder.


## 16. Sürekli hedef — POS bekleyen alacak ve gerçek yatış, 5 Ekim 2026

- A03 yerel satış kapsamı: terminal, banka hesabı, beklenen komisyon yüzdesi ve ilk bloke günü; satışta POS yöntemi ve 1–36 taksit seçimi eklendi. Kart çekimi bankaya nakit varmış gibi yazılmaz: ayrı POS bekleyen alacak defterine girer. Karma nakit/POS ödeme carinin borcunu kapatır; kasa, banka ve POS birbirine karışmaz.
- Tahsilat terminal koşullarının değişmez kopyasını taşır. Brüt ve beklenen komisyon taksitlere kuruş kaybetmeden dağıtılır. İlk tarih satış + bloke takvim günü, sonraki taksitler aylıktır; ay sonu kırpılması sonraki ayın özgün gününü bozmaz. Bunlar tahmindir; banka taksit tarifesi, iş günü/tatil takvimi otomatik uygulanmaz. Tutar taksitlere en az bir kuruş olarak bölünemiyorsa bütün satış geri alınır.
- Kasa ekranında bekleyen taksit, beklenen tarih/komisyon/net, yatan brüt, gerçek komisyon ve kalan ayrı gösterilir. Ekstre dayanağıyla kısmi veya tam yatış kaydedilir: POS brüt alacağı azalır, banka yalnız net kadar artar; gerçek komisyon değişmez yatış kaydında ayrı saklanır. Fazla yatış/negatif veya brütü aşan komisyon reddedilir. Yatış yeni satış geliri üretmez.
- POS koşul/taksit/yatış değişmezdir; düzeltme gerekçeli ters fişle yapılır. Bankaya yatmış tahsilatı olan satışın iptali önce yatış iptalini gerektirir. Harcanmış banka bakiyesini negatife düşüren yatış iptali, izin kapalıysa reddedilir. Nakit ürün iadesi özgün POS alacağını kendiliğinden silmez; karttan geri ödeme/chargeback dış servis yaşam döngüsü henüz yok.
- Tarihli POS raporu etkin fiş gününü kullanır: sonraki gün yatış iptali önceki dönemin komisyonunu/net yatışını değiştirmez; iptal gününde eksi düzeltme oluşur. Kapanış POS raporu kopyasını ve defterde bekleyen brütü içerir. Has varlık dökümünde bekleyen brüt ayrı kalemdir; banka toplamına tekrar eklenmez. Beklenen komisyon tahmindir, gerçekleşmiş gider olarak sayılmaz.
- Terminal yönetimi yöneticiye, yatış/rapor muhasebe-yöneticiye ayrılmıştır. Kasiyer satışta terminal adı seçebilir; terminal komisyon/banka koşulları ve POS raporu görünmez. Satış ve yatış API tekrarları mükerrer tahsilat/ödeme üretmez.
- Şema v10; v9 geçiş yedeği alınır. Terminal, koşul kopyası, taksitler ve yatış/komisyon bağları yedek/kurtarma denetimine dahil. Gerçek defter v10, fiş sayısı 1, kapanış ve POS tahsilat sayısı 0; quick_check temiz, foreign_key_check boş.

**141 test ve üretim derlemesi geçti.** POS sınırları, karma cari ödeme, taksit kuruş/ay sonu, koşul değişikliği, kısmi yatış/limit, ters işlem/kapalı gün/tarihsel komisyon, yetki/gizleme/idempotency, değişmezlik ve disk yedek/kurtarma doğrulandı. Görsel tarayıcı ve gerçek terminal/banka/saha testleri açık.

Kullanım: [POS tahsilatı ve banka yatışı](19-pos-tahsilati-ve-banka-yatisi.md).

Hedef aktiftir. Gider kategorileri ve gerçekleşen net kâr sonraki bağımlılıktır; satış maliyet raporu hâlâ brüt fark raporudur. POS ile mevcut cari borç tahsilatı, banka dosyası aktarımı, karttan iade/chargeback ve gerçek terminal entegrasyonu açık. Vadeli değişim/iskonto; stok konumu/sayım/emanet, hizmet/atölye, belge/çıktı/filtre ve işletim işleri sürer.


## 17. Sürekli hedef — kategorili gelir/gider ve faaliyet sonucu, 5 Ekim 2026

- A04: gelir/gider kategorileri, belge no/tarihi, açıklama, TRY/USD/EUR tutar ve işlem anında sabitlenen TL karşılığı eklendi. Kasa/banka anlık işlem veya vadeli cari tahakkuku seçilir; iki hesap birlikte kullanılamaz. Belge tarihi dayanak alanıdır, fişi geçmiş tarihe yazmaz. Kategori türü/kimliği değişmez; geçmiş kayıt kategori adı ve kur politikasının kopyasını taşır.
- Vadeli gider cari borcu, vadeli diğer gelir cari alacağı oluşturur. Sonraki Al/Ver ödeme/tahsilatı raporda ikinci gider/gelir üretmez. Alış masrafı zaten satış maliyetinde olduğu için işletme giderine otomatik tekrar alınmaz. POS komisyonu gerçekleşen yatıştan bir kez alınır; beklenen komisyon gider sayılmaz.
- A05'in faaliyet sonucu bölümü: satış/iade/iptal gelir ve saklanan maliyet farkı + diğer gelir − işletme gideri − gerçekleşen POS komisyonu. Açılış, para transferi, sayım farkı ve cari borç kapatma bu sonuca girmez. Döviz gideri işlem anındaki satış kuru, diğer gelir alış kuru veya dayanaklı belge TL kuru ile sabitlenir. Sonraki kur değişikliği geçmiş rakamı değiştirmez.
- Eski kategorisiz kasa gelir/gideri ayrıca gösterilir; özgün fiş tek kez dayanakla sınıflandırılabilir, yeni para hareketi oluşmaz. Eski dövizde bugünün kuru kullanılmaz, belge kuru zorunludur. Özgün veya iptal günü kapalıysa sınıflama reddedilir; iptal edilmiş özgün fiş sınıflanınca iki taraf aynı kopyadan hesaplanır.
- Maliyeti bilinmeyen satış/iptal veya sınıflanmamış gelir/gider varsa eksiksiz faaliyet sonucu null olur; bilinen bölüm ve eksik sayılar gösterilir. Bu rapor henüz kur/değerleme farkı, amortisman ve vergi kapanışını içeren tam net kâr değildir. A05 tamamlanmış sayılmaz; para/altın birimlerinde gerçekleşmiş kur farkı defteri ayrıca gereklidir.
- Gün/dönem kilidi ortak fiş yazma noktasında geçerlidir; sonraki gün gider iptali önceki raporu değiştirmez. Kapanış faaliyet sonucu kopyasını saklar. Kategori ve gider kayıtları v11 şemasında; v10 geçiş yedeği ve disk kurtarma doğrulandı. Yönetici kategorileri yönetir; muhasebe/yönetici gelir-gider/sınıflama ve rapor işlemini yapabilir; kasiyer erişemez.

**156 test ve üretim derlemesi geçti.** 150 satış − 104 alış maliyeti − 3 POS − 20 gider + 5 diğer gelir = 28 TL fixture; vadeli ödeme/tahsilatın ikinci gider/gelir üretmemesi, kur/ad kopyası, negatif/yetersiz/birim/hassasiyet rollback, eski sınıflama, iptal/kapalı dönem, bilinmeyen maliyet, API tekrar/yetki, değişmez kayıt ve v11 yedek/kurtarma doğrulandı. Gerçek mağaza v11, fiş sayısı 1 ve gider kaydı 0; quick_check temiz, foreign_key_check boş. Görsel kontrol açık.

Kullanım: [İşletme giderleri ve faaliyet sonucu](20-isletme-giderleri-ve-faaliyet-sonucu.md).

Hedef aktiftir. A04 sabit gider planları, belge dosyası eki ve masraf dağılımı; A05 kur/değerleme farkı ve tam net kâr devam eder. Sonrasında stok konumu/sayım/emanet, tamir/sipariş/atölye, rapor/çıktı/filtre, cihaz/dış servis ve işletim işleri tamamlanmalıdır.


## 18. Sürekli hedef — sabit gider planları, 5 Ekim 2026

- A04: aylık sabit gider planı, başlangıç/bitiş ayı, vade günü, kategori, para birimi ve ödeme/cari hesabı eklendi. Plan yalnız taslaktır; kendiliğinden para hareketi veya gider oluşturmaz. Kullanıcı dönemi belge ve gerçek tutarla onaylar; plan beklentisi ve gerçek tutar ayrı saklanır. Gelecek ay onaylanamaz; eski ay seçimi fişi bugünden geriye taşımaz.
- Aynı plan/ayda yalnız bir aktif fiş olur. Ayrı istek anahtarlarıyla eşzamanlı onaydan yalnız biri kayıt üretir; aynı anahtarlı API tekrarı özgün fişi döndürür. Aktif dönem bağı DB tetikleyicisiyle de korunur. İptal edilmiş dönem gerekçeyle yeniden kaydedilebilir; eski fiş ve bağlantı silinmez.
- Plan değişikliği sürüm artırır; düzenleme ve onay güncel sürümü ister. Eski tutar/hesapla açık kalmış onay formu reddedilir. Yeni plan adı, tutarı, birimi ve vade günü önceki onaylı dönemin kopyasını değiştirmez. Ayın seçilen günü yoksa ay sonu kullanılır; gelecek ay yine özgün gün kullanılır.
- Vadeli giderin vadesi cari açık kalemine aynı transactionda eklenir. Sonraki ödeme yeni gider üretmez. Hesap/kategori kapalıysa onay reddedilir; plan devre dışı bırakılabilir. Yetersiz bakiye veya dönem bağı yazma hatası fişi, gideri ve vade/bağı birlikte geri alır.
- Plan yönetimi yöneticiye, dönem onayı muhasebe/yöneticiye ayrıldı. Kasiyer plan/finans ekranına erişemez. Şema v12; v11 geçiş yedeği ve plan sürümü/onay/iptal tarihçesinin disk kurtarma kopyası doğrulandı.

**170 test ve üretim derlemesi geçti.** Taslak etkisizliği, gerçek/beklenen tutar, eşzamanlı ve aynı anahtarlı tekrar, iptal/yeniden kayıt, eski sürüm, vade/ay sonu, tarih/birim/kategori/hassasiyet, kapalı dönem, rollback, rol yetkileri, değişmez bağlantı ve v12 yedek/kurtarma doğrulandı. Gerçek defter v12, fiş sayısı 1, plan ve dönem kaydı 0; quick_check temiz, foreign_key_check boş. Görsel tarayıcı kontrolü açık.

Kullanım: [Aylık sabit gider planları](21-aylik-sabit-gider-planlari.md).

Hedef aktiftir. Gider belge dosyası eki ve masraf dağılımı, genel kur/değerleme farkı ve tam net kâr açık. Stok konumu/sayım/emanet, hizmet/atölye, belge/çıktı/filtre ve işletim/entegrasyon kapsamı devam eder. Otomatik ödeme veya banka talimatı oluşturulmadı; plan onayı yerel finansal kayıttır.
