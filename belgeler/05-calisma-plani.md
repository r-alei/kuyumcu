# Çalışma planı ve karar kaydı

## Güncel yön — 3 Ekim 2026

İlk işlev teslimatı: ürün–kur bağlantısı ve seçilebilir TL işçilik uygulandı; 28 test geçti. Mağaza kuru değişince aynı barkod yeni fiyat verir; kur/kural değişiminde eski sepet reddedilir. [Teslimat ayrıntısı](11-urun-kur-baglantisi-teslimati.md). Has işçilik örneği netleştirilmeyi bekliyor; müşteri/tedarikçi kartları ve miktarlı stok sonraki bağımsız paket.

Kullanıcı kapsamlı kuyumcu uygulamasının işlev yapısını istedi. Yetkiler, güvenilir yedekleme ve çok cihaz sonraki aşamaya alındı; şimdi ürün modüllerinin ön koşulu olmayacak. Güncel ihtiyaçlar, koddan doğrulanan boşluklar, ortak kayıt düzeni ve A–G teslimat sırası [uygulama ihtiyaçları ve geliştirme planında](10-uygulama-ihtiyaclari-ve-gelistirme-plani.md).

İlk paket ürün–mağaza kuru–işçilik bağlantısıdır; ardından kartlar/miktarlı stok, ortak cari/tahsilat, kasa, sipariş/tamir ve raporlar gelir. İşçilik tek sabit tutara bağlanmayacak; yöntem ve miktar temeli gerçek örnekle kesinleştirilecek. Önceki belgelerde yer alan yetki/yedekleme/çok cihaz çekirdek öncelikleri bu aşama için bu kullanıcı kararıyla ertelendi.

## Çoklu kur ve tasarım — 2 Ekim 2026

Kullanıcının AltınBarkod referansı ihtiyaç listesine çevrildi; özgün MİZAN dili gece mavisi, sıcak açık zemin ve kehribar eylemler olarak uygulandı. 13 türde alış/satış ve birim içeren elle mağaza panosu, kategori filtreleri ve ana ekran özeti eklendi. Ayar hesap karşılıkları ayrı bölümde. [İhtiyaçlar ve kur standardı](09-kur-panosu-ve-tasarim-dili.md).

Sonraki kur işi: ticari çoklu fiyat sağlayıcısı seçimi ve ürünün mağaza kur türüne bağlı dinamik fiyat kuralı. Pano kayıtları bugün ürün fiyat kuralını değiştirmez. Sipariş/tamir, gider/banka ve has raporu kullanıcı öncelikleriyle sonraki aşamaya alınacak. 24 yazılım testi geçti; tarayıcı güvenlik politikası engeli nedeniyle görsel QA açık.

29 Eylül 2026 · Son güncelleme: 2 Ekim 2026

## Ana amaç netleştirmesi — 1 Ekim 2026

Kullanıcı ilk ihtiyacı netleştirdi: dükkândaki mevcut bilezik/yüzükleri barkodla kaydetmek, elle veya gram/işçilik/güncel kurla fiyatlandırmak ve ürüne yapıştırılacak etiket hazırlamak. Ana ekran bu akışa çevrildi. Satış/iade/sayım ek akış olarak korunuyor.

- Barkod oluşturma veya mevcut barkodu okutma; yeni okutma onay olmadan stok yaratmaz.
- Mevcut stok ile yeni tedarikçi alımının ayrılması; mevcut kayıt yeni borç yaratmaz.
- Elle tutar, bu ayara ait gram fiyatı + işçilik ve güncel has altın gösterge kuru + işçilik.
- Code 128 barkodlu fiyat etiketi ve tarayıcı yazdırma penceresi; gerçek cihaz QA açık.
- XAUS dış gösterge servisi erişimi doğrulandı. Kaynak zamanı/birim/bayatlık kontrolü ve hesap girdilerini saklama eklendi. Döviz önbelleği nedeniyle tam anlık TL kuyumcu kotasyonu değildir; ticari kaynak seçimi henüz yapılmadı.

## Prototip aşaması — 1 Ekim 2026

Yeni kullanıcı talimatıyla hazırlıktan uygulamaya geçildi. Önceki araştırma ve plan dosyaları korundu; kod ayrı `prototip` klasöründe.

Tamamlanan ilk teslimat:

