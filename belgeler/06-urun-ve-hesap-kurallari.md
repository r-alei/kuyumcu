# Ürün sözlüğü ve hesap kuralları

Taslak 0.1 · 29 Eylül 2026

Bu belge bir uygulama önerisidir. Formüllerdeki tutarlar varsayımsaldır; vergi, piyasa fiyatı veya kuyumcuların tamamında geçerli ticari teamül olarak kullanılmaz. Dayanak: [araştırma](01-arastirma.md), [gereksinimler](02-gereksinimler.md).

## Ürün kartının katmanları

Model ortak özellikleri; fiziksel parça/parti mevcut malı; hareket ise zaman içindeki değişimi anlatır. Kategori adı değiştirilmesi veya yeni fiyat belirlenmesi eski satışın bilgisini değiştirmemeli.

| Alan | Anlamı | Gereklilik ve kontrol |
|---|---|---|
| İşletme kimliği | Kaydın ait olduğu müşteri işletme | Her kayıtta zorunlu; kullanıcı değiştiremez. |
| Model kimliği | Ortak tasarım/ürün türü | Fiziksel kimliğin yerine geçmez. |
| İç ürün kimliği | Tekil parça veya parti | Aktif kayıt oluşturulurken zorunlu; yeniden kullanılmaz. |
| Takip biçimi | Tekil, adet/parti veya gram/parti | İlk hareketten sonra doğrudan değiştirilemez; dönüşüm gerekir. |
| İç etiket kodu | Fiziksel kayda erişim kodu | İşletme içinde benzersiz; tedarikçi kodundan ayrı. |
| Tedarikçi kodu | Karşı tarafın tanımı | İsteğe bağlı; iki tedarikçinin aynı kodu olabilir. |
| Kategori/ürün adı | Kuyumcunun arama ve sınıflaması | En azından ürünün anlaşılır tanımı zorunlu. |
| Metal türü | Altın, gümüş vb. | Metal hesabı yapılacak bileşende zorunlu. |
| Nominal ayar | Ürünün etiket/damga sınıfı | Saflık analizinden ayrı; otomatik kesin analiz sayılmaz. |
| Milyem | Binde metal saflığı | Has hesabında zorunlu; 0'dan büyük, 1000'i aşmayan değer. |
| Saflık kaynağı | Damga, tedarikçi beyanı, analiz vb. | Milyemin nasıl elde edildiğini açıklar. |
| Brüt ürün ağırlığı | Tanımlı tartım kapsamındaki ürün ağırlığı | Birim ve tartım tarihiyle; ambalaj/dara dahil olup olmadığı belli. |
| Metal alaşımı ağırlığı | İlgili metal bileşeninin ağırlığı | Has hesabında gerekli; “brüt” ile eşit olduğu varsayılmaz. |
| Taş ağırlığı | Taşın veya taş grubunun ağırlığı | Birimi ayrı; bilinmeyen ağırlık sıfır olmaz. |
| Adet | Sayılan parça sayısı | Tekil üründe mevcut miktar 0 veya 1; çift/takımın anlamı tanımlı. |
| Ölçü/varyant | Yüzük ölçüsü, uzunluk vb. | Ürün grubuna bağlı; serbest not yerine mümkünse tanımlı alan. |
| Taş kökeni | Doğal, laboratuvar üretimi, bilinmiyor vb. | Taşlı üründe belirsizlik açık; bilinmeyen otomatik doğal sayılmaz. |
| Rapor bilgisi | Kuruluş, tür, numara, tarih ve özgün belge | Rapor varsa bütünlük korunur; bütün raporlara aynı şema zorlanmaz. |
| Sahiplik dayanağı | Hangi ilişkiyle ve kime ait olduğu | Mal kabul/satış uygunluğu için gerekli; fiziksel yerden ayrı. |
| Konum | Şube ve fiziksel yer | Teslim alınmış ürün için gerekli; değişim hareket üretir. |
| Maliyet | Tutar, para birimi, dayanak ve dağıtım | Bilinmiyorsa kâr hesaplanamaz; fiyatla karıştırılmaz. |
| Fotoğraf/not | Tanım ve kabuldeki durum | Tamirde özellikle önemli; ürün kimliğinin yerini tutmaz. |

## Zorunluluk aşamaları

**Taslak:** Tanım ve takip biçimiyle başlanabilir. Eksik alanlar listelenir; taslak fiziksel stok ve hesap bakiyesine katılmaz.

**Mal kabul:** Parça/parti kimliği, miktar/birim, kaynak ilişki, yer ve kabul tarihi gerekir. Bilinmeyen saflıkla ürünü kontrol bekleyen kayıt olarak teslim almak mümkün olabilir; has miktarı ve fiyatı kesin hesaplanmaz.

**Fiyat verme:** Seçilen fiyat yönteminin ihtiyaç duyduğu ağırlık, saflık, fiyat kaynağı ve işçilik girdileri tamam olmalıdır. Sabit fiyatlı ürün için gereksiz alan zorlanmaz.

