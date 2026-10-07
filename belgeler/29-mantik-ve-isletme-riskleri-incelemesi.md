# Mantık ve işletme riskleri incelemesi

**Sonraki durum:** Bu belge düzeltme öncesi bulguların tarihsel kanıtıdır. Kullanıcının sonraki isteğiyle yapılan kod düzeltmeleri, 291 testlik doğrulama ve kalan cihaz/işletme sınırları [30 numaralı teslim kaydındadır](30-mantik-duzeltmeleri-ve-dogrulama.md). Aşağıdaki kaynak satırları araştırma anına aittir.

Tarih: **7 Ekim 2026**. Kullanıcının “mantıksız ve yanlış olanlar” araştırması için hazırlanmıştır. Başlangıç kaynağı AGENTS.md ve 28 numaralı devirdir. Bütün depo yeniden denetlenmedi; ürün düzenleme, satış taslağı, etiket, fiş erişimi, yedek ve ağ erişimi hedefli incelendi. Canlı mağaza verisi okunmadı/değiştirilmedi; sunucu yeniden başlatılmadı. Ürün kodunda düzeltme yapılmadı.

## Değerlendirme

En önemli öncelik sorunu, ana ürün/etiket iş akışı ve işletme sürekliliği henüz tamamlanmadan modül kapsamının genişlemiş olmasıdır. Bu bir ürün yönetimi yorumudur; muhasebe modüllerinin varlığı kendi başına yanlış değildir. Aşağıdaki davranışlar ise kaynakla veya ayrı senaryolarla doğrulandı. Koddan görülen risk, gerçek cihazda yaşanmış arıza olarak sunulmaz.

| Öncelik | Bulgu | Kanıt durumu |
| --- | --- | --- |
| Yüksek | Gram/ayar düzeltmesi stok hasını fiş oluşturmadan değiştirebilir | Bellek içi deney ve kaynak |
| Yüksek | Başka sayfaya geçmek kaydedilmemiş satış sepetini kaybettirir | React DOM + gerçek Fastify API deneyi |
| Yüksek | Etiket önizleme/baskı ölçü modeli farklı; barkod genişliği denetlenmiyor | CSS/kaynak ve gerçek barkod kodlayıcısı |
| Yüksek | Otomatik yedek varsayılan olarak aynı veri kökünde; gün başına tek kopya | Kaynak; dış ortam uygulaması doğrulanmadı |
| Orta | Fiş ekranı “Tümü” seçeneğinde bile son 300 kayıtla sınırlı | Bellek içi deney ve kaynak |
| Koşullu yüksek | LAN seçeneği doğrudan HTTP sunuyor | Kaynak; canlı LAN etkinliği sorgulanmadı |
| Orta | Ana ürün işlerinin önceliği ile geliştirme kapsamı uyuşmuyor | Devirdeki açık işler ve ürün ekranı |

## 1. Ürünün fiziksel ölçüsü sıradan kart alanı gibi değiştiriliyor

Kaynak: `uygulama/src/server/magaza.ts:451`, `src/shared/rapor.ts`; HTTP denetimi `src/server/app.ts:59`.

Bellek içi mağazada 22 ayar, 10 gram bir ürün oluşturuldu. Stok hası **9,160 g**, fiş sayısı **1** idi. `urunGuncelle` ile gram 20 yapıldı. Stok hası **18,320 g**, fiş sayısı hâlâ **1** oldu.

Gram ve ayar/milyem, güncel has varlığını etkileyen ölçülerdir. Şu an ürün adı ve satış fiyatı gibi aynı UPDATE içinde değiştiriliyor; ölçü değişikliğine özgü gerekçe, önceki/sonraki ölçü kaydı veya stok farkı fişi yok. HTTP API genel denetim kaydı oluşturur; “hiç kayıt yok” iddiası doğru olmaz. Ancak yeni sonucun kaydı, ölçü değişikliğinin stok defterindeki etkisini tek başına açıklamaz. İlk stok girişi anlık ürün ölçüsü sürümünü de saklamaz.

