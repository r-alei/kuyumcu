# Kuyumcu iş günü: senaryolar ve somut bulgular

8 Ekim 2026. Kullanıcının “devam et” talebiyle 38 numaralı değerlendirmedeki ilk zincir yürütüldü. Genel tek şubeli perakende kuyumcu senaryoları esas alındı; belirli kişinin defter alışkanlığı referans alınmadı. Yeni otomatik inceleme `uygulama/tests/kuyumcu-is-gunu.test.ts` içindedir. Gerçek Fastify istekleri `app.inject` ile ve bellek içi SQLite ile çalışır; canlı veri ve çalışan sunucuya dokunulmadı.

## Yöntem ve sonuç

Beklentiler uygulama raporundan kopyalanmadı: alış, satış, ödeme ve gider tutarlarından bağımsız sabitler belirlendi; rapor, fiş, stok ve cari sonuçları bunlarla karşılaştırıldı. Test tarihleri 5–7 Ekim 2026'dır; piyasa fiyatı veya gerçek mağaza verisi değildir. Yeni beş senaryo mevcut davranış ve kapsam sınırlarını kanıtlar; desteklenmeyen akışın testi geçmesi o akışın karşılandığı anlamına gelmez.

Temel zincirde hesap uyuşmazlığı bulunmadı. Üç iş akışı ihtiyacı ortaya çıktı. Bu sonuç tüm kuyumculuk işlemlerinin hatasız olduğuna veya saha yeterliliğine genellenmez.

## 1. Alış → karma satış → tahsilat → POS → iade → kapanış

Başlangıç nakdi 10.000 TL. İki ürünün alış bedeli 1.000 ve 2.000 TL; ortak masraf 30 TL. Maliyetler 1.010 ve 2.020 TL. Tedarikçiye önce 500, sonra kalan 2.500 TL ödenir. Ürünler 1.400 ve 2.600 TL'ye birlikte satılır: 1.000 nakit, 1.500 POS, 1.500 müşteri borcu. Borç bankadan tahsil edilir ve ilgili satışa tahsis edilir. İşletme gideri 100 TL.

| Kontrol | Bağımsız beklenti | Sonuç |
| --- | --- | --- |
| İlk gün kasa | 10.000 − 500 − 30 − 2.500 + 1.000 − 100 = 7.870 TL | Eşleşti |
| İlk gün banka / POS | Banka 1.500; bekleyen POS 1.500 TL | Eşleşti, iki kez sayılmadı |
| İlk gün faaliyet sonucu | 4.000 − 3.030 − 100 = 870 TL | Eşleşti |
| İkinci gün POS yatışı | Brüt 1.500 − komisyon 30 = net 1.470 TL | Eşleşti |
| İkinci gün ilk ürünün iadesi | Stok +1, maliyet dönüşü 1.010, müşteri alacağı 1.400 TL | Eşleşti |
| İade bedelinin bankadan ödenmesi | 1.500 + 1.470 − 1.400 = banka 1.570 TL | Eşleşti |
| İkinci gün faaliyet sonucu | −1.400 + 1.010 − 30 = −420 TL | Eşleşti |
| İki gün toplam faaliyet sonucu | 870 − 420 = 450 TL | Eşleşti |
| Varlık/maliyet çapraz kontrolü | Kasa 7.870 + banka 1.570 + kalan ürün maliyeti 1.010 − başlangıç 10.000 = 450 TL | Eşleşti; bu senaryoya özel, genel bilanço iddiası değil |
| Müşteri / tedarikçi bakiye | İkisi de sıfır | Eşleşti |
| İlk kapanışın değişmezliği | İkinci gün işlemleri eski kopyayı değiştirmez | Eşleşti |
| İki günlük para sayımı | Kasa ve banka farkları sıfır | Eşleşti |
| Üçüncü gün iade ürününün tekrar satışı | Eski maliyet 1.010 korunur; 1.400 satıştan fark 390 TL | Eşleşti |

İade bedelini cariye yazıp ayrı banka ödemesiyle kapatma mevcut desteklenen yoldur; tek işlemde her özgün ödeme kanalına otomatik dağıtım olduğu iddia edilmez.

