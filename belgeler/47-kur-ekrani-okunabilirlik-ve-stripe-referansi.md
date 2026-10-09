# Kur ekranında okunabilirlik ve Stripe referansı

9 Ekim 2026. Kullanıcı, önceki tek tablo görünümünü iç içe ve seçmesi zor buldu; Stripe gibi modern bir finans uygulamasını referans alarak kendi tasarım yargımızla temiz bir sonuç istedi. Ekli diğer AI değerlendirmesi tasarım girdisi olarak okundu; oradaki rakamlar/ürün karşılaştırmaları doğrulanmış gerçek kabul edilmedi.

## Karar ve uygulama

Kök görsel sorun, aynı yatay satır çizgisine oturan üç bağımsız fiyat grubunun birbirine karışmasıydı. Önceki 9 kolon, 24 px'lik gerçek boşluk sütunlarıyla ayrıldı. Tek HTML tablo / tek ekran ilkesi, 24 kalem ve geniş ekranda 9 veri satırı korunuyor; her blok kendi colgroup başlığına sahip:

- Altın ve piyasa: önce ürün fiyatları, sonra taban kur / Ons / USD / EUR.
- Sarrafiye ve Reşat: işlem kalemleri ve Reşat fiyatları.
- Bilezik: yedi gram seçeneği.

Grup başlıkları 18 px; kalem adları sabit okunabilir alt sınırla 16–19 px, fiyatlar 16–22 px. Önceki 12 px'e kadar inen kalem yazısı kaldırıldı. İçerik genişliği üst sınırı bu ekranda kaldırılıp boş alan fiyatlara verildi. Konteyner genişliğine göre yazı boyutu ölçeklenir; dar alanlarda mevcut 2/1 blok davranışı sürer. Fiyatların sağ hizası ve eşit genişlikli rakamları korunur. Yön oku için sürekli yer ayrılır; yeni ok fiyat hizasını oynatmaz.

Üç grubun üzerinden kesintisiz geçen yatay çizgiler kaldırıldı. Satır ayırıcıları kendi grupları içinde soluktur; grup geçişlerinde boşluk, satış sütununda çok hafif altın yüzey bulunur. İsimler koyu, ikincil kolon başlıkları gümüş grisidir. Tek beyaz yüzey, sakin kenarlık ve küçük gölge; Stripe'ın mor markası uygulamaya kopyalanmadı. Arama/filtre, ek slogan ve ürün başına kart eklenmedi. Üst üç büyük alış/satış ve tek kaynak saati korundu.

Bu, kur ekranında uygulanan yerel düzenlemedir; muhasebenin bütün tasarım dilinin veya tüm CSS katmanlarının yenilendiği iddia edilmez. Diğer muhasebe tasarım incelemesi `46-tasarim-dili-incelemesi-muhasebe.md` ayrı kayıttır.

## Referans ve ölçüm sınırı

- Stripe'ın resmi [erişilebilir renk sistemi açıklaması](https://stripe.com/blog/accessible-color-systems): metin/ikon kontrastını tutarlı tutma ilkesi. Yazı **15 Ekim 2019** tarihlidir; güncel Dashboard piksel ölçümü gibi sunulmadı.
- [Stripe Payments](https://stripe.com/payments) ve [Dashboard basics](https://docs.stripe.com/dashboard/basics) resmi sayfaları 9 Ekim'de okundu. Oturumlu Stripe ekranları işletilmedi. Görsel hiyerarşi/boşluk uyarlaması bizim tasarım kararıdır; “Stripe'ın güncel tablo satırı kesin 40–44 px” gibi kanıtsız ölçü kullanılmadı. Bu uygulamada seçilen temel veri satırı 48 px'tir; uzun isim/uyarı gerektiğinde büyüyebilir.

Yerel hesapta seçilen renk çiftleri: isim/beyaz 12,95:1; ikincil başlık/açık gri 4,55:1; satış/altın yüzey 6,26:1. Yeşil ve kırmızı vurgu için örnek beyaz üzerindeki birleşik başlangıç zeminiyle 5,11:1 / 4,65:1. Bu hesap bütün arayüzün erişilebilirlik sertifikası değildir. Hareket azaltma tercihinde animasyon kapanır; yön rengi/oku kalır.

## Doğrulama

- `sarrafiye-arayuz`, `bingol-fiyat-hareketi`, `arayuz`: **3 dosya / 31 test** başarılı. Tüm 24 kalem, tek tablo, üç grup başlığı, boşluk sütunları, arama/filtre yokluğu, alış/satış ayrı canlı yön, tekrar fiyatın yanmaması, peş peşe değişimde yeniden vurgu ve 100 ms SSE → DOM davranışı korunur.
- `npm run build` başarılı. Finansal hesap/kaynak/socket/SSE/veri tabanı kodu değiştirilmedi; yeni canlı ağ gecikmesi ölçülmedi. En son gerçek ağ kontrolü 46 numaralı kur teslimindedir.
- Gerçek tarayıcı piksel/cihaz kontrolü hâlâ açık. Önceden engellenmiş tarayıcı otomasyonunun başka araçla aşılması denenmedi. Bu yüzden her cihazda kesin sığma veya nihai görsel onay iddiası yoktur.

Yaşayan veriye/hesaplara dokunulmadı; mevcut sunucu elle yeniden başlatılmadı. Başlangıçta bulunan ayrı muhasebe incelemesi değişiklikleri korunmuştur.
