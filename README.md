# Kuyumcu Yönetim Projesi

Türkiye'deki kuyumcuların ürün, barkod, stok, satış, tahsilat, hesap ve hizmet işlemlerini birlikte yönetebileceği uygulama için çalışma klasörü.

Durum: Ürün keşfi belgeleri ve örnek verilerle çalışan yerel etkileşimli prototip. Gerçek mağazada kullanıma hazır ürün değildir.

3 Ekim 2026 güncel yön: Önce kapsamlı mağaza işlevlerini oturtuyoruz; yetki, güvenilir yedekleme ve çok cihaz sonraki aşama. [Elimizdekiler, ihtiyaç listesi ve geliştirme sırası](belgeler/10-uygulama-ihtiyaclari-ve-gelistirme-plani.md). İlk paket ürün–kur–esnek işçilik bağlantısıdır.

> **4 Ekim 2026 — Yeni temel:** Asıl uygulama artık [`uygulama/`](uygulama/README.md) klasöründe (TypeScript + React + Node + SQLite). Has tabanlı çok birimli cari defter, milyem işçilik, hurda mahsubu, karma ödeme, kasa, has raporu ve altın pozisyonu içerir. Aşağıdaki `prototip/` bilgileri referans olarak korunmuştur.

## Prototipi aç

