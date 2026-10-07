# Kuyumcu için yeterlilik ve muhasebe değerlendirmesi

8 Ekim 2026. Kullanıcı, arayüzü geliştirmeden önce mevcut uygulamanın kuyumcuya yetip yetmediğini, daha fazla özelliğin gerçekten gerekli olup olmadığını ve muhasebenin verimini araştırmamızı istedi. Bu kayıt kaynak incelemesi ve resmî kaynak araştırmasıdır; canlı mağaza, rakip demo, fiziksel cihaz veya yeni test çalıştırması değildir.

## Karar

Tek mağazada altın/ziynet ağırlıklı perakende, ürün-barkod, satış, müşteri/toptancı borcu ve günlük para takibi için anlamlı bir ön muhasebe çekirdeği mevcut. Başlangıçtaki ürün/etiket amacının ötesine geçilmiş. Ancak işlevlerin kodda bulunması, dükkânın bütün gerçek işlemlerini doğru ve rahat yürüttüğünün kanıtı değildir. Kayıtlı statü hâlâ yerel alfa; sahada yeterlilik onayı verilmedi.

Kullanıcı değerlendirmeyi belirli kişinin dükkânına veya bugün tuttuğu deftere göre yapmamamızı, genel bir kuyumcuyu düşünmemizi istedi. Referans senaryo: tek şubeli perakende kuyumcuda altın/ziynet satışı, hurda karşılığı alışveriş, müşteri ve tedarikçi hesabı, nakit/kart/havale, kısmi ödeme, iade/değişim, stok sayımı ve günlük kapanış. Bu bir analiz senaryosudur; bütün kuyumcuların aynı ürünleri, hacmi veya iş akışını kullandığı iddiası değildir. Emanet/konsinye, tamir/sipariş ve taşlı/gümüş ürünler sektörün kapsam genişlemeleri olarak ayrıca değerlendirilir. Çok şubeli işletme veya imalat atölyesi bu çekirdekle aynı yeterlilik kararı alamaz.

Öncelik önerisi: mevcut sistemi gerçek hesapla karşılaştırmak, açılış/maliyet verisinin niteliğini belirlemek, resmî belge sürecini eşlemek ve bağımsız yedek/kurtarmayı doğrulamak. Fişler görsel düzenlemesi önceki öneridir; bu araştırma bitmeden geliştirmeye başlanmadı. Rakipte bulunan her modülü eklemek için gerekçe yok.

## Mevcut ihtiyaca karşılıklar

| Kuyumcunun işi | Koddaki karşılık | Yeterlilik sınırı |
| --- | --- | --- |
| Parçayı kaydetmek, bulmak, fiyatlamak ve etiketlemek | Tekil/parti ürün, ayar/gram/milyem, fiyat yöntemleri, barkod ve baskı kuyruğu | Fiziksel yazıcı/okuyucu ve gerçek işlem süresi doğrulanmadı |
| Satış ve ödeme | Tezgâh; nakit, POS, havale, döviz, hurda, TL/HAS kalan, iade/değişim | Dükkânın karma işlemlerinin saha karşılaştırması açık |
| Kim kime ne borçlu? | Müşteri/toptancı, ayrı birimler, tarihli ekstre, al/ver, açık kalem/mahsup/vade | Vade mevcut; tüm müşteriler için otomatik tahsilat takvimi/risk yönetimi olduğu iddia edilmez |
| Toptancıdan alış ve maliyet | Tekil ve parti mal alışı, borç/ödeme, işçilik/masraf dağıtımı, FIFO, satışta maliyet kopyası | Alış tek borç biriminde; formdaki karma birimli ödeme/avans ayrı sınırdır |
| Para nerede? | Ayrı kasa/banka kartları, transfer, POS bekleyen alacak, gerçekleşen yatış/komisyon | Banka entegrasyonu yok; kapanış bakiye karşılaştırması hareket bazlı ekstre eşleştirmesi değildir |
| Stok ve günlük kontrol | Sayım, kasa sayımı, tarihli defter, kapanış ve gerekçeli yeniden açma | Kasa/stok/banka/cari gerçek mutabakatı henüz yapılmadı |
| Faaliyet sonucu | Satış maliyeti, diğer gelir, işletme gideri, gerçekleşen POS komisyonu | Tam net kâr veya resmî mali tablo değildir |
| Kayıt güvenliği | Decimal, transaction, ters fiş, yetki, tekrar koruması, yedek | Aynı bilgisayardaki ikinci kopya fiziksel bağımsızlık sağlamaz; canlı kurtarma ve yönetici erişim kurtarma açık |

