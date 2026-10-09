# Kur tablosunda parlak piyasa renkleri

9 Ekim 2026. Kullanıcı kur tablosundaki sarı/kırmızı/yeşili yeterince belirgin bulmadı; açık/parlak yeşil ve tam kırmızı istedi.

- Artış `#32ff32`, düşüş `#ff0000`, sabit fiyat sarısı `#ffd600` olarak ayrı kur değişkenlerine alındı.
- Bingöl kur tablosu, parlak yeşilin açık yüzeyde kaybolmaması için koyu lacivert `#102435` yüzeye geçti. Grup/kalem başlıkları açık gümüş, çizgiler lacivert-gümüş; satış kolonu aynı lacivert ailesiyle ayrılır. Yeni kutu eklenmedi; yerleşim ve 24 kalem düzeni korunur.
- Üst üç kur aynı piyasa renklerini kullanır. Genel uygulamanın başarı/hata, menü ve düğme paleti değiştirilmedi.
- Yukarı/aşağı okları, fiyat yönünün korunması, gerçek yeni fiyat geldiğinde kısa vurgu ve azaltılmış hareket tercihi devam eder. Vurgu animasyonunun renkleri yeni yeşil/kırmızıyla eşleşir.
- `npm run build` başarılı. Hedefli `kurDegisimi`, `kurSeridi`, `sarrafiye-arayuz`: **3 dosya / 15 test başarılı**. Bütün test paketi bu yalnız renk düzenlemesinde tekrar çalıştırılmadı; son tam paket 50 numaralı teslimde 431 testtir.
- Gerçek tarayıcı/piksel kontrolü yapılmadı. Canlı mağaza verisi, kur kaynağı ve çalışan sunucu süreci değiştirilmedi.
