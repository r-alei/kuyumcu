# Ürün filtreleri, sayfalama ve seçim devamı

Tarih: **7 Ekim 2026**. Kullanıcının “devam” isteğiyle 28 numaralı devirdeki ürün filtre/sıralama/sayfalama ve yenileme sonrası seçim devamı işleri uygulandı. Etkin `uygulama/` üzerinde çalışıldı; canlı mağaza verisine yazılmadı, sunucu elle yeniden başlatılmadı. Şema 15 ve 87 endpoint değişmedi.

## Davranış

- Ürün listesi ve etiket ekranında metin/stok filtresine **grup, ayar, en az/en çok gram** eklendi. Filtreler birlikte uygulanır. Gram sınırları Türkçe ondalık girişi kabul eder; negatif/geçersiz/ters aralık görünür hatadır, sessiz düzeltme yapılmaz. Sınırlar dahildir.
- Sıralama kayıt sırası, Türkçe ada göre A–Z, sayısal barkod A–Z ve tekil ürünlerde gram artan/azalan seçenekleri sunar. Ondalık ağırlık karşılaştırması Decimal ile yapılır. Ziynet/parti sekmesinde fiziksel tekil filtreler uygulanmaz; ad/barkod sıralaması korunur.
- Liste **50 satırlık sayfalara** bölünür. Toplam, görünen aralık, sayfa ve Önceki/Sonraki kontrolleri vardır. Filtre/sıralama değişikliği ilk sayfaya döner; sonuç azaldığında geçersiz sayfa bırakılmaz.
- Tablo başlığındaki seçim kutusu **yalnız görünen sayfayı** etkiler (başlık ipucu bunu belirtir). Diğer sayfa/filtre seçimleri korunur. **Filtreleri temizle** seçimleri silmez; **Seçimi temizle** kuyruk ve adetleri temizler. Kuyruk sırası, tablo sıralamasından bağımsız seçim sırasıdır.
- Etiket seçimi, sıra ve kopya adetleri **kullanıcıya bağlı, sürümlü `sessionStorage`** kaydında saklanır. Aynı sekmede yenileme devamı vardır; normal kayıt 8 saat sonra geçersiz sayılır. Açık çıkış kaydı temizler; başka kullanıcı kendi kuyruğunu görür. Oturumun kendiliğinden sona ermesi başka kullanıcıya seçim aktarmaz.
- Bozuk/sürümü farklı/büyük/eski depo kaydı güvenli boş seçime döner. Tarayıcı deposu yazılamıyorsa bellek devamı ve yenilemede kayıp olasılığı görünür uyarıyla belirtilir. Kaydın dışarıdan silinmesi veya sekmenin kapanması için kalıcılık garantisi verilmez.
- Yenilemede ürünün adı/gramı gibi eski kart kopyaları geri yüklenmez; yalnız id/adetler saklanır, ürünler API'den okunur. Silinen ürün kuyruğu baskıyı engeller ve çıkarılabilir. Baskı öncesi son ürün kontrolü, fiziksel barkod ölçüsü ve çift tıklama koruması devam eder.

Filtre/sıralama/sayfa ayarları henüz yenilemede saklanmaz; yenileme devamı ürün seçimi ve etiket adetleri içindir. Sayfalama istemcidedir: `/api/urunler` tüm ürünleri getirir. Bu değişiklik büyük veri/sunucu sayfalaması performans garantisi değildir.

## Dosyalar ve doğrulama

`src/web/urunListesi.ts` filtre/sıralama kurallarını; `sayfalar/Urunler.tsx` filtreler ve sayfalama kontrollerini; `EtiketKuyrugu.tsx` kullanıcı/sekme depo politikasını; `App.tsx` kullanıcı kapsamını; `calisma.css` kompakt filtre yerleşimini yönetir.

`tests/etiket-kuyrugu.test.ts` sekiz senaryoya genişletildi. Yeni kanıtlar gerçek API/bellek içi DB ile birleşik grup/ayar/ondalık aralık, gram sıralama ve hatadan toparlanma; 53 ürünün iki sayfasında bağımsız seçim ve filtre sonrası ilk sayfa; yenilemede sıra/adet devamı ve açık çıkış temizliği. Bağlam testi kullanıcı ayrılığı, bozuk/eski kayıt ve depo yazma hatasını doğrular. Önceki dört kuyruk/baskı testi korunur.

- Node **v24.18.1**, `npm test`: **37 dosyada 299 test başarılı**; işçi 2 ve süre sınırları değişmedi.
- `npm run build`: tür kontrolü ve üretim derlemesi başarılı. JS **542,97 kB**, gzip **153,62 kB**; 500 kB uyarısı sürer.
- Fiziksel baskı/okuyucu, gerçek tarayıcı piksel/mobil klavye ve saha mutabakatı açık. Önceki yönetici otomasyon engeli aşılmadı. Çalışan süreçte sürüm etkinliği bu görevde doğrulanmadı.
- Yeni modül, Excel/CSV aktarımı, paketleme, commit veya push yapılmadı.
