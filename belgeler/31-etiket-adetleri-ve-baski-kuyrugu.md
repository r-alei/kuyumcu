# Etiket adetleri ve baskı kuyruğu

**Sonraki güncelleme:** Bu teslimde bellek içi olan seçim/adet kuyruğuna daha sonra aynı kullanıcı/sekmede yenileme devamı eklendi. Güncel depo politikası, filtreler ve 299 testlik doğrulama [32 numaralı kayıttadır](32-urun-filtreleri-sayfalama-ve-secim-devami.md). Aşağıdaki 295 test ve yenilemede temizlenme ifadeleri bu teslimin tarihsel durumudur.

Tarih: **7 Ekim 2026**. Kullanıcının “devam edelim” isteğiyle 28 numaralı devirdeki ürün başına etiket adedi/baskı kuyruğu işi tamamlandı. Mevcut sade altın/gümüş düzeni ve gerçek Code 128 üretimi korundu. Yeni sunucu endpoint'i, şema değişikliği veya canlı mağaza verisine yazma yapılmadı.

## Kullanım

1. Ürün listesi veya Barkod ve etiket ekranında ürün seçilir. Yeni seçim bir etiketten başlar.
2. Barkod ve etiket ekranındaki **Baskı kuyruğu** her ürünün adını/barkodunu ve değiştirilebilir adedini gösterir. Ürün başına 1–99 tam sayı, tek işte en çok 500 etiket kabul edilir. Bunlar arayüz iş sınırlarıdır; stok adedi değildir.
3. Kuyruk seçim sırasını korur. Arama filtresi veya menü geçişi kuyruktaki ürünleri silmez. Ürün tek tek çıkarılabilir; **Seçimi temizle** kuyruk ve adetleri temizler.
4. Önizleme bütün kopyaları aynı sırayla gösterir. Toplam ve yazdır düğmesi aynı kuyruktan hesaplanır. Sığmayan barkod veya hatalı adet varsa kısmi baskı yapılmaz; hata görünür, yazdır devre dışıdır.
5. Yazdır'a basınca ürünler API'den yeniden okunur. Etikette yer alan ad/barkod/gram/ayar değişmişse veya ürün silinmişse eski etiket basılmaz; güncel önizlemenin tekrar kontrol edilmesi istenir. Hata/bağlantı yokluğunda baskı başlamaz.
6. Baskı için ürünler, kopya sırası, ölçü, dükkân adı ve dpi bir kez kopyalanır. Hazırlık sırasında seçim/adet değiştirme ve ikinci kez yazdırma engellenir. Son etikete zorunlu yeni sayfa eklenmez.
7. Tarayıcının baskı penceresi açılır. Kuyruk pencere kapandığında otomatik silinmez: tarayıcı iptal ile gerçek baskı başarısını ayıramaz. Fiziksel çıkışı kontrol ettikten sonra kullanıcı kuyruğu temizleyebilir veya tekrar basabilir. Baskı hatasında kuyruk korunur ve uyarı gösterilir.

## Dosyalar

- `uygulama/src/web/EtiketKuyrugu.tsx`: seçim/adet bağlamı, sıralı kuyruk ve iş sınırları. `App.tsx` içinde kullanıcı kapsamına bağlıdır; başka kullanıcıya taşınmaz.
- `uygulama/src/web/sayfalar/Urunler.tsx`: kompakt kuyruk, adet, çıkarma, toplam, önizleme ve son ürün kontrolü.
- `uygulama/src/web/Etiket.tsx`: var olan gerçek barkod çizimi; tekrarlar ürün id + sıra ile ayrı etiketlerdir.
- `uygulama/src/web/calisma.css`, `stil.css`: kuyruk yerleşimi ve son etiket sayfa sonu kuralı.

Kuyruk **aynı uygulama oturumunda bellektedir**. Menü geçişi korunur; sayfa yenilemesinde veya çıkışta temizlenir. Yenilemeden sonra ürün seçiminin devamı 28 numaralı devirde ayrı açık iştir. Yazıcı sürücüsünün iş kuyruğu veya otomatik yazıcı bağlantısı uygulanmadı; baskı tarayıcı üzerinden yürür. Fiş/stok/para hareketi oluşturulmaz.

## Kanıt ve sınırlar

`tests/etiket-kuyrugu.test.ts` gerçek Fastify API, bellek içi SQLite ve React DOM ile dört senaryo doğrular: iki ürün için 2+3 kopyanın önizleme/baskı sırası ve çift tıklama; boş/sıfır/kesirli/büyük adet ve 500 iş sınırı; başka işlemle değişen ürünün eski etiketini engelleme; silinen ürün ve baskı penceresi hatasında güvenli kuyruk. Mevcut ürün/etiket/arayüz testleriyle **4 dosyada 24 test** başarılıdır.

`npm test`: **37 dosyada 295 test başarılı**. `npm run build` başarılıdır; JS **537,95 kB**, gzip **152,18 kB**. 500 kB bölüm uyarısı sürer. Test işçisi 2, süre sınırları değiştirilmedi.

Bu görevde 127.0.0.1 üzerindeki 8787 ve 5173 adreslerinden ana sayfa alınamadı; çalışan uygulamada yeni sürümün etkinliği doğrulanmadı. Sunucu elle başlatılıp/durdurulmadı. Tarayıcı otomasyonunun önceki yönetici engeli aşılmadı. DOM sonucu piksel/mobil veya gerçek baskı sonucu değildir. Fiziksel yazıcı seçimi, sürücü ölçeği, kağıt ölçüsü, okuyucuyla okutma ve gerçek cihaz kuyruğu hâlâ açıktır. Commit/push yapılmadı.
