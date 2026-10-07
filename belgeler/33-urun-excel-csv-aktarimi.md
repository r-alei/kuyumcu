# Ürün Excel/CSV aktarımı

Tarih: **7 Ekim 2026**. Kullanıcının toplu içe/dışa aktarım önerisine “tamam devam edelim” yanıtıyla Ürün listesi ekranına kompakt açılır aktarım paneli eklendi. Etkin uygulamada çalışıldı; canlı mağaza verisi/kimliği sıfırlanmadı, örnek stok eklenmedi, sunucu elle başlatılıp/durdurulmadı. Şema **15**, endpoint sayısı **90**.

## Kullanım ve stok anlamı

Ürün listesi → **Excel / CSV aktarımı**. Yönetici ve muhasebe rolleri kullanabilir; kasiyer API'de de engellenir. Excel/CSV şablon indirme ve listedeki bütün etkin tekil ürünleri Excel/CSV dışa aktarma düğmeleri vardır. Dışa aktarım filtreye bağlı değildir; başlık bunu “Tüm tekil ürünler” olarak belirtir. Silinmiş ürünler mevcut ürün listesi kurallarıyla dışarı çıkarılmaz.

İçe aktarma **yeni tekil ürünlerin açılış stoğudur**: her satır bir parça, stok 1. Alış maliyeti bilinmiyor olarak kalır; cari/toptancı borcu veya alış maliyeti uydurulmaz. Toptancı alışları mevcut Mal alışı ekranından kaydedilir. Ürünleri bu sınıra göre önizleyip açıklama ve açılış onayı vererek kaydetmek gerekir.

Sütunlar şablonla aynı sırada olmalı:

| Sütun | İçerik |
| --- | --- |
| Barkod | Boşsa önizlemede otomatik KY; doluysa 1–32 harf/rakam/tire |
| Ürün adı | Zorunlu; en fazla 100 karakter |
| Grup | Ayarlardaki kod veya tek bir gruba karşılık gelen ad; boşsa grup yok |
| Ayar | Mağazanın ayar tablosundan değer, örneğin 22 |
| Gram | Pozitif; en fazla üç ondalık, `12,345` veya `12.345` |
| Fiyat yöntemi | Boş (grup varsayılanı) veya `milyem`, `gramTl`, `sabit` |
| Fiyat değeri | Mevcut ürün fiyatı kurallarına göre; sabit yöntemde pozitif fiyat zorunlu |
| Stok adedi | 1 veya boş (1 kabul edilir); 0/satılmış ve çoklu parçalar eklenmez |

UTF-8 CSV noktalı virgül/virgül/sekme ayracını ve tırnaklı hücreleri destekler. XLSX tek sayfalı, düz metin/sayı olmalıdır; formüller, bağlantı/özel hücreler ve birleşik hücreler reddedilir. Eski `.xls`, şifreli/makrolu dosyalar veya serbest sütun eşlemesi yoktur. 1–500 ürün, 8 sütun, dosya en fazla 1 MB; açılmış JSON satırları en fazla 900 kB. Daha büyük dosyalar parçalanmalıdır. Son boş satırlar kaldırılır; iç boş satırlar korunarak hata gösterilir.

Excel şablonunda barkod/ayar metin biçimindedir; dışa aktarılan barkodlar literal metin olarak yazılır, başındaki sıfırlar korunur. Kullanıcı kendi dosyasında barkodu sayısal hücreye çevirmişse Excel'in önceden sildiği sıfırlar uygulamada yeniden uydurulmaz. CSV'de formül gibi başlayabilecek metinler apostrofla korunur; böyle bir CSV yeniden aktarılırsa koruma apostrofu literal metnin parçasıdır. XLSX'te bu metinler formül nesnesi yapılmaz.

## Kayıt korumaları