## 2. Tahsilat var, satış kalemi hâlâ gecikmiş: kullanım ihtiyacı

1.000 TL vadeli satış tamamen tahsil edildi; normal Cariler → Al/ver formunun gönderdiği gibi `tahsisler` olmadan kayıt yapıldı. Toplam cari bakiye sıfır oldu. Ertesi gün açık kalemlerde satış +1.000 TL ve tahsilat −1.000 TL kaldı; satış vadesi geçmiş göründü. Manuel mahsup sonrası ikisi sıfırlandı; kasa ve toplam bakiye değişmedi.

Bu, toplam para hesabının yanlışlığı değildir. Eşleştirilmemiş ödeme gerçekten avans veya başka borca ait olabilir; kullanıcı adına sessiz FIFO eşleştirmesi yapılmamalı. Fakat standart tahsilat formu hangi borcun kapandığını seçtirmiyor; bunun için ikinci panelde ayrı işlem gerekiyor. Çok sayıda tahsilatta fazladan iş ve yanlış gecikme yorumuna neden olabilecek kullanım ihtiyacı var. API aynı işlemde tahsisi zaten destekliyor.

**Önerilen kapanış ölçütü:** Tahsilat/ödeme sırasında aynı birimde açık borçları seçme, kısmi tutar tahsisi ve kalan avansı açık gösterme. Önce önizleme, sonra tek transaction. Kullanıcı tahsis yapmazsa “bakiye sıfır” ile “açık kalemler eşleşti” farklı durumlar olarak anlatılmalı. Mevcut mahsup/iptal izleri korunmalı.

## 3. HAS borcunu TL ile ödeme: öncelikli eksik iş akışı

3.000 TL'lik satış, özgün 3.000 TL/HAS satış kuru ile 1,000 HAS borç oluşturdu. Ertesi gün temsili kur 6.000 TL/HAS oldu. Aynı cariden 6.000 TL tahsilat girildi. Sonuç: kasa doğru biçimde +6.000 TL arttı, cari **+1,000 HAS ve −6.000 TL** olarak kaldı. Aynı birimli mahsup bu iki kalemi kapatmayı reddetti ve kısmi değişiklik bırakmadı.

Bu iki kaydın birbirine otomatik çevrilmemesi mevcut birim güvenliğinin doğru davranışıdır. Ancak “altın borcunu para ile kapatma” işi için karşılığı onaylanmış bir dönüşüm/kapama komutu yoktur. Mevcut HAS tahsilatı fiziksel altın stokunu artırır; TL alınmışken onu kullanmak gerçekte gelmemiş altın yaratır. Gerçek olmayan açılış/düzeltme fişleriyle borcu kapatmak çözüm değildir. TRY–USD/EUR gibi diğer birimler için de her kombinasyon test edildi iddiası yok; burada kanıtlanan HAS–TRY senaryosudur.

**Önerilen kapanış ölçütü:** Borç birimi/miktarı, gerçek alınan ödeme birimi/tutarı, üzerinde anlaşılmış kur ve varsa kalan borç/avans tek önizlemede gösterilmeli. Borç ve gerçek kasa/banka hareketi birlikte kaydedilmeli, fiziksel altın hareketi oluşmamalı. Beklenen bakiye/kur, tekrar koruması, yetki ve ters işlem denetlenmeli. Tarihsel satış geliri yeniden yazılmamalı; ortaya çıkan gerçekleşmiş farkın raporlama politikası açık belirlenmeli. Kurun hangi tarafının kullanılacağı ve anlaşmalı kur sınırı bu incelemede uygulama kararı olarak belirlenmedi.

Ayrı pozitif senaryoda 1,000 HAS borcu, kur değiştikten sonra **fiziksel 1,000 HAS** ile tahsil edildi; ürün iadesi özgün miktarla cariye yazılıp aynı altın geri verildi. Stok, cari, nakit ve tarihsel faaliyet sonucu doğru kapandı. Desteklenen yol ile eksik TL kapaması birbirinden ayrıldı.

## 4. Hurda karşılığı satış ve hurdanın sonraki çıkışı

