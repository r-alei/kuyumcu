---
baslik: Arayüz Kiti ve Esnaf Odaklı Sadeleştirme
kategori: Arayüz
durum: 2. dalga tamam; 3. dalga (sayfa grupları) sürüyor
guncelleme: 2026-10-18
etiketler:
  - arayuz
  - kit
  - mobil
  - sadelestirme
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

## CSS düzeni
- Katman sırası `temel → ortak → sayfa` (`arayuz.css`); sayfa CSS'i en son kazanır.
- `temel.css` (öğe varsayılanları, düğme/girdi/tablo/panel), `cerceve.css` (menü, üst çubuk, çekmece, kur bandı), `ortak-tasarim.css` (yalnız paylaşılan), sayfa dosyaları (`tezgah.css`, `urunler.css`, `malalisi.css`, `muhasebe.css`, `kurlar.css`, `piyasa.css`, `fis.css` …).
- Silinen: `stil.css`, `tasarim.css`, `form.css`, `calisma.css`, `gorseller.css`.
- Kırılımlar yalnız `max-width: 600 / 960 / 1280` (eskiden 13 farklı değer). Renk/ölçü yalnız `degiskenler.css`.

## Telefon çerçevesi
- 960 px altı: lacivert üst çubuk (logo, sayfa adı, bağlantı noktası, menü düğmesi) + soldan açılan çekmece (Mağaza/Muhasebe, menü, bağlantı, **görünür Oturumu kapat**).
- 600 px altı kur bandı tek satır (Gram altın + Dolar); dokununca Kurlar.
- Varsayılan açılış `#/tezgah`.
- Tarayıcıda (geçici veri, 375 px) doğrulandı: çerçeve, çekmece, kur bandı.

## Kapsam kararları
- Silme yok, dondurma var: telefon eşleştirme, USB testi, kamera Tezgâh'tan çıkar (Ayarlar → Cihazlar; kamera yalnız dokunmatik/dar ekranda simge). Lisans ve bulut Ayarlar → Gelişmiş.
- Finansal iş akışı, fiş, transaction, rol, tekrar koruması değişmez.

## Dalgalar
| Dalga | Durum |
| --- | --- |
| 1 Keşif (arayüz, kur, kapsam) | Tamam |
| 2 Kit + temel CSS + telefon çerçevesi | Tamam — commit `30596ae`, 74 dosya / 509 test, build başarılı |
| Kur: piyasa kapalı modu | Tamam — [[06-Kur-Sistemi-ve-Piyasa-Kapali-Modu]] |
| 3 Sayfa grupları (Tezgâh, Ürünler, Mal alışı+Sayım, Cariler, Muhasebe, Fişler, Kurlar+Ayarlar) | Sürüyor |

## Açık
- Gerçek telefonda (iPhone Safari) klavye/odak/kaydırma kontrolü.
- Yazıcı, okuyucu ve saha mutabakatı hâlâ ayrı açık işler.
