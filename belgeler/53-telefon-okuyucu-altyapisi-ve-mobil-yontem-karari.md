# Telefon okuyucu altyapısı ve mobil yöntem kararı

Tarih: **12 Ekim 2026**. Kullanıcı telefonunu bilgisayardaki barkod işlerinde kullanmak istedi; yerel okuyucu geliştirmesini kabul etti. Sonrasında **her cihazda kök sertifika yüklemeyi reddetti**, alan adı olmadığını söyledi ve mobil uygulama/diğer seçenekleri sordu. Bu son karar önceliklidir. Aşağıdaki kod kanıtı, kullanıcının iPhone'unda tamamlanmış saha teslimi değildir.

## Uygulanan ve doğrulanan altyapı

- Tezgâh ve açık stok sayımında **Telefonu okuyucu olarak bağla**: bilgisayara/sekmedeki hedefe bağlı iki dakikalık eşleştirme, iki tarafta dört haneli doğrulama ve bilgisayardan açık onay.
- Sınırlı telefon anahtarı yalnız okuyucu uçlarına erişir. Telefon anahtarı ürün listesi, maliyet, mağaza durumu veya finansal fiş yetkisi vermez. Bilgisayardaki oturum/rol ve sayımın açık olması sunucuda tekrar denetlenir.
- Telefon ekranı `#/telefon`: kamerada yalnız Code 128 çözümleme; okutulan kodu gönderme ve bilgisayardan sonuç alma; elle giriş. Kamera/QR paketleri derlemenin yerel parçalarıdır, CDN veya analitik yoktur.
- Tezgâhta mevcut ürün/stok/fiyat kontrolü ve sayımda mevcut API akışı kullanılır. Mobil okuma satış onaylamaz. Ödeme/fiş/taslak kontrolü sırasında alım duraklar; ekran kapanınca bağlantı sonlanır. Sunucunun hazır bilgisi 750 ms yoklamayla güncellenir; aradaki okutma işlenmeden önce bilgisayarın güncel uygunluğu yeniden kontrol edilir.
- Tek bekleyen okutma, aynı kimlikle tekrar kontrolü ve kaybolan sonuç yanıtında bilgisayarda ikinci kez işlememe. Bağlantı kopmasında otomatik çevrimdışı barkod kuyruğu yoktur. Belirsiz sonuçta listeyi kontrol etme mesajı vardır.
- Kamera görüntüsü/açık telefon anahtarı/barkod geçmişi kalıcı depoya yazılmaz. Tekrar kontrolü için en fazla 500 sonuç RAM'de tutulur. Bağlantı iki saatle sınırlı, bilgisayar nabzı 30 saniye kesilince iptal; süre/rol temizliği ayrıca 15 saniyede bir yapılır. Sayımın mevcut denetim/işlem kayıtları korunur.
- Bilgisayarın `127.0.0.1:8787` HTTP adresini koruyan, aynı Fastify uygulaması/DB/iş kuralları üzerinden yerel IP'de ikinci HTTPS dinleyici eklendi. İkinci mağaza, veritabanı veya kur/yedek zamanlayıcısı açılmaz. Telefon portu doluysa bilgisayar kullanımı sürer.
- API envanteri **102 uç**, şema **15**; kaynak hash ve satırlar güncellendi.

## Kullanıcıyla gerçek bağlantı denemesi ve son durum

Bu bilgisayarda Wi-Fi IP'si deneme sırasında **192.168.1.135**, Windows ağ profili **Public** idi. Bu adres sabit cihaz/mağaza adresi değildir.

1. Yerel CA/leaf sertifika oluşturuldu; CA özel anahtarı diske yazılmadı. Dosyalar `uygulama/.yerel-https/` içinde Git dışında kaldı.
2. Yalnız açık sertifika/kurulum sayfası sunan 8790 yardımcı dinleyicisi açıldı; özel anahtar yolu 404 verdi. Kullanıcı önce iPhone'da loading gördü.
3. Windows izni yalnız gerçek Node programı, bu bilgisayar IP'si, `LocalSubnet` ve son durumda **8788/8790** portlarına uygulandı. Kural adı `Kuyumcu-Yerel-Telefon-8787-8790` olarak kaldı; gerçek izin portları 8788/8790'dır. İlk güncelleme otomatik denetimde reddedildi; kullanıcının açık **“sen çalıştır”** talebinden sonraki aynı yönetici işlemi başarılı oldu ve filtreler okundu.
4. Kullanıcı sertifika ve okuyucu bağlantısının bulunduğu sayfanın iPhone'da açıldığını teyit etti. Bilgisayarda 8788 HTTPS 200 ve sertifika doğrulaması başarılıydı. **iPhone'da kamera/ürün okutma teyidi alınmadı.**
5. Kullanıcı cihazlara sertifika yüklemeyi reddetti. Yardımcı 8790 süreci kapatıldı; yerel yapılandırmaya `etkin:false` yazıldı; HTTPS denemesi kapandı. Son dinleyici kontrolünde mağaza **127.0.0.1:8787** üzerinde çalışıyordu.
6. Bu görevde Windows CurrentUser Root'a eklenen deneme kökünün kaldırılma girişimi **“UI is not allowed”** hatası verdi. Son `Test-Path` sonucuna göre kayıt **hâlâ mevcut**: `6AFA467869F22FD335C58331256F0CF70FAED3EE`, konu `CN=Kuyumcu Yerel Telefon Koku`. Kaldırıldı denmez; kullanıcı arayüzüyle kaldırılması açık temizlik adımıdır. iPhone'a sertifika kurulduğu teyit edilmedi.

