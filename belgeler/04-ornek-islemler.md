# Örnek işlem ve mutabakat paketi

29 Eylül 2026 · Varsayımsal veri · Çalıştırılmış yazılım testi değildir.

Rakamlar yalnız stok/hesap ilişkisini sınar; piyasa fiyatı veya vergi hesabı içermez. Müşteri adları ve kimlikler kurgusaldır. Örnekler birbirinden bağımsızdır.

## A. Eski altın alımı + kolye satışı + kısmi ödeme + kısaltma

Başlangıç: P-001 kolyesi mağazada, işletmeye ait ve satışa açık. M-001 müşterisinin TL bakiyesi sıfır. Örneğe ait kasa ve kart hareketleri sıfırdan izlenir.

| Olay | Müşteriden TL alacağına etkisi | Nakit hareketi | Kartta bekleyen tutar |
|---|---:|---:|---:|
| P-001 satışı | +30.000 | 0 | 0 |
| Müşteriden H-001 ürününün alımı ve mahsubu | −18.000 | 0 | 0 |
| Doğrulanmış kart tahsilatı | −7.000 | 0 | +7.000 |
| Nakit tahsilatı | −3.000 | +3.000 | 0 |
| Sonuç | 2.000 alacak | 3.000 artış | 7.000 bekleyen |

Satıştan çıkan P-001 yeni satışa kapalıdır. Kısaltma için atölyeye gönderilmişse fiziksel yeri atölyedir ve müşteriye teslim bekler. H-001 bağımsız giriş kimliği taşır; uygunluk incelemesi bitmeden satışa hazır kabul edilmez. Kısaltma ücretinin satışa dahil olduğu bu örneğe özgü varsayımdır.

Beklenen: aynı dosyadan iki ürünün ve dört hesap hareketinin geçmişine ulaşılır. Satış toplamı 30.000 TL iken nakit artışı 3.000 TL'dir. Kolye gramı veya müşteri borcu, etiket okutulduğu için ikinci kez değişmez.

## B. İç transfer ve tekrar sayım

Başlangıç: Aynı şirkete ait A şubesinde P-010 ve P-011 olmak üzere iki tekil ürün var. B'de bu ürünlerden yok.

| An | A'da fiziksel | Yolda | B'de fiziksel | Şirket toplamı |
|---|---:|---:|---:|---:|
| Başlangıç | 2 | 0 | 0 | 2 |
| P-010 gönderildi | 1 | 1 | 0 | 2 |
| B teslim aldı | 1 | 0 | 1 | 2 |

B'de P-010 iki kez okutulur. Beklenen sayım bir üründür; ikinci okuma tekrar olarak bildirilir. B kabul kaydının tekrar gönderilmesi toplamı üçe çıkarmamalı.

## C. Tek satırın iadesi

Başlangıç: P-020 12.000 TL, P-021 8.000 TL; toplam 20.000 TL'lik satış tamamen nakit ödenmiş ve teslim edilmiştir. Başka hareket yoktur.

P-021 kontrol edilerek iade alınır. Örnekte kabul edilen iade bedeli 8.000 TL ve geri ödeme nakittir.

Beklenen: net satış 12.000 TL, net nakit artışı 12.000 TL, müşteri bakiyesi sıfır. P-020 müşteride kalır. P-021 geri gelen ürün olarak önce kontroldedir; kontrol sonucu uygunsa satışa açılır. İlk satışın 20.000 TL olduğu bilgisi silinmez, 8.000 TL'lik iade buna bağlanır.

İkinci kez aynı iade istenirse önceki iade fark edilir. Yeni 8.000 TL ödeme otomatik oluşturulmaz.

## D. Sayım sırasında satış

Başlangıç anı t0: Vitrinde P-030, P-031, P-032 var. Sayım oturumu bu üç kimliği kapsamına alır.

1. P-030 ve P-031 okutulur.
2. P-032 sayılmadan satılıp teslim edilir.
3. Sayım kapatılmak istenir.

Beklenen: kapanışta iki ürün fiziksel olarak kalmıştır; P-032'nin aradaki çıkışı izlendiği için eksik ürün alarmı verilmez. Ürün daha önce sayılıp sonra satılsaydı da aynı kapanış sonucu elde edilmelidir. t0 listesini hiç değiştirmeden son sayımla karşılaştıran yaklaşım yanlıştır.

Uygulama alternatif olarak ilgili bölümde sayım sırasında hareketi geçici durdurabilir; bu seçenek işletme işleyişine göre açıkça kararlaştırılmalı. Taslakta hareketleri izleyerek uzlaştırma esas alınmıştır.

## E. Ödeme sonucu belirsiz

Başlangıç: 9.000 TL'lik satış için ÖDEME-050 referansıyla kart isteği gönderilir. Yanıt alınmadan bağlantı kopar.

Beklenen ilk durum: ödeme belirsiz. Satışın ve ürün rezervasyonunun bu süreçte nasıl korunacağı görünür. “Tekrar dene” yeni bir tahsilatı körlemesine başlatmaz.

Olası sonuçlar:

- Sağlayıcı ilk tahsilatı doğrular: aynı referansa bağlanır; bir ödeme vardır.
- Sağlayıcı kesin başarısızlık bildirir: farklı ödeme yöntemiyle devam edilebilir; ilk deneme geçmişte kalır.
- Sonuç hâlâ bilinmez: yetkili mutabakat bekler; sistem keyfî olarak başarılı veya başarısız saymaz.

Bu örnek dış ödeme servisinin gerçek imkânlarına göre uyarlanacak; her sağlayıcının aynı sorgulama desteğini verdiği varsayılmıyor.

## F. Gram ile TL hesabının ayrılması

Başlangıç: T-001 tedarikçisine anlaşma gereği 10 g saf altın biriminde borç bulunduğu varsayılıyor. TL borcu yok. Bu ticari anlaşma biçiminin pilotta ayrıca doğrulanması gerekir.

Taraflar 4 g'lık kısmı varsayımsal 5.000 TL/g üzerinden TL borcuna dönüştürmeyi kabul eder. Yeni bir dönüşüm kaydı oluşur: metal borcu 6 g, TL borcu 20.000 TL. Ardından banka üzerinden 15.000 TL ödenir: metal borcu 6 g, TL borcu 5.000 TL kalır.

Ertesi gün gösterge fiyatının 5.200 TL/g olması 6 g borcu veya 5.000 TL borcu değiştirmez. İstenirse gösterge toplam karşılık 36.200 TL olarak ayrıca gösterilir; bu yalnız seçilen kurla yapılan değerlemedir ve ödeme anlaşması değildir.

Beklenen: ekranlar 6 g + 5.000 TL bakiyeyi korur. Birimlerin sayısal değerleri doğrudan toplanmaz. Dönüşümde kullanılan 5.000 TL/g kaydı ve anlaşma zamanı değişmez.

## Uygulama testine dönüşüm

Her senaryo için başlangıç kayıtları, kullanıcı eylemleri, beklenen ürün/ödeme/hesap durumları ve tekrar deneme davranışı ayrı test verisi olarak hazırlanacak. Şu anda yalnız beklenen sonuçlar tanımlandı; hiçbir canlı ödeme veya stok işlemi yapılmadı.
