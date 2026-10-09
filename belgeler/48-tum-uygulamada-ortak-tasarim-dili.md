# Tüm uygulamada ortak tasarım dili

9 Ekim 2026. Kullanıcı, Stripe referansının yalnız Kurlar için değil **tüm uygulama için** olduğunu açıkça düzeltti. 47 numaralı teslim bu isteğin dar yorumlandığı tarihsel kur düzenidir. Bu teslim Mağaza ve Muhasebe çalışma alanlarının ortak görünümünü uygular; mevcut iş akışlarını yeniden icat etmez.

## Ortak sistem

- `uygulama/src/web/degiskenler.css` renk, yazı ailesi, boşluk, köşe, alan ve odak değişkenlerinin tek kaynağıdır. Önceki `stil.css`, `tasarim.css`, `form.css` kök tanımları kaldırıldı. Altın vurgu `#d4af37`; açık gümüş yüzeyler ve koyu okunur metinler.
- `main.tsx` tek `arayuz.css` girişini yükler. CSS katmanları `ekranlar` → `ortak`: önce sayfa yerleşimleri, sonra ortak görünüm. Yeni ortak kuralların önceliği eski seçicilerin özgüllük yarışına bağlı değildir. Önceki dosyalarda iş akışı yerleşimleri ve özel denetimler korunur; tüm eski CSS'nin fiziksel birleştirildiği iddia edilmez.
- `ortak-tasarim.css` açık yan menü, altın seçili menü, tek çalışma alanı seçimi, 48 px başlık görseli, 23–28 px ana başlık, aynı yüzey/kart/tablo/seçim/odak ailesini uygular. Üretilmiş WebP'ler korunur.
- Standart tablolar 14 px gövde, 12 px cümle biçimli kolon başlığı ve eşit genişlikli rakamlarla sunulur. Tablo içi ikincil bilgi 12 px. Ürün resmi bulunan satır 64 px yer ayırır; muhasebe ve ürün tablolarında aynı başlık dili vardır. Bunlar CSS ölçüleridir; gerçek tarayıcı piksel ölçümü değildir.
- Formlar, ürün kaydı, ürün listesi, barkod/etiket hazırlığı, stok sayımı, ayarlar, giriş, satış listesi ve muhasebe aynı ortak stilleri alır. Ödeme modalının özel yükseklikleri, sabit başlık/işlem alanları ve gizli kaydırma çubuğu korunur.
- Radyo, sekme ve seçim düğmelerinin görünümü eşleşir; var olan erişilebilir roller korunur. Klavye odağı belirgindir, azaltılmış hareket tercihinde denetim geçişleri kapatılır.

## Sayfalardaki düzenlemeler

1. Fişler, Raporlar ve Mal alışı ortak muhasebe sarmalayıcısına alındı. Mal alışı özeti de açık yüzeydedir; toplam altın, borç durum rengiyle ayrılır. Koyu yüzeyden kalan açık renk metinler birlikte düzeltildi.
2. Fişler tarih/no filtreleri başlıktan ayrılıp etiketli ayrı araç şeridine taşındı. Sayfalama listenin altında ayrı alandadır. Raporlar ilk yükleme/hata durumunda da başlığını gösterir; hata için tekrar deneme bulunur.
3. Kasa başlığında yalnız ana işlem düğmesi vardır. Tarih, Bugün, Yenile ve kısa yollar aşağıdaki ortak şerittedir. Dönem kapanışı tarih seçimi de başlıktan ayrı şerittedir.
4. Yan menüde POS → kart, hesaplar → banka, giderler → karşılıklı hareket, kapanış → kilit, genel görünüm → dört bölüm simgesi. Kullanılmayan Unicode simge ayarları temizlendi; menü sırası ve rol filtreleri korunur.
5. Kapanış geçmişindeki ham JSON yerine `KapanisKopyasi` hesap/cari bakiyelerini ve fiziksel stoku ayrı tablolarla gösterir. Birimler toplanmaz veya çevrilmez. Yalnız saklanan kopya kullanılır; güncel ürün adı/bakiye geçmişe taşınmaz. Kopyada cari adı saklanmadığından bu satırlarda cari kimliği gösterilir; güncel ad geçmişin adı gibi kullanılmaz.

Kurların 24 kalemli tek tablo, bağımsız alış/satış hareket rengi, üç büyük üst kur ve tek kaynak saati davranışı devam eder. Finansal hesaplama, transaction, fiş geçmişi, kur/tutar onayı, rol ve tekrar koruması değiştirilmedi. Canlı mağaza verisine yazılmadı, çalışan sunucular elle yeniden başlatılmadı.

## Doğrulama ve sınırlar

- `npm test`: **56 dosya / 429 test başarılı**, iki işçi, mevcut süre sınırları. Bellek içi/geçici veriler kullanıldı.
- İki yeni DOM/API senaryosu: Fişler'de sayfa 2 → numara filtresi → sayfa 1, birleşik tarih filtresi ve temizleme; kapanıştan sonraki ürün adı/para hareketinin geçmiş kopyaya karışmaması, USD/HAS/TL'nin ayrı gösterimi.
- İlk hedefli çalışmada yeni testte USD için `$` beklentisi ortak biçimleyiciyle uyuşmadı. Beklenti mevcut `40,00 USD` sözleşmesine düzeltildi; üretim para biçimi değiştirilmedi. Son tam paket başarılıdır.
- `npm run build`: tür kontrolü ve üretim derlemesi başarılı. Derlenmiş CSS'de ekranlar ve ortak katmanları sıralı; çözümlenmemiş CSS importu yok. Son CSS/biçim düzenlemesinden sonra derleme tekrar başarılı.
- Tarayıcı otomasyonu önceki yönetici politikasıyla engellidir; başka araçla aşılmadı. Gerçek piksel, mobil klavye, fiziksel baskı ve saha mutabakatı doğrulanmadı. Bu kayıt bütün ekranların görsel olarak kusursuz olduğunu veya WCAG denetiminin tamamlandığını iddia etmez.
- 46 numaralı incelemenin genel geri bildirim bileşenlerini birleştirme, native prompt'ları özel onaya dönüştürme ve tüm eski sayfa CSS'sini tasfiye etme önerileri ayrı işlerdir. Bu teslimde işlem güvenliğini etkileyen onay akışları değiştirilmedi.

Stripe, tüm uygulamanın bilgi hiyerarşisi ve tutarlılığı için tasarım referansıdır. Kimlik doğrulamalı Stripe Dashboard canlı karşılaştırması yapılmış sayılmaz; önceki resmi kaynaklar ve erişim sınırı 47 numaralı kayıttadır. Kullanıcının gönderdiği diğer AI karşılaştırmasındaki sayısal ölçüler doğrulanmış ürün standardı olarak alınmadı.