[Yerel prototip](http://127.0.0.1:8765) — sunucu çalışıyorsa bu bağlantıyı tarayıcıda aç.

Sunucuyu yeniden başlatmak için proje klasöründe PowerShell'den:

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory prototip
```

Alternatif: `prototip/index.html` dosyasını güncel bir tarayıcıyla doğrudan aç. Yerel dosyalarda veri saklama davranışı tarayıcıya göre değişebildiğinden HTTP adresi önerilir. Dosya ile HTTP adresi ayrı kayıt alanları kullanır. Uygulamayı kullanmak için npm kurulumu gerekmez; Python yalnız isteğe bağlı yerel sunucu içindir. Sunucu Ctrl+C ile durdurulur.

İlk deneme: **Ürün ekle / fiyatlandır** → **Barkod oluştur** → ürün adı, gram ve saflık → elle fiyat, gram fiyatı + işçilik veya güncel has altın gösterge kuru → **Kaydet ve etiketi hazırla**. Etiket ekranından tarayıcının yazdırma penceresi açılır. Ardından ana ekranda aynı barkodu okut; güncel kur yönteminde fiyat otomatik hesaplanır.

Ana odak, dükkândaki mevcut bilezik ve yüzükleri barkodla kaydetmek, fiyatlandırmak ve etiketlemektir. Mevcut stok kaydı yeni tedarikçi borcu oluşturmaz; yeni mal alımı ayrı seçenektir. Etiket Code 128 içerir; tekrar baskı yeni stok yaratmaz. İsteğe bağlı XAUS bağlantısı güncel gösterge veri alır; gerçek okuyucu/yazıcı uyumluluğu henüz doğrulanmadı. Satış, eski altınla mahsup, iade, sayım ve günlük özet ek akış olarak korunuyor; ödemeler simülasyon, resmî belge/POS entegrasyonu yok.

Veriler tarayıcının `mizan-prototip-v1` localStorage kaydında tutulur. **Deneme rehberi → Örnek verileri sıfırla** başlangıç verisine döner. Aynı ekranda JSON dışa aktarımı vardır; geri yükleme arayüzü yoktur. Bir etkin düzenleme sekmesi kullan. Veri saklama, varsayımlar, kapsam ve deneme adımları: [prototip açıklaması](prototip/README.md).

Kur panosu: metal, ziynet ve döviz için 13 ayrı alış/satış satırı. Ürün **Mağaza satış kuruna bağla** seçeneğiyle gram/adet kuruna ve seçilmiş işçiliğe bağlanır. Kur değişince aynı barkod yeni fiyat verir. Sabit fiyat ve has gösterge kuralları korunur; canlı çoklu piyasa kaynağı henüz bağlı değil. [Ürün–kur teslimatı](belgeler/11-urun-kur-baglantisi-teslimati.md).

Doğrulama: 3 Ekim 2026'da 17 motor/hesap ve 11 DOM arayüz testi geçti. Gerçek tarayıcı otomasyonu önceki yönetici politikası engeli nedeniyle doğrulanmadı. Görsel yerleşim ve cihaz testi açık; DOM testleri bunların yerine geçtiği iddiasını taşımaz. [Test kaydı](prototip/TESTLER.md).

## Belgeler

1. [Kaynaklı araştırma](belgeler/01-arastirma.md): sektör, cihazlar, mevcut çözümler, doğrulanmış kaynaklar ve belirsizlikler.
2. [Kapsam ve gereksinimler](belgeler/02-gereksinimler.md): 38 gereksinim, roller ve kabul koşulları.
3. [İşleyiş modeli](belgeler/03-isleyis-modeli.md): kayıt ilişkileri, satış/ödeme/teslim durumları ve bölüm sorumlulukları.
4. [Örnek işlem paketi](belgeler/04-ornek-islemler.md): uygulama geliştirildiğinde sınanacak hesap ve stok örnekleri.
5. [Çalışma planı](belgeler/05-calisma-plani.md): bağımlılıklar, sonraki teslimatlar ve açık kararlar.
6. [Ürün sözlüğü ve hesap kuralları](belgeler/06-urun-ve-hesap-kurallari.md): alanlar, zorunluluklar, hesap yöntemleri ve hatalı girdi davranışları.
7. [Kullanım akışları](belgeler/07-kullanim-akislari.md): kurulumdan gün sonuna kadar yedi görev akışı ve başarı koşulları.

## Çalışma yaklaşımı

Geniş hedef korunur. Önce tam bir mağaza döngüsünün kuralları oturtulur; tamir, sipariş, şube, toptan ve üretim bununla ilişkilendirilir. Belgelerdeki öneriler kullanıcı tarafından onaylanmış nihai özellikler olarak kabul edilmez.

Bu masaüstü klasörü projenin ana çalışma kopyasıdır. Başlangıçtaki araştırma ve gereksinim belgeleri buraya kopyalanmıştır. Sohbetin çıktılar klasöründeki önceki belgeler başlangıç anlık görüntüleridir; sonraki düzenlemeler burada yürütülür.

Son çalışma: 1 Ekim 2026 — `prototip` alt klasörüne yerel mağaza döngüsü eklendi. Saha, görsel tarayıcı, gerçek hesap ve cihaz doğrulaması açık. Araştırma belgeleri korunmuştur; önceki tarihli “kodlama başlamadı” ifadeleri o aşamanın kaydıdır.

## Okutmada fiyat standardı — 2 Ekim 2026

Ürün bir kez kaydedilip barkodlanır. Yeni kayıtta varsayılan yöntem **her okutmada güncel kur**: metal gramı × milyem / 1000 × güncel has TL/g + kayıtlı sabit işçilik. Ana ekranda tek okutma + Enter ürünün fiyatını otomatik gösterir; stok hareketi veya yeniden kayıt yapılmaz. Eski sabit fiyatlı ürün için Fiyatlandır ekranından güncel kur kuralı bir kez tanımlanır. Fiyat kuralı tahmin edilmez.

Güncel fiyatlanan ürünün etiketi varsayılan olarak fiyat içermez; barkod değişmeden kullanılabilir. Sepette onaylanan fiyat/kur satışta saklanır; geçmiş satış değişmez. Bayat/eksik kurda güncel fiyat verilmez. Bu çalışma standardı resmî sektör standardı iddiası değildir: [Barkod ve okutma fiyatı standardı](belgeler/08-barkod-ve-okutma-fiyati-standardi.md).

## Günlük kullanımın sadeleştirilmesi — 2 Ekim 2026

Ana ekran günlük fiyat sorgusuna sadeleştirildi: tek barkod alanı, ürün adı, metal gramı, saflık, büyük fiyat ve satışa ekleme. Hesap/kaynak ayrıntıları kapalı bölümde; ürün kaydı ayrı ekranda. Yan menüde ek işlemler açılır bölümde tutulur.
