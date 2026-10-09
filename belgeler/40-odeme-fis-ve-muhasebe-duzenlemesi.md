# Ödeme, fiş, muhasebe ve yeni kur kaynağı

9 Ekim 2026. Kök AGENTS.md, 28 numaralı devir ve 39 numaralı iş günü kaydı esas alındı. Etkin ürün `uygulama/` içinde değiştirildi; eski prototip, mağaza verisi, kullanıcı/parola, yedekler ve çalışan sunucular değiştirilmedi. Testler bellek içi SQLite ve geçici React DOM üzerinde çalıştı.

## Kullanıcının bildirdiği ödeme sorunu

Görev başındaki mevcut Tezgâh testi 11/11 geçti: nakit/para üstü, terminal seçilmiş POS, karma havale/nakit ve satış tekrar koruması kod/API/DOM düzeyinde çalışıyordu. Kullanıcının canlı ekranda nakit/kart onaylayamamasının kesin nedeni bu kanıtla belirlenemez; canlı veri veya tarayıcı görüntüsü üzerinden yeniden üretilmedi.

Somut kullanım eksikliği: `reportValidity()` başarısız olunca işlem açıklama vermeden dönüyordu. Artık zorunlu/geçersiz alanın adı ödeme özetinde görünür; kapalı ayrıntı açılır ve alan odaklanır. Hesap/terminal yüklenmesi, yükleme hatası ve uygun etkin hesap/terminal bulunmaması ayrı gösterilir. Uygun olmayan eski para hesabı geçerli seçili değer gibi sunulmaz. Etkin POS terminali şartı kaldırılmadı; fiziksel kart çekimini uygulama yapmaz.

## Tezgâh ödeme düzeni

- Nakit, kart ve havale aynı satışta birden fazla satırla alınabilir. Yöntem düğmesi kalan tutarı doldurur; ilk tutar azaltılıp ikinci yöntem eklenebilir. Ek satır varsayılanı havaledir. Önceki API karma ödeme desteği görünür hale getirildi.
- Her satışa 500 karakterlik işlem notu eklenebilir; taslakta ve fiş açıklamasında saklanır.
- Tam tahsilatta cari zorunlu değildir. İsteğe bağlı kişi adı/telefon yalnız fişin tarihsel kopyasına yazılır, cari kart oluşturmaz.
- **Kalanı sonra tahsil et** müşteri bölümünü açar. Kayıtlı cari seçilebilir veya isimle hızlı müşteri hesabı açılabilir. Hızlı cari ve satış tek transaction'dır; başarısız fiyat/kur/stok onayı boş cari bırakmaz. Aynı isimdeki başka kayıtla sessiz birleştirme yapılmaz. Tam tahsilatta hızlı cari oluşturulmaz.
- Kalan borç kimliği olmayan ortak bir hesaba atılmaz. Borcun sahibi gerekir; hızlı kayıt ayrı cari sayfasına gidip form doldurma yükünü kaldırır. Sonraki ödeme Cariler → Tahsilat / ödeme içinden ilgili satışa dağıtılır.
- TRY/HAS kalan ve özgün kur/tutar onayları korunur. 39 numaralı kayıttaki HAS borcunu gerçek TL tahsilatla dönüştürerek kapatma hâlâ ayrı eksik akıştır; bu görevde para alınmışken fiziksel altın stok girişi yapılmadı.
- Modal içeriği kaydırılabilir; scrollbar çizgisi gizlendi, başlık ve alt işlem alanı erişilebilir kalır. Gerçek mobil klavye/piksel kontrolü açık.
- Kişi/not/hızlı kayıt alanları kullanıcı ve sekme kapsamındaki mevcut 8 saatlik taslağa eklendi. Önceki taslaklar yeni alanları boş kabul ederek okunur. Sonucu belirsiz satışın aynı gövde/anahtarla kontrolü, çift tıklama, açık çıkış ve rol korumaları sürer.

## Kısmi barkod arama

`GET /api/barkod/ara?q=...` satışa uygun stokta tekil/ziynet ürünlerini döndürür. Tam eşleşme, başlangıç eşleşmesi ve içeren kod sırasıyla gösterilir. Hurda/HAS partisi, tükenmiş ve arşivlenmiş ürün dışlanır. En çok 20 sonuç ve `dahaVar` bilgisi vardır; yüzde/alt çizgi SQL jokeri olarak yorumlanmaz. Stok miktarı SQLite kayan noktalı `SUM` yerine Decimal ile toplanır.