Canlı mağaza verisi/parola sıfırlanmadı, örnek veri eklenmedi ve yedek silinmedi. Çalışan geliştirme izleyicisi kaynak değişimlerini yükledi; mağaza süreci elle yeni bir kopyayla değiştirilmedi. Tarayıcı otomasyonu/piksel kontrolü yapılmadı.

## Son test kanıtı

- Node **v24.18.1**; son bütün paket: **61 dosya / 448 test**, **42,10 saniye**, iki işçi ve mevcut süre sınırları.
- `npm run build` başarılı. Kamera çözücüsü yalnız kamera başlatılınca yüklenen ayrı JS parçası: ~477,85 kB; giriş paketine karıştırılmadı.
- `npm audit --omit=dev`: **0 bilinen açık**. Bu sonuç tek başına güvenlik garantisi değildir.
- Beş yeni test dosyası: `telefon-okuyucu`, `telefon-arayuz`, `telefon-sertifika`, `telefon-barkod-cozumleme`, `telefon-iki-adres`. On yedi yeni test: gerçek HTTPS/rol/oturum iptali, tek işlem/yanıt kaybı, hedef ekran duraklaması, kamera kontrol yaşam döngüsü, kalıcı depo kullanılmaması, JsBarcode etiketinin gerçek ZXing çözümlemesi, güvenilir CA ile gerçek TLS ve çift HTTP/HTTPS adresi.
- API/DOM/sentetik barkod kanıtı gerçek iPhone kamera, baskı etiketi, odaklama/ışık veya saha mutabakatı yerine geçmez.

## Cihaza kök sertifika yükletmeyen seçenekler

| Yöntem | Bu projedeki karşılığı | Gereken ayrı iş |
| --- | --- | --- |
| Capacitor + yerel kamera ve güvenli bağlantı bileşeni | React arayüzünün büyük kısmını koruyarak iOS/Android paketi; yerel Code 128 tarama | Mobil proje, kamera eklentisi, QR ile bilgisayarı doğrulayan yerel bağlantı; iOS imzalama/derleme ve gerçek cihaz testi |
| Küçük yerel iPhone okuyucu | Yalnız eşleştirme, barkod ve sonuç; mağaza/finans işlemleri bilgisayarda | Swift kamera/bağlantı istemcisi, App Store/TestFlight dağıtımı; diğer mobil sistemler ayrıca |
| Safari + güvenilir sunucu sertifikası | Telefon profili gerektirmeyen HTTPS; alan adı/DNS doğrulama | Ücretsiz alt alan adı veya sahip olunan alan adı, DNS-01, yalnız PC'de sertifika ve yenileme; mevcut IP adresi kontrolünü alan adı için uyarlama |
| Tailscale + HTTPS | Ek VPN uygulaması ve hesapla özel ağ | VPN adres/yetki ve HTTPS uyarlaması; bağlantı dış aktarıcı kullanabilir, salt LAN/hiç dış hizmet şartına tam uymaz |
| Fiziksel USB/Bluetooth okuyucu | Mevcut barkod + Enter alanları | Code 128 ve klavye emülasyonu destekleyen cihaz; gerçek etiket/cihaz testi |

**Derlemek tek başına yeterli değildir.** Safari/WKWebView canlı kamera kodunu yalnız bir paketin içine koymak HTTPS/güven sorununu otomatik çözmez. Yerel kamera ile, yalnız eşleştirilen bilgisayarın kimliğini doğrulayan yerel iletişim bileşeni birlikte geliştirilirse kullanıcıya kök sertifika profili yükletilmeden çalışılabilir. TLS/yetki denetimi kaldırılmaz, bütün sertifikaları kabul eden bir istemci yapılmaz. Sunucu ve yaşayan SQLite mağazası bilgisayarda kalır; Node sunucusu doğrudan iPhone uygulaması olarak derlenmiş sayılmaz.

Kullanıcı henüz Capacitor/Swift/Tailscale/DNS yöntemlerinden birini seçmedi; **mobil paketleme, Apple hesabı/dağıtımı, alan adı kaydı ve DNS yazması başlatılmadı**. Bu seçenek konuşmasını mobil uygulama oluşturma veya Windows/Electron paketleme görevi gibi yorumlama. Sonraki görev önce yöntem/kapsamı netleştirmelidir: bütün arayüz mü, yalnız telefon okuyucusu mu?

Kaynaklar: [Capacitor](https://capacitorjs.com/docs), [Code 128 destekleyen yerel barkod eklentisi](https://next.capacitorjs.com/docs/apis/barcode-scanner), [iOS derleme ortamı](https://capacitorjs.com/docs/getting-started/environment-setup), [Apple sunucu güven değerlendirmesi](https://developer.apple.com/documentation/Foundation/performing-manual-server-trust-authentication), [Safari kamera güvenli bağlamı](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [Let's Encrypt DNS-01](https://letsencrypt.org/docs/challenge-types/), [DuckDNS gizlilik bilgileri](https://www.duckdns.org/faqs.jsp), [Tailscale bağlantı türleri](https://tailscale.com/docs/reference/connection-types).
