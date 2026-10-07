# Mühendislik denetimi ve doğrulanmış kapanış planı

> Bu denetim kendi tarihindeki kanıtları korur. Sonraki tasarım, Trunçgil kaynağı, 270 testlik son kod doğrulaması ve güncel açık işler [28 numaralı devir rehberindedir](28-proje-haritasi-ve-sohbet-devri.md).

6 Ekim 2026. İnceleme sınırı: bu çalışma kopyasının kaynak kodu, testleri, gerçek Vite–API bağlantısı ve TCMB kaynağı. Denetim testleri bellek içi/geçici veritabanlarında yapıldı. Sonraki açık kullanıcı isteğiyle çalışan mağazaya `[ÖRNEK]` işaretli veri paketi eklendi; aşağıdaki güncelleme bunun kapsamını açıklar. Kullanıcının parolası değiştirilmedi. İstenen TCMB USD/EUR güncellemesi çalışan mağazaya da ulaştı.

Son doğrulama: **28 dosyada 242 test başarılı; tür kontrolü ve üretim derlemesi başarılı.** Önceki bağımlılık denetiminde npm audit sıfır bilinen bulgu verdi; son pakette yeni bağımlılık eklenmedi. 1001 fiş ve 32 günlük disk yedeği testlerinde yalnız o senaryoların zaman sınırları artırıldı; kontrol edilen sonuçlar korunuyor. Bu süre ayarı uygulamanın performans hedefini karşıladığı iddiası değildir.

## Son kullanıcı isteği: örnek veri, silme ve yedek temizleme

5 örnek ürün, 2 kurgu cari ve ayrı bir `[ÖRNEK] Deneme kasası` oluşturuldu. Beş ürünün 141.500 TL alışından 25.000 TL ödendi; tedarikçi borcu 116.500 TL. Tektaş 12.000 TL’ye satıldı: 7.000 TL nakit, 5.000 TL müşteri alacağı. 500 TL paketleme gideriyle deneme kasası 81.500 TL. Dört ürün stokta; satılan tektaş listede “Yalnız stoktakiler” kapatılınca görülebilir. Her kart/fiş örnek olarak adlandırıldı; daha önceki KY000001 ürünü korundu. Paket tek transaction’da oluşturulur, hata halinde tamamen geri alınır ve tekrar çalıştırılınca çoğalmaz (`tests/urunSilme.test.ts`).

Yönetici için ürün listesine, düzenleme formuna ve yeni ürün kayıt sonucuna silme eklendi. Silme stok varsa kayıtlı çıkış oluşturur ve ürünü etkin listeden kaldırır; stok sıfırsa ek çıkış yazmaz. Eski fiş/satış/cari/maliyet bağları ve barkod kimliği saklanır. Silme çıkışının iptali veya iade, parçayı tekrar görünür kılar. Açık sayımda silme engellenir; arşivlenmiş barkod yeni satış veya sayımda kabul edilmez. API yönetici yetkisi ve kalıcı işlem anahtarı kullanır. Eski ağ isteğinin, geri alınan ürünü yeniden silmediği de doğrulandı. Şema 15 ve yedek/kurtarma silme durumunu içerir. Gerçek API–DOM testi iptal/onay, form düğmesi ve etiket seçiminin temizlenmesini doğrular.

Kullanıcının açık isteğiyle yalnız `uygulama/veri/yedekler` hedefi doğrulanıp içindeki 16 yedek dosyası silindi; temizlik sonunda klasör boştu. Çalışan veritabanı silinmedi. Otomatik yedekleme kapatılmadı; sonraki başlangıç/saatlik kontrolde yeni yedek üretilebilir.

## Kapatılan sorunlar ve kanıtları

