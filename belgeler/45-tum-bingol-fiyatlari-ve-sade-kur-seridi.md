# Bingöl piyasa kalemleri ve sade üst şerit

9 Ekim 2026. Kullanıcının önce bütün site fiyatlarını istemesi, ardından üst şeridi Gram Altın / Dolar / Euro ile sınırlandırması esas alındı.

## Son davranış

- Üst şerit yalnız **24 Ayar Gram Altın, Dolar, Euro** içerir. Her birinde alış ve satış aynı büyüklükte, etiketli gösterilir. Grup seçimi ve önceki/sonraki düğmeleri kaldırıldı.
- Kurlar ekranında **24 fiyat satırı**: taban kur + katsayı tablosundaki 16 kalem + 40/35/30/25/20/15/10 gram bilezik. Ürünler, Sarrafiye, Piyasa, Reşat, Bilezik grupları; kalem araması. Sitenin PİYASA/PİYASA2 bölümleri tek Piyasa grubunda toplanır. Ons USD/ons, diğer fiyatlar TL gösterilir; gösterim hassasiyetleri sitenin 0/1/2/3 hane kurallarını izler.
- Bingöl ekranında eski sekiz işlem birimli tablo, ayrı “kaynağın diğer fiyatları”, manuel kur düzenlemesi ve uzun kaynak metinleri gösterilmez. Ayarlar'daki eski CSV/Dernek/TCMB/Trunçgil sağlayıcı seçenekleri ve önizleme/eşleştirme tablosu kaldırıldı. Bingöl seçimi eski kurulumlarda ancak Ayarları kaydet ile etkinleşir; yaşayan mağazada 44'te zaten etkinleştirilmişti.
- Kamuya açık tablodaki dernek duyurusu güvenli React metni olarak gösterilir; HTML çalıştırılmaz. Reklamlar, site tema düğmeleri, il bağlantıları ve arşiv sayfaları piyasa verisi değildir, uygulamaya kopyalanmadı.
- Eski kaynak adaptörleri ve kaynak Bingöl olmayan kurulumların eski ekranı uyumluluk için kodda korunur; geçmiş kayıtlar silinmez. Bu mağazanın etkin Bingöl görünümünde kullanılmazlar.

## Akış ve hesap

Bilezik fiyatı, önce yuvarlanmış tek gram fiyatının katı değildir: sitenin yaptığı gibi ham taban × Burma katsayısı × gram, ardından en yakın 5 TL. İşlem birimleri hâlâ sekiz adettir; Ons/Bilezik gibi bilgi satırları muhasebe birimi yapılmadı. Mağaza makası işlem fiyatlarına uygulanmaya devam eder; piyasa ekranı ve üst şerit doğrudan site hesabını gösterir.

ALTIN, USDTRY, EURTRY ve ONS kendi kaynak saatlerini taşır. Ons'un tablo yedeğine canlı zaman uydurulmaz. Yalnız ons değiştiğinde de SSE bildirimi gönderilir; bunun için sahte finansal kur kaydı veya geçmiş eklenmez. Geçersiz/bayat/geri giden/çelişen mesaj kontrolleri korunur.

Fiyatlar socket olayı geldikçe sunucuda işlenir ve **bekleme zamanlayıcısı olmadan SSE ile arayüze gönderilir**. 10 saniyelik HTTP sorgusu ve SSE nabzı yedek/sağlık içindir; fiyat yayın aralığı değildir. Kaynak fiyatı değişmedikçe ekranda aynı fiyat görünmesi normaldir. Ağ/tarayıcı koşullarından bağımsız tam gecikmesizlik iddiası yoktur.

## Kanıt

- Kaynak: https://bingol.sarrafiye.net/ sayfasının 9 Ekim tarihli normal HTTP GET ile okunan `buildDOMStructure` / `updateTableValues` kodu. Google `bingol` CSV ve kamuya açık Harem socket'i 41–44'te belgelenen yöntemle okunuyor. Özel proxy erişim kısıtlaması aşılmadı.
- Gerçek ağ + **bellek içi DB** ile 20 saniyelik kontrol: 16 ürün, 24 gösterim satırı, 23 olay; her olayın 24 fiyatı ayrı native JavaScript hesaplarıyla karşılaştırıldı. **23 eşleşme, 0 uyuşmazlık, 13 farklı fiyat durumu**, duyuru mevcut, adaptör hatası yok. Beklenen değerlerde uygulamanın fiyatHesapla fonksiyonu kullanılmadı. Bu, tarayıcıda site ekranının piksel/fiyat okuması değildir. Geçici kontrol betiği kaldırıldı.
- Tam paket: **55 dosya / 422 test**, 43,33 saniye; işçi/süre sınırları değişmedi. Son üst şerit sadeleştirmesi ve yeni akış testinden sonra **3 dosya / 31 test** ve `npm run build` başarılı. Tam paketin 422 sayısı son eklenen bir DOM testinden önceki çalıştırmaya aittir.
- Yeni regresyonlar: 24 satır/grup/gram hesabı, eksik Ons zamanının canlı sayılmaması, yalnız Ons olayında bildirim ve finansal geçmiş koruma, gerçek HTTP SSE'de bilgi satırı güncellemesi, güvenli duyuru, üç üst kalemde altı alış/satış değeri, eski fiyatın Bingöl diye gösterilmemesi.
- Son DOM testi: 100 ms aralıklı kaynak zamanlarına sahip iki SSE paketi, ek HTTP sorgusu yapmadan hem Gram Altın üst alış/satış alanını hem tam listeyi değiştirir. Bu test gerçek ağ gecikmesi ölçümü değildir.

Yaşayan DB'ye bu görevde doğrudan ayar/veri yazılmadı. Çalışan sunucu elle durdurulmadı/başlatılmadı. Tarayıcı piksel/mobil/saha doğrulaması açık; yönetici politikasıyla engellenmiş tarayıcı otomasyonu kullanılmadı. API rotaları ve app.ts değişmedi; API envanter hash'i değişmedi.