Bu deney gerçek kayıp olduğunu göstermiyor. **Has toplamının hareket defteriyle açıklanamadan değişebildiğini** gösteriyor. İlk kayıt hatasını düzeltmek gerekli olabilir; bunun sıradan metin düzeltmesiyle aynı işlem olması sakıncalıdır.

Öneri: ad/grup/satış yöntemi ile fiziksel gram/ayar düzeltmesini ayırmak. Ölçü düzeltmesinde eski/yeni değer, gerekçe, yapan ve zaman korunmalı; defterde hangi düzeltme yaklaşımının kullanılacağı açık bir işletme kuralına bağlanmalı. Satılmış/iade edilmiş ürünler ve dönem kapanışıyla ilişkisi ayrıca test edilmeli. Mevcut satış fiyatı ve iade tutarlarının yanlış olduğu bu araştırmada gösterilmedi.

## 2. Satış taslağı yalnız yenilemede değil, menü geçişinde de kayboluyor

Kaynak: `uygulama/src/web/App.tsx:124`, `src/web/sayfalar/Tezgah.tsx:51`.

Geçici React DOM testinde ürün barkodu okutuldu; sepetin bir satır olduğu doğrulandı. **Tezgâh → Kurlar → Tezgâh** geçişinden sonra sepet sıfır satırdı. Satış fişi oluşmadı; ürün stokta kaldı. Bu, kaydedilmiş satış kaybı değil, kaydedilmemiş çalışma kaybıdır.

Sepet/ödeme bilgileri Tezgâh bileşeninin yerel state'inde. Başka sayfaya geçiş bileşeni kaldırıyor. “İşlemi temizle” için korunan onay davranışı menü geçişinde uygulanmıyor. Devirdeki “yenileme sonrası taslak” işinden daha geniş bir senaryodur.

Öneri: aynı oturumda sayfalar arası taslağı korumak; yenileme için sürümlü ve kullanıcıya bağlı bir taslak politikası belirlemek. Devam ederken kur, fiyat ve stok tekrar doğrulanmalı; başarılı işlemden sonra taslak temizlenmeli. Eski taslağı otomatik kesinleştirmek çözüm değildir.

## 3. Etiketin ekranda görünmesi baskı doğruluğunu kanıtlamıyor

Kaynak: `uygulama/src/web/Etiket.tsx:11`, `src/web/stil.css:192`, `src/web/calisma.css:58`.

İki ayrı bulgu var:

- Genel `box-sizing: border-box` baskıda geçerli. Önizleme `.etiket` için `content-box` kullanıyor. 40 × 12 mm ayarında 1 mm dört taraflı padding nedeniyle önizlemenin dış kutusu CSS hesabıyla **42 × 14 mm**, baskı etiketinin dış kutusu **40 × 12 mm**. İçerik alanları dolayısıyla farklı. Bu kaynak hesabıdır; gerçek yazıcı ölçümü değildir.
- JsBarcode `margin: 0` ile oluşturuluyor; SVG `preserveAspectRatio="none"` ve `width:100%` ile mevcut alana sığdırılıyor. En fazla 32 karakter barkoda izin veriliyor, fakat kod uzunluğu/etiket alanı/yazıcı çözünürlüğü birlikte doğrulanmıyor. Gerçek kodlayıcıda `KY000001` **101 modül**, kabul edilen 32 karakterlik örnek **365 modül** üretti. Aynı genişlikte uzun kodun en dar çizgisi yaklaşık **3,6 kat** incelir.

