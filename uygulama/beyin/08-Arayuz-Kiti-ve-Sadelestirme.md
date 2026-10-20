---
baslik: Arayüz Kiti ve Esnaf Odaklı Sadeleştirme
kategori: Arayüz
durum: Tamamlandı — Linear + Qonto Tasarım Dili, Açık/Koyu Tema, Mobil 3'lü Kur Kartı ve Muhasebe Sadeleştirmesi (20 Ekim 2026)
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

## CSS ve Tasarım Sistemi (Linear + Qonto)
- **Qonto (Açık Tema, varsayılan):** Ferah `#f4f6f9` çalışma zemini, saf beyaz `#ffffff` kartlar, ince `#e2e8f0` kenarlıklar, net tipografik hiyerarşi ve tabular rakamlar.
- **Linear (Premium Koyu Tema, `:root[data-tema='koyu']`):** Üst çubuk ve yan menüdeki güneş/ay düğmesiyle anında geçiş (`localStorage: kuyumcu_tema`). Derin `#0b0f17` zemin, `#111827` yüzeyler, ince `#1f2937` kenarlıklar ve sıcak altın (`#fbbf24`) vurgular.
- **Katman sırası:** `temel → ortak → sayfa` (`arayuz.css`); sayfa CSS'i en son kazanır.
- **Form Hiyerarşisi (`temel.css` + `kit/Alan.tsx`):** Her etiket (`12.5px`, `font-weight: 600`, koyu metin) girdinin tam üstünde dikey hizalıdır; açıklama/ipucu metni girdinin altında ayrı satırda durur. Etiketler asla input yanında bilgi metni gibi sıkışmaz.
- **Kırılımlar:** Yalnız `max-width: 600 / 960 / 1280`. Renk/ölçü tek kaynağı `degiskenler.css`.

## Telefon Çerçevesi ve Kur Şeridi
- **Üst Çubuk (`≤960 px`):** `60 px` yükseklik, `44×44 px` kenarlıklı dokunma hedefleri (tema değiştirici + menü çekmecesi düğmesi).
- **Zengin Mobil Menü Çekmecesi (`App.tsx`, `cerceve.css`):** İki parçalı büyük Mağaza/Muhasebe anahtarı (`44 px`), her menü seçeneğinde `36×36 px` simge kutusu, kalın başlık ve altında ikincil görev açıklaması (`min-height: 54 px` kart görünümü) + görünür **Oturumu kapat** düğmesi.
- **Ferah 3'lü Mobil Kur Bandı (`≤600 px`, `KurSeridi.tsx`, `cerceve.css`):** Gram Altın, Dolar ve Euro yan yana 3 eşit kartta (`min-height: 68 px`), üstte büyük satış fiyatı, altta alış fiyatı ile sıkışmadan sunulur.

## Muhasebe Ekranlarında Kutu Kirliliğinin Kaldırılması ve Aksiyon Önceliği
- **Gereksiz kutular kaldırıldı:** Gelir/Gider, POS ve Fişler ekranlarının tepesindeki tekrarlayan `.bolum-rehberi` açıklama kutuları kaldırıldı; filtre şeritleri (`AracSeridi duz`) kutusuzlaştırıldı.
- **Birincil aksiyonlar ekranın üstüne taşındı (kaydırma zorunluluğu bitti):**
  - **Kasa ve Gün Sonu (`Kasa.tsx`):** "Ana kasa sayımı" formu hesap hareketleri tablosunun üstüne (ilk ekrana) alındı; tarih seçici + Bugün + Yenile mobilde tek satırda toplandı.
  - **Cariler (`Cariler.tsx`):** Seçili kişide uzun ödeme/borç geçmişi tabloları açılır `<details className="cari-detayli-ozet">` içine alındı; **Tahsilat / ödeme** formu kaydırmadan doğrudan görünür hale getirildi.
  - **Kasa ve Banka Hesapları (`ParaHesapPaneli.tsx`):** **Hesaplar arası transfer** eylemi panel başlığına birincil düğme ve üst açılır form olarak taşındı.

## Doğrulama
- 20 Ekim 2026: `npm run typecheck`, `npm run build` ve Vitest test paketi başarılı; geçici bellek içi sunucu ve gerçek Chromium mobil görünümünde (`390×844`, Qonto Açık + Linear Koyu tema) görsel olarak doğrulandı.
