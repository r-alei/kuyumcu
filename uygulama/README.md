# Kuyumcu Yönetim

Kuyumcu için **has (saf altın) tabanlı** yönetim programı: tezgâh satışı, çok birimli cari defter, kasa, stok, barkod etiketi, has raporu ve altın pozisyonu.

**Güncel durum — 8 Ekim 2026:** Yeni sohbette önce kökteki [AGENTS.md](../AGENTS.md) ve [proje haritası / sohbet devri](../belgeler/28-proje-haritasi-ve-sohbet-devri.md) okunur. 17 sayfanın dosyaları, 91 API yolu, veri/görsel konumları, kullanıcı kararları ve açık işler orada eşleştirilmiştir. Son kod doğrulaması **43 dosyada 318 başarılı test ve başarılı üretim derlemesidir**. [Mantık düzeltmeleri ve sınırları](../belgeler/30-mantik-duzeltmeleri-ve-dogrulama.md): gerekçeli ölçü fişi, kullanıcıya bağlı satış taslağı/sonuç kontrolü, ölçülü barkod, fiş sayfalaması, saatlik yedek ve HTTPS ağ erişimi. [Etiket adedi ve kuyruk](../belgeler/31-etiket-adetleri-ve-baski-kuyrugu.md) ile [ürün filtreleri/sayfalama ve seçim devamı](../belgeler/32-urun-filtreleri-sayfalama-ve-secim-devami.md) da uygulanmıştır.

Tezgâh sol menüde ilk sıradadır; ürün ekle, ürün listesi ve barkod/etiket ardından gelir. Ana ekranın varsayılan rotası ürün listesidir. Üstte tekrarlanan üçlü adım navigasyonu kaldırıldı. Satış tek ürün tablosundadır; **Ödemeye geç** geniş ödeme penceresini açar. Ayrıntılar: [son satış arayüzü](../belgeler/27-tezgah-kullanilabilirligi.md). Mağaza ve Muhasebe ayrı çalışma alanlarıdır.

Ana palet altın sarısı **#D4AF37**, gümüş gri ve grafittir. Kompakt yerleşim, az ayırıcı çizgi, ince sınırlı beyaz giriş alanları ve 27 üretilmiş raster görsel kullanılır. Görsel planı: [26 numaralı belge](../belgeler/26-gorsel-uretim-ve-yerlesim-plani.md); kaynaklar `../output/gorsel-uretim/`, uygulama WebP'leri `src/web/assets/gorseller/` içindedir. Gerçek ürün fotoğrafı şu an istenmiyor. Fiziksel baskı, gerçek tarayıcı görsel kontrolü ve saha mutabakatı açıktır.

### Önceki teslimatların kaydı

Aşağıdaki tarihli bölümler geçmiş paketlerin kanıtını korur; eski test sayıları ve tasarım ifadeleri için yukarıdaki güncel durum ve 28 numaralı rehber esas alınır.

Kurlar, beyaz/zebra alış–satış tablosu, filtre, sıralama ve gerçek kayıt grafikleriyle yenilendi. USD/EUR bağımsız **TCMB günlük döviz alış/satış** kaynağından dört ondalık haneyle alınır. Bülten tarihi ve okuma zamanı ayrıdır; aynı bülteni okumak tarihi yenilemez. Ayarlar → USD/EUR kaynağı ile elle giriş seçilebilir. Kaynak hatasında son değer ve tarihler korunur.

7 Ekim 2026: Üst kur bandında fiyat ve farkın yeşil/kırmızı yönü kalıcıdır; geçici yanıp sönme kaldırıldı. Karşılaştırma aynı kaynağın veritabanındaki son farklı satış fiyatına göredir, günlük değişim olarak sunulmaz. Aynı fiyat yeniden okunduğunda ve sayfa yeniden açıldığında yön korunur. Önceki farklı fiyat yoksa nötr gösterilir. Dolar/euro farkı dört haneyle ve TCMB bülten tarihiyle birlikte görünür. TCMB kontrolü altından bağımsız 1 dakikalık aralıklarla, ekran yenilemesi 10 saniyelik aralıklarla yapılır; günlük kaynak gün içinde anlık piyasa hareketi sağlamaz. Bu paket için 5 dosyada 42 test ve üretim derlemesi başarılıdır.

