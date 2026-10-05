# Doğrulama kaydı

3 Ekim 2026 ürün–kur bağlantısı: 17 motor/hesap + 11 DOM, toplam 28 test geçti. Yeni `shop-pricing.test.cjs` gram/has/adet ayrımı, işçilik, yanlış metal/ayar/birim, kur ve kural değişiminde eski sepetin reddini kontrol eder. Yeni DOM testi kur gir → ürün bağla → kaydet → okut → kur değiştir → yeniden okut → satış akışını doğrular. Geçmiş ve ilk kayıt fiyatı korunur. Gerçek tarayıcı/cihaz testi değildir.

2 Ekim 2026 kur panosu: 14 motor ve 10 DOM testi, toplam 24 test geçti. Yeni kontroller gram/adet ayrımı, alış/satış doğrulaması, atomik kayıt, tekrar isteği, kategori filtresi, metin kaçışları ve ana ekran özetidir. Stok ve satış geçmişi pano kaydıyla değişmez. HTTP 200 doğrulandı. Tarayıcı erişimi yönetici güvenlik politikası doğrulanamadığı için engellendi; DOM testleri görsel veya cihaz testi değildir.

1 Ekim 2026 · Yerel dosyalar · Örnek veri.

`npm --prefix prototip test`: **22 geçti, 0 başarısız**. `node --check` ile engine.js ve app.js sözdizimleri de kontrol edildi.

## İşlem motoru — 13 test

1. Karma satış: 30.000 TL satış, 18.000 TL alış, 7.000 TL kart, 3.000 TL nakit → 2.000 TL alacak. Dört hesap satırı, atölyede müşteri sahipliği, H-001 bağımsız kontrol bekleyen giriş. Aynı işlem anahtarı etkisiz; aynı ürüne farklı ikinci satış reddedilir.
2. 20.000 TL tamamen nakit iki ürün satışı; 8.000 TL satır iadesi → net satış/nakit 12.000 TL, müşteri sıfır, diğer ürün müşteride. İlk 20.000 TL satış korunur. Tekrar iade reddedilir.
3. Karma satış iadesi: eski altın alış girişi korunur. Geri ödeme 0 ise müşteri alacağı 28.000 TL olur; fazla geri ödeme reddedilir.
4. Etiket ve tekrar sayım stok yaratmaz; bilinmeyen kod ayrı kaydedilir; kapalı sayım sonucu sonraki satışla değişmez.
5. Sayım esnasında ürünün okutulmadan veya okutulduktan sonra teslim edilerek çıkması sahte eksik oluşturmaz.
6. Mal kabul benzersiz barkod/gram kontrolü; tekrar anahtarı etkisiz; bilinmeyen maliyet null, bilinen maliyet tedarikçi borcu olur.
7. Fiyat değişikliği geçmiş satışı değiştirmez; eski fiyatlı taslak kesinleşemez; maliyeti olmayan satır null kalır.
8. Teslim müşteri hesabını değiştirmez; fazla ödeme ve NaN tutar, stok/hesap üzerinde kısmi etki bırakmaz.

## DOM arayüz bağlantıları — 9 test

jsdom ile yalnız yerel HTML/JavaScript dosyaları çalıştırıldı. Gerçek tarayıcı, görsel motor veya cihaz kullanılmadı. Dialog ve gezinme için test ortamı uyarlamaları vardır.

1. Ürün barkod sorgusu yerel kayıt yaratmaz. Hazır karma örnek formdan kesinleşir. Hesap, tekrar/bilinmeyen sayım, sayım kapanışı ve gün sonu değerleri kontrol edilir.
2. Hatalı metal gramı kabulü durdurur; düzeltme sonrası kabul kaydedilir. İade formu ilk satışa bağlanır, eski altın korunur.
3. Başka sekmedeki kayıt değişikliği ve localStorage yazma hatası satış tamamlamaz.
4. On gezinme ekranı hatasız oluşturulur; örnek sıfırlama dört başlangıç parçasını ve sıfır satış kaydını getirir.

İlk DOM denemesi örnek form doldurma ve iade notunda form alanlarına erişim sorununu yakaladı. `form.elements.namedItem` kullanılarak düzeltildi; tüm testler tekrar çalıştırılıp geçti.

## Sunucu ve tamamlanamayan kontroller

Yerel Python sunucusu yalnız `127.0.0.1:8765` üzerinde başlatıldı. Ana sayfa HTTP 200 yanıtı ve uygulama dosyaları doğrulandı. Bu kontrol, tarayıcıda görüntülendiği anlamına gelmez.