- Türkçe ürün listesi/arama/ayrıntı ve klavye + Enter barkod sorgusu.
- Tekil mal kabul; benzersiz barkod, ağırlık ve saflık kontrolleri; bilinen maliyetle tedarikçi açık borcu.
- Satış sepeti, müşteriden eski altın alımı, nakit/kart simülasyonu ve kalan açık hesap.
- Kesinleşmiş satışın ürün, müşteri hesabı ve ödeme hareketlerinin tek yerel kayıtla tamamlanması.
- İlk satış satırına bağlı iade, ayrı geri ödeme, kontrol bekleyen stok ve kontrol sonrası satışa açma.
- Kısaltma için atölye/teslim bekliyor bağlantısı ve örnek teslim tamamlama.
- Fiziksel sayım, tekrar/bilinmeyen okuma ve sayım sırasındaki giriş/çıkışların güncel kapsamla karşılaştırılması.
- Günlük satış/alış/nakit/kart özeti, açık hesaplar ve son sayım farkları.
- Yerel veri saklama, sıfırlama ve JSON dışa aktarımı.

Karar: Bu deneme için derleme gerektirmeyen HTML/CSS/JavaScript; barkod için yerel JsBarcode (MIT). Kullanıcı kurulum ve derleme yapmadan açabilir; iş kuralları ayrı `engine.js` dosyasında sınanır. localStorage yalnız örnek veriye uygundur. Bu tercih nihai platform, üretim veritabanı veya çevrimdışı çok kasa satış kararı değildir.

Doğrulama: 18 otomatik test (11 işlem, 7 DOM arayüz) geçti. 30.000 − 18.000 − 7.000 − 3.000 = 2.000 TL; stok, mahsup, ayrı kart/nakit, bağlı iade ve tekrar işlem etkileri doğrulandı. Yerel sunucu HTTP 200 yanıtı verdi. Gerçek tarayıcı otomasyonu yönetici politikasını doğrulayamadığı için erişimi engellendi; görsel QA ve gerçek tarayıcı tıklama denemesi tamamlanmadı. Ayrıntı: [test kaydı](../prototip/TESTLER.md).

Bir sonraki somut işler:

1. Prototipi tarayıcıda açıp örnek satış, iade ve sayımı elle denemek; görsel yerleşimi doğrulamak.
2. Kuyumcu arkadaşla örnek görev yürüyüşü: alanlar, ticari hesaplar ve teslim davranışı; bulguları varsayımlardan ayrı kaydetmek.
3. Gerçek cihaz/model ve maliyet/işçilik örnekleriyle doğrulama.
4. Saha bulgularına göre kalıcı veri, erişim, eşzamanlı işlem, yedekten dönüş ve entegrasyon tasarımı.

Bu ilk prototip G01–G24'ün tamamını karşıladığı iddiasında değildir. Çok işletme/rol izolasyonu, toplu aktarım, parti/gram hareketi, konum transferi, belirsiz ödeme mutabakatı, metal birimli hesap/dönüşüm, stok fark düzeltmesi, gider/açılış kasa ve doğrulanmış yedekten dönüş açık teslimatlardır. Tamir kabulü, sipariş, şube, toptan ve üretim modülleri henüz yapılmadı.

---

Aşağıdaki bölümler 29 Eylül hazırlık aşamasının karar kaydıdır; güncel uygulama durumu yukarıdadır.

## Tamamlanan hazırlık

- Kaynaklı sektör araştırması ve kaynak güvenilirliği ayrımı.
- 38 gereksinim ve kabul koşulları.
- Ürün, ticari işlem, ödeme, teslim ve belge ilişkilerinin kavramsal modeli.
- Altı bağımsız örnek işlem ve beklenen mutabakat sonuçları.
- Masaüstünde ana proje klasörü ve belge dizini.
- Ürün alanları, aşamaya göre zorunluluklar ve altı hesap yönteminin taslağı.
- İlk kurulum, kabul, satış, tamir, iade, sayım ve gün sonu kullanım akışları.

Bunlar hazırlık çıktılarıdır; yazılım geliştirme tamamlandı anlamına gelmez.

## Sıradaki bağımlı işler

| İş | Çıktı | Ön koşul | Tamamlanma ölçütü |
|---|---|---|---|
| Ürün sözlüğünü sahada doğrulamak | 06 numaralı belgedeki alanların gerçek ürünle eşleşmesi | Gerçek ürün örnekleri | Eksik/çelişkili alan kalmaz |
| Hesaplama paketini doğrulamak | 06 numaralı belgedeki yöntemlerin ticari karşılıkları | Gerçek hesap örnekleri | Aynı girdiler aynı açıklanabilir sonucu verir |
| Kullanım akışını denemek | 07 numaralı belgedeki görevlerin kullanıcı denemesi | Kullanılabilir örnek arayüz veya görev yürüyüşü | Kullanıcı görevleri arasında açık geçiş ve hata çözümü var |
| Cihaz uyumluluğunu belirlemek | Okuyucu, yazıcı, terazi matrisi | Kullanılacak cihazlar | Gerçek etiket ve cihaz denemesi geçer |
| Teknik yaklaşımı seçmek | Platform ve çevrimdışı çalışma kararı | Cihaz/kesinti gereksinimi | Seçimin gerekçesi ve sınırlamaları açık |
| İlk mağaza döngüsünü geliştirmek | Çalışan uygulama | Geliştirme kapsamının netleşmesi | G01–G24 ve örnek işlem paketi karşılanır |
| Pilot hazırlamak | Aktarım, mutabakat ve geri dönüş planı | Çalışan döngü, cihaz ve belge bağlantıları | Gerçek kullanım öncesi kontroller ve destek yolu hazır |