200 ms beklemeyle arama yapılır; eski yanıt yeni sorgunun sonucunu değiştiremez. Listeden seçim veya klavyede oklarla seçip Enter güncel tam barkod fiyatını yeniden okur; listedeki ürün otomatik satılmaz. Önceki barkod yanıtı beklerken yazılan yeni giriş korunur. Gerçek okuyucu doğrulaması yapılmadı.

## Fiş ve çıktı

Satış zaten kalıcı fiş yaratıyordu; başarılı satışta fişi görüntüle/yazdır erişimi eklendi. Fişler sayfasında satış anındaki alınan ödeme, para üstü, kalan borç/müşteri alacağı ve ödeme kanalları gösterilir. Müşteri ve dükkân adı fişte tarihsel kopya olarak saklanır; kart/mağaza adı sonradan değişince özgün fiş değişmez.

Fiş önizlemesi ürün/barkod/adet/fiyat, ödeme satırları, kişi, tarih ve not içerir. Yazdır/PDF kaydet yalnız fiş DOM'unu ayrı iframe'e taşır; kullanıcı metni HTML olarak yorumlanmaz. Baskı hatası kayıtlı satışı geri almaz. Varsayılan çıktı A5 mağaza işlem kaydıdır; fatura/mali yazar kasa fişi entegrasyonu veya fiziksel yazıcı onayı değildir. Geçmiş satışın kalan alanı **satış anı** olarak adlandırılır; sonraki tahsilatı güncel borçmuş gibi yeniden hesaplamaz. Güncel borç Cariler'dedir. Kasiyere bütün fiş geçmişi yetkisi açılmadı; kendi son satışının dönen fişini görüntüleyebilir.

## Muhasebe ve tahsilat

Muhasebe girişinde gerçek cari TL alacak/borç ve bugünün kasa/banka/net satış özetleri; Cariler, Kasa, Fişler'e öncelikli bağlantılar vardır. Diğer birimler TL'ye sessiz çevrilmez. Cariler kişi listesi, özet, Tahsilat / ödeme, Hesap ekstresi, Açık borçlar ve vadeler, Açılış bakiyesi çalışma düzenine geçti.

Normal tahsilat/ödeme formu artık aynı yönde ve birimde açık borç seçimini destekler. Her fişe kısmi miktar yazılabilir; işlem miktarı, borçlara dağıtılan ve eşleşmemiş ödeme/avans önizlemede ayrıdır. Tahsis işlem tutarını/açık borcu aşamaz. Tahsilat ve seçilen borç tahsisleri mevcut `/fis/cari` API'siyle tek transaction'da kaydedilir. Kullanıcı seçmeden sessiz FIFO/mahsup yapılmaz. Böylece 39 numaralı kayıttaki ikinci, kullanım kaynaklı ihtiyaç normal formdan karşılanır; sonradan manuel mahsup hâlâ vardır.

Yeni `GET /api/cariler/:id/odeme-ozeti` aktif özgün fişlerden satışta alınan karşılığın özgün TL değerini, sonradan alınan/verilen parayı ve fiziksel altın teslimlerini ayrı çıkarır. İptal/ters fiş çift sayılmaz; mahsup/iade gerçek tahsilat sayılmaz. Ürün değişimindeki iade karşılığı gerçek yeni ödeme olarak sayılmaz, ayrıca gösterilir. Net bakiye ve borca eşleştirme mevcut mutabakattan gelir. Satış peşini, sonraki farklı birimli tahsilatları ve hurdayı güncel kurla tek para toplamına dönüştürmekten kaçınıldı. Bu özet tam muhasebe/bilanço veya bütün geçmiş işlemlerin nakit akış raporu değildir.

Kasa/gün sonu ve dönem kapanışı ortak yüzey, araç çubuğu, özet, tablo ve alt işlem alanına taşındı. Ana kasa sayımı bugünün ana kasasıyla karşılaştırılır; geçmiş tarih raporu açıkken bugüne yazılacak fark gizlenir. Negatif veya fazla ondalıklı sayım sessiz yuvarlanmaz. Sayım farkında `beklenenBakiye` sunucuda transaction içinde doğrulanır: arada hareket olduysa eski fark reddedilir, rapor yenilenir ve girişler korunur. Gün sonu/tarihli defter yükleme hatası eski tarihi yeni tarih gibi göstermez; kapanış verisi bilinmiyorsa açık/kapalı diye kesinleştirilmez. Kapanış snapshot, rol ve gerekçeli yeniden açma korunur.

