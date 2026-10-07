# Proje haritası ve sohbet devri

Durum tarihi: **7 Ekim 2026**. Bu belge yeni bir AI'ın projeyi tekrar baştan keşfetmeden devam etmesi için hazırlanmıştır. Kullanıcı kararları ile kaynakta/testte doğrulanan mevcut durum ayrıdır. Etkin uygulama tek mağazaya yönelik yerel alfadır; saha için tamamlanmış veya AltınBarkod'un birebir eşdeğeri olduğu iddia edilmez.

## İlk beş bilgi

1. Etkin proje `uygulama/`; eski `prototip/` referanstır. TypeScript, React, Vite, Fastify, Node `node:sqlite`, Decimal.js, JsBarcode kullanılır.
2. Ana amaç ürün kaydı, ürün listeleme, barkod ve etiket. Satış, cari ve ön muhasebe modülleri kodda mevcut.
3. **Tezgâh ilk menü öğesi**; ardından Ürün ekle → Ürün listesi → Barkod ve etiket → Kurlar → Stok sayımı. Muhasebe kendi çalışma alanındadır. İlk açılışın varsayılan rotası hâlâ `#/urunler`.
4. Son satış düzeni: tek ürün tablosu, altta toplam ve Ödemeye geç; ödeme geniş modal pencerede. Uzun sağ ödeme paneline veya ayrı ürün kartlarına dönülmez.
5. Son doğrulama: **31 test dosyası / 270 başarılı test**, `npm run build` başarılı. Fiziksel baskı ve gerçek tarayıcı görsel kontrolü açık.

Bu devrin teslim commit'ini bulmak için `git log -1 --oneline -- belgeler/28-proje-haritasi-ve-sohbet-devri.md` kullan. Gelecekte dosya güncellenirse bu komut en son devir kaydını gösterir; tarih ve test kanıtını da birlikte değerlendir.

## Çalıştırma ve veriler

Komutlar `uygulama/` içinde çalıştırılır. Bu bilgisayarda kontrol edilen Node sürümü **v24.18.1**. Bağımlılık kilidi `package-lock.json`.

| Komut / adres | İşlev |
| --- | --- |
| `npm ci` | Yeni çalışma kopyasında kilitli bağımlılıkları kurar; zaten çalışan ortamı gereksiz yeniden kurma |
| `npm run dev` | Fastify 8787 + Vite 5173 birlikte |
| `http://localhost:5173` | Geliştirme arayüzü |
| `npm run build` | TypeScript tür kontrolü ve Vite üretim çıktısı |
| `npm start` | `dist/` arayüzünü yerel sunucuyla sunar |
| `http://127.0.0.1:8787` | Derlenmiş uygulama |
| `npm test` | Vitest; varsayılan en çok 2 işçi |
| `npm run typecheck` | Yalnız tür kontrolü |
| `npm run demo:doldur` | Kullanıcı onayıyla çalıştırılacak veri yazma komutu; yeni sohbette otomatik çalıştırılmaz |

`src/server/index.ts` sunucu başlangıcıdır. Varsayılan veri `uygulama/veri/kuyumcu.db`; `KUYUMCU_VERI` başka veri dizini seçebilir. `PORT` varsayılan 8787. `KUYUMCU_AG=1` LAN erişimini açar; varsayılan yalnız 127.0.0.1. LAN ihtiyacı olmadan bunu açma. Gerçek başlangıçta kimlik denetimi etkindir; test sunucusu seçenekleri ayrıca belirlenir.

Şema **15** (`server/sema.ts`, `server/gecis.ts`). Yedek, kurtarma ve belge ekleri yaşayan veri alanıyla ilişkilidir. DB, WAL/SHM ve `veri/` Git dışında; commit mağaza verisini, kullanıcı parolasını veya eski yedeklerin içeriğini taşımaz. `node_modules/` ve `dist/` yeniden üretilir, Git dışında.

## 17 sayfanın yolu

Rotalar hash tabanlıdır. Geliştirmede URL `http://localhost:5173/#/<id>`; üretimde aynı hash 8787 adresine eklenir. Menü, roller ve sayfa bağlama **`uygulama/src/web/App.tsx`** içindedir. Muhasebe sırası `sayfalar/Muhasebe.tsx` içindeki `MUHASEBE_MENU` listesinden gelir. Ayarlar her iki çalışma alanında ayrı bağlantıdır.

Aşağıdaki kod yolları `uygulama/src/web/` altındadır.