## Şu an alınan çalışma kararları

1. Ana dosyalar masaüstündeki proje klasöründe tutulacak.
2. İlk saha örneği erişilebilir olduğu için arkadaşın mağazası olabilir; tek başına bütün sektörü temsil ettiği varsayılmayacak.
3. Araştırma, öneri ve gerçek kullanıcı doğrulaması birbirinden ayrılacak.
4. Ortak ürün/hesap/hareket düzeni bütün uzmanlık modüllerine temel olacak.
5. Güncel fiyat, geçmiş işlem fiyatını değiştirmeyecek.
6. Satış, tahsilat, teslim ve belge ayrı durumlar taşıyacak.
7. Belirsiz ödeme, kayıp cihaz bağlantısı veya sayım farkı sessizce başarılı sayılmayacak.

Bu maddelerin 1'i kullanıcı talebine dayanır; diğerleri ürün önerisidir. Nihai platform, teknoloji, hizmet sağlayıcı, ücret, geliştirme süresi ve kapsam onayı verilmiş değildir.

## Açık kararlar

- Gerçek ürün grupları ve aynı modelde tekil ürünlerin takibi.
- Maliyet yöntemi ve işçilik anlaşmaları.
- Para/metal hesabı biçimleri ve yuvarlama.
- Tamir/konsinye gibi ilişkilerin sözleşme ve belge dayanağı.
- Veri kaynağı ve elektronik belge/POS sağlayıcıları.
- Tam çevrimdışı satış ihtiyacı.
- Mevcut kayıtlardan aktarım biçimi.
- Gerçek ürün ve işlem hacmi.

Bu liste kullanıcıya tekrar tekrar yöneltilecek bir soru listesi değildir. İleride yapılacak saha doğrulamasının gündemidir. Varsayımsal örnekler gerçek belge yerine geçmez.

## Kapsamın korunması

Kullanıcının başlangıç isteği anlama ve araştırmaydı. “Proje için çalışmaya devam et” talebiyle hazırlık somutlaştırıldı; bu aşamada uygulama kodu yazılmadı. Bir sonraki çalışma, mevcut belgeleri tekrar üretmek yerine eksik iş kurallarını veya kullanıcı akışlarını tamamlamalı.

## Okutmada otomatik güncel fiyat — 2 Ekim 2026

Kullanıcı standardı netleştirdi: ürün bir kez kaydedilir/barkodlanır; her okutma güncel kurdan hesap gösterir. Yeni kayıt varsayılanı güncel kur; eski manuel kayıtlar açık seçimle bir kez dönüştürülür. Dinamik etikette sabit fiyat varsayılan kapalı; kalıcı barkod korunur. Okutma stok hareketi yaratmaz. Onaylanan satış kullanılan fiyat/kur girdilerini sabitler. 21 test geçti (13 motor, 8 DOM). [Ayrıntılı standart](08-barkod-ve-okutma-fiyati-standardi.md).

Gösterge kaynağının 60 sn altın / 12 saate kadar döviz önbelleği sınırı, gerçek okuyucu-yazıcı testi ve ticari kur sağlayıcısı seçimi açık kalır. Bu deneme kur bağlantısı gerçek kuyumcu satış kuru standardı olarak kabul edilmez.

## Günlük kullanımın sadeleştirilmesi — 2 Ekim 2026

Kullanıcı fazla yazı ve girişlerle çalışanı yormamak istedi. Günlük ekran fiyat sorgusuna odaklandı. Hesap ve kaynak ayrıntıları isteğe bağlı; stok tablosu ve uzun deneme açıklamaları ana ekrandan taşındı. Diğer modüller açılır menüde korunuyor. Ürün kayıt yardımı da kapalı bölümde. Görsel tarayıcı QA hâlen açık; mevcut 21 işlev testi geçti.

## Görünür kur şeridi — 2 Ekim 2026

Kullanıcının talebiyle sade fiyat sorgu ekranına has altın TL/gram gösterge kuru ve saat eklendi. Ana ekranda 60 sn otomatik yenileme, elle yenileme ve bağlantı/bayat veri durumu bulunur. Ürün fiyat teklifi veya sepet arka planda değiştirilmez. 22 test geçti; görsel tarayıcı QA açık.
