# Yedekleme ve kurtarma

5 Ekim 2026 — uygulanan yerel yedekleme akışı.

## Yedek alma

Yönetici hesabıyla Ayarlar sayfasındaki **Yedek ve kurtarma** bölümünde **Şimdi yedek al** düğmesini kullanın. Sonuç listede görünür; **İndir** ile başka bir diske kopyalayabilirsiniz. Veritabanı dosyasını uygulama açıkken elle kopyalamak yerine bu akışı kullanın: SQLite `VACUUM INTO` işlemi WAL'daki kesinleşmiş kayıtları da kapsayan bağımsız bir dosya oluşturur.

Uygulama başlangıçta ve saatte bir günlük yedeğin varlığını kontrol eder. Türkiye takvim günü başına ilk kontrolde bir otomatik yedek alınır. Uygulama kapalıyken zamanlayıcı çalışmaz; o gün yeni işlemlerden sonra ihtiyaç duyduğunuzda ayrıca elle yedek alın. Son 30 doğrulanmış otomatik yedek tutulur. Elle alınan, sürüm geçişi ve doğrulanamayan dosyalar otomatik silinmez.

Dosyalar aktif veri klasörünün `yedekler` alt klasöründedir; varsayılan yol `uygulama/veri/yedekler` olur. Aynı disk üzerindeki yedek disk arızasına karşı yeterli değildir; indirdiğiniz bir kopyayı ayrı diskte saklayın. Dış diske veya buluta otomatik aktarım bu sürümde bulunmaz.

## Kontroller

- SQLite `quick_check` ve kayıt bağlantıları (`foreign_key_check`).
- Desteklenen şema sürümü: 1–12. Maliyet, iade/değişim, cari mahsup/vade, kullanıcı, denetim ve kapanış/yeniden açma para hesabı ve POS terminal/tahsilat/taksit/yatış ve gelir/gider kategori/kopya ve sabit gider plan/dönem tabloları kopyalanır; ilgili kayıt sayıları ayrıca karşılaştırılır.
- Fiş, hareket, stok hareketi, cari ve ürün sayıları.
- Ondalık hesaplarla hesap/birim ve ürün bazında hareket toplamlarının kaynak mağazayla karşılaştırılması.
- Kurtarma kopyasının kaynak dosyayla SHA-256 ve bakiye özeti eşleşmesi.

Bu kontroller dosya tutarlılığını ve kopyanın eşleşmesini doğrular. Geçmişte yanlış girilmiş bir işlemin işletme açısından doğru olduğunu kanıtlamaz. SHA-256 burada kaynak ve kopyayı karşılaştırır; dışarıdan imzalanmış bir doğruluk belgesi değildir.

## Yedeği kurtarma kopyası olarak açma

1. Ayarlar'da doğrulanmış yedeğin **Kurtarma kopyası** düğmesine basın.
2. Uygulama yedeği aktif veri klasörünün `kurtarma` altındaki yeni, benzersiz bir klasöre açar. Aktif defter değiştirilmez.
3. Ekrandaki fiş/cari/ürün sayıları ve klasörü kontrol edin. Kopyada sonradan oluşan işlemler bulunmayabilir; yedek zamanı esas alınır.
4. Çalışan sunucuyu kapatın. `uygulama` klasöründeki PowerShell terminalinde, ekranda verilen gerçek klasör yoluyla aşağıdaki komutu çalıştırın:

```powershell
$env:KUYUMCU_VERI = 'EKRANDAKI_KURTARMA_KLASORU'
npm start
```

Bu komut yedek kopyayı **aktif çalışma defteri** yapar. Üretim derlemesi olan arayüzü `http://localhost:8787` üzerinden açın. İşlem girmeden önce fiş listesi, cari ekstreleri, kasa ve stok toplamlarını kontrol edin. Kurtarma kopyasına girdiğiniz yeni işlemler asıl deftere kendiliğinden aktarılmaz.

Asıl deftere dönmek için kopyayı kullanan sunucuyu kapatıp aynı terminalde:

```powershell
Remove-Item Env:KUYUMCU_VERI
npm start
```

İki defteri aynı anda aynı portta çalıştırmayın. Kurtarma için aktif veritabanını yerinde ezme işlemi bu sürümde sunulmaz. Eski sürüm kopya açıldığında mevcut v12 geçişi kopyanın üzerinde yapılır; kaynak yedek korunur.

## Doğrulanan senaryolar

Otomatik testlerde WAL açıkken yedek, ayrı klasörde kurtarma ve rapor API'si, aktif defterin sonraki hareketlerinin korunması, bozuk/ileri sürüm yedeğin reddi, yol sınırları, aynı gün tek otomatik yedek, 30 yedek saklama, yedekleme hatasının durum ekranında görünmesi ve dosya indirme kontrol edildi.

Yedek alma/indirme/kurtarma API ve ekranı yöneticiye ayrılmıştır. Şifreleme, harici disk/bulut zamanlaması, kurtarma kopyasını tıklamayla sunucuya bağlama ve büyük veri performans ölçümü açık. Yedek kullanıcı parola özetlerini ve o anda geçerli oturumları da içerir; şifreli dosya değildir. Geri yükleme oturumları otomatik sıfırlamaz; hesap/rol/parola değişikliği ilgili oturumları iptal eder.
