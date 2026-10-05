# Barkod ve okutma fiyatı çalışma standardı

2 Ekim 2026 · Kullanıcının amaç netleştirmesine göre prototip standardı. Resmî veya tüm kuyumcularca kabul edilmiş sektör standardı değildir.

## Bir kez kaydedilen bilgiler

- Fiziksel parça kimliği ve benzersiz barkod; model kimliği ayrı.
- Ürün türü, brüt gram, metal alaşımı gramı, milyem ve saflık kaynağı.
- Taş kökeni, konum, sahiplik ve satışa uygunluk.
- Fiyat kuralı: güncel has kur / manuel sabit tutar / bu ayara ait sabit gram fiyatı.
- Güncel has kur yönteminde sabit TL işçilik (ek bedel) ve tutarın anlamı. Taş veya başka bedel gerekiyorsa bu prototipte sabit ek bedelde açıkça anlaşılır; kapsamlı bileşen hesabı henüz yoktur.

Maliyet ile satış hesabı ayrı kalır. Kayıtlı fiyatın içinden işçilik/marj tahmin edilmez. Mevcut manuel kayıtlar korunur; güncel yönteme geçişte bir kez kural girilir.

## Her okutma

1. Okuyucu sabit kodu gönderir; Enter ile ürün bulunur.
2. Güncel kur kuralı kayıtlıysa gram, milyem ve işçilik ürün kaydından okunur.
3. Geçerli gösterge kur alınır veya 60 sn ortak önbellekten kullanılır. Kaynağı, TL/has gram birimi ve fiyat zamanı doğrulanır.
4. **Örnek fiyat = metal gramı × milyem / 1000 × has altın TL/g + sabit TL işçilik.**
5. Fiyat ve kullanılan girdiler ekranda otomatik gösterilir. Bir sonraki okuma için alan hazır kalır.

Okutma yeni ürün, stok çıkışı, ödeme, fiyat güncelleme veya satış değildir. Bilinmeyen kod, yalnız kayıt formu açar; onay olmadan stok yaratmaz. Sayımda bu fiyat sorgusu çalışmaz: orada okutma aynı kimliğin fiziksel görülmesini kaydeder.

Elle/sabit gram fiyatlı ürünün tutarı sabit olduğu açıkça gösterilir. Bu ürünlerden canlı kur hesabı bekleniyorsa kural bir kez güncel has kur olarak değiştirilir.

## Fiyat, etiket ve satış

Barkod fiyat taşımaz; fiziksel parçanın kimliğini taşır. Güncel kurla fiyatlanan ürün etiketi varsayılan olarak fiyat içermez. Aynı etiket kur değiştikçe kullanılabilir. Fiyat etikete basılırsa kayıt anı tutarı olarak belirtilir; kağıt üstündeki tutar kendiliğinden güncellenmez.

Örnek: 10 g metal, 750 milyem, 1.200 TL sabit işçilik. Has kur 5.000 TL/g ise 38.700 TL; 6.000 TL/g ise 46.200 TL. Aynı parça ve aynı barkod; tutarlar sadece varsayımsal görev denemesi.

Sepete güncel hesap alınabilir. Kesinleştirmede ürün uygunluğu, hesap tutarı, fiyat kuralı ve kur süresi kontrol edilir. Kur 5 dakikadan eskiyse yeniden okutma istenir; yeni fiyat sessizce kabul edilmez. Kesinleşen satış tutarı ve hesap/kur girdileri sabitlenir. Sonraki kur değişikliği eski satışı değiştirmez.

## Hata ve sınırlar

Bayat/eksik/yanlış birimli kur, eksik işçilik kuralı veya satılamayan parça için güncel satış fiyatı üretilmez. Önceki kayıt fiyatı güncelmiş gibi sunulmaz. Arka arkaya okutmada eski gecikmiş cevap yeni sonucu ezemez.

XAUS şu an yalnız gösterge fiyatı bağlantısıdır. Kaynak belgesine göre altın 60 sn, döviz dönüşümü 12 saate kadar önbelleklenebilir; bütünüyle anlık ticari kuyumcu kotasyonu değildir. Ticari kaynak, alış/satış yönü, ek fiyatlama biçimleri ve gerçek cihaz doğrulaması pilot öncesinde netleşmelidir. Sabit işçilik, yuvarlama ve 5 dakika geçerlilik bu prototipin varsayımlarıdır.
