# İşleyiş modeli

29 Eylül 2026 · Taslak 0.1

Bu belge araştırmadan türetilen ürün önerisidir. Veritabanı veya teknoloji kararı değildir. İlgili gereksinimler: G01–G38.

## 1. Ortak iş kaydı

Bir müşteri görüşmesi birden çok ticari hareket içerebilir. Önerilen üst kayıt “işlem dosyası”dır: müşteri/tedarikçi, kullanıcı, şube, zaman, alış/satış satırları, ödeme bağlantıları, teslimler ve belgeleri bir araya getirir. Tek dosya, bütün olayların aynı anda gerçekleştiğini varsaymaz.

Örnek: Kolye satışı, müşteriden eski altın alımı, kart ödemesi ve kolyenin kısaltılması aynı dosyaya bağlanır. Her biri kendi durumunu korur.

Tekrar istek geldiğinde aynı işlemi bulabilmek için işlem dosyası ve her dış ödeme isteği ayrı sabit kimlik taşır. Barkod, ödeme referansı ve fatura numarası bu kimliklerin yerine geçirilmez.

## 2. Kayıt ilişkileri

| İlişki | Kural önerisi |
|---|---|
| Model → fiziksel ürün | Aynı modelden çok ürün olabilir; her tekil parça farklı kimlik taşır. |
| Ürün → etiket | Yeniden basım geçmişi bulunabilir; tekrar baskı yeni ürün değildir. |
| Ürün → bileşen | Taş, metal ve diğer bileşenler izlenebilir; toplam stoğun hesaplanma düzeyi belirlenir. |
| İşlem dosyası → ticari satırlar | Bir dosyada alış, satış ve hizmet satırları birlikte bulunabilir. |
| İşlem dosyası → ödemeler | Bir dosya çok ödeme alabilir; bir ödeme birden fazla borca dağıtılabilir. |
| Ödeme → dağıtım | Dağıtımlar toplamı doğrulanmış ödeme tutarını aşamaz; kullanılmayan tutar ayrıca görünür. |
| Ürün → teslim | Kısmi/multiple teslim olabilir; tekil ürün aynı anda iki teslimle çıkamaz. |
| Ticari satır → hareket | Kesinleştirme ilgili ürün ve taraf hesabı etkilerini ilişkilendirir. |
| Belge → işlem | Bir belge birden çok satıra bağlanabilir; aynı tutar tekrar faturalandı görünmez. |
| İade → ilk satır | İade miktarı önceki net teslim/satış bağlamıyla kontrol edilir. |

## 3. Birbirinden ayrı durumlar

| Boyut | Örnek durumlar | Açıklama |
|---|---|---|
| Ticari işlem | Taslak, kesinleşti, kısmi iade, tam iade | Kesinleşmiş kayıt geçmişi korunur. |
| Ödeme | Bekliyor, kısmi, doğrulandı, belirsiz, iade edildi | “Ödeme isteği gönderildi” tahsil edildi demek değildir. |
| Teslim | Bekliyor, kısmi, teslim edildi | Satış tarihi ile teslim tarihi farklı olabilir. |
| Fiziksel yer | Vitrin, kasa, atölye, yolda, müşteri | Konum değişimi her zaman mülkiyet değişimi değildir. |
| Kullanılabilirlik | Satılabilir, ayrılmış, işlemde, kontrole kapalı, satıştan çıktı | Satış uygunluğu birden fazla kayıttan belirlenir. |
| Belge | Taslak, gönderildi, kabul, red, sonuç belirsiz | Belge hatası yeni bir satış yaratmaz. |

Mülkiyetin hukuken hangi anda geçtiği evrensel bir satış düğmesi kuralına bağlanmaz. İşlem ilişkisine göre tanımlanır. Fiziksel zilyetlik/teslim, işletmeye aitlik ve ticari taahhüt ayrı görünür.

## 4. Kesinleştirme sınırı

Taslak üzerinde yapılan ürün seçimi satış değildir. Kesinleştirmede ürün uygunluğu, birim ve tutar tutarlılığı, kullanıcının yetkisi ve gerekli alanlar kontrol edilir. Ticari kayıt ile bağlı iç stok/hesap etkileri birlikte tamamlanmalı; biri yazılıp diğeri kaybolmamalı.

Dış ödeme ve elektronik belge servisi aynı iç işlem gibi kabul edilemez. Önce/sonra gelebilen dış sonuçlar sabit referansla eşleştirilir. Yanıt gecikmesi veya zaman aşımı, dış işlemin kesin başarısızlığı sayılmaz. Kullanıcıya belirsizliğin çözüm yolu gösterilir.

Fiyat değişmesi, ürünün başka çalışan tarafından satılması veya süresi dolan rezervasyon halinde taslak sessizce farklı sonuçla kesinleştirilmez. Kullanıcı değişen bilgiyi görür.

## 5. Stok mutabakatı