| Rota | Alan | Giriş dosyası / ilgili parçalar | Ne var? |
| --- | --- | --- | --- |
| `#/tezgah` | Mağaza | `sayfalar/Tezgah.tsx`, `tezgah.css`, `HesapSecimi.tsx`, `PosSecimi.tsx` | Barkod, tek tablo, satış taslağı, ödeme dialog'u, nakit/kart/havale, döviz, hurda, cari kalan, para üstü |
| `#/urunekle` | Mağaza | `sayfalar/Urunler.tsx`, görünüm `ekle`, `calisma.css` | Ürün/grup/barkod, ayar/gram/fiyat yöntemi, stok kaynağı, temsili görsel ve fiyat özeti, kaydet/sil |
| `#/urunler` | Mağaza | `sayfalar/Urunler.tsx`, görünüm `liste` | Tekil/parti sekmeleri, metin/stok filtresi, etiket seçimi, düzenleme, yöneticinin silmesi, parti stok düzeltme |
| `#/etiketler` | Mağaza | `sayfalar/Urunler.tsx`, görünüm `etiket`; `Etiket.tsx` | Ürün seçimi, Code 128, mm ölçülü önizleme, toplu tarayıcı baskısı |
| `#/kurlar` | Mağaza | `sayfalar/Kurlar.tsx`, `kurlar.css`, `KurSeridi.tsx`, `kurDegisimi.ts` | Altın/döviz alış-satış tablosu, gerçek geçmiş grafikleri, kaynak/zaman/hata, yenileme, elle satır düzenleme |
| `#/sayim` | Mağaza | `sayfalar/Sayim.tsx` | Sayım açma, barkod/miktar, karşılaştırma, onay/iptal |
| `#/muhasebe` | Muhasebe | `sayfalar/Muhasebe.tsx` | Diğer muhasebe bölümlerine görselli bağlantılar |
| `#/cariler` | Muhasebe | `sayfalar/Cariler.tsx`, `CariMutabakatPaneli.tsx` | Cari kartlar, defter, al/ver, açılış, mahsup ve vade |
| `#/kasa` | Muhasebe | `sayfalar/Kasa.tsx` | Kasa hareketleri, açılış, gün sonu |
| `#/hesaplar` | Muhasebe | `sayfalar/Muhasebe.tsx` → `ParaHesapPaneli.tsx` | Kasa/banka kartları, desteklenen birimler, transfer |
| `#/pos` | Muhasebe | `sayfalar/Muhasebe.tsx` → `PosPaneli.tsx` | Terminal, komisyon/bloke/taksit, POS bekleyen alacağı ve banka yatışı kayıtları; fiziksel banka çekim entegrasyonu değildir |
| `#/giderler` | Muhasebe | `sayfalar/Muhasebe.tsx` → `GiderPaneli.tsx`, `SabitGiderPaneli.tsx` | Gelir/gider sınıfları, işletme giderleri ve aylık planlar |
| `#/malalisi` | Muhasebe | `sayfalar/MalAlisi.tsx`, `form.css` | Tedarikçi, borç birimi, tekil/parti alış ve maliyet |
| `#/raporlar` | Muhasebe | `sayfalar/Raporlar.tsx`, `MaliyetRaporu.tsx`, `KarRaporu.tsx` | Has varlığı, altın pozisyonu, maliyet ve kâr |
| `#/kapanis` | Muhasebe | `sayfalar/Muhasebe.tsx` → `KapanisPaneli.tsx` | Tarihli defter, kapanış ve yeniden açma |
| `#/fisler` | Muhasebe | `sayfalar/Fisler.tsx`, `IadeFormu.tsx`, `DegisimFormu.tsx`, `BelgeEkleri.tsx` | Fiş geçmişi, ters fiş, iade/değişim, belge ekleri |
| `#/ayarlar` | Ortak | `sayfalar/Ayarlar.tsx`, `KullaniciPaneli.tsx`, `YedekPaneli.tsx` | Dükkân, ürün grupları/milyem, etiket, kur kaynakları, kullanıcılar ve yedekler |

Giriş/ilk yönetici kurulumunun ayrı hash rotası yok: bütün uygulamayı **`KimlikKapisi.tsx`** sarar. Roller `src/shared/kimlik.ts`, sunucu denetimi `src/server/kimlik.ts`/`app.ts`. Arayüzde yönetici tüm sayfaları, muhasebe rolü Ayarlar dışındakileri, kasiyer Tezgâh/Kurlar'ı görür; esas yetki sunucudadır.

