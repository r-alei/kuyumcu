---
baslik: Arayüz Kiti ve Esnaf Odaklı Sadeleştirme
kategori: Arayüz
durum: Tamamlandı — Bütüncül Linear × Qonto Tasarım Sistemi, Komut Paleti (Ctrl+K), Birleşik Finansal Şeritler ve Son Hareketler (21 Ekim 2026)
guncelleme: 2026-10-21
etiketler:
  - arayuz
  - kit
  - mobil
  - sadelestirme
  - linear
  - qonto
---

# Arayüz Kiti ve Esnaf Odaklı Sadeleştirme

Merkez: [[00-Merkez-Harita]] | İlgili: [[05-Ekranlar-ve-Moduller-Haritasi]], [[01-Mimari-ve-Uc-Kutu-Kurali]] | Plan: `belgeler/58-esnaf-odakli-sadelestirme-plani.md`

Kullanıcı 18 Ekim 2026'da projeyi "derli toplu değil, minik yamalarla dolu, Tezgâh'ta 2-3 barkod seçeneği, mobil uyumsuz, inputlar her sayfada farklı" diye değerlendirdi. Claude şef olarak işi dalgalara böldü ve alt ajanlarla yürüttü.

## Kural: yeni ekran/alan yazarken kiti kullan

`uygulama/src/web/kit/` (`index.ts` hepsini dışa aktarır, CSS `kit/kit.css`):

| Bileşen | Ne için |
| --- | --- |
| `Alan`, `Ekli` | Etiket + girdi + ipucu/hata (eski `ortak.tsx` `Alan` aynı bileşen) |
| `Girdi` (`sayisal: 'ondalik'\|'tam'`), `Secim`, `Onay` | Girdi, seçim kutusu, onay/radyo |
| `Dugme` (`birincil\|ikincil\|metin\|tehlike\|simge`), `DugmeGrubu` | Tek düğme dili; simge düğmesinde `etiket` zorunlu |
| `FormIzgarasi` (1–4 sütun) | 960'ta ≤2, 600'de 1 sütun |
| `Yuzey`, `AracSeridi`, `Sekmeler` | Başlıklı panel, filtre şeridi, sekme/filtre seçimi |
| `TabloKabi` | Her tablo kendi kabında kayar; sayfa yana taşmaz |
| `Pencere` | Yerel `<dialog>`; Escape yalnız kapatır (girdiler korunur), `kilitli`, 600 altında tam ekran |
| `Kume`, `Uyari` | Sınırsız fieldset, uyarı kutusu |

## CSS ve Native Mobil Uygulama Mimarisi (Linear + Qonto)
- **Qonto (Açık Tema, varsayılan — `Cash compass` & Optik Kontrast):** Sıcak taş sol menü (`--yan-zemin: #e6e6e0`, `--yan-yazi: #111215`), topraklanmış sıcak taş çalışma zemini (`--zemin: #f2f2ee`), yalnız özet şeritleri ve girdilerde saf beyaz (`--kart: #ffffff`, `--alan-cizgi: #c6c7be`), tablo başlıklarında hafif taş kuşak (`rgba(17, 18, 21, 0.035)`) ve yüksek kontrastlı karbon tipografi (`--yazi: #111215`, `--soluk: #52555e`).
- **Tam Genişlikte Kayan Kur Bandı (`App.tsx`, `KurSeridi.tsx`, `BingolPiyasasi.tsx`, `cerceve.css`) ve Ayarlar'da Tema Seçimi (`Ayarlar.tsx`):** Kayan kur şeridi (`.kur-seridi`) sol menünün ve tüm uygulamanın en üstünde (`.uygulama-kabugu` içinde tam genişlikte, `"CANLI PİYASA"` etiketi olmadan) kesintisiz akar. Üst çubuk ve sol menüdeki tema değiştirme ikonu kaldırılıp **Ayarlar → Genel → Dükkân** bölümüne **Görünüm teması (`Açık tema (Qonto)` / `Koyu tema (Linear)`)** olarak taşındı.
- **Kutusuz Sekmeler ve Kutusuz Kurlar / Muhasebe:** Sol menüdeki `Mağaza / Muhasebe` geçişi (`.calisma-secimi`), tüm sayfa içi sekmeler (`Tekil ürünler / Ziynet`, `Tahsilat / Hesap ekstresi`, `Tümü / Altın / Döviz`) kutusuz alt-çizgili (`2px solid`) sekmelere dönüştürüldü. `Kurlar` ekranı kutusuz açık finans panosu haline getirildi; `"Kurları düzenle"`, `"Excel / CSV aktarımı"` ve `"0 ürün kuyrukta"` fazlalıkları kaldırıldı; Muhasebe ekranlarındaki tüm iç içe tablo/panel kutuları (`.muhasebe-sayfasi .panel`, `.cari-sayfasi .panel`) düzleştirildi.
- **Kırılımlar:** Yalnız `max-width: 600 / 960 / 1280`. Renk/ölçü tek kaynağı `degiskenler.css`.