7 Ekim 2026 sonraki güncelleme: Kullanıcı gün içi piyasa verisine geçişi yetkilendirdi. [Trunçgil Finance v4](https://finans.truncgil.com/v4/today.json) USD/EUR alış–satış kaynağı eklendi ve mevcut mağazada etkinleştirildi. Kaynak 30 saniyede bir kontrol edilir; sağlayıcının yayın zamanı korunur, ekran 10 saniyede bir yenilenir. Sağlayıcının fiyat yayımlama hızı uygulamanın kontrol sıklığından ayrıdır. Gelecek/10 dakikadan eski zaman, bozuk/eksik döviz, ters alış–satış, daha eski yayın ve aynı zamanla çelişen fiyat reddedilir. Son geçerli değerler korunur, hata görünür; sessiz TCMB geçişi yapılmaz. Fiyat değişmeden yayın zamanı ilerlediğinde geçerlilik zamanı güncellenir, fiyat geçmişi çoğaltılmaz. Ayarlar'dan TCMB/elle seçimi korunur; yeni kurulum varsayılanı TCMB'dir.

Sayfa başlıkları yalnız ana başlığı gösterir; üst etiket, başlık altı açıklama, menü kategori yazıları ve ürün adımlarının alt açıklamaları kaldırıldı. Kur kaynak ayrıntıları açılır bölümdedir; hata ve işlem uyarıları görünür kalır. Bu aşamadaki dekoratif başlık fotoğrafı kaldırılmıştı; sonraki üretilen sayfa görselleri 26 numaralı belgede kayıtlıdır. Bu paketin doğrulaması: 30 dosyada 262 test ve üretim derlemesi başarılıdır.

Geliştirmedeki `/api.ts` yönlendirmesi ve girişteki kaynak/adres uyuşmazlığı düzeltildi. Negatif satış, kur değişiminde tutar onayı, barkod serisi, LAN HTTP tekrar koruması ve hata görünümleri için düzeltmeler yapıldı. [Mühendislik denetimi, kanıtlar ve kapanış planı](../belgeler/25-muhendislik-denetimi-ve-kapanis-plani.md). Güncel seviye yerel alfadır; fiziksel yazıcı/okuyucu ve saha mutabakatı tamamlanmadı. Canlı tarayıcı görsel kontrolü ortamın yönetici politikası engeli nedeniyle yapılamadı.

Önceki tasarım ve kapsam kayıtları tarihsel belgelerdir: [görüntü karşılaştırması](../belgeler/12-altinbarkod-karsilastirmasi-ve-gorsel-dil.md), [önceki yol haritası](../belgeler/13-muhendislik-eksik-listesi-ve-yol-haritasi.md). Güncel mevcut/eksik ayrımı için 28 numaralı devir rehberini, sorunların önceki kanıtları için 25 numaralı denetimi kullanın.

6 Ekim 2026 örnek veri/silme paketi: Kullanıcı isteğiyle `[ÖRNEK]` işaretli 5 ürün (4 stokta, 1 satılmış), 2 cari, ayrı deneme kasası ve 4 örnek fiş eklendi. `npm run demo:doldur` aynı paketi tekrar çoğaltmaz; kendiliğinden çalışmaz. Örnek işlemler defter ve rapor bakiyelerine yansır. Ürün listesinde, düzenleme formunda ve yeni kaydın sonucunda yöneticinin **Sil** işlemi vardır. Stoktaki parça kayıtlı bir çıkışla kaldırılır; geçmiş fiş/cari/maliyet kayıtları korunur. Çıkış iptal edilirse veya satış iadesi gelirse ürün yeniden görünür. Açık sayımda silme engellenir; ağ tekrarları aynı çıkışı çoğaltmaz. Şema 15, 28 dosyada 242 test ve üretim derlemesi başarılı. Kullanıcının istediği 16 mevcut yedek temizlendi; otomatik yedekleme etkin olduğu için sonraki kontrolde yeni yedek oluşabilir.

## Çalıştırma

Bu bilgisayarda doğrulanan sürüm: Node.js **v24.18.1**. İlk kez:

```powershell
npm ci
npm run build
npm start
```

Tarayıcıda **http://127.0.0.1:8787** adresini açın.

Geliştirme sırasında (kod değişince kendiliğinden yenilenir): `npm run dev` → http://localhost:5173

| Komut | Ne yapar |
| --- | --- |
| `npm start` | Sunucu + derlenmiş arayüz (günlük kullanım) |
| `npm run dev` | Geliştirme modu |
| `npm test` | Otomatik testler |
| `npm run build` | Tür kontrolü + arayüz derleme |

**Veriler:** `veri/kuyumcu.db` dosyasında (SQLite). Sunucu çalışırken başlangıçta ve saatlik kontrolde otomatik tutarlı yedek alınır; son 48 saat noktaları ve son 30 yedek gününün en yeni noktası korunur. Elle yedekler bu politikayla silinmez. Ayarlar → Yedekler ekranından indirme ve ayrı kurtarma kopyası oluşturulur. İkinci kopya varsayılanı kullanıcı ana klasöründeki `Kuyumcu Yedekleri/magaza-<kimlik>` dizinidir. Harici disk/ağ klasörü için `KUYUMCU_YEDEK_HEDEF` tam hedef yoluna ayarlanır. Yerel kopya ikinci hedef hatasında korunur; hedef/son başarı/hata ekranda görünür. Aynı bilgisayardaki ikinci klasör cihaz arızasına karşı bağımsız yedek sayılmaz.

**Diğer cihazlar:** Varsayılan olarak yalnız bu bilgisayardan erişilir. LAN için `KUYUMCU_AG=1` yanında `KUYUMCU_TLS_SERTIFIKA` (PEM sertifika/zincir dosyası) ve `KUYUMCU_TLS_ANAHTAR` (PEM özel anahtar dosyası) gerekir. Sertifika kullanılacak adresi kapsamalı ve cihazlarca güvenilir olmalı; sunucu HTTPS ile açılır. Eksik/geçersiz TLS yapılandırması DB açılmadan reddedilir. `tests/fixtures/` anahtar/sertifikası üretimde kullanılmaz. Yönetici, muhasebe ve kasiyer rolleriyle kullanıcı girişi vardır. İlk yönetici kurulumu sunucu bilgisayarında localhost üzerinden yapılır.

## İlk kurulum adımları

1. **Ayarlar** → dükkân adı, milyem tablosu (satış ve hurda milyemleri), ürün grupları, etiket ölçüsü.
2. **Kurlar** → has altın, ziynet ve döviz alış/satış. **Ayarlar → Altın/CSV kaynağı → Bingöl Kuyumcular Derneği** ile dernek fiyatları otomatik alınabilir. USD/EUR varsayılan olarak TCMB’den gelir.
3. **Kasa** → Açılış bakiyesi.
4. **Ürünler** → Mevcut parçaları gram/ayarla girin, etiket basın. Ziynet stoku için "Ziynet ve partiler" sekmesinde "Stok düzelt".
5. **Cariler** → Müşteri ve toptancılar; defterdeki eski bakiyeler için Al/Ver ile açılış girin.
6. **Tezgâh** → Barkod okut, sat.

## Temel kurallar

### Bingöl Kuyumcular Derneği fiyatları

[Fiyat sayfası](https://www.bingolder.com/p/altin-fiyatlari.html) tarafından kullanılan herkese açık tablonun ilk üç sütunu okunur. Sayfanın hesabı uygulanır: **Kur alış/satış × ilgili ürün katsayısı**, en yakın **5 TL**; ana Kur satırı yuvarlanmaz. Ek sütunlardaki rakamlar kullanılmaz. Kur satırı uygulamanın HAS fiyatının temelidir; Çekme Altın farklı bir ticari satır olarak bilgi amaçlı gösterilir.

HAS, gram 24 altın, çeyrek, yarım, ziynet tam ve Ata olmak üzere 6 kur aktarılır. Bilezik, 14 ayar ve işçilikli ürün fiyatları kaynak tablosunda bilgi amaçlı görünür; ürünlerin kayıtlı işçilik/milyem kuralları değişmez. Döviz ve ons aktarılmaz. Dükkân makası varsa hesaplanan fiyatlara eklenir.

Sunucu açıldığında ve ayarlı aralıkta kaynaklar okunur (varsayılan 5 dakika); Kurlar ekranında **Kurları yenile** düğmesi vardır. Bingöl tablosu kendi yayın zamanını sağlamadığından altın kurunun zamanı son başarılı okuma anıdır; piyasa verisinin o anda değiştiğini kanıtlamaz. TCMB’de bülten günü korunur ve okuma zamanı ayrıca gösterilir. Bağlantı/veri hatasında eski kayıtlar ve zamanları korunur. Kaynak yapısı değişirse adaptörün güncellenmesi gerekebilir.

Güncel doğrulama: 28 dosyada 242 otomatik test ve tür kontrolü/derleme başarılı. Bingöl adaptörünün daha önceki canlı denemesinde 11 TL satırı okunup 6 kur kaydedildi; TCMB bağlantısında USD/EUR resmi değerleri ve bülten tarihi doğrulandı.

### İşlem kuralları

- **Fiyat kaydedilmez.** Her okutmada güncel kurla hesaplanır: `gram × satış milyemi / 1000 × has satış kuru` (milyem yöntemi). Ürün/grup bazında gram başı TL veya sabit fiyat da seçilebilir.
- **Kur eskiyse işlem durur.** Altın ve elle girilen kurlarda varsayılan 60 dk (Ayarlar'dan); TCMB günlük USD/EUR bülteninde en fazla 7 gün. İkinci sınır uygulamanın koruma kararıdır.
- **Okutulan fiyat ile kesinleşen fiyat aynı olmalı.** Arada kur değişirse satış durur, ürün yeniden okutulur.
- **Bakiyeler hareketlerden hesaplanır**, ayrıca saklanmaz. TL, döviz, has ve ziynet birbirine kendiliğinden çevrilmez.
- **Fiş silinmez, değiştirilmez.** Hata → Fişler → İptal et (ters fiş). Veritabanı tetikleyicileri de bunu zorlar.
- **Fiziksel ölçü gerekçeyle düzeltilir.** Stoktaki tekil ürünün gram/ayar değişimi eski/yeni ölçü ve has farkını ayrı fişte tutar; adet ve alış maliyeti değişmez. Açık sayım, kapalı gün ve satılmış ürün engelleri vardır.
- **Satış taslağı aynı kullanıcı/sekmede korunur.** Menü geçişi ve yenileme girişleri korur; dönüşte stok/fiyat kontrolü gerekir. Normal taslak 8 saat geçerlidir; belirsiz satış sonucu aynı işlem anahtarıyla kontrol edilir. Başarı/açık çıkış temizler. Sekme/cihazlar arasında paylaşılmaz.
- **Barkod dar etikete sıkıştırılmaz.** Ayarlar'da ölçü ve 203/300/600 dpi profili seçilir. Gerçek modül/boşluk genişliği sığmıyorsa baskı engellenir. Fiziksel yazıcı/okuyucu provası ayrıca gerekir.
- **Fiziksel altın stokta, para kasada.** Müşteriden alınan hurda/ziynet stoka girer; kasa yalnız TL/USD/EUR tutar.
- **Has raporu** = stok + cari altın + (kasa, banka ve para alacak/borçları güncel kurla has'a çevrilmiş).
- **Altın pozisyonu** = stoktaki altın + carilerdeki net altın (kur gerektirmez). Negatifse altın yükselince zarar edilir.

## Klasörler

```
src/shared/   İş kuralları (sunucu ve arayüz ortak, saf fonksiyonlar)
  sayi.ts       Ondalık hesap, Türkçe sayı okuma
  tipler.ts     Birimler, türler, başlangıç ayarları
  fiyat.ts      Ürün fiyatı, hurda değeri, birim dönüşümleri
  fis.ts        Satış, cari al/ver, kasa, stok, ters fiş kuralları
  rapor.ts      Bakiye, has raporu, pozisyon
  kurCsv.ts     Dernek tablosu (CSV) ayrıştırma
src/server/   Fastify API + SQLite
src/web/      React arayüz
tests/        Otomatik testler
```

## Kalan kapsam

Tekil ürün Excel/CSV açılış aktarımı, önizleme, şablon ve çıktı uygulanmıştır; ayrıntılar [33 numaralı kayıtta](../belgeler/33-urun-excel-csv-aktarimi.md). Toptancı maliyeti/borcu Mal alışı ekranından kaydedilir. Gerçek Excel/indirme kontrolü açık; cari dönem ve ekstre çıktısı uygulanmıştır. Grup/ayar/gram filtreleri, sıralama ve 50 satırlık istemci sayfalaması uygulanmıştır. Ürün/etiket seçimi aynı kullanıcı/sekmede 8 saat yenileme sonrası korunur; açık çıkış temizler. Filtre ayarları yenilemede varsayılana döner. Satış taslağı ve fiş sayfalaması/tarih/no filtresi uygulanmıştır. [Etiket adedi ve baskı kuyruğu](../belgeler/31-etiket-adetleri-ve-baski-kuyrugu.md) ürün başına 1–99 kopyayı ve iş başına en çok 500 etiketi aynı sıralı önizleme/baskıyla sunar. Fiziksel dış ortam yedeği ve canlı kurtarma provası, yazıcı/okuyucu, gerçek tarayıcı/mobil ve saha mutabakatı açık. Ürün fotoğrafı/konumu kullanıcı tercihine bağlıdır. Bulut/çoklu şube, e-fatura, tamir/sipariş, TV fiyat panosu, kamera/terazi bağlantısı ayrıca kapsam gerektirir. Mevcut stok sayımı, maliyet, POS, gider, dönem kapanışı, kullanıcı/rol ve yedek işlevleri kodda vardır. Başlangıç milyem ve ziynet değerleri örnektir; mağazanın kendi değerleriyle doğrulanmalıdır.

Cari kart → Ekstre: başlangıç/bitiş tarihleri; devir, dönem net hareketi ve dönem sonu bakiyesi. Excel/CSV indirmesi yönetici/muhasebede; hesap değişirse yenileme istenir. [34 numaralı kayıt](../belgeler/34-cari-tarih-filtresi-ve-ekstre-ciktisi.md). Gerçek tarayıcı/Excel/saha kontrolü açık.

Ekranlar açılırken yüklenir; yükleme hatasında menü açık kalır ve tekrar deneme vardır. Üretim JS giriş + ürün ekranı toplamı 392,19 kB (önce 551,53 kB); bu dosya ölçümü gerçek açılış süresi değildir. `npm run build` ardından `npm run build:rapor` ile ölçüm tekrarlanır. [35 numaralı kayıt](../belgeler/35-js-bolumleme-ve-yukleme-dayanikliligi.md).
