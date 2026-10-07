# Yeni sohbette başlangıç

Bu projeye devam ederken önce [proje haritası ve sohbet devrini](belgeler/28-proje-haritasi-ve-sohbet-devri.md) oku. Bu belge mevcut sayfaları, dosyaları, veri akışını, kullanıcı kararlarını, test kanıtlarını ve açık işleri bir araya getirir. Ayrıntılı API envanteri [api-yol-haritasi.json](belgeler/api-yol-haritasi.json) içindedir.

- Etkin ürün `uygulama/` içindedir. `prototip/` önceki denemedir; kullanıcı özellikle istemedikçe orada geliştirme yapma.
- Yeni sohbeti bütün depoyu tekrar denetlemek veya kapatılmış sorunları yeniden listelemekle başlatma. Önce bu devri kullan, kullanıcının yeni görevine ait dosyaları incele. Değişen kod veya yeni kanıt varsa ilgili doğrulamayı tekrar yap.
- Kullanıcı sade, kompakt, altın sarısı/gümüş gri tasarım istiyor. Ürün ekle/listesi/etiket sol menüde ardışık; Tezgâh menüde ilk. Üstte üçlü adım navigasyonu, gereksiz başlık/slogan veya çok sayıda ayırıcı çizgi ekleme.
- Tezgâhta ürünler tek tabloda; ödeme “Ödemeye geç” ile ayrı pencerede açılır. Kullanıcı uzun sağ ödeme panelini ve ürün başına ayrı kartları reddetti.
- Gerçek ürün fotoğrafları şu an istenmiyor. Üretilen raster kategori/sayfa görselleri kullanılmalı; takıları tekrar CSS/SVG çizimleriyle değiştirme. Gerçek barkodlar ve finansal grafikler veriden üretilir.
- `uygulama/veri/` yaşayan mağaza verisidir, Git dışında tutulur. Kullanıcı/parola/veritabanını sıfırlama, örnek veriyi yeniden ekleme veya yedekleri yeniden silme. Önceki örnek veri ve yedek silme talebi yerine getirildi; sürekli talimat değildir.
- Testleri bellek içi/geçici veride çalıştır. Var olan sunucuyu sırf yeni sohbet başladı diye durdurup yeniden başlatma.
- Para ve altın hesapları `src/shared/` kurallarıyla, ondalık sayılarla yapılır. Fiş geçmişi, transaction, kur/tutar onayı, rol ve tekrar korumasını görsel değişiklik uğruna kaldırma.
- Son doğrulama: 8 Ekim 2026, Node v24.18.1; `npm run build` başarılı, `npm test` 43 dosyada 318 test başarılı. Mantık/etiket/filtre düzeltmeleri `belgeler/30`–`32` kayıtlarında; tekil ürün Excel/CSV aktarımı ve açılış/maliyet sınırı `belgeler/33-urun-excel-csv-aktarimi.md` içinde. Cari tarih filtresi ve ekstre çıktısı `belgeler/34-cari-tarih-filtresi-ve-ekstre-ciktisi.md` içinde. JS bölümleme ve yükleme dayanıklılığı `belgeler/35-js-bolumleme-ve-yukleme-dayanikliligi.md` içinde; gerçek cihaz süresi açık. Bu kayıt o sürüme aittir; gelecekte değişen kod için otomatik garanti değildir. Test işçisi 2; süre sınırlarını keyfî büyütme.
- Tarayıcı piksel/mobil klavye doğrulaması, fiziksel yazıcı/okuyucu ve saha mutabakatı açık. Testlerin geçmesini bunların tamamlanması gibi sunma. Önceki tarayıcı otomasyonu yönetici politikasıyla engellendi; kısıtlamayı başka araçla dolanma.
- Yazıcı henüz seçilmedi. Windows/Electron paketleme yalnız konuşuldu; henüz uygulanmadı ve kullanıcı yalnız bilgi sordu. Yeni paketleme görevi verilmeden bunu başlatma.
- Kesin bilinmeyen durumları özellik/hata/tamamlandı gibi sunma. Kullanıcı özellikle kanıtlı durum ve net eksik listesi istiyor; AltınBarkod'un tüm güncel kapalı ekranlarına erişim olmadığı için eşdeğerlik yüzdesi verme.

Bir görev tamamlanınca ilgili harita/devri güncelle. Kodu etkileyen değişiklikte uygun testleri çalıştır; salt belge düzenlemesinde aynı başarılı bütün test paketini sebepsiz tekrar çalıştırma. Kullanıcı 8 Ekim 2026'da yapılan bütün işlerin commit edilmesini kalıcı olarak istedi: tamamlanan işleri uygun doğrulama ve belge güncellemesinden sonra commit et. Push için ayrıca kullanıcı talebi gerekir; commit isteği kendiliğinden push yetkisi değildir.
