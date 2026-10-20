---
baslik: Arayüz Kiti ve Esnaf Odaklı Sadeleştirme
kategori: Arayüz
durum: Tamamlandı — Linear + Qonto Native Mobil Uygulama Mimarisi (Alt Sekme Çubuğu, Bottom Sheet Menü, Sıfır Kaydırma Muhasebe) (20 Ekim 2026)
guncelleme: 2026-10-20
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
- **Qonto (Açık Tema, varsayılan):** Ferah `#f4f6f9` çalışma zemini, saf beyaz `#ffffff` kartlar, ince `#e2e8f0` kenarlıklar, net tipografik hiyerarşi ve tabular rakamlar.
- **Linear (Premium Koyu Tema, `:root[data-tema='koyu']`):** Üst çubuk ve yan menüdeki güneş/ay düğmesiyle anında geçiş (`localStorage: kuyumcu_tema`). Derin `#0b0f17` zemin, `#111827` yüzeyler, ince `#1f2937` kenarlıklar ve sıcak altın (`#fbbf24`) vurgular.
- **Katman sırası:** `temel → ortak → sayfa` (`arayuz.css`); sayfa CSS'i en son kazanır.
- **Qonto Mikro-Başlıklı Form Alanları (`temel.css` + `kit/Alan.tsx`):** Her etiket (`11.5px`, `font-weight: 650`, `uppercase`, `letter-spacing: 0.04em`) girdinin tam üstünde net bir mikro-başlık olarak durur; odaklandığında altın vurgusu alır. Etiketler asla bilgi metni (`.aciklama`) gibi görünmez.
- **Kırılımlar:** Yalnız `max-width: 600 / 960 / 1280`. Renk/ölçü tek kaynağı `degiskenler.css`.

## Native Mobil Uygulama Kabuğu (`≤960 px` / `≤600 px`)
- **Sabit Alt Sekme Çubuğu (`nav.mobil-alt-bar`):** iOS/Android native uygulama gibi ekranın altında sabit (`60 px + safe-area`, `backdrop-filter: blur(16px)`), 5 ana sekme: **Tezgâh · Ürünler · Kurlar · Muhasebe · Menü**.
- **Alttan Açılan 2 Sütunlu Bento Menü (`nav.yan#ana-menu` Bottom Sheet):** Web sitesi tarzı yandan kayan çekmece yerine alttan yukarı kayan (`translateY`), üst tutamaçlı (`::before` grabber pill) ve tüm modülleri 2 sütunlu bento kartlarıyla tek bakışta sunan native bottom sheet. Modal pencereler (`.kit-pencere`) de mobilde alttan açılan bottom sheet olarak çalışır.
- **Mükerrer Sayfa Başlıklarının Kaldırılması (`ortak-tasarim.css`):** Mobilde üst çubuk zaten ekran adını (`.ust-sayfa`) gösterdiği için sayfa içindeki 48px illüstrasyon ve mükerrer `<h1>` görsel olarak gizlenir (DOM/test erişilebilirliği korunur), yalnızca sağdaki birincil aksiyon düğmesi (`.baslik-sag`) görünür.
- **Kompakt 3'lü Kur Bandı (`≤600 px`, `KurSeridi.tsx`, `cerceve.css`):** Gram Altın, Dolar ve Euro yan yana 3 kompakt finans kartında (`min-height: 46 px`) alış ve satış fiyatlarıyla sunulur.

## Muhasebe Ekranlarında Sıfır Kaydırma (Above-the-Fold Action)
- **Gereksiz kutular ve uzun açıklamalar kaldırıldı:** Form üstündeki çok satırlı açıklama paragrafları kaldırıldı veya alt işlem satırına tek satır olarak indi; filtre şeritleri (`AracSeridi duz`) kutusuzlaştırıldı.
- **Muhasebe Genel Görünümü (`Muhasebe.tsx`):** Üstte 2×2 Qonto metrik kartları, altında 9 dev kart yerine tek bir **Linear native liste grubu** (`min-height: 60 px` ince ayırıcılı satırlar).
- **Kasa (`Kasa.tsx`), Cariler (`Cariler.tsx`), Gelir/Gider (`GiderPaneli.tsx`), Hesaplar (`ParaHesapPaneli.tsx`):** Kısa form alanları mobilde 2 sütunlu (`grid-template-columns: repeat(2, 1fr)`) eşleştirildi; Cariler'de **Tahsilatı kaydet**, Kasa'da **Sayım farkını işle** ve Gelir/Gider'de **Kaydı kesinleştir** butonları **hiç kaydırma yapmadan ilk ekranda** tam görünür hale getirildi.

## Doğrulama
- 20 Ekim 2026: 4 paralel alt ajan (`MobilKabukVeNavigasyon`, `KitVeFormMimarisi`, `MuhasebeMobilDeneyimi`, `MagazaMobilDeneyimi`) ile tamamlandı; `npm run build`, Vitest test paketi ve gerçek Chromium mobil görünümünde (`390×844`, Qonto Açık + Linear Koyu tema) doğrulandı.