Etiketin padding/gap alanları dış boşluk sağlayabilir; `margin:0` tek başına “okuyucu kesin okuyamaz” kanıtı değildir. Fiziksel boşluk ve çizgi kalınlığı garantisinin bulunmaması risktir. [GS1 barkod kaynakları](https://www.gs1.org/standards/barcodes) baskı/okuma ortamı ve kalite doğrulamasını ayrı ele alır. [GS1-128 kılavuzu](https://www.gs1.org/standards/gs1-logistic-label-guideline/1-3) çizgi modülü ve sessiz bölge gerekliliğini somutlaştırır; lojistik etikete ait sayısal ölçüler bu iç kullanım Code 128 kuyumcu etiketine doğrudan uygulanmamalıdır.

Öneri: önizleme ve baskının aynı kutu hesabını kullanması; gerçek yazıcıya göre ölçülü profil, barkod genişliği/boşluğu kontrolü, uzun kod için açık hata veya uygun yerleşim. Ürün başına kopya adedi ve baskı kuyruğu da ana akışın tamamlanma ölçütü olmalı. Fiziksel baskı ve yeniden okutma yapılmadı.

## 4. Yedek kopyası ile bağımsız felaket kurtarma aynı şey değil

Kaynak: `uygulama/src/server/yedek.ts:75`, `:130`.

Yedek ve kurtarma kopyası varsayılan olarak canlı DB'nin veri kökü altında oluşturuluyor. Ayrı fiziksel ortama aktarım otomatik akışta yok. İndirme imkânı var; kullanıcının ayrıca harici ortam yedeği tutmadığı iddia edilmiyor.

Zamanlayıcı saatte bir kontrol ediyor, fakat **Türkiye takvim günü başına yalnız bir otomatik yedek** üretiyor. Sabah alınan kopyadan sonra aynı günün satışları otomatik yedeğe eklenmiyor. Saatlik kontrol, saatlik kurtarma noktası değildir. Kabul edilebilir veri kaybı süresi işletmeyle kararlaştırılmalı.

`VACUUM INTO` ile tutarlı kopya, bütünlük/bakiye/ek içerik kontrolü ve ayrı kurtarma dizini olumlu. [SQLite belgesi](https://www.sqlite.org/lang_vacuum.html) bu yöntemi canlı veritabanından tutarlı yedek üretme yöntemi olarak tanımlar. Eksik olan, kopyayı aynı ortamın arızasından koruyan süreçtir. [CISA](https://www.cisa.gov/stopransomware/ransomware-guide) çevrimdışı/şifreli yedek ve düzenli kurtarma doğrulaması önerir.

Öneri: bağımsız ortama kopya, iş hacmine göre yedek sıklığı, gün sonu noktası ve başka bilgisayarda açılış/mutabakat provası. Yönetici erişiminin kaybedildiği durumda yetkili kurtarma prosedürü de ayrıca açık iştir.

## 5. “Tümü” fişlerin tamamını getirmiyor

Kaynak: `uygulama/src/web/sayfalar/Fisler.tsx:28`, `:61`; `src/server/magaza.ts:824`.

Ekran `limit=300` gönderiyor; API en fazla 1000 kayıt kabul ediyor ve offset/cursor yok. Bellek içi deneyde toplam **302** fiş varken ekranın kullandığı sorgu **300** sonuç döndürdü. “Tümü” düğmesi tarih filtresini kaldırıyor, sınırı kaldırmıyor.

Eski fişler veritabanından silinmiyor. Tarihi bilinen eski gün filtrelenerek bulunabilir; ancak bütün geçmişin tek aramayla gezilmesi mümkün değil, aynı günde 300'ü aşan kayıtta o günün ilk kayıtları da liste dışında kalır. Sayfa sayısı/toplam veya sınırlı liste uyarısı yok.

Öneri: sunucu sayfalaması, toplam sonuç sayısı, tarih aralığı ve fiş numarası araması. “Tümü” ifadesi gerçek erişim davranışıyla uyumlu olmalı. Devirde bilinen sayfalama eksikliği bu deneyle somutlaştırıldı.

## 6. Ağ erişimi genişletilirken taşıma güvenliği eksik

Kaynak: `uygulama/src/server/index.ts:22`, `src/server/app.ts:20`, `:63`.

Varsayılan yalnız 127.0.0.1; bu olumlu. Ancak `KUYUMCU_AG=1` uygulamayı doğrudan HTTP ile tüm arayüzlere açıyor. Kodda TLS sunucusu yok. Bu biçimde LAN'dan kullanılırsa giriş bilgileri ve oturum çerezi taşıma sırasında şifrelenmez. Parolanın DB'de scrypt ile saklanması ağdaki iletimi şifrelemez. [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) giriş ve kimlik doğrulanmış sayfalar için TLS ister.

Bu **koşullu** bulgudur: canlı LAN ayarı sorgulanmadı; saldırı veya sızıntı kanıtı yok. Öneri: ağ kullanımından önce HTTPS ve ağ sınırlarının tasarlanması. Kullanıcı talebi olmadan LAN açmak, paketleme başlatmak veya sunucuyu değiştirmek bu raporun kapsamı değildir.

## 7. Geliştirme önceliği günlük ana işi izlemeli

Devirde ürün filtre/sıralama/sayfalama, CSV/Excel aktarımı, etiket kopya adedi, taslak devamı ve gerçek cihaz doğrulaması hâlâ açık. Buna karşılık geniş muhasebe kapsamı mevcut. Günlük işletme açısından asıl soru, ürünün kaydedilip bulunması, etiketinin doğru basılması ve satış sırasında çalışmanın kaybolmamasıdır.

Önerilen sıra: ölçü düzeltmesinin izlenebilirliği → satış taslağı → etiket ölçüsü/yazıcı profili → bağımsız yedek/kurtarma → fiş erişimi → ürün filtreleri/aktarım. LAN kullanılacaksa taşıma güvenliği ağ açılmadan önce çözülmeli. Yeni muhasebe modülü eklemeye öncelik vermek bu aşamada benim değerlendirmeme göre verimsizdir.

## Daha düşük öncelikli gözlemler ve korunacak kararlar

- Tezgâh ilk menü öğesi, varsayılan rota hâlâ ürün listesi. Bu kesin hata değildir; ürün yönetimi odaklı kullanıcı için anlamlı olabilir. Kullanıcı/rol bazlı başlangıç sayfası değerlendirilebilir.
- Ürün listesi tüm ürünleri ve stok hareketlerinin toplamını okuyup istemcide filtreliyor. Yedek listeleme ise her kopyayı senkron olarak doğruluyor. Büyük veri/ek hacminde gecikme riski var; gerçek gecikme ölçülmedi. Tek mağaza için SQLite'ı değiştirmek yerine önce hedef cihazda ölçüm gerekir.
- Sayfaların toplu import edilmesi ve kayıtlı 500 kB paket uyarısı performans işidir; tek başına “uygulama yavaş” kanıtı değildir.
- Decimal.js, sunucuda son fiyat/kur kontrolü, transaction, ters fiş ve tekrar koruması doğru yönde kararlar. Bunları sadeleştirme adına kaldırmak uygun olmaz.
- Tek ürün tablosu ve ayrı ödeme dialog'u kullanıcı kararlarıyla uyumlu; gerçek fotoğraf eksikliği bir hata değildir. E-fatura/bulut/şube bu yerel alfanın zorunlu eksikleri gibi sunulmaz. AltınBarkod eşdeğerlik yüzdesi verilmez.

## Bu araştırmanın doğrulama kaydı

- `node --import tsx --input-type=module` ile yalnız `Magaza(':memory:')`: gram/has/fiş, 302/300 fiş ve JsBarcode modül sayısı deneyleri başarıyla çalıştı.
- Geçici `tests/inceleme-gecici.test.ts` ile kaydedilmemiş sepetin menü geçişinde kaybı yeniden üretildi. Test mevcut yanlış davranışı doğruluyordu; davranış düzeltildiği anlamına gelmez. Geçici dosya araştırma sonunda kaldırıldı.
- `npm test -- tests/inceleme-gecici.test.ts tests/urun-akisi.test.ts tests/tezgah-akisi.test.ts`: **3 dosyada 9 test başarılı**; bunun 1'i geçici inceleme senaryosu, 8'i mevcut testtir. İşçi/süre ayarları değiştirilmedi.
- Bütün test paketi ve build yeniden çalıştırılmadı; kalıcı ürün kodu değişmedi. Devirdeki 31 dosya/270 test kaydı bu hedefli araştırmanın yeni genel doğrulaması olarak sunulmaz.
- Gerçek tarayıcı otomasyonu yapılmadı; önceki yönetici politikası aşılmadı. DOM deneyi piksel/klavye/yazıcı/saha doğrulaması değildir.

Bu belge bir düzeltme teslimi değil, kanıtlı araştırma ve öncelik önerisidir.