| Sorun | Sonuç | Doğrulama |
| --- | --- | --- |
| Geliştirmede beyaz ekran / 502 | Proxy artık arayüzün `/api.ts` modülünü API’ye yönlendirmiyor | `tests/gelistirme.test.ts`: gerçek Vite ve HTTP sunucusu, JavaScript yanıtı ve API yönlendirmesi |
| Girişte “İstek kaynağı mağaza adresiyle uyuşmuyor” | Vite proxy’sinde `changeOrigin: false`; aynı kaynak denetimi korunuyor | Aynı testte giriş, oturum çerezi, yetkili cari kaydı ve çıkış; yabancı kaynak 403. Çalışan localhost isteğinde adres hatası kalktı |
| Negatif işçilik ve geçersiz satış tutarı | Ürün/grup değerleri doğrulanıyor; negatif veya 0,01 TL altına yuvarlanan satış reddediliyor | `tests/dogruluk.test.ts`: olumsuz girdiler ve eski geçersiz kaydın satışı |
| Onay sırasında hurda/döviz/HAS kurunun değişmesi | Ekranda kabul edilen tutar sunucuya gönderiliyor; değişirse işlem duruyor | Aynı test: yeni tutarı açıkça kabul etmeden fiş, stok ve bakiye değişmiyor |
| Çok küçük TL kalanının HAS’a çevrilirken kaybolması | Sıfıra yuvarlanan fark reddediliyor; TL ile kaydetme mesajı veriliyor | Pozitif ve negatif 0,01 TL fark senaryoları |
| Tekil ürün tekrar okutulunca eski fiyatın korunması | Fiyat yenileniyor; miktar bir kalıyor | `tests/arayuz.test.ts`: yeni fiyatın satış isteğine gitmesi |
| LAN HTTP’de tekrar korumalı kayıt gönderilememesi | `crypto.subtle` yoksa aynı SHA-256 hesaplanıyor; rastgele işlem anahtarı `getRandomValues` ile üretiliyor | `tests/webApi.test.ts`: ağ hatası, tekrar, sayfa yenilemesi ve depolama engeli |
| Otomatik barkod serisinde özel barkod/999999 sınırı | Yalnız sayısal KY serisi sayılıyor; büyük sayılar `BigInt` ile artırılıyor | `tests/dogruluk.test.ts`: özel KY barkodu, seri genişlemesi ve uzunluk sınırı |
| Gramın ekranda/etikette eksik görünmesi | Tekil ürün gramı üç haneyle gösteriliyor | DOM ve gerçek API–ürün–etiket akış testleri; 12,345 g |
| Giriş hatasının sağlık kontrolünde silinmesi | Form hatası bağlantı hatasından ayrıldı | DOM testi: 30 saniyelik kontrolden sonra hata korunuyor |
| İlk yönetici kurulumu yarım kalınca kilitlenme | Kullanıcı ve oturum kurulumu tek veritabanı işleminde | `tests/kimlik.test.ts`: oturum yazımı başarısızsa kullanıcı da geri alınır; tekrar kurulum çalışır |
| Render/veri yükleme hatasının boş ekran veya “kayıt yok” gibi görünmesi | React hata görünümü ve fiş/cari listelerinde hata–yükleme–boş liste ayrımı | DOM testleri. React başlamadan oluşan modül yükleme hataları hata sınırının kapsamında değildir |
| `shell-quote` bağımlılığındaki bilinen kritik bulgu | `concurrently` altında 1.11.0 sürümü sabitlendi | `npm audit` ve iki işlemli geliştirme başlatıcı testi. Bu sonuç genel güvenlik sertifikası değildir |

## Son tasarım ve TCMB paketi

Kurlar ekranı, kullanıcının dördüncü görselindeki satır düzenini esas alan beyaz/zebra tabloya çevrildi. Kalem, gerçek kayıt grafiği, değişim, fark, alış, satış ve kaynak tarihi ayrı sütunlardır. Altın/döviz filtresi ve fiyat sıralaması vardır. Normal görünümde giriş kutuları yoktur; yöneticinin düzenleme düğmesi açar. Yalnız değiştirilen satırlar kaydedilir; diğer satırların zamanları yenilenmez.

