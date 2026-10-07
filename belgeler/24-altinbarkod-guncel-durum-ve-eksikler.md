# AltınBarkod karşılaştırması ve güncel durum

> Tarihsel denetim kaydıdır. 7 Ekim'deki sonraki arayüz, kur kaynağı ve test güncellemeleri için [proje haritası ve sohbet devrini](28-proje-haritasi-ve-sohbet-devri.md) esas alın.

6 Ekim 2026. Bu belge güncellendi; ayrıntılı kanıtlar ve kapanış ölçütleri [25 numaralı mühendislik denetiminde](25-muhendislik-denetimi-ve-kapanis-plani.md).

## Mevcut seviye

**Ürün/barkod odaklı, tek mağaza için yerel alfa.** Ürün ekleme, listeleme, barkod, etiket önizleme/baskı, satış, cari ve ön muhasebe çekirdeği kodda vardır. Kullanıcı/rol, FIFO maliyet, POS, gelir/gider, stok sayımı, dönem kapanışı ve otomatik yedek modülleri de mevcuttur. Eski belgelerdeki “bu modüller yok” ifadeleri bugünü anlatmaz.

Ana akış **Ürün ekle → Ürün listesi → Barkod ve etiket**. Mağaza/Muhasebe ayrı çalışma alanlarıdır. Kurlar, paylaşılan referansın satır düzenine göre sade alış–satış tablosuna çevrildi. Kullanıcının 7 Ekim izniyle mevcut mağazanın USD/EUR kaynağı Trunçgil Finance v4 serbest piyasaya geçirildi: 30 saniye kaynak kontrolü, 10 saniye ekran yenilemesi. TCMB günlük ve elle seçenekleri de korunur. Son renk düzenlemesi altın sarısı ve gümüş gri kullanır. Yinelenen bölüm/sekme/tablo çizgileri kaldırıldı; boşluk ve hafif zemin farklarıyla ayrım yapılır. Başlıklarda yalnız ana başlık kalır; üst etiket, başlık açıklaması ve menü kategori yazıları kaldırılmıştır. Giriş alanlarının ince sınırı ve altın odağı korunur; seçimler alt çizgi yerine altın zemin/yazıyla gösterilir.

## Kapatılan doğruluk sorunları

Önceki sürümde açık listelenen dört sorun artık açık değildir:

- Negatif gram başı işçilik ve geçersiz satış tutarı reddedilir.
- Hurda/döviz/HAS değerleri satış onayında değişirse kabul edilen tutar denetlenir ve işlem durur.
- Tekil ürün yeniden okutulunca miktar artırılmadan fiyat yenilenir.
- LAN HTTP’de `crypto.subtle` olmadan da aynı SHA-256 ve güvenli işlem anahtarıyla tekrar koruması çalışır.

Geliştirmedeki beyaz ekran/502 ile girişteki kaynak adresi uyuşmazlığı gerçek Vite–API testleriyle giderildi. Otomatik barkod seri sınırı/özel barkod ayrımı, üç haneli gram, ilk kurulumun atomikliği, giriş hatasının korunması ve veri/render hata görünümleri de düzeltildi. Önceki kritik `shell-quote` bulgusu bağımlılık sürüm düzeltmesiyle kapandı; güncel `npm audit` sıfır bilinen bulgu verdi.

**Doğrulama: 28 test dosyası, 242 başarılı test; tür kontrolü/üretim derlemesi başarılı.** Uzun 1001 fiş ve 32 günlük disk yedeği senaryolarında yerel süre sınırları artırıldı; doğrulamalar kaldırılmadı. Bu bir performans kabulü değildir. TCMB resmi kaynağı canlı okundu ve çalışan mağazada USD/EUR bülten tarihi doğrulandı.

Son kullanıcı isteğiyle beş `[ÖRNEK]` ürün, iki cari, ayrı deneme kasası ve dört örnek işlem eklendi. Yöneticiye ürün silme eklendi: stoktan kayıtlı çıkış, listeden kaldırma, geçmiş fiş/cari bağlarını koruma ve çıkışı iptal ederek geri getirme. 16 mevcut yedek temizlendi; otomatik yedekleme etkin. Ayrıntılı veri ve test kanıtları 25 numaralı belgede.

## Öncelikli açık işler

| Sıra | Kodda doğrulanmış eksik | Kapanış |
| --- | --- | --- |
| 1 | Etiket kopya adedi ve baskı kuyruğu | Ürün başına adet, doğru toplam ve ölçülü önizleme/baskı |
| 2 | Ürünlerde grup/ayar/gram filtreleri, sıralama/sayfalama | Birleşik filtreler ve sayfalar arasında seçim koruma |
| 3 | Ürün Excel/CSV içe/dışa aktarımı | Önizleme, satır hatası ve mükerrer barkod kontrolü |
| 4 | Yenileme sonrası ürün taslağı/seçimi | Kalıcı devam ve başarılı kayıtta temizleme |
| 5 | Ürün fotoğrafı/model/ölçü/konum alanları | Mağazanın kullandığı alanlarla kart ve liste |
| 6 | Fiş listesinin eksiksiz sayfaları | Mevcut 300 arayüz / 1000 API sınırının ötesine erişim |
| 7 | Cari ekstre tarih filtresi ve çıktı | Ekran–çıktı bakiye/hareket eşleşmesi |
| 8 | Ayrı cihazda otomatik yedek kopyası | Kurtarma provası ve mutabakat |
| 9 | Kaybolan yönetici erişimini kurtarma akışı | Yetkili ve kayıt altına alınmış kurtarma |
| 10 | Açılış paketinin küçültülmesi ve cihaz ölçümü | Gerçek cihazda ölçülmüş süre hedefi |

Kod kanıtları, test dosyaları ve ayrıntılı kapanış koşulları 25 numaralı belgede bulunur.

## Tamamlandı denemeyen doğrulamalar

Yazıcı henüz seçilmedi; fiziksel etiket baskısı ve barkod tekrar okuma testi yapılmadı. Kullanıcının gerçek hesabındaki başarılı giriş, test hesabındaki başarıdan ayrı tutulur. Saha defteriyle mutabakat ve büyük veri hız ölçümü yapılmadı. Canlı tarayıcı görsel kontrolü ortamın yönetici politikası nedeniyle engellendi; DOM testleri görsel test değildir.

AltınBarkod'un güncel kapalı uygulamasının bütün ekranları görülmedi. [Önceki görüntü karşılaştırması](12-altinbarkod-karsilastirmasi-ve-gorsel-dil.md) tarihsel ekranlara dayanır; son dört kullanıcı görseli bu tasarım paketinin referansıdır. Bu nedenle “birebir aynı”, “tüm eksikler bunlar” veya benzerlik/tamamlanma yüzdesi iddiası yoktur. Tam eşdeğerlik kontrolü için karşılaştırılacak güncel ekran/iş akışı kanıtı gerekir.

Resmi muhasebe, e-fatura, sipariş/tamir, TV fiyat panosu, kamera/terazi, bulut ve çok şube, kodda bulunmayan ayrı kapsam adaylarıdır. Ana ürün–liste–etiket akışından önce zorunlu geliştirme gibi sunulmazlar.
