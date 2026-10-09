# Tek ekranda bütün kurlar ve fiyat değişim vurgusu

9 Ekim 2026. Kullanıcı üst fiyatları büyütmeyi, ek başlıkları ve yinelenen saatleri kaldırmayı, her değişimde yeşil/kırmızı vurgu ve bütün fiyatları kaydırmadan okuyabileceği bir görünüm istedi. Ardından Bingöl ekran görüntüsüyle uzun tek sütunlu listenin de uygun olmadığını belirtti; arama/filtre istemedi.

## Son görünüm

Üst şeritte yalnız Gram Altın / Dolar / Euro adı, büyük alış ve satış bulunur. Fiyat yazıları önceki 17–25 px yerine 25–42 px, kalem adları 15 px. Kaynak başlığı ve “Tüm fiyatlar” metni kaldırıldı; fiyatlara tıklamak Kurlar'ı açar. Tek saat, son kaynak fiyatının Türkiye saatindeki HH:mm:ss değeridir; her kaleme ayrı saat eklenmez. Bağlantı sağlığı tek noktanın erişilebilir açıklaması ve araç ipucundadır; bayat/eksik fiyat uyarıları korunur.

Kurlar ekranı tek HTML tablodur. En az 930 px içerik genişliğinde yan yana üç alış/satış bloğu: Ürünler + Piyasa 9 kalem, Sarrafiye + Reşat 8 kalem, Bilezik 7 kalem. **24 kalem toplam 9 görsel satırda**. Başlık yalnız Kalem / Alış / Satış'tır. Arama, filtre, grup düğmeleri, üst sayfa başlığı ve ayrı kartlar kaldırıldı. Duyuru varsayılan kapalı ayrıntı alanındadır; fiyatları aşağı itmez.

İçerik alanı ResizeObserver ile ölçülür; 620–929 px'de iki blok, daha dar alanda bir blok. Okunabilirliği korumak için dar cihazlarda dikey kaydırma olabilir; her ekran boyutunda 24 kalemin tek ekrana sığdığı iddia edilmez. İlk masaüstü düzeni ve bütün kalemlerin korunması DOM testli; gerçek tarayıcı piksel kontrolü yapılmadı.

## Değişim davranışı

Alış ve satış bağımsız karşılaştırılır. Görünen hassasiyette yeni fiyat yükseldiyse yeşil, düştüyse kırmızı 0,8 saniyelik vurgu ve yön oku; son yönün yazı rengi korunur. Peş peşe aynı yöndeki her gerçek değişimde animasyon yeniden başlar. Aynı fiyatın farklı kaynak saatiyle tekrar gelmesi, görünmeyen alt hassasiyet farkı veya ilk veri yüklemesi sahte hareket üretmez. Erişilebilirlik için azaltılmış hareket tercihinde animasyon yerine renk/ok korunur.

Değişim önceki görünen fiyata göredir; günlük yüzde veya kaynaktan alınmamış bir eğilim değildir. Eski fiyat/zaman, kur onayı, Decimal hesapları, muhasebe birimleri, transaction, geçmiş ve kaynak doğrulaması değiştirilmedi.

## Canlı kontrol ve kanıt

Kamuya açık Bingöl sayfası tekrar okundu. Gerçek socket → uygulama adaptörü → **bellek içi SQLite + gerçek yerel HTTP SSE istemcisi** ile 20 saniyelik ölçüm:

- Socket'ten 21 olay; 24 kalem içeren 17 SSE paketi.
- 12 farklı genel fiyat durumu; üstteki üç kalemde 4 farklı fiyat durumu.
- 16 eşleştirilmiş teslimde adaptörün mesajı alması ile yerel HTTP istemcisinin SSE paketini okuması: medyan **2,18 ms**, en fazla **4,84 ms**.
- Son hata yok. Bu yerel test hattının ölçümüdür; çalışan mağazanın oturumlu tarayıcısındaki ağ/çizim gecikmesi değildir. Socket olaylarının her biri mutlaka görünür fiyat değişikliği içermez; başlangıçta eksik taban birikimi ve aynı fiyat tekrarları ayrı durumlardır.

Fiyatlar 10 saniye bekletilmiyor. 10 saniyelik sorgu/nabız yedek sağlık davranışıdır. Önceden eklenen 100 ms aralıklı SSE → React DOM testi de bu sürümle yeniden geçti. Gerçek tarayıcı otomasyonuna ilişkin yönetici kısıtlaması aşılmadı.

Doğrulama: 4 dosyada **35 test** başarılı; `npm run build` başarılı. Yeni 4 test alış/satış ayrı yön, aynı fiyatta yeniden yanmama, art arda artışta yeniden vurgu, görünmeyen fark/eksik veri, tek tablo/seçeneksiz görünüm ve 3/2/1 düzende kalem koruma/ResizeObserver temizliğini kapsar. Tam test paketi bu görsel değişiklik için tekrar çalıştırılmadı; en son tam paket kanıtı 45'tedir.

Yaşayan mağaza verisine doğrudan yazılmadı; mevcut sunucu elle yeniden başlatılmadı. Geçici gerçek ağ ölçüm betiği kaldırıldı. Fiziksel/saha/piksel doğrulaması açık.