## Mimari ve değiştirme noktaları

```mermaid
flowchart LR
  W[React sayfaları] --> A[web/api.ts]
  A --> F[server/app.ts]
  F --> M[server/magaza.ts]
  W --> S[shared iş kuralları]
  M --> S
  M --> D[(SQLite)]
  K[Kur adaptörleri] --> M
  Y[Yedek ve kurtarma] --> D
```

| Konu | Dosya / dizin | Sorumluluk |
| --- | --- | --- |
| Web giriş / CSS sırası | `src/web/main.tsx` | Hata sınırı, React başlangıcı; stil import sırası önemlidir |
| Menü / rota / genel durum | `src/web/App.tsx` | 17 rota, çalışma alanları, `/durum` için 10 saniye yenileme |
| Ortak UI | `src/web/ortak.tsx` | Başlık, alan, uyarı/bildirim, sayı biçimi ve veri hook'ları |
| HTTP istemcisi | `src/web/api.ts` | Hata/401, SHA-256, işlem tekrar anahtarı; LAN HTTP fallback |
| Ekran hata sınırı | `src/web/HataSiniri.tsx` | Render hatasında boş beyaz ekran yerine görünür hata |
| API | `src/server/app.ts`, `istekSemalari.ts` | Endpoint, kaynak denetimi, roller, istek doğrulaması ve tekrar işlemleri |
| Kalıcılık / servis | `src/server/magaza.ts` | Transaction, fiş, stok, kur, maliyet, rapor ve SQL bağlantısı |
| DB yapısı | `src/server/sema.ts`, `gecis.ts` | Şema 15, migration ve sürüm koruması |
| Sayı / fiyat / satış | `src/shared/sayi.ts`, `fiyat.ts`, `fis.ts`, `tipler.ts` | Decimal.js, birimler, fiyat ve mutabakat kuralları |
| Diğer saf iş kuralları | `src/shared/` | Alış, FIFO/rapor, iade, cari mahsup, kapanış, hesap, POS, gider, sayım |
| Sayım / maliyet / cari / belge | `src/server/sayim.ts`, `partiMaliyeti.ts`, `cariMutabakat.ts`, `belgeEkleri.ts` | Özel kalıcılık bileşenleri |
| Kur akışı | `src/server/kurKaynagi.ts`, `doviz.ts`, `tcmb.ts`, `truncgil.ts`; `src/shared/bingolder.ts`, `kurCsv.ts`, `kur.ts` | Kaynak adaptörleri, periyot, doğrulama ve geçerlilik |
| Yedek | `src/server/yedek.ts`, `src/web/YedekPaneli.tsx` | Tutarlı kopya, saklama ve ayrı kurtarma kopyası |
| Demo | `src/server/ornekVeri.ts`, `ornekDoldur.ts` | Tek transaction, tekrar çoğaltmayan `[ÖRNEK]` paketi |