Tarayıcı otomasyonu `admin-enforced policy could not be verified` gerekçesiyle yerel adrese erişimi engelledi. Kontrol aşılmadı. Bu nedenle gerçek tarayıcıda tıklama/Enter, ekran görüntüsü, dar ekran yerleşimi, dialog odağı, indirme davranışı ve file:// saklama henüz doğrulanmadı.

Gerçek kuyumcu, cihaz, POS, resmî belge, ticari kuyumcu kuru, mevzuat, üretim eşzamanlılığı veya yedekten geri dönüş testi yapılmadı. Önceki örnek paketin transfer, belirsiz ödeme ve metal dönüşümü senaryoları geliştirilmemiştir; geçti sayılmadı.

## Elle yapılacak deneme

1. Yerel adresi güncel tarayıcıda aç; Türkçe karakter ve ekran yerleşimini kontrol et.
2. K001 sorgula; sonra hazır karma satışı tamamla. Hesaplarda 2.000 TL, gün sonunda 3.000 TL nakit ve 7.000 TL kart gör.
3. K001’in satışa kapalı, atölyede; H-001’in ayrı kontrol bekleyen kayıt olduğunu gör.
4. Sayımda K001'i iki kez ve bilinmeyen bir kodu okut. Adet tekrar artmamalı.
5. Satışa bağlı iade oluştur. İlk satış ve eski altın alışı görünür kalmalı.
6. Rehberden örnekleri sıfırla. Yeni mal kabulünü ve başka barkodla satışını dene.

## Barkod / fiyatlandırma ek testleri

Üç yeni motor testi: mevcut stok kaydının yeni borç üretmemesi ve kod benzersizliği; gram/has hesaplarının farklı ağırlık temelleri ve kur anlık görüntüsü; yanlış birim, bayat altın ve bayat döviz verisi reddi.

Üç yeni DOM testi: kod oluştur → gram fiyatlandır → mevcut stok kaydet → SVG etiket hazırla → iki yazdırma isteği → aynı kodla ürünü bul; yeni barkod/Enter'ın otomatik kayıt üretmemesi; gösterge kur hesabı ve ağ hatasında elle fiyatlandırmaya dönüş. Yazdırma çağrısı testte taklit edilir; kağıt çıktısı veya fiziksel okuyucu testi değildir. Gösterge fiyat test girdileri kurgusaldır.

Gerçek XAUS HTTPS uç noktasından TRY/gram yanıtı alındı ve açık CORS başlığı görüldü. Uygulamadaki fiyat/zaman doğrulama fonksiyonu gerçek yanıtla ayrıca sınandı. Bu ağ kontrolü, gerçek tarayıcıda isteğin veya sağlayıcı güvenilirliğinin uçtan uca doğrulandığı anlamına gelmez.

Yeni elle deneme: ana ekran → ürün ekle → barkod oluştur → bilgi ve fiyat → kaydet → etiketi %100 ölçekte bas → okuyucuyla tekrar okut. Etiket ölçüsü, baskı netliği, yanlış odak, okuyucu sonlandırıcısı ve güncel kur ağ isteği gerçek tarayıcı/cihazda açık kontrol noktalarıdır.

## Tek okutma / güncel fiyat — 2 Ekim 2026

İki yeni motor testi aynı tekil kayıt ve barkodun iki ayrı kurla 38.700 TL ve 46.200 TL üretmesini, sorguda hiçbir kalıcı kayıt değişmemesini, onaylanan satışın ikinci kurunu saklamasını doğrular. Eksik, eski veya fiyat kuralı değişmiş teklif satışa dönüşemez.

Yeni DOM testi: varsayılan güncel kur yöntemiyle bir kez kaydet → fiyat içermeyen etiket → barkod + Enter → otomatik güncel fiyat → 61 saniye sonra farklı kurla tekrar okut. İkinci fiyat, değişmeyen yerel kayıtlar, kaynak isteği sayısı ve sonraki okuma için giriş odağı kontrol edildi. Kur yanıtları testte kontrollü örnektir; gerçek tarayıcı/cihaz testi değildir.

## Görünür kur şeridi — 2 Ekim 2026

Ana ekranda has altın TL/gram, kaynak zamanı, durum ve yenileme düğmesi vardır. Ana ekran açıkken 60 sn yenileme yapılır; mevcut ortak kur önbelleği paylaşılır. Yeni DOM testi güncel gösterim, eski veri reddi, girişin ve yerel kayıtların korunmasını doğruladı. Toplam 22 test geçti. Gerçek tarayıcıdaki görsel ve otomatik zamanlayıcı kontrolü henüz yapılmadı.
