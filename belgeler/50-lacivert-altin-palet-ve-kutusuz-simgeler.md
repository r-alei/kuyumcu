# Lacivert–altın palet ve kutusuz simgeler

9 Ekim 2026. Kullanıcı 49 numaralı teslimin yeterince belirgin olmadığını; soluk sarıyı, çok beyaz yüzeyleri, ayrı gri üst şeridi, uyumsuz renkleri ve kutulu etiketleri beğenmediğini söyledi. Gönderdiği “Stok düzeltme” görseli Fişler'deki fiş türü etiketidir; işlem düğmesi değildir. Bu geri bildirim, 48–49'daki açık yan menü/pastel simge zemini kararlarının yerine geçer.

## Renk araştırması ve karar

Resmî kaynaklar doğrudan okundu:

- [Atlassian — Color](https://atlassian.design/foundations/color/): doygun vurgu renkleri ile nötr yüzeylerin ayrılması; marka, bilgi, başarı ve tehlikenin anlamlı rolleri; renkleri ortak değişkenlerle uygulama.
- [IBM Carbon — Color overview](https://www.carbondesignsystem.com/building-blocks/foundations/color/overview): yüzeylerin katmanlarla ayrılması; ana eylem renginin tutarlı kullanılması; ek renklerin amaçlı ve sınırlı olması.

Bu kaynaklar belirli bir kuyumcu paletini önermez. Aşağıdaki palet, kullanıcının beyaz/pastel eleştirisine göre proje için seçildi; göz yorgunluğunun klinik olarak azaldığı iddia edilmez.

| Rol | Renk | Uygulama |
| --- | --- | --- |
| Koyu lacivert | `#142b40` | Sol menü ve üst kur şeridi tek çerçeve |
| Doygun altın | `#f5b400` | Ana düğmeler, aktif menü, vurgu |
| Parlak altın | `#ffc233` | Koyu zemindeki fiyatlar ve seçili alan sekmesi |
| Gümüş zemin | `#dce4ec` | Sayfa çalışma alanı |
| Gümüş yüzey | `#eef2f6` | Panel, tablo, özet; saf beyaz yerine |
| Ana metin | `#172f43` | Açık yüzeyde metin |
| İkincil metin | `#4c6275` | Açıklamalar ve tarih |
| İşlem mavisi | `#155cb0` | İkincil işlem simgeleri |
| Yeşil / kırmızı | `#006953` / `#bc303f` | Finansal yön ve hata; koyu şeritte ayrı parlak karşılıklar |

Renk kaynağı `degiskenler.css`; ortak görünüm `ortak-tasarim.css`. Kurların eski hardcoded soluk altın/sarı ve beyaza yakın özel renkleri de ortak değişkenlere taşındı. Eski `altin-acik` adı geriye uyumlu seçim yüzeyi olarak gümüş/maviye bağlandı; soluk sarı değildir. Marka ve durum vurguları doygundur; geniş yüzeyler nötr tutulur.

## Uygulama

- Yan menü ve üst kur şeridi aynı lacivertte. Seçili menü doygun altın, koyu zemindeki fiyatlar parlak altın. Canlı fiyat artış/azalış renkleri ve veri akışı korunur.
- Mağaza/Muhasebe seçimi kutusuz alt çizgili bağlantı olarak kalır; seçili bağlantı koyu zeminde altınla ayrılır.
- Genel panel ve kartlar saf beyaz yerine gümüş yüzeye, çalışma alanı daha belirgin gümüş zemine geçti. Baskı etiketi/fişin beyaz kâğıt yüzeyi ve ölçüsü bu ekran tasarımına çevrilmedi.
- `RenkliSimge` pastel kare kutusunu kaybetti; daha belirgin çizgili doygun simge oldu. Mor/mavi/yeşil pastel kutular kaldırıldı; ortak altın/mavi/yeşil rolleri kullanılır. Raster kategori ve sayfa görselleri korunur.
- Fiş türleri kutulu rozet yerine türüne özgü simge + düz metin: stok düzeltme, stok giriş, ölçü, satış, alış, tahsilat, kasa, POS, transfer, iade ve iptal ayrı simgelidir. Salt bilgi etiketi düğmeye dönüştürülmedi.
- `SimgeIslem` kutusuz ikincil işlem bileşeni eklendi. Ürünlerde Düzenle/Stok düzelt/Sil; fişlerde Ayrıntı/Fişi göster/İptal et/Yenile; hesap kartlarında Düzenle gerçek simge düğmeleri oldu. Yardım metni `title`, erişilebilir ad `aria-label`, ekran okuyucu metni, disabled, tıklama ve klavye davranışı korunur. Fiş ayrıntısı açık durumu `aria-expanded` ile sürer.
- Genel rozetler ve cari bakiye etiketlerinin dolguları kaldırıldı; miktar/yön metni korunur. Mal alışı toplamı lacivert yüzeyde altın tutarla ayrılır; kasa hareket/sayım bölüm başlıkları simgelidir.

## Doğrulama ve sınırlar

- `npm test`: **56 dosya / 431 test başarılı**, mevcut iki işçi ve süre sınırlarıyla. Yeni görsel kuralları aynalayan test eklenmedi; mevcut ürün düzenleme/silme, fiş, cari ödeme ve muhasebe senaryoları simge düğmeleriyle çalıştı.
- `npm run build`: başarılı. Son renk ve bölüm başlığı düzenlemesinden sonra yeniden başarılı.
- Paletin temel renk çiftleri sRGB kontrast formülüyle hesaplandı: ana metin/yüzey 12,25:1; ikincil metin/yüzey 5,64:1; koyu menü/açık metin 13,23:1; altın düğme/lacivert metin 7,87:1; işlem mavisi/yüzey 5,85:1. Bu ölçümler bütün uygulamanın erişilebilirlik denetimi değildir.
- Çalışan `127.0.0.1:8787` ana sayfası yeni derlenmiş JS/CSS yollarını sundu; sunulan CSS'de lacivert ve yeni altın değişkenleri doğrulandı. 5173 de HTTP yanıtı veriyor. Bu, ekranda eski dosyanın sunulmadığına yönelik HTTP kanıtıdır; gerçek tarayıcı piksel kontrolü değildir.
- Gerçek tarayıcı/piksel ve mobil görünüm doğrulanmadı; önceki yönetici politikası engeli aşılmadı. Fiziksel okuyucu/yazıcı ve saha mutabakatı açık.
- Canlı veri, parola, kur kaynağı ve çalışan sunucu süreci değiştirilmedi. Finansal kurallar, onaylar, transaction, tekrar koruması ve roller korunur.