Başlıca kanıtlar: `src/shared/fis.ts`, `tipler.ts`, `rapor.ts`, `gider.ts`; `src/server/magaza.ts` içindeki `maliyetRaporu`, `karRaporu`, `rapor`, `tarihliDefter`, `kapanisKaydet`; `src/web/sayfalar/Cariler.tsx`, `Kasa.tsx`, `MalAlisi.tsx`, `Raporlar.tsx`; `CariMutabakatPaneli.tsx`, `ParaHesapPaneli.tsx`, `KarRaporu.tsx`, `MaliyetRaporu.tsx`. Önceki 15–23 kayıtlarının sonraki modüllerle kapanan eksikleri yeniden güncel eksik sayılmadı; devir ve mevcut kod birlikte esas alındı.

## Muhasebe raporlarının doğru okunması

**Cari ve kasa:** Bakiyeler hareketlerden türetilir. TL/USD/EUR/HAS/ziynet ayrı birimlerdir. Tahsilat satış geliriyle aynı şey değildir; transfer gelir/gider sayılmaz. Giderin cari tahakkuku ile sonraki ödemesi iki kez gider yapılmaz. Bu ayrımlar günlük kontrol için değerlidir.

**Maliyet ve faaliyet sonucu:** Satıştaki saklanmış tarihsel TL alış maliyeti kullanılır. Eksik maliyet sıfır kabul edilmez; eksik satış veya sınıflandırılmamış gelir/gider varsa tam sonuç alanı boş kalır. Alış masrafı ürün maliyetine eklenir ve ikinci kez gider düşülmez. POS komisyonu gerçekleşen yatış tarihinde yer alır; beklenen komisyon ayrıca görülebilir, faaliyet sonucuna henüz gerçekleşmiş gider olarak girmez. Dönemler arası satış ve POS yatışı bu nedenle farklı aylara dağılabilir.

Faaliyet sonucu genel kur/değerleme farkı, amortisman ve vergi kapanışını içermez. `tamFaaliyetSonucuTL` alanındaki “tam”, yalnız mevcut hesap kapsamındaki maliyet/sınıflama eksikliğinin bulunmadığını belirtir; bütün işletmenin net kârı anlamına gelmez.

Temsili örnek: alış maliyeti 40.000 TL olan ürün 45.000 TL'ye satılırsa tarihsel brüt fark 5.000 TL'dir. Eşdeğer ürünü bugün yerine koymak 44.000 TL ise yenileme maliyetine göre fark 1.000 TL olur. Bu ikisi farklı sorulara cevap verir. Rakamlar piyasa fiyatı değildir; yöntemi açıklayan örnektir. Mevcut rapor ikinci farkı hesaplayan bir rapor değildir. HAS/döviz borcu sürüyorsa sonraki ödeme ve değerleme farkları da ayrıca önem kazanır.

**Has raporu ve altın pozisyonu:** Stok hası + cari altın neti pozisyonu; para, para alacak/borcu ve bekleyen brüt POS güncel kurla has raporuna eklenir. Bu, tarihsel dönem kârı değildir. Bekleyen POS brüttür; tahmini gelecek komisyon düşülmüş likit para gibi okunmamalı. Demirbaşlar, kayıt dışındaki yükümlülükler ve tüm işletme varlıklarını içeren resmî bilanço olduğu ileri sürülemez. Sahada rapor başlıklarının bu kapsamı anlaşılır aktarıp aktarmadığı kontrol edilmeli.

**Açılış verisi:** Excel/CSV içe aktarma yeni tekil açılış stoğudur; maliyet ve tedarikçi borcu oluşturmaz. Ürün/barkod takibi için yararlıdır, eksiksiz satış kârı için tek başına yetmez. Eski stoğun belgelendirilmiş maliyetleri nasıl ele alınacağı ayrı ihtiyaçtır; gerçek geçmiş alış yerine sahte güncel alış girmek doğru çözüm değildir.

**Tarih:** Fişler etkin işlem gününe yazılır; gider belge tarihi referanstır, geriye dönük tahakkuk dönemi değildir. Geç gelen bir belge eski aya aitse mevcut faaliyet raporu resmî dönem tahakkuk raporu gibi kullanılmamalı. Dönem kilidini kaldırarak veya tarihi sessiz değiştirerek çözüm üretilmedi.

