# Bingöl Sarrafiye: kaynak ve erişim kanıtı

9 Ekim 2026. Kullanıcı altın fiyatlarının [bingol.sarrafiye.net](https://bingol.sarrafiye.net/) kaynağından alınmasını istedi. Kamuya açık HTML/JS, normal HTTP GET ve sitede açıkça yayımlanan Socket.IO bağlantısı incelendi. Tarayıcı otomasyonu, Origin/Referer taklidi, oturum, özel anahtar veya IP kısıtını aşma kullanılmadı. Canlı mağaza verisi ve çalışan sunucu değiştirilmedi.

> **Güncelleme (9 Ekim 2026, aynı gün):** 403'ün arkasındaki asıl veri yolu bulundu ve üretim adaptörü tamamlandı. Katsayılar operatörlerin **halka açık Google tablosunun `bingol` sekmesinde** (proxy değil), canlı taban fiyatlar ise sitenin public JS'sinde yayımlanan Harem socket yayınından geliyor. Aşağıdaki tablo ilk araştırmanın sonucudur; tamamlanan iş ve doğrulama durumu için **`belgeler/41-sarrafiye-canli-socket-kaynagi.md`** okunmalıdır.

## Kanıtlanan veri yolu

| Kaynak | Erişim sonucu | Anlamı |
| --- | --- | --- |
| [Canlı fiyat sayfası](https://bingol.sarrafiye.net/) | 200 HTML | Katsayı uç noktası ve fiyat hesabı JS içinde açık; fiyatlar HTML'de hazır değil |
| [Bingöl katsayı uç noktası](https://ayarlar.bingolder.com/bingol) | 403 JSON; `Erişim engellendi: Yetkisiz Origin veya IP` | Bingöl'e özel katsayılar, temel makas ve canlı bağlantı ayarları okunamadı |
| [Arşiv sayfası](https://bingol.sarrafiye.net/arsiv) | 200 HTML | Aynı katsayı uç noktasını kullanır; açık Socket.IO adresi de içerir |
| [Altın arşiv JSON](https://api.sarrafiye.net/altin_arsiv.json) | 200 JSON | Tarih/saat/alış/satış içeren tarihsel temel altın kayıtları; Bingöl ürün katsayıları yok |
| Arşiv JS'inin yayımladığı `wss://hrmsocketonly.haremaltin.com:443` | Normal WebSocket ile Engine.IO v4 bağlantısı ve `price_changed` olayı okundu | ALTIN/USDTRY/EURTRY alış/satış ile `meta.time` gerçekten mevcut; bu tek başına Bingöl perakende fiyatlarını vermez |
| [Eski Dernek sayfası](https://www.bingolder.com/p/altin-fiyatlari.html) ve onun yayımladığı Google CSV | 200 HTML/CSV | Eski adaptörün tablosu erişilebilir; yeni katsayı uç noktasıyla eşdeğerliği kanıtlanmadı |

Canlı olayın tek gözleminde ALTIN alış `6568.740`, satış `6598.060`; `meta.time` sayısal Unix milisaniyesiydi. Bunlar 9 Ekim 2026 erken saatlerindeki araştırma örneğidir; güncel fiyat veya işlem kuru olarak kaydedilmedi. Satırların ayrıca `tarih` alanı vardır; yayın zamanı ile satır zamanı aynı kavram olarak varsayılmamalı. Akışın erişilebilir olması sürekli servis veya üçüncü taraf kullanım sözleşmesi garantisi değildir.

Ana sayfanın yayımladığı hesap: temel alış = canlı ALTIN alış × `verial` − `fal`; temel satış = canlı ALTIN satış × `verial` + `fsat`. Ürün alış/satışı ayrı satır katsayılarıyla çarpılır; ilk iki grupta 5 TL'ye yuvarlama vardır. Dolayısıyla çekme/paketli gram fiyatını saf HAS tabanı saymak veya Harem fiyatını doğrudan Bingöl fiyatı diye adlandırmak yanlış olur. Katsayı JSON'u olmadan bu değerler ve eşleşmeler tahmin edilmedi.

Kamuya açık sitemap, arşiv, ana sayfa bağlantıları ve kaynak alanına ilişkin arama da incelendi. Bingöl'e ait güncel katsayıları veren başka yayımlanmış ve erişilebilir bir yol bulunamadı. Önceki günün arşivini okuma anıyla güncelmiş gibi kaydetmek çözüm değildir.

Son hedefli alternatif incelemesinde arşiv JSON'un **2.801** kaydının alanları topluca kontrol edildi: yalnız `tarih`, `saat`, `alis`, `satis`; Bingöl/ürün/katsayı ayrımı bulunmadı. Kaynak alanı ve kesin uç nokta için kamuya açık aramalar API dokümanı veya alternatif katsayı bağlantısı getirmedi. Yayıncının [ana sitesinin](https://www.sarrafiye.net/) açıkladığı WordPress REST dizini de incelendi; Bingöl fiyat/katsayı servisi yayımlamıyor. Ana sayfa/arşiv/sitemap'te aynı sunucu üzerinde açık bir katsayı proxy'si veya statik katsayı bağlantısı bulunmadı. Bu negatif sonuç internetin her köşesinin tarandığı iddiası değildir; eldeki yayımlanmış yolların sınırıdır.

## Bu görevde hazırlananlar

- Ayarlar → Kur kaynağı bölümünde yeni site bağlantısı ve değişiklik yapmayan erişim testi. 403, kullanıcının görebileceği kalıcı hata olarak gösterilir.
- `/api/kurlar/dene` yalnız deneme gövdesinde `sarrafiye` adayını kabul eder. Ayar kaydı bu türü kabul etmez; doğrulanmamış kaynak otomatik zamanlayıcıya geçemez.
- Katsayı HTTP yanıtı başarılı olsa bile bu işlem canlı fiyat aktarımını başarılı saymaz ve fiyat yazmaz. Bütünleşik canlı aktarım ayrıca doğrulanmalıdır.
  Hem 403 hem 200 yanıt senaryosunda API başarısız aktarım durumunu açıkça bildirir; başarılı bağlantı, kullanıma hazır fiyat beslemesi gibi gösterilmez.
- Eski Google kaynağı Ayarlar/Kurlar/Kur şeridinde açıkça eski tablo olarak adlandırıldı. Kur şeridinde altın ve döviz kaynağı ayrı gösterilir.
- Altın yenileme başarısız olduğunda önceki denemenin güncellenen listesi temizlenir; son kayıtlı fiyat ve tarihler korunur. Kurlar ekranı son başarılı okuma ile son denemeyi ayırır.

Üretim Sarrafiye canlı adaptörü **tamamlandı** (9 Ekim 2026). Katsayılar özel proxy yerine halka açık `bingol` sekmesinden, canlı fiyatlar sitenin yayımladığı socket'ten okunuyor; ayrıntılar ve doğrulama durumu `belgeler/41-sarrafiye-canli-socket-kaynagi.md` içinde.

## Tam aktarımın kapanış koşulu

Kaynak işletmecisinin izin verdiği Bingöl katsayı JSON'u veya aynı fiyatları veren belgeli veri yolu gerekir. Gerçek payload ile HAS/gram/çeyrek/yarım/tam/ata eşleşmesi, katsayı ve yuvarlama; kaynak zamanı/yaş politikası; aynı zamanla değişen fiyat, eski veri, eksik veya bozuk satır, kopma ve yeniden bağlanma davranışı doğrulanmalı. Atomik kayıt, mükerrer okumada geçmişin şişmemesi, ayar değişikliği/kapanış sonrası yazmama ve satışın kur/tutar onayı korunmalı. Eski kaynağın katsayılarıyla yeni siteye eşdeğerlik varsayılmamalı.

## Doğrulama

`tests/sarrafiye.test.ts`, `sarrafiye-arayuz.test.ts` ve mevcut Bingöl/TCMB/Trunçgil/kur bandı paketi: **6 dosya / 35 başarılı test**. `npm run typecheck` başarılı. Deneme API'sinin mevcut ayarları, fiyatları, tarihleri ve geçmişi değiştirmediği bellek içi DB ile doğrulandı. DOM testi fiziksel tarayıcı/piksel kontrolü veya Bingöl canlı fiyatlarının eşleşme kanıtı değildir. Tam paket/build sonucu ana görev tesliminde ayrıca kaydedilir.
