# Kullanım önceliği ve daha canlı tasarım

9 Ekim 2026. Kullanıcı soluk sarıyı, kutulu Mağaza/Muhasebe seçimini, muhasebe sıralamasını ve çeşitli ekranların renksiz/metin ağırlıklı görünümünü reddetti. Stripe bütün uygulama için referanstır; kullanıcının eklediği görsel mevcut kutulu alan seçimini gösterir.

## Uygulanan değişiklikler

- Altın vurgu `degiskenler.css` içinde `#f0b429` oldu; düğme, koyu metin, hover ve odak rengi birlikte güncellendi. Beyaz/gümüş ana yüzeyler korundu. Özetlerin soluk sarı dolgusu yerine beyaz yüzey ve belirgin altın üst vurgu kullanıldı.
- Çalışma alanları kutusuz, seçileni alt çizgiyle belirten Mağaza / Muhasebe bağlantılarına dönüştü. Rotalar, roller ve satış taslağı sağlayıcısı korunur.
- Muhasebe menüsü: Genel görünüm → Kasa ve gün sonu → Cari defter → Fişler, iade ve değişim → Mal alışı → Kasa ve banka hesapları → İşletme gelir / giderleri → Raporlar → Kart tahsilatları (POS) → Dönem kapanışı. Genel görünümün hızlı yolları Kasa → Cari → Fiş sırasındadır. Bu sıra kullanım tasarımı kararıdır; saha kullanım sıklığı ölçümü değildir.
- Barkod arama ve kısmi eşleşme sonuçları tek birleşik yüzeyde, arada boşluk olmadan gösterilir. Sonuçlar sayfa akışındadır; ürün tablosunu örtmez. Mevcut gecikmeli sorgu, eski cevap koruması, yön tuşları, Escape ve Enter davranışı korunur.
- Cariler ilk açılışta tam genişlikli kişi tablosudur: isim/baş harf, tür/telefon ve birimleri ayrı bakiye rozetleri. Türkçe isim/telefon araması, müşteri/toptancı ve alacak/borç yönü birlikte filtrelenir. `ikisi` türü her iki kişi filtresine dahildir. Bakiye filtresi TL ile sınırlanmaz; HAS/döviz de kendi işaretiyle değerlendirilir. Kişi seçince ödeme/ekstre/borç/açılış çalışma alanı açılır; listeye dönülebilir. Net bakiye, açık kalemlerin kapandığı iddiası değildir.
- Kasa ve genel görünüm özetleri renkli simgeler aldı. Hesaplar her hesabın TL/USD/EUR bakiyesini ayrı gösteren eşit kolonlu kartlara dönüştü; izinli düzenleme, hesap politikaları ve aynı birimde transfer devam eder. Kapalı hesap etiketle ayrılır.
- POS daha aşağı taşındı ve Kart tahsilatları olarak adlandırıldı. POS, taksit, banka komisyonu ve yatış ilişkisi kısa açıklamayla anlatılır. Gelir/gider sayfası kira/elektrik/personel örnekleriyle açıklanır; ürün satışı ve stok alışının hangi ekrandan yapılacağı belirtilir.
- Mal alışının tedarikçi, ürün ve ödeme bölümleri ile alış özeti renkli simgeler aldı. Üretilmiş raster başlık ve kategori görselleri korunur; takı görselleri SVG/CSS ile değiştirilmedi.
- Raporlar üstte üç eşit özet, altta iki eşit kolon ve renkli bölüm simgeleriyle düzenlendi; dar alanda tek kolona iner. Ayrı raporların içerik uzunlukları yapay olarak eşitlenmez; maliyet/kâr kapsam uyarıları korunur.
- Fişler: kısa işlem açıklaması, kayıt sayısı, yenileme, renkli işlem türleri, kompakt satır işlemleri ve dar ekran için yatay tablo kaydırma. Sunucu tarih/numara filtresi, sayfalama, önizleme, yazdırma, iade/değişim, belge ekleri ve gerekçeli iptal devam eder.

## Doğrulama

- `npm run build`: tür kontrolü ve üretim derlemesi başarılı.
- İlk tam paket: 55 dosya geçti; muhasebe testindeki eski Cari → Kasa hızlı yol sırası beklentisi yeni Kasa → Cari sırasıyla uyuşmadı. Yeni kullanıcı kararına göre beklenti güncellendi; hesap/tahsilat beklentileri değiştirilmedi.
- İki yeni bellek içi DOM/API senaryosu: birleşik Türkçe kişi/tür/çok birimli bakiye filtresi, detaya gidip listeye dönüş; hesap kartında ayrı TL/USD ve doğru hesabın düzenleme formu. Hedefli muhasebe paketi 17/17 başarılı.
- Son tam paket: **56 dosya / 431 test başarılı**, mevcut iki işçi ve süre sınırlarıyla.
- Gerçek tarayıcı/piksel, mobil klavye, fiziksel baskı/okuyucu ve saha mutabakatı açık. Önceki tarayıcı otomasyonu politika engeli başka araçla aşılmadı. DOM testleri görsel ekran kanıtı değildir.
- Canlı mağaza verisine yazılmadı; çalışan sunucu durdurulmadı veya yeniden başlatılmadı. Finansal hesap, transaction, kur/tutar onayı, rol ve tekrar koruması değiştirilmedi.

## Referans sınırı

[Stripe Payments resmî sayfası](https://stripe.com/payments) kaynak olarak okundu. Kimlik doğrulamalı Dashboard canlı incelenmedi; Stripe'ın birebir kopyası veya piksel eşdeğeri iddia edilmez. Tasarım, mevcut kuyumcu iş akışı ve kullanıcının tek tek bildirdiği sorunlara göre uygulanmıştır.