- Önizleme dosyayı ayrıştırır ve satır hatalarını gösterir; ürün/fiş yazmaz. Boş barkodlar dosyadaki özel KY kodlarının da üstünden atanır; kendi içinde çakışmaz.
- Dosya tekrarları büyük/küçük harf normalize edilerek bulunur. Mağazanın **silinmiş ürünler dahil bütün barkodları** yeniden kullanıma kapalıdır. Mevcut ürünü güncelleme, üzerine yazma veya hatalı satırı sessiz atlama yoktur. Hatalı dosya düzeltilip yeniden seçilmelidir.
- Onay özeti normalize satırları ve güncel mağaza ayarlarını bağlar. Önizleme sonrasında barkod sırası/ayarlar değişirse commit tekrar önizleme ister. Gün kapanışı ve açık stok sayımı engelleri korunur.
- Bütün ürünler mevcut `urunEkle` ve değişmez stok giriş fişlerini kullanarak **tek transaction** içinde yazılır. Her fişte aktarım açıklaması vardır. Bir ürün/fiş/audit hatasında bütün paket ve tekrar kaydı geri alınır.
- Commit, kullanıcı kapsamındaki tekrar anahtarıyla korunur. Arayüz önce gönderilecek gövdeyi aynı kullanıcının `sessionStorage` kaydına yazar; depo yazılamıyorsa göndermez. Belirsiz cevapta yeni dosya işlemi engellenir; menü/yenilemeden sonra aynı gövde/anahtarla “Önceki aktarımın sonucunu kontrol et” sonucu alır. Başarılı/deterministik hata temizler; 401/403/5xx/ağ hatası sonucu belirsiz kaydı korur. Depo kullanıcı tarafından silinirse devam garantisi yoktur.
- XLSX ayrıştırması ayrı worker'dadır; 10 saniye ve 128 MB eski nesil JS heap sınırı vardır. ZIP açılmış giriş/toplam boyutu önceden sınırlanır, ilan edilen boyut bounded inflate ile doğrulanır. Bunlar tüm Node süreç belleği için mutlak sınır iddiası değildir.

## Dosya haritası

- `src/shared/urunAktarim.ts`: başlıklar, önizleme sözleşmesi, CSV okuma/yazma.
- `src/server/urunDosyasi.ts`, `xlsxIsci.cjs`: dosya sınırları, XLSX işçisi ve Excel/CSV çıktı.
- `src/server/magaza.ts`: barkod/alan önizlemesi, has toplamı ve atomik açılış aktarımı.
- `src/server/app.ts`, `istekSemalari.ts`, `kimlik.ts`: `POST /api/urunler/aktarim-onizle`, `POST /api/urunler/toplu-aktar`, `GET /api/urunler/disa-aktar`; doğrulama/yetki/tekrar/audit.
- `src/web/UrunAktarimPaneli.tsx`, `sayfalar/Urunler.tsx`, `api.ts`, `calisma.css`: panel, dosya/önizleme/onay, sonucu belirsiz aktarım ve indirme.
- `exceljs` **4.4.0** sunucu bağımlılığı; browser bundle'a eklenmez. Transitif `uuid` **11.1.1** override'ı denetimde çıkan sorunu giderir. API envanteri hash/satırları yenilendi.

## Doğrulama ve kalanlar

`urun-aktarim.test.ts`: yedi senaryo; yazmayan önizleme, özel/otomatik KY çakışması, ondalık has/stok, tekrar sonucu, hata/mükerrer/arşiv barkodu, stale onay ve sayım engeli, ikinci kayıtta transaction geri alma, CSV tırnak/UTF-8 ve gerçek XLSX worker roundtrip, sıfırlı barkod/formül/boyut koruması, dışa aktarım/şablon, kasiyer engeli/muhasebe/audit.

`urun-aktarim-arayuz.test.ts`: gerçek API/bellek içi DB ile dosya önizlemesi, zorunlu açıklama/onay, çift tıklama, hatalı dosya, cevabı kaybolmuş aktarımın yenileme sonrası aynı anahtarla tek fiş olarak doğrulanması.

`npm test`: **39 dosyada 308 test başarılı**. Üretim derlemesi başarılı: JS **548,97 kB**, gzip **155,23 kB**; 500 kB uyarısı devam ediyor. `npm audit --omit=dev`: **0 bilinen açık**. Son önizleme grup/fiyat/has sütunu ekinden sonra ilgili 2 arayüz testi ve derleme tekrar başarılıdır. Test işçisi 2 ve süre sınırları değiştirilmedi.

Gerçek Excel uygulamasında dosya açılışı/şablon doldurma, gerçek tarayıcı indirme/piksel/mobil ve büyük mağaza verisi performansı açık. Önceki yönetici otomasyon engeli aşılmadı; dosya/API/DOM kanıtı bu saha kontrollerinin yerine geçmez. Canlı veriden çıktı indirilmedi veya canlı mağazaya aktarım yapılmadı. Tekil ürün dışındaki ziynet/parti aktarımı ve mevcut ürünlerin toplu güncellenmesi ayrı kapsamdır. Commit/push yapılmadı.