**Satış/teslim:** Satışa uygunluk, rezervasyon, miktar ve yetki kontrol edilir. İlgili belge ve müşteri bilgilerinin gerekliliği işlem türüne göre belirlenir.

## Hesap yöntemleri

### H01 — Saf metal miktarı

İlgili alaşım ağırlığı × milyem / 1000.

Örnek: 10 g × 750 / 1000 = 7,5 g saf metal. Bu bir miktar hesabıdır; işçilik, taş bedeli veya satış marjı içermez. Çok metalli üründe bileşenler ayrı hesaplanır.

### H02 — Saf metal fiyatı üzerinden öneri tutarı

Saf metal miktarı × aynı metal ve saflık temelindeki birim fiyat + işçilik + ayrıca fiyatlanan bileşen/hizmet − indirim.

Örnek: 7,5 g × 5.000 TL/g + 1.200 TL işçilik − 200 TL indirim = 38.500 TL. Örnek, vergi katmanından önceki hesap tutarıdır. Kullanıcıya nihai satış toplamı gibi sunulmaz.

Fiyatın 995 milyem malın gramına mı yoksa saf metal gramına mı ait olduğu belirlenmeden H01 sonucu ile çarpılmaz. Dönüşüm gerekiyorsa yöntem ayrıca tanımlanır. İşçilik birim fiyata zaten dahilse ikinci kez eklenmez.

### H03 — Adet başına fiyat

Adet × anlaşılan birim tutar − indirim.

Örnek: 3 adet × 4.000 TL − 250 TL = 11.750 TL. Tür/model ve alış/satış yönü kayıtlıdır. Ürünün adetle fiyatlanması, metal bilgisinin kaybolmasını gerektirmez.

### H04 — İşçilik seçimi

Aday yöntemler: ürün başına sabit tutar; açıkça seçilmiş gram temeli × gram başına ücret; sözleşmede tanımlı başka hesap. Aynı satırda birbiriyle çakışan yöntemler sessizce toplanmaz. Ücretin hangi gramı kullandığı zorunludur: brüt, metal alaşımı veya saf metal.

Örnek: 10 g metal alaşımı × 120 TL/g = 1.200 TL. Aynı oranı 7,5 g saf metale uygulamak 900 TL verir; bunlar aynı anlaşma değildir. Hangi yöntemin gerçek mağazada kullanıldığı doğrulanmalı.

### H05 — Hesap birimi dönüşümü

Kaynak miktar × anlaşılan kur = hedef tutar. Kaynak ve hedef birim, kur yönü, fiyat kaynağı/zamanı ve yuvarlama ayrı kaydedilir. Dönüşüm önceki borcu değiştirir ancak dayanak hareketi silmez.

### H06 — Yuvarlama politikası

Öneri: Ara hesaplar yeterli ondalık hassasiyetle korunur; kullanıcıya gösterilen hassasiyet ile kaydedilen hassasiyet ayrılır. Para birimine ve belge kurallarına uygun nihai yuvarlama uygulanır. Satır mı toplam mı yuvarlanacağı kural sürümüne bağlanır; bu seçim henüz kesin değildir.

Farkı gösteren varsayımsal örnek: Her biri 1,005 TL olan iki satır, iki ondalığa yarımı yukarı yuvarlama varsayımıyla satır bazında 2,02 TL; toplam bazında 2,01 TL eder. Sistem farkı rastgele dağıtmamalı. Bu örnekteki yöntem ürünün nihai muhasebe yöntemi değildir.

## Geçersiz veya belirsiz girdi davranışı

- Negatif adet/ağırlık normal ürün girişi kabul edilmez. İade yönü ayrı işlem türüdür.
- Metal ağırlığı aynı kapsamda ölçülen brüt ağırlığı aşıyorsa kontrol gerekir; veri sessizce düzeltilmez.
- Eksik milyem veya birimden has miktarı uydurulmaz.
- Satış fiyatının çok eski kaynaktan geldiği görünür; kullanılabilirlik eşiği işletme politikasıyla belirlenir.
- Alış/satış yönü ve fiyat birimi zorunludur; TL/g ile TL/adet karışmaz.
- Satışta uygulanan manuel fiyat/indirim kullanıcı ve gerekçeyle izlenir.
- İndirim hesap tutarını negatife düşürürse normal satış tamamlanmaz; farklı işlem gerekip gerekmediği incelenir.
- Kayıtlı maliyet yoksa sıfır maliyetle yüksek kâr üretmek yerine maliyet eksikliği gösterilir.

## Kural sürümü ve doğrulama

Kesin işlem; yöntem kodu, girdiler, hesap sonucu, fiyat kaynağı/zamanı ve kural sürümünü saklar. Sonraki kural değişikliği geçmişi yeniden hesaplamaz. Her yöntem için en az normal, eksik girdi, yanlış birim, yuvarlama ve tekrar işlem senaryosu doğrulanacak.

Bu belge hesaplama mantığını uygulanabilir hâle getirir; vergi, maliyet dağıtımı ve ticari teamül tarafı gerçek örneklerle son doğrulama bekler.
