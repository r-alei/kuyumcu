# Telefonla barkod okutma araştırması

**Sonraki uygulama/karar:** [53 numaralı kayıt](53-telefon-okuyucu-altyapisi-ve-mobil-yontem-karari.md) okuyucu altyapısının test kanıtını ve kullanıcının **cihazlara kök sertifika kurmayı reddeden** son kararını içerir. Aşağıdaki yerel Safari önerisi sertifika dağıtımıyla kullanılacak onaylı son yöntem değildir; mobil/alan adı seçenekleri henüz seçilmedi.

Tarih: **12 Ekim 2026**. Kapsam: kullanıcının “telefondan yönetebilir miyim, telefonumu barkod okuyucu olarak nasıl ayarlarım, context topla” isteği. Bu kayıt araştırmadır; telefon modeli/işletim sistemi henüz bilinmiyor, kurulum veya ürün geliştirmesi yapılmadı.

**Son kullanıcı düzeltmesi:** Telefon **iPhone**. Kullanıcı önceki seçenekleri eski/güven konusunda yetersiz buldu; yerel ve “verisiz” seçenek istedi. Burada verisiz, dış servise barkod/telemetri göndermeyen kullanım olarak yorumlandı; taramanın kendisi elbette cihazlar arasında barkod verisi taşır. İlk araştırmanın Android/iOS belirsizliği artık geçerli değil. Kurulum/geliştirme yetkisi bu araştırma isteğinden çıkarılmadı.

## iPhone için yerel ve veri toplamayan seçenek incelemesi

12 Ekim takip araştırması:

