# Kuyumcu Okuyucu — Capacitor denemesi

Bu ilk mobil paket **telefon okuyucusudur**. Mağaza verisi, kullanıcı hesabı, satış/ödeme ve stok işlemleri bilgisayardaki mevcut uygulamada kalır. iOS/Android kaynakları hazır; bu teslim **imzalı IPA/APK veya gerçek cihaz doğrulaması değildir**.

## Bilgisayar ve telefon eşleştirmesi

1. Bilgisayarda uygulama klasöründe `npm run telefon:hazirla -- --mobil` çalıştırılır. Bu yalnız bilgisayarda TLS kimliğini hazırlar ve yerel bağlantıyı etkinleştirir; telefona kök sertifika profili yüklenmez. Sertifika/anahtar yaşayan mağaza verisi değildir, `.yerel-https/` içinde Git dışındadır.
2. Mağaza sunucusu bir sonraki başlangıcında mevcut `127.0.0.1:8787` adresini korur ve yerel IP'de 8788 HTTPS dinleyicisini açar. Aynı DB/yetki/iş kuralları kullanılır. İkinci mağaza veya örnek veri açılmaz. Çalışan sunucu durdurulmadan önce bilgisayardaki bekleyen işlemler tamamlanmalıdır.
3. Gerekirse `telefon:ag-izni` Windows'ta yönetici olarak çalıştırılır; yalnız Node, yerel IP, LocalSubnet ve 8788/8790 portlarını kapsar. Mevcut mağazada önceki görevde bu izin oluşturuldu. USB okuyucu ağ izni istemez.
4. Bilgisayarda Tezgâh veya açık Stok sayımı → **Telefonu okuyucu olarak bağla**.
5. Mobil uygulamada **Bilgisayarı eşleştir** → bilgisayarın QR kodunu okut. QR yerel adres, davet kodu ve gerçekten sunulan TLS sertifikasının SHA-256 kimliğini taşır. Kullanıcı cihazının sistem güven kökleri değiştirilmez; native istemci yalnız bu eşleştirilmiş sertifikayı doğrular. Bütün sertifikaları kabul etmez, HTTP kullanmaz ve yönlendirme izlemez.
6. İki taraftaki dört haneli doğrulama numarası eşleşirse bilgisayardan onayla. Ürün barkodunu telefonun yerel kamerasıyla oku ve **Bilgisayara gönder**. Sonucu telefonda/bilgisayarda kontrol et; denemede satış onaylama.

Aktif pencere/sayım, rol, tekrar ve kaybolan yanıt kontrolleri korunur. Kamera görüntüsü, QR anahtarı veya tarama listesi kalıcı telefon deposuna yazılmaz. Bekleyen okutma varsa yeni kod gönderilmez. Yeni bilgisayar/sertifika için yeniden QR eşleştirmesi gerekir; işletim sistemine sertifika kurmak gerekmez. iOS/Android gerçek TLS ve kamera davranışı cihazda ayrıca doğrulanmalıdır.

## Kaynak hazırlama

```
npm ci
npm run mobil:sync
```

`mobil:sync`, TypeScript + ayrı `dist-mobil/` web çıktısını hazırlar, iOS/Android projelerine kopyalar ve özel Swift kaynaklarını Xcode projesine bağlar. Masaüstü `dist/` ayrı kalır. Capacitor 8.5.3 ve barcode-scanner 3.1.3 kilitlidir. Mobil uygulama normal tarayıcı `getUserMedia` yerine yerel QR/Code 128 kamera eklentisini kullanır. Native TLS köprüsü sadece üç telefon API yoluna erişebilir; finansal API çalıştıramaz.

- **iOS:** Mac/Xcode ortamında `npm run mobil:ios`; gerçek cihaz için Apple imzalama ve uygun dağıtım gerekir. Paket kimliği `com.kuyumcu.okuyucu` hazırlık kimliğidir, Apple hesabında kullanılabilirliği teyit edilmedi.
- **Android:** Android SDK/Studio + JDK 21 ortamında `npm run mobil:android`; debug APK üretmek için `android/` altında Gradle `assembleDebug`. Bu Windows ortamında JDK 21 var, Android SDK bulunamadı; APK derlemesi yapılmadı.
- **Mac yoksa:** `.github/workflows/mobil-ios-kontrol.yml` yalnız elle tetiklenen bulut kontrolü hazır. Android debug APK ve imzasız iOS **simülatör** uygulaması üretmeyi hedefler; henüz çalıştırılmadı. Simülatör çıktısı iPhone'a kurulamaz. İmzalı iPhone/TestFlight işi ayrı Apple Developer hesabı, imzalama ve dağıtım yapılandırması gerektirir.

## Buluttan indirme sınırı

Bulut derleme Mac donanımını kendi tarafında sağlayabilir. iPhone'un kabul edeceği paketin yine Apple tarafından imzalanması ve TestFlight/App Store veya kayıtlı cihazlara uygun dağıtılması gerekir. İmzasız `.ipa` dosyasını bir depolama sitesine yükleyip Safari'de indirmek uygulamayı kurmuş olmaz. Bu uygulama imzalaması telefon okuyucusunun TLS kök sertifika profili değildir; geliştirici tarafındaki dağıtım işlemidir.

Bu projede Git remote yoktur. GitHub deposu oluşturulmadı, push yapılmadı, bulut hesabına kaynak yüklenmedi ve Apple hesabı/üyeliği teyit edilmedi. Kaynakları buluta göndermek için kullanıcı talebi gerekir. Anahtar/parola veya mağaza DB'si repoya/mesaja eklenmez.

## Fiziksel USB denemesi

USB seçeneği **ayrı bir barkod okuyucu cihazı** gerektirir; iPhone'un şarj kablosu değildir. Asgari özellik: Code 128, USB klavye/HID modu ve barkod sonunda Enter. Okuyucunun işletim sistemi klavye diliyle uyumu, ön/son ek ayarları etiketteki kodla kontrol edilir.

Tezgâh → **USB okuyucuyu dene** bölümünü aç. Etiketteki kodu istersen elle yaz; test okutma alanına tıkla ve okuyucuyla okut. Kod/Enter/eşleşme sonucu görünür. Bu form API çağırmaz, stoğu veya fişi değiştirmez. Sonra normal barkod alanında tek bir ürünle dene; ürün ve fiyatı kontrol et. Kullanıcının fiziksel okuyucusu olmadığı için bu deneme henüz yapılmadı.

Kaynaklar: [Capacitor iOS ortamı](https://capacitorjs.com/docs/getting-started/environment-setup), [yerel barkod eklentisi](https://next.capacitorjs.com/docs/apis/barcode-scanner), [Apple dağıtım yöntemleri](https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases), [TestFlight](https://developer.apple.com/testflight/).