## Genel muhasebe ve sektörel kapsam

[AKINSOFT'un resmî ayrımı](https://www.akinsoft.com.tr/muhasebe-cozumleri/) ön muhasebeyi günlük cari/stok/kasa işleriyle; genel muhasebeyi mizan, bilanço, yevmiye ve resmî süreçlerle tanımlar. Bizdeki finansal hareket kaydı tek düzen hesap planlı resmî yevmiye değildir; e-fatura/e-arşiv, beyanname veya resmî defter üretimi mevcut değildir.

[GİB Defter-Beyan'ın 25 Kasım 2025 özel matrah kılavuzu](https://www.defterbeyan.gov.tr/documents/ozel-matrah-sekline-tabi-slemlerde-gelir-kayitlarina-yonelik-kullanim-kilavuzu-25_11_2025(1).pdf) altından mamul eşya, gümüş ve kıymetli taşları ayrı işlem türlerinde ele alır; işlem bedeli, düşülecek tutar ve matrah alanlarını ayırır. Bizim satış fiyatı/işçilik hesabımızın bu resmî hesap ve bildirim sürecini karşıladığı söylenemez. İşletmenin tabi olduğu belge ve vergi süreci mali müşavirle belirlenmeli; mevcut dış program bu işi yapıyorsa öncelik zorunlu olarak bütün süreci burada yeniden yazmak değil, kayıtlar arasında izlenebilir bağ kurmaktır. Bu inceleme oran, eşik, son tarih veya kişiye özgü yükümlülük hükmü vermiyor.

[AltınBarkod'un resmî arama dizinindeki ürün metni](https://www.altinbarkod.com/) has raporu, al/ver ve emanet takibini vurguluyor. Doğrudan sayfa açılışı zaman aşımına uğradı; kapalı ekranlar veya uygulama davranışı incelenmedi, tanıtım iddiaları doğrulanmış performans kabul edilmedi. Bizde cari altın borcu bulunması, teslim alınmış belirli müşteri parçasının mülkiyet/teslim zincirini yöneten emanet veya konsinye modülü bulunduğu anlamına gelmez. Böyle işler varsa işletme stokuyla müşteri malını karıştırmamak öncelikli ihtiyaçtır. Yoksa sırf rakipte var diye geliştirilmemeli.

Mevcut birim/ayar modeli altın merkezlidir. Gümüş, taşlı mücevher ve saat için sabit fiyat girilebilmesi; metal türü, taş ağırlığı/sertifika ve doğru ayrı metal değerlemesi bulunan kapsamlı model demek değildir. Bu ürünler yoğun satılıyorsa mevcut has raporu yaklaşımı ayrıca değerlendirilmelidir. Tamir/sipariş, konsinye ve şube iş akışları da ayrı kapsamdır.

## Verimlilik: bilinen ve ölçülmeyen

Koddaki otomasyon, aynı satıştan stok/ödeme/cari kayıtlarını birlikte üretir; maliyet, ters işlem ve kapanış izi sonradan elle yeniden hesaplamayı azaltabilecek bir temeldir. Ancak saniye, kullanıcı hata oranı, yoğun saat rahatlığı veya büyük veri performansı ölçülmedi. “Çok hızlı”, “profesyonel ürün kadar rahat” ya da yüzde yeterlilik sonucu verilemez.

Kaynakta Cariler bütün kartları getirip istemcide ad/telefonla süzer; raporlar geçmiş kayıtları okuyup sonuç satırlarını oluşturur. Ürün ve fiş sayfalaması bulunmasına rağmen her veri akışı sunucuda sayfalı değildir. Büyük defterde maliyet potansiyeli vardır; ölçülmüş yavaşlık bulgusu yoktur. Gerçek hacim bilinmeden yeni indeks/cache/karmaşık panel geliştirme önerilmez.

[Zoho Books banka mutabakat rehberi](https://www.zoho.com/us/books/help/banking/reconciliation.html) dönem ekstre bakiyesi ile seçilmiş hareketler arasındaki farkın sıfırlanmasını anlatır. Bizde bakiye düzeyinde kapanış karşılaştırması var; otomatik banka satırı eşleştirme yok. Çok banka/POS hareketi varsa bu eksik zaman maliyeti yaratabilir; az hacimde manuel karşılaştırma yeterli olabilir. [Zoho'nun FIFO izleme rehberi](https://www.zoho.com/in/books/help/items/reports-for-items.html) alış-satış maliyet bağlantısını açıklar; bizde de FIFO bulunması bu temel yaklaşımın karşılığıdır, ürün eşdeğerliği kanıtı değildir. Yurt dışı rehberler Türkiye vergi uyumluluğu için kaynak kullanılmadı.

## Gerçek yeterlilik nasıl kararlaştırılmalı?

Öneri, yeni özellik yerine genel görev senaryoları üzerinden kabul doğrulaması ve ardından sınırlı paralel pilot: resmî kayıt düzeni korunarak yaklaşık 10 iş günü, en az bir gerçek toptancı alış/ödeme ve POS yatış döngüsü. Bu süre garanti veya zorunlu standart değildir; seyrek işlem türü gerçekleşmezse o akış ayrı denenir. Mevcut kişinin tuttuğu defter ürün kapsamını veya kalite standardını belirleyen referans alınmaz. Canlıya yazma/kurtarma bu araştırmada yapılmadı.

1. Açılış stoğu, gram/ayar, kasa, bankalar ve cari TL/HAS borç-alacaklarının gerçek dayanağıyla başlangıç mutabakatı.
2. Nakit, kart, havale, hurda karşılığı, borçlu satış ve varsa iade/değişim örneklerinde fiş → stok → para → cari izinin karşılaştırılması.
3. Gün sonunda kasa/banka/POS ve düzenli fiziksel stok kontrolü; açıklanamayan farkın olmaması. Sırf toplamı tutturmak için fark fişiyle hatayı örtmemek.
4. Seçilmiş satışlarda alış maliyeti/işçilik/masrafını dayanak belgeler ve bağımsız hesapla kontrol; eksik maliyetli stok miktarını ayrı raporlamak.
5. Resmî belge ile uygulama fişinin hangi referansla eşleştirileceğinin mali müşavirle belirlenmesi; aynı işi kaç kez girmek gerektiğinin ölçümü.
6. Günlük tipik işlemin süresi, yanlış alan/geri dönüş sayısı ve sonradan düzeltme ihtiyacının kaydı. Hedefler genel görev senaryosu, yoğunluk ve kullanıcı denemesiyle belirlenmeli; kişinin defter hızına göre veya masa başında sayı uydurarak belirlenmemeli.
7. Bağımsız yedek hedefi ve yetkili kurtarma denemesi: canlı veriyi değiştirmeden ayrı kopyada kayıtların açılması ve mutabakatı.

Temel senaryolar eksiksiz karşılanıyor, açıklanamayan fark yok, kayıtlar korunuyor ve kullanıcı işlemi yardımsız/tekrarlı kayıt gerektirmeden yürütebiliyorsa tek mağaza ön muhasebesi için yeterlilik lehine somut kanıt oluşur. Sadece mevcut defterden daha iyi olmak yeterlilik ölçütü değildir. Yeni özellik, bu görevlerde veya pilotta ortaya çıkan gerçek ihtiyacı kapatıyorsa öncelik kazanır.

## Geliştirme sınırı

- Öncelikli doğrulama: başlangıç verisi/maliyet, saha mutabakatı, resmî belge akışı, bağımsız yedek ve fiziksel cihaz.
- Koşullu geliştirme: emanet/konsinye, tamir/sipariş, farklı metal/taş modeli, hareket bazlı banka eşleme, ekonomik altın/kur sonucu, muhasebeciye aktarım. İşletme ihtiyacı belirlenmeden hepsi yapılmayacak.
- Şimdilik gerekçesiz büyüme: bütün WOLVOX menüsünü kopyalamak, 12 kartlı ana sayfa, şube/bulut, kamera/terazi veya tam genel muhasebe altyapısı.

Önceki ölçü fişi, taslak devamı, idempotency, erişilebilir fiş geçmişi, etiket sınırı ve yedek düzeltmeleri kayıt/iş güvenliğiyle ilgiliydi. Bunları gereksiz görsel özelliklerle aynı gruba koymak doğru değil. Bundan sonra her yeni iş için hangi günlük sorunu çözdüğü, ne kadar tekrar ettiği ve sonucunun nasıl doğrulanacağı yazılmalı.

Salt inceleme teslimi: uygulama kodu/canlı veri değişmedi; başarılı 43 dosya/318 test ve derleme kaydı önceki sürümün kanıtı olarak korundu, bu araştırmada tekrar çalıştırılmadı. Yeni saha veya verimlilik testi tamamlandı iddiası yok.