- [Barcode to PC v5 gizlilik politikası](https://static.barcodetopc.com/privacy-policy-in-app-v5.html), 5 Eylül 2026 tarihli. Barkodlar LAN içinde; analitik/hata raporu onaya bağlı. Ancak etkin lisans/hesap durumunda cihaz ve kullanım verisi, periyodik lisans denetimi var. LAN bağlantısı şifrelenmiyor. “Hiç dış veri yok” şartına tam uyan öneri sayılmaz.
- [DLO Scan Türkiye App Store](https://apps.apple.com/tr/app/dlo-scan/id6802030569), iOS 16+, Code 128, otomatik Enter ve yerel şifreli aktarım bildiriyor; mağaza gizlilik etiketi veri toplanmadığını söylüyor. Yeterli değerlendirme yok. Verilen Windows indirme adresi araştırma aracında doğrulanamadı; geliştirici site bağlantısı 404 verdi. Gizlilik bağlantısı **DLO Keyboard** politikasına açılıyor: [açılan belge](https://dlo-it.web.app/privacy). Barkod uygulamasına ait doğru politika/indirilebilir alıcı doğrulanmadan güvenilir kurulum önerisi yapılamaz. “Beyan” gerçek ağ ölçümü değildir.
- [QRectly](https://qrectly.com/) iOS 26+, Code 128, cihazda çevrimdışı çözümleme, hesap/telemetri olmaması ve yerel geçmiş bildiriyor. Araştırılan özelliklerde Windows barkod alanına canlı aktarım gösterilmiyor; telefon içinde okuma ile bilgisayara okuyucu olma ayrı tutulmalı.

**Önerilen seçenek:** Mevcut uygulamaya özel, yalnız mağaza LAN'ında sunulan Safari barkod okuyucu sayfası; ana ekrana eklenebilir. Kütüphane/font dahil tüm varlıklar yerel, kamera çözümlemesi iPhone'da, yalnız kod ve gerekli eşleştirme bilgisi bilgisayara; üçüncü taraf hesap/CDN/analitik olmadan. Bilgisayarda kısa ömürlü eşleştirme kodu ve hedef Tezgâh/sayım, telefonda tarama ve kabul geri bildirimi. Kamera görüntüsü ve ayrı tarama geçmişi kalıcı kaydedilmez; mağazanın mevcut işlem kayıtları korunur. Güvenilen HTTPS kurulumu şart. Bu **geliştirme önerisi**, hazır özellik veya tamamlanmış güvenlik doğrulaması değildir. Başarı ölçütleri: harici internet kapalıyken tarama/aktarım, Code 128 etiketiyle gerçek cihaz testi, yanlış oturum/tekrar okuma/bağlantı kopması denetimi, harici istek ve kayıt davranışının incelenmesi. Kod uygulanmadı.

## Mevcut projede kanıtlanan durum

- `src/web/sayfalar/Tezgah.tsx`: barkod alanı form gönderiminde `/api/barkod/:kod` çağrısıyla ürünü sepete ekler. Klavye gibi barkod yazıp Enter gönderen okuyucu bu akışa uygundur; üçüncü taraf telefon uygulamasıyla uçtan uca uyumluluk henüz denenmedi.
- `src/web/sayfalar/Sayim.tsx`: barkod formu `/api/sayimlar/:id/okut` yoluna gönderilir. Tezgâh ve sayım farklı işlemlerdir; yanlış alana gönderimden kaçınmak gerekir.
- `src/web/Etiket.tsx`: etiketler **Code 128** üretilir; yalnız QR okuyan uygulama yeterli değildir.
- `src/web/SatisTaslagi.tsx`: satış sepeti React durumu ve kullanıcıya bağlı `sessionStorage` içinde, tarayıcı sekmesinde tutulur. Telefonda ayrı Tezgâh açmak bilgisayardaki açık sepete ürün göndermez. Ortak mağaza verisi ile ortak canlı sepet aynı şey değildir.
- Kaynak/dependency aramasında kamera tarama kodu (`getUserMedia`, `BarcodeDetector`, ZXing, Quagga, html5-qrcode), telefon eşleştirme veya barkod aktarım oturumu bulunmadı. Mevcut WebSocket kur kaynağı içindir.
- `src/server/agGuvenligi.ts` ve `index.ts`: varsayılan `127.0.0.1:8787`; ağ erişimi için `KUYUMCU_AG=1` ile sertifika ve anahtar zorunlu. İnceleme anındaki dinleyiciler **127.0.0.1:8787 ve ::1:5173** idi; telefon bu loopback adreslerine bağlanamaz.
- `vite.config.ts` geliştirme proxy'si HTTP 8787 hedefler; yalnız ağ değişkenini açmak güvenilir telefon/HTTPS kurulumu sayılmaz. Telefon erişimi için derlenmiş uygulamanın HTTPS sunumu, telefonda güvenilen ve erişim adresiyle eşleşen sertifika, LAN erişimi ve kullanıcı girişi birlikte hazırlanmalıdır.

## Bugün denenebilecek yol: telefon → bilgisayarın barkod alanı

Android için [Barcode2Win resmî rehberi](https://www.paludour.net/Barcode2Win.html), Windows'a klavye girdisi iletme ve Code 128 desteği bildiriyor. Telefon ve bilgisayar aynı yerel ağda olmalı. Windows ve Android parçalarının aynı sürüm ailesi seçilmeli; resmî sayfada eski ve Pro seçenekleri ayrı.

1. Windows ve Android uygulamalarını resmî bağlantılardan kur.
2. Windows'ta görünen eşleştirme barkodunu telefonla okut.
3. Windows tarafında **Forward barcode to another application** ve **Send 'Enter' after barcode** seçeneklerini aç; telefonda Code 128 okumayı etkinleştir.
4. Önce Not Defteri'nde barkodun etiketle birebir eşleştiğini ve her okumada yeni satıra geçtiğini kontrol et.
5. Kuyumcu uygulamasında Tezgâh → barkod alanına tıkla; tek ürün okut, eklenen ürünü ve fiyatı kontrol et. Deneme sırasında satış onaylama. Sayım için açık sayımın barkod alanını seç.

Bu yöntemde kuyumcu sunucusunu telefona açmak gerekmez; bağlantıyı yardımcı uygulama sağlar. Bilgisayardaki hedef alanın odakta kalması gerekir. Sürekli taramada aynı barkodun tekrar gönderilmesi, özellikle adetli üründe miktarı artırabilir. Küçük kuyumcu etiketlerinde gerçek baskı, kamera odaklama ve ışık ayrıca denenmeli.

iPhone için [TEC-IT Scan-IT to Office](https://www.tec-it.com/en/software/selection/office-barcode-scanner/EntryPage3.aspx), iOS/Android ve Windows **Smart Keyboard Wedge** desteği bildiriyor. QR ile eşleştirme, bulut üzerinden aktarım ve abonelik modeli var. Demo aralıklı örnek veri gönderir; canlı işlemde kullanılmadan önce değerlendirilmelidir. Bu projede denenmedi; ayrıntılı iPhone kurulumu/sonlandırıcı ayarı cihaz belli olduktan sonra doğrulanmalı.

## Uygulamanın içinde telefon kamerası istenirse

İki kapsam ayrı seçilmeli: telefonda uygulamayı kullanarak yerel telefon sepetine okutmak veya telefonu yalnız bilgisayardaki açık Tezgâh/sayım oturumuna barkod gönderen okuyucu yapmak. İkincisi için özel eşleştirme ve oturum aktarımı geliştirmek gerekir.

Tarayıcı kamerası güvenli bağlam ve kamera izni ister: [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia). LAN'daki bilgisayarın HTTP IP adresi localhost istisnasından yararlanmaz. Önerilen geliştirme kapsamı: güvenilen HTTPS, Code 128 kamera çözümleme, kısa ömürlü eşleştirme, hedef Tezgâh/sayım seçimi, tekrar okuma ve bağlantı kopması kontrolü, sunucu rol denetimi ve mevcut ürün/fiyat doğrulamasının korunması. Bu bir taslak öneridir; uygulandı veya test edildi denmez.

## Doğrulama ve devam bilgisi

Kaynak kodu, paket listesi, dinleyici adresleri ve resmî üretici/MDN sayfaları incelendi. Yazılım indirilmedi/kurulmadı; sunucu, ağ, sertifika, güvenlik duvarı ve canlı mağaza verisi değiştirilmedi. Tarayıcı otomasyonu yapılmadı. Yalnız belge değiştiği için build/test paketi yeniden çalıştırılmadı. Telefon iPhone olarak netleşti; model/iOS sürümü ve bilgisayara okuyucu olma ile telefonda tüm işlemleri yönetme ayrımı henüz kesinleşmedi.