## Native Mobil Uygulama Kabuğu (`≤960 px` / `≤600 px`)
- **Sabit Alt Sekme Çubuğu (`nav.mobil-alt-bar`):** iOS/Android native uygulama gibi ekranın altında sabit (`60 px + safe-area`, `backdrop-filter: blur(16px)`), 5 ana sekme: **Tezgâh · Ürünler · Kurlar · Muhasebe · Menü**.
- **Alttan Açılan 2 Sütunlu Bento Menü (`nav.yan#ana-menu` Bottom Sheet):** Web sitesi tarzı yandan kayan çekmece yerine alttan yukarı kayan (`translateY`), üst tutamaçlı (`::before` grabber pill) ve tüm modülleri 2 sütunlu bento kartlarıyla tek bakışta sunan native bottom sheet. Modal pencereler (`.kit-pencere`) de mobilde alttan açılan bottom sheet olarak çalışır.
- **Mükerrer Sayfa Başlıklarının Kaldırılması (`ortak-tasarim.css`):** Mobilde üst çubuk zaten ekran adını (`.ust-sayfa`) gösterdiği için sayfa içindeki 48px illüstrasyon ve mükerrer `<h1>` görsel olarak gizlenir (DOM/test erişilebilirliği korunur), yalnızca sağdaki birincil aksiyon düğmesi (`.baslik-sag`) görünür.
- **Kompakt 3'lü Kur Bandı (`≤600 px`, `KurSeridi.tsx`, `cerceve.css`):** Gram Altın, Dolar ve Euro yan yana 3 kompakt finans kartında (`min-height: 46 px`) alış ve satış fiyatlarıyla sunulur.

## Muhasebe Ekranlarında Sıfır Kaydırma (Above-the-Fold Action)
- **Gereksiz kutular ve uzun açıklamalar kaldırıldı:** Form üstündeki çok satırlı açıklama paragrafları kaldırıldı veya alt işlem satırına tek satır olarak indi; filtre şeritleri (`AracSeridi duz`) kutusuzlaştırıldı.
- **Linear Hızlı Geçiş & Komut Paleti (`Ctrl+K` / `⌘K`, `App.tsx`, `cerceve.css`):** Sol menüde marka başlığının hemen altında `Hızlı geçiş · Ctrl K` tetikleyicisi ve klavye oklarıyla tüm ekranlara veya tema değişimine anında geçiş sağlayan modal komut paleti.
- **Muhasebe Genel Görünümü (`Muhasebe.tsx`, `muhasebe.css`):** Üstte 4 ayrı kutu yerine `1px` iç ayırıcılı **tek birleşik Qonto finansal bakiye şeridi** (`.muhasebe-ozet-grid`), ortada 3 hızlı işlem kartı, altta ise sol sütunda canlı **Son hareketler** listesi (`/fisler?limit=6&sayfa=1`) ve sağ sütunda **Linear modül dizini** (`.muhasebe-alt-izgara`).
- **Tezgâh, Envanter ve Mal Alışı (`Tezgah.tsx`, `Urunler.tsx`, `MalAlisi.tsx`):** Tezgâhta `Barkod / Enter` klavye ipuçlu tarayıcı çubuğu ve rafine ödeme penceresi; Ürün listesinde `52px` yoğunluklu Linear veri tablosu ve `36px` kompakt görseller; Mal alışı ve Sayım özetlerinde koyu kutu yerine ferah şampanya/taş Qonto özet kartı.
- **Kasa (`Kasa.tsx`), Cariler (`Cariler.tsx`), Gelir/Gider (`GiderPaneli.tsx`), Hesaplar (`ParaHesapPaneli.tsx`):** Cariler'de Linear master-detail kişi dizini ve birleşik tahsis önizleme şeridi; Kasa ve Raporlar'da birleşik finansal özet şeritleri; mobilde sıfır kaydırmayla ilk ekranda birincil işlem butonları.

## Doğrulama
- 21 Ekim 2026: 4 paralel alt ajan (`DesignSystemAndShell`, `OverviewAndAccounting`, `PosAndInventory`, `RatesAndSettings`) ile tamamlandı; `npm run typecheck`, **78 dosya / 532 test** (`npm test`), `npm run build`, `npm run mobil:build` ve gerçek Chromium (`1440×900` masaüstü + `390×844` mobil, Qonto Açık + Linear Koyu tema) görsel kontrolü başarılı.