10.000 TL ürün satışı: 2 g × 910/1000 × 4.000 TL/HAS = 7.280 TL hurda karşılığı; 50 USD × 40 = 2.000 TL; kalan 720 TL nakit. Kasa 10.720 TL ve 50 USD oldu, 2 g/910 milyem hurda stoğu oluştu. Ürünün 8.000 TL maliyetiyle tarihsel satış farkı 2.000 TL olarak eşleşti.

Sonraki hurda satışı Tezgâh API'sinde açıkça reddedildi: “Hurda / has partisi tezgâhtan satılmaz.” Ret fiş veya stok değişikliği bırakmadı. Desteklenen alternatif Cariler → Hurda ver ile tedarikçiye fiziksel çıkıştır. 2 g hurda çıktı, 1,820 HAS alacak oluştu; önceki 8.000 TL tedarikçi borcu ayrı kaldı. Faaliyet raporu bu teslimi satış geliri/maliyeti olarak işlemedi. Takasla alınan hurdanın alış maliyeti kaydı da mevcut değil.

Bu, stok teslimi/metal borç hesabı için kullanılabilen bir akıştır. Hurdanın rafineriye/toptancıya bedel karşılığı satılması, farklı milyemle sonuçlanması ve bedelin TL veya HAS ödenmesiyle oluşan ticari sonucun tamamını karşılamaz. Bu işlem için “hurda satışı da zaten var” denemez. Fiyat/hassasiyet/fire/tahsilat politikası belirlenmeden genel gider veya stok düzeltmesiyle ticari sonuç uydurulmamalı.

**Önerilen kapanış ölçütü:** Gerçek alınan hurda karşılığının ve metal miktarının izlenebilir maliyet temeli; toptancıya çıkış, anlaşılmış bedel, tahsilat/borç mahsup ve bilinen/bilinmeyen sonuç ayrımı. Fiziksel teslim ile satış ve rafineri dönüşümü tek kavram olarak birleştirilmemeli. Bu geliştirme şu görevde yapılmadı.

## Öncelik ve kapsam

1. HAS borcunun gerçek TL/döviz ödemesiyle kontrollü kapaması: para ve altının ayrı tutulduğu günlük işte eksik olan mali komut.
2. Normal tahsilat/ödeme formunda açık borç seçimi ve tahsis: altyapı mevcut, günlük kullanım bağlantısı eksik.
3. Hurda alış/çıkış/ticari sonuç modeli: sektör akışının mevcut kapsam sınırı; daha geniş tasarım gerektirir.

Kullanıcı iş akışlarının incelenmesini istedi; bu teslimde eksik akışlar yerine geniş kapsamlı yeni modüller yazılmadı. Emanet/konsinye, tamir/sipariş, taşlı/gümüş ürün, resmî belge entegrasyonu, fiziksel cihaz ve insanla kullanım denemesi bu ilk zincirin dışında kalır. Üç ihtiyaç tüm mağazalarda aynı sıklıkta kullanılır iddiası değildir; genel senaryo bakımından ihtiyaç ve mevcut karşılık belirlendi.

## Doğrulama

- İlk dört yeni senaryo + mevcut mal alışı/iade/cari mahsup/POS/kapanış/gider paketi: **7 dosya / 70 başarılı test**.
- HAS–TL kapama sınırı eklendikten sonra yeni dosya yeniden çalıştırıldı: **5/5 başarılı senaryo**.
- `npm run typecheck`: başarılı. Test işçisi 2; süre sınırları değiştirilmedi.
- İlk test yazımında iki beklenti düzeltildi: milyem sayı tipindedir; iade ürününün maliyetini `urunAlisMaliyeti` kart yöntemi yerine iade fişi ve gerçek yeniden satış üzerinden doğrulamak gerekir. Bu iki ilk başarısızlık ürün hatası olarak kaydedilmedi.
- Üretim kodu değişmedi; bütün 43 dosya/318 test ve build bu görevde yeniden çalıştırılmadı. Önceki tam paket kanıtı 28 numaralı belgede tarihli olarak kalır; yeni toplamın tam paket sonucu olduğu iddia edilmez.
- Bu API/bellek içi DB incelemesi gerçek tarayıcı, kullanım süresi, fiziksel sayım veya saha mutabakatı değildir. Canlı mağaza/veri/yedekler değiştirilmedi.