API yolları kaynak dosyadan çıkarıldı: [87 endpoint'in tam listesi](api-yol-haritasi.json). Her öğe HTTP yöntemi, yol ve `app.ts` satırını içerir; UTF-8/LF satır sonlarıyla hesaplanan kaynak SHA-256 da kayıtlıdır. API dosyası değişirse bu envanteri güncelle. JSON'daki satır numaraları yalnız o kaynak sürümü içindir.

Temel uç grupları: `/api/oturum*`, `/kullanicilar`, `/denetim`, `/durum`, `/ayarlar`, `/urunler*`, `/barkod*`, `/kurlar*`, `/cariler*`, `/fis/*`, `/fisler`, `/sayimlar*`, `/para-hesaplari*`, `/pos/*`, `/gider-kategorileri*`, `/sabit-giderler*`, `/rapor`, `/maliyet-raporu`, `/kar-raporu`, `/gunsonu`, `/kapanislar`, `/tarihli-defter`, `/yedekler*`. Bu kısa listede yollar `/api` öneki altında değerlendirilir; tam imzalar JSON'dadır.

## Kullanıcı tarafından belirlenen tasarım

- Ana amaç ürünleri kaydetmek, listelemek ve barkodlamak. Ürün/etiket geçişlerini üstte tekrar eden üçlü adımlarla gösterme; sol menü yeterli.
- Altın **`#d4af37`**, gümüş **`#eef0f3`**, grafit **`#34373d`**. Kaynak token'lar `tasarim.css`. Önceki 25 numaralı belgedeki eski sarı tonları tarihsel kayıttır.
- Kompakt görünüm; dengeli boşluk, az çizgi, hafif yüzey ayrımı. Kutusuz görünümde alan sınırları kaybolmasın: inputlarda temiz beyaz yüzey, tek ince sınır ve odak kalır.
- Sayfa başlığında yalnız ana başlık; pazarlama üst etiketi ve alt açıklama yok. İşlevsel alan etiketi, hata, kaynak tarihi ve hesap ayrıntıları kaldırılmaz.
- Kategoriler arası geçişte ürün ve kur tablolarının ortak sütun şablonu korunur. Ürün listesi tekil/parti görünümlerinde beş sütun; label görünümünün ayrı şablonu var. Gerçek tarayıcı ölçümü hâlâ açık.
- Tezgâhta ürünler ortak tabloda; altta temizleme/toplam/Ödemeye geç. Ödeme pencere içinde, büyük yöntem düğmeleri ve sabit başlık/alt işlem alanıyla. Küçük ekranda pencere içeriği tek sütun.
- Gerçek ürün fotoğrafı eklemek şu an hedef değil. Temsili takı görselleri gerçek stok parçasının fotoğrafı gibi sunulmaz.

CSS giriş sırası `main.tsx`: `stil.css` → `tasarim.css` → `piyasa.css` → `form.css` → `calisma.css` → `kurlar.css` → `gorseller.css` → `tezgah.css`. Genel token/layout, form, ürün/etiket, kur, görsel ve satış değişikliklerini kendi dosyalarında yap; sonradan gelen override'ları dikkate al.

## Görsellerin yeri

- **27 üretilmiş raster görsel**: 7 kategori; ürün listesi dışındaki 16 rota için sayfa kompozisyonu; giriş, arama, yedek ve kullanıcı yönetimi. Ürün listesi başlıkta genel tepsiyi yeniden kullanır.
- Kullanılan WebP'ler `uygulama/src/web/assets/gorseller/`; toplam **639.412 bayt**. Kategori 128 px, sayfa 384 px, giriş 800 px.
- Kaynak PNG'ler `output/gorsel-uretim/kaynaklar/`. Tam istemler ve yollar `output/gorsel-uretim/manifest.json`; toplu inceleme `gorsel-panosi.jpg`; boyut/şeffaflık bilgileri `dosya-olculeri.json`.
- Tekrar hazırlama betiği `uygulama/scripts/gorselleri-hazirla.py`; bitmap üretimi değildir, kaynakları koruyup kullanım türevlerini hazırlar.
- Bağlama `SayfaGorseli.tsx`, `UrunGorseli.tsx`; boyutlar `gorseller.css`. Başlıklar `SayfaGorselBaglam` ile rotanın görselini alır. Kontrol simgeleri `Simge.tsx` içinde vektör kalır.
- Vite kökü **`src/web`**. Dev görsel yolu **`/assets/gorseller/<ad>.webp`**; `/src/web/assets/...` HTML fallback döndürür. `import.meta.glob` üretim URL'lerini çıkarır.
- Code 128 `Etiket.tsx`/JsBarcode ile gerçek ürün barkodundan; kur grafikleri gerçek kayıt geçmişinden çizilir. Yapay barkod/fiyat/grafik üretme.

## Korunacak veri ve işlem davranışları

1. Para/gram/has ondalık hesapları Decimal.js ile; gösterim ile kayıt hassasiyeti ayrıdır. Tekil gram ekranda/etikette üç hanedir.
2. Bakiyeler hareketlerden türetilir. Birimler kendiliğinden birbirine çevrilmez. Fişler düzenlenmez/silinmez; düzeltme ters fiş ve bağlı işlemlerle olur.
3. Satış fiyatı barkod okutulunca alınır; kesinleşirken sunucu tekrar hesaplar. Fiyat/kur değişirse işlem durur, girişler korunur. Hurda/döviz/HAS için beklenen tutar ve kur kontrolü de vardır.
4. Ürün silme yöneticidedir; geçmişi koruyan arşiv/çıkış mantığıdır. Stok varsa kayıtlı çıkış olur. İptal/iade ile yeniden görünür olabilir; barkod yeniden başka ürüne verilmez. Açık sayım engeli korunur.
5. Yazma transaction'dır; hatada kısmi fiş, stok, borç veya maliyet bırakılmaz. İstemci tekrar anahtarı ve sunucu tekrar koruması birlikte korunur.
6. Modalı kapatmak girişleri silmez. Enter otomatik satış kaydetmez. Kart terminali ve uygun para hesabı dolu ödeme satırlarında doğrulanır. Döviz birimi değiştirilince önceki miktar temizlenir.
7. Başarılı satış taslağı temizler, ana ekranda sonucu gösterir; barkod alanına döner. İşlemi temizleme, kullanıcı onayını almadan taslağı silmez.

## Kurlar ve geçmişte tamamlanan istekler

USD/EUR için kullanıcı önce TCMB günlük kur istemiş, daha sonra gün içi başka kaynağı yetkilendirmiştir. Çalışan mağazada **Trunçgil v4** etkinleştirilmişti; bu ayar DB'dedir ve Git'le başka bilgisayara taşınmaz. **Yeni kurulumun varsayılanı TCMB**; TCMB/Trunçgil/elle seçenekleri Ayarlar'dadır. Trunçgil 30 saniye, TCMB 60 saniye kontrol edilir; genel UI 10 saniyede yenilenir. Bu aralıklar sağlayıcının fiyat yayımlama garantisi değildir.

Kaynak zamanı ile okuma zamanı ayrıdır. Hatalı/bayat/geri giden/çelişen yayın reddedilir; son geçerli fiyat ve tarih korunur, başka kaynağa sessiz geçiş yapılmaz. Üst bant yeşil/kırmızı yönü aynı kaynağın **son farklı satış fiyatıyla** karşılaştırır; günlük değişim veya sahte yön değildir. Önceki uygun kayıt yoksa nötrdür. Altın kaynağı ve USD/EUR bağımsızdır.

Kullanıcı isteğiyle önceden beş `[ÖRNEK]` ürün (dört stokta, biri satılmış), iki cari, ayrı deneme kasası ve dört fiş eklendi. Bu geçmiş işlem yeni sohbette tekrar seed etme talimatı değildir; mevcut canlı sayıları burada yeniden sorgulanmadı. 16 yedek önceden silindi; otomatik yedek etkin olduğundan sonradan yeni yedek çıkabilir. Çalışan veritabanı ve kullanıcı parolası sıfırlanmadı.

## Doğrulama kaydı ve ilgili testler

7 Ekim 2026, Node v24.18.1:

- `npm run build` başarılı; son üretim JS **525,56 kB**, gzip **148,11 kB**. 500 kB uyarısı devam ediyor.
- `npm test`: **31 dosya, 270 test başarılı**. `vitest.config.ts` varsayılan işçi 2. Bazı eski belgelerdeki 242/262/263 sayıları geçmiş paketlerdir.
- `tests/tezgah-akisi.test.ts`: gerçek Fastify API ve bellek içi SQLite; nakit/para üstü, çift tıklama, POS/3 taksit, havale/nakit, döviz/nakit, fiyat değişikliği/toparlanma, temizleme ve modal Escape/Enter davranışı.
- `tests/urun-akisi.test.ts`, `urunSilme.test.ts`: oluşturma, düzenleme, etiket, silme/onay ve geçmiş koruma.
- `tests/arayuz.test.ts`: filtre/sütun/etiket seçimi, kur/kimlik/hata ekranları; hurda/döviz/cari HAS isteğinin doğru satırlara eşlenmesi.
- `tests/gelistirme.test.ts`: gerçek Vite/HTTP; eski `/api.ts` proxy 502 ve Origin/Host giriş uyuşmazlığının düzeltmesi.
- `tests/tcmb.test.ts`, `truncgil.test.ts`, `kurSeridi.test.ts`, `kurDegisimi.test.ts`: kaynak, zaman, doğrulama, geçmiş/yön.
- `tests/dogruluk.test.ts`, `fiyat.test.ts`, `api-tekrar.test.ts`, `webApi.test.ts`: tutar, kur onayı, barkod serisi, tekrar ve LAN HTTP.
- Diğer testler API sözleşmesi, kimlik, iade/değişim, mahsup, belge, FIFO maliyet, hesap/POS, gider/sabit gider, sayım, kapanış ve yedek kurtarmayı kapsar.

Bu kayıt test edilen sürümün kanıtıdır. Yeni kod değişikliğinde uygun kapsamı tekrar doğrula; her yeni sohbette kaynak envanterini ve başarılı bütün testleri nedensiz tekrar üretme. DOM/API sonucu piksel doğrulaması değildir.

## Açık işler ve karar sınırı

| Öncelik / durum | İş | Kapanış ölçütü |
| --- | --- | --- |
| Ana ürün akışı | Etiket kopya adedi / baskı kuyruğu | Ürün başına adet; önizleme/baskı toplamının eşleşmesi |
| Ana ürün akışı | Grup/ayar/gram filtreleri, sıralama/sayfalama | Birleşik filtre ve sayfalar arasında seçim korunması |
| Ana ürün akışı | Ürün CSV/Excel içe-dışa aktarımı | Önizleme, hata/mükerrer barkod kontrolü, atomik kayıt |
| Ana ürün akışı | Yenileme sonrası taslak/seçim | Kalıcı devam, doğru temizleme, mükerrer işlem oluşturmama |
| Muhasebe | Fiş sayfalaması, cari tarih filtresi/çıktı | Tüm sonuçlara erişim ve ekran/çıktı mutabakatı |
| İşletme | Ayrı ortam yedeği / yönetici erişim kurtarma | Yetkili kurtarma provası ve stok/fiş/bakiye eşleşmesi |
| Performans | JS bölümleme ve gerçek cihaz ölçümü | Uyarıdan bağımsız, ölçülmüş açılış/hedef süre |
| Görsel doğrulama | Gerçek tarayıcı, mobil klavye, modal scroll/fokus | Gerçek ekran ve cihaz kontrolü; otomasyon önceki yönetici politikasıyla engellendi |
| Fiziksel doğrulama | Etiket yazıcısı / barkod okuyucu | Yazıcı henüz seçilmedi; ölçülü baskı ve tekrar okutma |
| Saha doğrulama | Gerçek defter ve büyük veri | Satış/alış/iade/kapanış mutabakatı, ölçülen süreler |
| İsteğe bağlı, ertelenmiş | Gerçek ürün fotoğrafı/model/konum | Kullanıcı fotoğraf istemiyor; öncelikli zorunlu eksik gibi sunma |
| Yalnız konuşuldu | Windows/Electron kurulum paketi | Kullanıcı sadece nasıl yapılacağını sordu; henüz kod/bağımlılık/installer yok |
| Ayrı kapsam | Bulut/şube, resmî muhasebe/e-fatura, tamir/sipariş, TV, kamera/terazi | Yeni açık talep ve kapsam gerekir |

AltınBarkod'un tüm güncel kapalı ekranları görülmedi; benzerlik yüzdesi veya eksik listesinin mutlak tamlığı ileri sürülmez. Kullanıcı gerçek hesabıyla başarılı giriş teyidi ile test hesabının başarılı girişini de birbirinden ayır.

## Belgeleri hangi sırada oku?

- **Bu belge + kök `AGENTS.md`:** mevcut durum, kararlar ve dosya haritası.
- **27:** son Tezgâh tasarımının ve modal davranışının ayrıntısı.
- **26 + görsel manifesti:** üretim planı, kaynaklar ve yerleşim.
- **25:** mühendislik sorunlarının kanıtları ve kapanış koşulları; renk/test sayısı gibi tarihsel bölümler için bu devri esas al.
- **24:** AltınBarkod karşılaştırmasının sınırları ve önceki açık liste.
- **14–23:** yedek, alış/maliyet, kullanıcı/iade, kapanış, hesap, POS, gider, sabit gider, sayım modüllerinin gerekçeleri.
- **01–13 ve `prototip/`:** başlangıç keşfi/tasarım; bugünkü bütün modüllerin mevcut olmadığını gösteren eski ifadeleri güncel eksik listesine taşıma.

## Yeni AI'a verilecek kısa başlangıç mesajı

> Bu projeye kaldığımız yerden devam et. Önce kökteki AGENTS.md ve belgeler/28-proje-haritasi-ve-sohbet-devri.md dosyasını oku. Etkin uygulama uygulama/ içinde; sayfa/API/dosya haritası ve son test kanıtı burada. Baştan genel denetim yapıp kapatılan işleri tekrar listeleme. Son satış tasarımı tek ürün tablosu ve ayrı ödeme penceresidir. Canlı veriyi/parolayı sıfırlama, demo seed veya geçmiş yedek silme işlemini tekrarlama. Yeni isteğime ait dosyaları inceleyip oradan devam et; kanıtsız tamamlanma iddiasında bulunma.
