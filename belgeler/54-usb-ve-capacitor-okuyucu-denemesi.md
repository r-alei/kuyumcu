# USB ve Capacitor okuyucu denemesi

Tarih: **12 Ekim 2026**. Kullanıcı fiziksel USB ve Capacitor yollarını birlikte istedi. Son açıklamaları: **Mac yok**, fiziksel okuyucusu yok (USB'yi iPhone şarj kablosu sanmıştı), bulutta derleyip indirme yöntemini sordu. Apple Developer üyeliği henüz teyit edilmedi. Windows/Electron paketleme bu görevin parçası değildir.

## Teslim kapsamı

- Tezgâh'ta **USB okuyucuyu dene**: etiket/kod/Enter testi, klavye dili veya yanlış kod uyarısı; sadece yerel form durumu, API/stok/fiş yok. Asgari donanım Code 128 + USB HID klavye + Enter. Fiziksel cihaz olmadığı için saha denemesi açık.
- Capacitor **8.5.3** iOS ve Android proje iskeletleri; **3.1.3** native QR/Code 128 eklentisi. Mobil uygulama ilk aşamada sadece okuyucudur; masaüstü mağaza ve finans iş kuralları korunur.
- Masaüstüyle aynı React okuyucu ekranı native platformda açılır. Native kamera taraması, davet/sonuç/tekrar akışı ve QR ile bilgisayar TLS kimliği doğrulayan iOS Swift/Android Java bağlantı köprüleri eklendi. Telefondaki işletim sistemine kök sertifika profili yüklenmez; bütün sertifikalar kabul edilmez. Yalnız eşleştirilen LAN IP'si/HTTPS, üç telefon API yolu, sınırlı token ve küçük gövde; yönlendirme/çerez/kalıcı tarama deposu yok.
- Bilgisayar QR'ına gerçek leaf sertifikasının SHA-256 kimliği eklendi. Kamera görüntüsü gönderilmez; barkod `id`/`barkod` gövdesiyle aktarılır. Bilgisayar onayı ve rol/aktif hedef denetimi 53'teki altyapıda sürer.
- `npm run mobil:sync`: ayrı `dist-mobil` derlemesi, iki native projeye kopyalama, yerel Swift dosyalarını Xcode projesine bağlama. Masaüstü `npm run build` ve `dist/` korunur.
- Yerel hazırlık komutuna `--mobil` eklendi. Bu PC TLS kimliğini ve native bağlantıyı etkinleştirir; sertifika yükleme sayfası kullanılmaz. Bu görevde yaşayan mağazada `etkin:false` ayarı korunmuştur; 8788 dinleyicisi açılmadı. Yeni mobil uygulama kurulup deneneceği zaman rehberdeki hazırlık uygulanır.
- `.github/workflows/mobil-ios-kontrol.yml`: elle tetiklenen Android debug ve Mac üzerinde imzasız iOS simülatör kontrolü. **Bulut işi çalıştırılmadı; Git remote/depo oluşturulmadı veya push yapılmadı.** iOS simülatör çıktısı iPhone paketi değildir. Gerçek iPhone/TestFlight dağıtımı Apple imzalamasıyla ayrıca hazırlanmalıdır.

Kullanım/derleme rehberi: [mobil README](../uygulama/mobil/README.md).

## Kanıt

- Son tam paket: **65 dosya / 453 test**, **44,17 saniye**, iki işçi ve eski süre sınırları; Node v24.18.1.
- Masaüstü `npm run build`, `npm run mobil:sync` ve TypeScript başarılı. Sync, Swift/Java native uygulamanın derlenmesi anlamına gelmez.
- `npm audit` ve `npm audit --omit=dev`: **0 bilinen açık**. CLI'nin xcode bağımlılığındaki uuid 7 açığı hedefli `uuid:11.1.1` override ile giderildi; paket ekleme/sync bu sürümle başarılı.
- Yeni dört dosyada beş test: QR adres/pin/alan sınırı; gerçek HTTPS sunucusunun fingerprint'i; USB tanı formunun sıfır API/yanlış kod/Enter davranışı; native JS ekranında yapılandırma sırası, Code 128, sınırlı istek ve sıfır kalıcı depo; Android'in üretimde kullandığı sertifika doğrulayıcının JDK 21 ile derlenip gerçek sertifikada doğru pin/IP'yi kabul, yanlış pin/IP/kökü reddetmesi.
- **Xcode/Swift derlemesi yapılmadı** (Mac yok). **Android APK derlemesi yapılmadı** (Android SDK yok). Native kamera ve iOS/Android TLS köprülerinin cihaz testi açık. Bu sınırlar hazır/imzalı mobil paket gibi sunulmaz.
- Canlı veri/parola/yedek korunur, seed/reset yapılmadı. Tarayıcı otomasyonu/piksel kontrolü yok. API yeni uç eklenmeden aynı **102 uç** kaldı; değişen kaynak hash/satırlar yenilendi.

## Devam için kesin eksikler

1. USB denemesi için gerçek okuyucu edinmek/ödünç almak.
2. Mobil kaynakların Mac/Android SDK veya bulut derleme ortamında native olarak derlenmesi; kamera, yanlış TLS pin, yeniden eşleştirme/bağlantı kopması ve normal okutmanın gerçek cihazda doğrulanması.
3. iPhone dağıtımı için Apple Developer/dağıtım yetkisi ve imzalama yöntemi; Mac olmayan kullanıcı için bulut seçenekleri konuşuldu, hesap/yayın yetkisi alınmadı.
4. 53'teki Windows deneme kökü kaldırma işi ayrı açık temizliktir; bu görev onu kaldırılmış saymaz.