Adet/gram/parti ve metal türü bazında:

Kapanış = açılış + girişler − çıkışlar + onaylı düzeltmeler.

İç transferde gönderen yer azalır, yoldaki veya alan yer artar. Şirket toplamı aynı kalır. Şubeler ayrı tüzel kişiliklerse ayrı belge/hesap ilişkisi araştırılır.

Üretimde yalnız brüt gram eşitliği aranmaz. Metal bileşimi, eklenen malzeme, çıkan ürün, geri kazanılabilir artık ve açıklanan fark birlikte değerlendirilir. Gram birimi aynı olsa da farklı saflıktaki partiler doğrudan eşdeğer kabul edilmez.

Tekil ürün için en fazla bir güncel fiziksel yer olabilir. Durumu bilinmiyorsa “bilinmiyor/araştırılıyor” kaydı kullanılmalı; tahmini yer kesin bilgi gibi gösterilmemeli.

## 6. Hesap mutabakatı

Her tarafın bakiyesi hesap birimi bazında tutulur. Satış, alış, ödeme, iade ve mahsup ayrı kaynak hareketleridir. Bir müşteri aynı zamanda tedarikçi olabilir; aynı kişinin iki kez oluşturulması zorunlu değildir.

TL borcunu gram altın hesabına çevirmek ayrı anlaşılmış dönüşüm işlemidir. Eski TL hareketini silmek veya güncel kurla her gün değiştirmek değildir. Kur, kaynak, tarih, dönüşen miktar ve yuvarlama farkı korunur.

Kartla ödeme müşteri borcunu kapatabilir ama mağazanın nakit kasasını artırmaz. Bankaya geçiş, komisyon ve varsa iade kart hesabı üzerinden uzlaştırılır. Bu operasyonel kayıt düzeni resmî muhasebe hesap planı değildir.

## 7. Bölümlerin sorumluluğu

| Bölüm | Kullanıcının amacı | Ürettiği kayıt |
|---|---|---|
| Günlük işler | Bekleyen iş ve farkları görmek | İlgili işlem bağlantıları |
| Ürünler | Parça bulmak, bilgiyi ve geçmişi görmek | Ürün, bileşen ve etiket |
| Mal kabul | Geleni teslim almak, farkı ayırmak | Kabul ve alış bağlantısı |
| Alış/satış | Ürün ve fiyatla ticari işlemi tamamlamak | İşlem dosyası ve satırlar |
| Kasa/banka | Tahsilat ve ödemeyi doğrulamak | Ödeme ve dağıtımlar |
| Hesaplar | Borcun nereden geldiğini anlamak | Birim bazlı ekstre |
| Sayım | Fiziksel stokla kayıtları karşılaştırmak | Sayım oturumu ve onaylı fark |
| Hizmetler | Tamir ve siparişi teslimata götürmek | İş emri ve teslim |
| Transfer | Gönderimle alımı uzlaştırmak | Sevkiyat ve kabul |
| Belgeler | Belge durumlarını izlemek | Belge ve servis sonucu |
| Raporlar | Toplamdan kaynağa inmek | Filtreli rapor |
| Yönetim | Kullanıcı, şube ve kuralları ayarlamak | Yetki ve kural sürümleri |

Bu liste arayüz tasarımı değildir. Menü isimleri ve hangi işlemlerin tek sayfada yapılacağı, görev akışları denenirken belirlenecek.

## 8. Hata ve düzeltme davranışları

- Yanlış gram: kesin işlem öncesi düzenleme; kesin işlem sonrası yetkili ve gerekçeli düzeltme, etkilenen hesapların görünmesi.
- Yanlış barkod: ürün aramasıyla doğrulama; rastgele yeni stok açılmaması.
- Yanlış müşteri: belgenin ve ödemenin durumuna göre kontrollü düzeltme; kişiyi değiştirince tarihçenin kaybolmaması.
- Yazıcı hatası: baskının tekrarlanması; ürün kaydının tekrarlanmaması.
- Sayım farkı: yeniden sayım, son hareket incelemesi ve gerekçeli karar.
- Ödeme belirsizliği: sonuç sorgulama ve mutabakat; kör tekrar çekim yapılmaması.
- Servis hatası: yeniden denemede aynı kayıt ve referansın kullanılması.
- Kapalı günün düzeltilmesi: yetki ve yeniden açma/düzeltme kuralı; önceki raporun hangi nedenle değiştiğinin açıklanması.

## 9. Sonraki tasarım için çözülmesi gerekenler

Yuvarlama hassasiyetleri, maliyet yöntemi, ürün başına fiyat formülleri, stoktaki sahiplik ilişkileri ve çevrimdışı satış kapsamı henüz kesinleşmedi. Bu boşluklar gerçek örneklere göre kapatılmalı. Bunlar çözülmeden veritabanını ayrıntılı biçimde sabitlemek yeniden çalışma doğurabilir.
