# JS bölümleme ve ekran yükleme dayanıklılığı

8 Ekim 2026. Kullanıcının temiz mühendislik ve devam isteğiyle, 28 numaralı devirdeki JS bölümleme işi uygulandı. Etkin ürün ve kayıtlı durum esas alındı; genel depo denetimi tekrarlanmadı. Canlı veritabanı, kullanıcı/parola ve yedeklerde değişiklik yapılmadı. Çalışan sunucu elle yeniden başlatılmadı; yeni sürümün mevcut süreçte etkin olduğu doğrulanmadı.

## Değişiklik

`App.tsx` sayfa kodlarını statik import etmek yerine ekran açılırken yükler. 17 rota 11 sayfa modülüne bağlıdır: ürün ekle/listesi/etiket aynı modülü; muhasebenin görünüm/hesap/POS/gider/kapanış sayfaları kendi ortak modülünü paylaşır. Menü bilgisi `muhasebeMenu.ts` içine ayrıldı; menüyü göstermek için muhasebe ekranlarının kodu indirilmez. Varsayılan rota, tasarım ve rol seçimi korunur.

`SayfaYukleyici.tsx` yükleme sırasında erişilebilir durum metni gösterir. Başarılı React.lazy bileşeni aynı modülün sonraki girişlerinde paylaşılır. Başarısız yükleme tekrar denenirken reddedilmiş lazy kaydı değiştirilir; yeni deneme gerçekten yükleyiciyi çağırır. Ekrana ait hata sınırı menü, bağlantı bandı ve kullanıcıya bağlı satış/etiket taslağı sağlayıcılarının içindekileri kapsamaz; bu alanlar çalışmaya devam eder. Kullanıcının açık isteği dışında otomatik sayfa yenilemesi yapılmaz.

Tekrar deneme her hatanın düzeleceği garantisi değildir. Tarayıcı eski sürümün artık bulunmayan modül URL'sini veya başarısız import sonucunu tutabilir; bu durumda kullanıcıya sayfayı yeniden yükleme seçeneği sunulur. Bir sayfanın yerel, kaydedilmemiş formu tekrar açıldığında sıfırlanabilir. Mevcut kalıcı satış taslağı ve etiket kuyruğu koruması ayrı sağlayıcılardadır; tüm formlar için yeni bir kalıcılık garantisi eklenmedi.

Üretim sunucusunun eksik `/assets/...` isteğine `index.html` döndürdüğü görüldü. Artık bu istekler 404 verir; JS yerine HTML alınması örtülmez ve ekran yükleme hatası istemcide yönetilebilir. Geçerli hash rotaları ve API 404 davranışı korunur. API endpoint sayısı 91; kaynak değiştiği için envanter hash/satırları güncellendi.

## Ölçüm

Önceki 34 numaralı derlemede bütün ekranlar tek JS dosyasındaydı: **551,53 kB**, Vite gzip gösterimi 155,81 kB. Yeni üretim manifestinin statik import bağımlılıkları, dosyalar yalnız bir kez sayılarak ölçüldü:

| Kapsam | Sıkıştırılmamış JS | Node gzip, seviye 6 |
| --- | ---: | ---: |
| Giriş / ortak yerleşim | 293.406 bayt | 96.473 bayt |
| Giriş + varsayılan ürün ekranı | 392.185 bayt | 118.917 bayt |
| Giriş + Tezgâh | 317.347 bayt | 104.694 bayt |
| Bütün ekranlar toplamı | 558.265 bayt | 167.938 bayt |

Varsayılan ürün ekranının sıkıştırılmamış JS gereksinimi önceki bütün ekran paketine göre yaklaşık **%28,9** azaldı. Giriş dosyası tek başına yaklaşık %46,8 azaldı. Toplam kod küçülmedi; bölümleme/yükleme yönetimi ve ayrı parçaların ek yükü nedeniyle toplam yaklaşık %1,2 arttı. Kazanç, henüz açılmayan ekranların ilk açılışta indirilmemesidir.

Bu rakamlar CSS, font, görsel, API yanıtı, ağ gecikmesi, parse/çalıştırma ve gerçek cihaz süresini içermez. Node gzip raporu ile Vite'ın gzip gösterimi aynı ölçüm yöntemi sayılmaz. Sunucunun gerçek gzip sunumu bu görevde doğrulanmadı. Açılış süresinin %28,9 hızlandığı iddia edilmez. En büyük JS parçası yaklaşık 293,41 kB; derlemedeki 500 kB uyarısı artık oluşmuyor. Uyarı eşiği yükseltilmedi, yapay vendor parçalama veya yeni paket eklenmedi.

Tekrar ölçüm: önce `npm run build`, sonra `npm run build:rapor`. `scripts/paket-raporu.mjs` manifestten statik import kapanışını toplar, her ekranın soğuk açılış JS toplamını JSON olarak verir. Ürünler/Tezgâh dinamik kayıtları yoksa veya bir dinamik ekran giriş paketine statik olarak karışmışsa hata verir. Güncel olmayan `dist` üzerinde rapor çalıştırmak yeni kaynak ölçümü değildir.

## Doğrulama

Node v24.18.1, işçi 2; son `npm test`: **43 dosya / 318 test başarılı**, `npm run build` başarılı. Test süre sınırları değiştirilmedi.

- `sayfa-yukleme.test.ts`: kontrollü bekleyen modül/durum metni/doğru props; başarısız yükleme ardından gerçek ikinci deneme ve dış durum korunması; başarılı modülün paylaşılması ve yerel formun yeniden açılışı. Üç yeni test.
- `arayuz-sunum.test.ts`: geçici web dizini ve bellek içi DB; JS MIME, eksik JS/CSS 404, API 404, giriş ve rota HTML sunumu. Bir yeni test. Geçici dizin temizlendi.
- Mevcut Tezgâh, ürün/etiket, import, rol/kimlik, belirsiz satış ve finansal testler tüm pakette geçti. UI testleri ekran hazır olmasını bekler; ekranın her zaman senkron açılacağı varsayımı kaldırıldı. Bekleme süreleri keyfî büyütülmedi.
- Gerçek `dist` için bellek içi Fastify sunum kontrolü: manifestteki **15 JS dosyası** 200 ve JavaScript MIME ile döndü; bulunmayan parça 404 verdi. Test yeni port veya canlı veri gerektirmedi. JS dosyalarının tarayıcıda yürütüldüğü anlamına gelmez.

Gerçek tarayıcı piksel/mobil klavye, ilk giriş süresi, zayıf ağ/disk, güncelleme sırasında eski açık sekme ve saha cihazı performansı açık. Önceki tarayıcı otomasyonu engeli dolanılmadı. Böylece bölümleme ve test kanıtı tamamlandı; gerçek cihaz performansı ayrı açık iş olarak kalır.