## Sarrafiye kur geçişi: tamamlanmayan parça

[Kaynak erişimi araştırması](sarrafiye-kaynak-erisim-arastirmasi.md) ana sayfa/arşiv, açık canlı Socket.IO olayını ve alternatif kamuya açık yolların sonuçlarını kaydeder. Canlı temel ALTIN/USDTRY/EURTRY akışı bulundu ve normal WebSocket ile okundu. Bingöl'e özgü `verial`, `fal`, `fsat` ve ürün katsayıları sağlayan `https://ayarlar.bingolder.com/bingol` normal isteği **403** ile reddetti. Başka yayımlanmış açık Bingöl katsayı yolu bulunamadı.

Bu nedenle **Bingöl Sarrafiye canlı fiyatlarına tam geçiş yapılmadı**. Temel Harem fiyatı veya eski Dernek CSV'si yeni Bingöl fiyatı gibi adlandırılmadı. Kullanıcı erişim bilgisinin olmadığını ve bizim bulmamızı istedi; yapılan ek araştırma temel beslemeyi buldu, yerel katsayı engelini kaldırmadı. Origin/IP erişim kontrolü dolanılmadı.

Ayarlar'da değişiklik yapmayan yeni kaynak erişim testi, Kurlar'da kaynak/başarı/deneme zamanı ve Kur şeridinde bağımsız altın/döviz kaynak bilgisi düzenlendi. Eski Google kaynağı eski tablo olarak açıkça adlandırılır. Deneme 403 veya HTTP 200 döndüğünde bile doğrulanmamış canlı aktarımı hazır saymaz; ayar/fiyat/tarih/geçmişi değiştirmez. Sarrafiye yalnız bağlantı denemesinin aday türüdür; kayıtlı ayar veya zamanlayıcı kaynağı yapılamaz. Tam geçiş için izinli Bingöl katsayı verisi veya aynı fiyatları veren belgeli açık veri yolu ve gerçek payload üzerinden eşleşme/zaman/yuvarlama/kopma testleri gerekir.

## Doğrulama ve teslim

Node **v24.18.1** ile nihai `npm run build` başarılı; `npm test` **52 dosya / 370 test** başarılı (48,41 saniye). Vitest en çok 2 işçi ve mevcut süre sınırları korundu. Önceki 39 numaralı görev dahil 44 dosya/323 test kapsamına bu görevde 8 dosya ve mevcut Tezgâh senaryolarının genişletilmesiyle 47 test eklendi. API envanteri 93 endpoint ve güncel UTF-8/LF kaynak SHA-256 ile yenilendi. `git diff --check` başarılı.

Yeni hedefli dosyalar `barkod-arama.test.ts`, `kasa-sayim-onayi.test.ts`, `satis-musteri-fis.test.ts`, `fis-ciktisi.test.ts`, `cari-odeme-ozeti.test.ts`, `muhasebe-arayuz.test.ts`, `sarrafiye.test.ts`, `sarrafiye-arayuz.test.ts`; mevcut `tezgah-akisi.test.ts` ve `arayuz.test.ts` güncellendi. Fiyat/kur ret rollback, müşteri ve satışın birlikte tekrar güvenliği, farklı birimler, iptal/ters/değişim, stale tahsis, arama sırası/giriş koruma, yükleme hataları, sayım bakiye yarışı ve çıktı metin güvenliği doğrulandı.

Hedefli ve tam paket gerçek Fastify `app.inject`, bellek içi SQLite, geçici React DOM ve derlenmiş dosya sunumu kullandı. Gerçek tarayıcı otomasyonu önceki yönetici politikası nedeniyle kullanılmadı; başka araçla dolanılmadı. Mobil klavye, piksel, fiziksel barkod okuyucu/yazıcı, canlı Bingöl fiyat eşleşmesi ve saha mutabakatı açık kalır. 5173/8787 dinleyen mevcut süreçler gözlendi; çalışan sunucular yeniden başlatılmadı ve bu sürümün o süreçlerde etkinliği ayrıca doğrulanmadı. Bu kayıt derlenen/test edilen kaynak sürümünü kanıtlar.