TCMB kaynağı altın kaynağından bağımsızdır. Resmi [günlük XML](https://www.tcmb.gov.tr/kurlar/today.xml) içindeki **ForexBuying / ForexSelling** alanları USD ve EUR için dört ondalık haneyle kaydedilir. Efektif/banknot alanları ve döviz makası kullanılmaz. Altın kaynağındaki CSV döviz satırları TCMB seçiliyken dövizleri ezmez. Ayarlar → USD/EUR kaynağı ile elle girişe dönülebilir.

TCMB bülteni günlük veri sağlar. Kaynak gününden hareketle resmi belirleme saati 15:30 İstanbul zamanıyla kaydedilir; ağdan okuma zamanı ayrıca gösterilir. Aynı bülteni tekrar okumak kaynak tarihini değiştirmez veya geçmişi çoğaltmaz. Tatilde son bülten gösterilir. **7 günlük üst sınır uygulamanın koruma kararıdır; TCMB’nin ilan ettiği bir geçerlilik kuralı değildir.** Altın ve elle girilen kurların mevcut dakika sınırı korunur. TCMB’nin günlük belirleme yöntemi: [resmi açıklama](https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB%20TR/Main%20Menu/Banka%20Hakkinda/Sikca%20Sorulan%20Sorular/Doviz%20Kuru%20Politikasi%20ve%20Rezerv%20Yonetimi/).

İki döviz doğrulanmadan kayıt yapılmaz. Hatalı/eksik/gelecekte/eski bülten, önceki bültene geri dönüş veya ağ hatasında son değer ve tarihler korunur. Aynı mağazanın eşzamanlı TCMB istekleri tek okumayı paylaşır. Sunucu kapanırken tamamlanan okuma kapalı veritabanına yazmaz. `tests/tcmb.test.ts` bu durumları doğrular; gerçek resmi kaynaktan okuma ayrıca başarılıdır.

Form alanları beyaza yakın zemin, ince çevre çizgisi ve belirgin odakla yenilendi. Sonraki altın/gümüş sadeleştirmesi, seçimlerdeki alt çizgiyi de kaldırdı; güncel görünüm aşağıdaki kuralları kullanır. Canlı tarayıcı görsel doğrulaması ortamın yönetici politikası nedeniyle yapılamadı; DOM doğrulaması görsel uygunluk veya kullanıcı beğenisi kanıtı değildir.

## Altın ve gümüş ile sadeleştirme

Ortak renk tanımları `tasarim.css` içinde tek yerde tutulur: altın vurgu `#b28a32`, altın düğme `#e3c67a`, seçili açık altın yüzey `#f7efd9`, gümüş gri `#eef0f3`, sayfa zemini `#f5f6f8`, grafit menü `#34373d`. Metinler koyu gri ve okunabilir ikincil gri kullanır. Yeşil/kırmızı yalnız başarı, hata, alacak/borç ve kur değişimi gibi anlam taşıyan durumlarda korunur.

- Ürün adımlarının üst/alt çizgileri ve dikey bölücüler kaldırıldı. Seçili adım açık altın zeminle belirginleşir.
- Sekme, kur filtresi, para birimi ve çalışma alanı seçimlerindeki yinelenen alt çizgiler kaldırıldı. Açık/koyu yüzeye uygun altın seçim kullanılır.
- Panel başı, sütun arası, özet satırı, form ara başlığı ve muhasebe bağlantıları çizgi yerine başlık, boşluk ve yüzey farkıyla ayrılır.
- Genel tablolar ve kur tablosundaki satır çizgileri kaldırıldı. Başlık zemini, dönüşümlü gümüş gri satırlar ve hover ayrımı korunur.
- Girdi alanlarının tek ince sınırı, klavye odağı, silme onayı ve anlam taşıyan uyarı işaretleri korunur. Barkod etiketi baskı ölçüleri değiştirilmedi.

Son tema değişikliğinde üretim derlemesi ve mevcut 13 arayüz/ürün akışı testi geçti. Ana metin/zemin, ikincil metin/zemin, seçili sekme ve altın düğme çiftlerinin hesaplanan kontrastı 4,5:1 üzerindedir; bu tüm uygulama için erişilebilirlik sertifikası değildir. Masaüstü/mobil taşma, gerçek ekran görüntüsü ve kullanıcı beğenisi ayrıca görsel doğrulama gerektirir.

## Kodda eksik olduğu doğrulanan işler

7 Ekim 2026 kur bandı güncellemesi: Geçici efekt ve oturum belleğine dayalı karşılaştırma kaldırıldı. `/api/durum`, aynı kaynağın son farklı satış fiyatını tüm kayıtlı geçmişten döndürür; son 50 okuma sınırı bu hesapta uygulanmaz. Sayfa açılışı/yeniden açılış ve aynı fiyatın tekrar okunması yönü silmez. Alış fiyatı değişimi, kaynak değişimi veya önceki farklı satış fiyatı bulunmaması artış/düşüş gibi gösterilmez. USD/EUR farkı dört ondalık haneyle, bülten tarihi ayrı satırda gösterilir. Günlük TCMB bülteni altının ayarlı aralığından bağımsız 1 dakikalık aralıklarla kontrol edilir; kaynak kapalıyken elle girilen dövizler korunur. Mevcut ekran durum yenilemesi 10 saniyedir. Günlük TCMB kaynağı gün içi anlık piyasa verisi sağlamaz. Paket için 42 test ve üretim derlemesi geçti; canlı geliştirme CSS/bileşen/oturum uçları HTTP 200 verdi. Bu son kontrol, gerçek kullanıcıyla giriş veya canlı görsel doğrulama değildir.

7 Ekim sonraki kaynak/başlık paketi: Kullanıcı gün içi başka kaynağa geçişi açıkça yetkilendirdi. Sağlayıcının [açık v4 uç noktası](https://finans.truncgil.com/v4/today.json) `Buying`, `Selling`, `Type`, `Update_Date` alanlarıyla USD/EUR verir. Ardışık gerçek okumada fiyat/yayın zamanı değişimi ve başarılı yanıt doğrulandı. Yayın zamanı ile HTTP UTC zamanı karşılaştırması UTC+3 yorumunu destekledi; sağlayıcının kesin gecikme/SLA garantisi doğrulanmadı ve uygulama böyle bir garanti sunmaz. Mevcut mağazada Trunçgil etkinleştirildi ve iki döviz başarıyla kaydedildi; kaynak değişikliği denetim günlüğüne yazıldı. TCMB ve elle seçenekleri korunur.

Kaynak kontrolü 30 saniyedir; yeni fiyatın gelişi sağlayıcının yayın sıklığına bağlıdır. Aynı yayın geçmişi çoğaltmaz; fiyat değişmeden daha yeni yayın gelirse güncel kurun zamanı ilerler ve son fiyat yönü korunur. İki döviz tek işlemde kaydedilir. JSON/tür/tarih/sayı/hassasiyet/alış–satış doğrulaması, 10 dakika veri yaşı, geçmişe dönüş ve aynı zamanla çelişki kontrolü vardır. Ağ/kaynak hatasında son değer ve tarihler korunur; kaynak adı değişmeden başka kaynağa sessiz geçiş yoktur. 10 dakikalık sınır uygulama kararıdır. Eşzamanlı istek, kaynak kapatma ve sunucu kapanışı test edilir. CSV döviz fiyatları bağımsız kaynağı ezmez. `tests/truncgil.test.ts` 12 kaynak/API/zamanlayıcı testi; arayüzde otomatik döviz düzenleme koruması ve kaynak hata görünümü doğrulandı. Son tam çalışma: **30 dosya, 262 test**; üretim derlemesi başarılı.

Başlık üst etiketleri, başlık altı açıklamalar, dekoratif başlık fotoğrafı, menü kategori etiketleri ve ürün akışının alt açıklamaları kaldırıldı. Başlık ve işlem düğmeleri korunur. Kurların kaynak ayrıntıları açılır bölüme taşındı; işlem/hata işaretleri saklanmaz. Başlık fotoğrafı artık üretim çıktısında yoktur; aşağıdaki JS paket boyutu işi hâlâ açıktır.

Bu tablo bir AltınBarkod eşdeğerlik sertifikası veya bütün olası eksiklerin listesi değildir. Güncel kapalı AltınBarkod ekranlarının tamamına erişim yoktur. Ek kapsam adayları, hata gibi sunulmamıştır.

| Sıra | Doğrulanmış eksik ve kanıt | Kapanış koşulu |
| --- | --- | --- |
| 1 | Etikette kopya adedi ve baskı kuyruğu yok; `Etiket.tsx` seçilen ürün başına bir etiket oluşturuyor | Ürün başına adet; toplam önizleme/baskı sayısının eşleşmesi; ayarlı mm ölçüsü korunması |
| 2 | Ürünlerde grup/ayar/gram aralığı filtreleri, sıralama ve sayfalama yok; `Urunler.tsx` metin, stok ve tekil/diğer ayrımı kullanıyor | Filtrelerin birlikte çalışması; seçimlerin sayfalar arasında korunması; toplam sonuç sayısı |
| 3 | Ürün CSV/Excel içe/dışa aktarım uçları ve arayüzü yok; CSV işlevi kur verisine ait | Önizleme, satır hata listesi, mükerrer barkod kontrolü ve kısmi kayıt bırakmayan aktarım |
| 4 | Ürün taslağı/seçimi uygulama yeniden açılınca kaybolur; yalnız React durumunda tutuluyor | Yenileme sonrası devam, başarılı kayıttan sonra taslak temizleme, mükerrer ürün oluşturmama |
| 5 | Ürün kartında fotoğraf/model/ölçü/fiziksel konum alanları yok; `tipler.ts` ve ürün API şeması | Mağazanın kullanacağı alanlar belirlenip veri, düzenleme ve liste birlikte tamamlanmalı |
| 6 | Fiş ekranı en çok 300 kayıt ister; sunucuda en çok 1000 ve sonraki sayfa yok | Tarih/filtre sonuçlarının tamamına ulaşılabilmesi ve çıktı |
| 7 | Cari ekstre arayüzünde tarih aralığı/CSV/PDF/özel yazdırma yok | Açılış–hareket–kapanış tutarlarını aynı filtreyle ekranda ve çıktıda doğrulama |
| 8 | Varsayılan yedek aynı bilgisayardaki `yedekler` klasöründe; ayrı cihaz/bulut aktarımı yok | Ayrı ortamda yedek, kurtarma provası ve fiş/stok/bakiye mutabakatı |
| 9 | Yönetici erişimi kaybolduğunda dışarıdan parola kurtarma akışı yok | Yetkili, kayıt altına alınan kurtarma; mevcut kullanıcı/veri kaybı olmadan erişim |
| 10 | Üretim JS paketi ~512,7 kB ve gzip ~144,8 kB; bu bir derleme ölçümüdür. Eski ~2,16 MB başlık resmi artık çıktıda yok | Gerekli ekranları gerektiğinde yükleme ve gerçek cihazda açılış ölçümü; ölçülmüş hedef koyma |

## Geliştirme hatası sayılmadan açık tutulan doğrulamalar

- Yazıcı henüz seçilmedi. Termal baskı ölçüsü, okunabilirlik, barkod tekrar okuma ve okuyucu testi tamamlanmadı. Bu madde yalnız fiziksel cihazda kapanır.
- Kullanıcının gerçek hesabıyla girişin başarılı olduğunu kullanıcı teyidi olmadan söylemiyoruz. Adres uyuşmazlığı düzeltmesi gerçek geliştirme bağlantısında test hesabıyla doğrulandı.
- Gerçek mağaza defteriyle satış/alış/iade/kapanış mutabakatı ve büyük veri süre ölçümü yapılmadı.
- Tasarımın kullanıcının beğenisine uygunluğu ve bütün güncel AltınBarkod ekranlarına yakınlığı ölçülmedi; yüzde yok.

Öncelik: ürün → liste → etiket akışında kopya adedi ve seçim devamlılığı; sonra filtreler ve toplu aktarım. Yazıcı seçildiğinde fiziksel kapanış koşulu uygulanır. Resmi muhasebe, e-fatura, tamir/sipariş, terazi, şube ve bulut bağlantıları bu işlerin ardından ayrı kapsam olarak ele alınabilir; henüz yapılmış özellikler değildir.
