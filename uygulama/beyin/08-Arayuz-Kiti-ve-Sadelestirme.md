---
baslik: Arayüz Kiti ve Esnaf Odaklı Sadeleştirme
kategori: Arayüz
durum: Tamamlandı — Referans Görseller Tabanlı UI/UX Tasarım Sistemi (DealDeck × bitepoint × Coinview × Expinova × MetricFlow), Raporlar Bento Gösterge Paneli, Alttan Pop-up Aksiyon Çubukları ve Native Mobil Alt Bar (23 Ekim 2026)
guncelleme: 2026-10-23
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
| `Sayfa` (`dar?`) | Sayfa kökü; `dar` tek görevli form/akış sayfalarını `980px` ortalanmış sütuna alır |
| `OlcuSeridi`, `Olcu` | Üretilmiş 3B görselli (`ozet-*`) ortak KPI/özet ölçüsü kartları (`beyaz\|mavi\|mor\|yesil\|altin\|koyu`) |
| `BosDurum` (`ortala?`) | Üretilmiş 3B görselli (`durum-*`, `sayfa-*`) boş/sonuçsuz durum; `ortala` kalan yüksekliği dikey ortalar |

## Referans Görseller Tabanlı Tasarım Sistemi (`bitepoint` × `Coinview` × `Expinova` × `MetricFlow` — 23 Ekim 2026)
- **Renk ve Yüzey Hiyerarşisi (`degiskenler.css`):**
  - Ana çalışma zemini sıcak taş/adaçayı kırık beyazı (`--zemin: #f3f4ef`), kartlar ve sol menü saf beyaz (`--kart: #ffffff`, `--yan-zemin: #ffffff`), birincil aksiyonlar ve aktif menü hapı `bitepoint` sıcak altın sarısı (`--altin-dugme: #f6c445`, `--altin-dugme-yazi: #141519`), ikincil vurgu koyu zümrüt (`--zumrut: #145346`, `--zumrut-acik: #e6f4f1`).
  - `Coinview` (`örn.jpg`) pastel varlık kartı tokenları: `--pastel-mavi: #eaf2ff`, `--pastel-mor: #efeaff`, `--pastel-yesil: #e6f6ec`, `--pastel-altin: #fef6dc` ve koyu antrasit vurgu yüzeyi `--koyu-kart: #16181f`.
- **Masaüstü Sol Kenar Çubuğu + Mobil Alt Bar (`App.tsx`, `cerceve.css`, `ortak.tsx`):**
  - Masaüstünde (`>960px`) `252px` genişliğinde saf beyaz sol kenar çubuğu (`nav.yan#ana-menu`), üstte altın rozetli marka kutusu, `Hızlı geçiş · Ctrl K` komut tetikleyicisi, 2 haplı `Mağaza / Muhasebe` çalışma alanı seçicisi, altın sarısı aktif sayfa hapı (`#f6c445`) ve en altta kullanıcı profil/durum kartı (`yan-alt`).
  - **Muhasebe Sıralama Disiplini (`muhasebeMenu.ts`, `App.tsx`, `Muhasebe.tsx`):** Günlük operasyon → banka/POS akışı → gider/rapor → dönem kilidi sırasıyla: `Genel görünüm → Kasa ve gün sonu → Cariler (defter) → Fişler, iade ve değişim → Mal alışı → Kasa ve banka hesapları → Kart tahsilatları (POS) → İşletme gelir / giderleri → Raporlar → Stok sayımı → Dönem kapanışı`.
  - **Mobilde Üst Çubuk Yok & Alttan Açılan Muhasebe Menüsü (`≤960px`):** `.ust-cubuk` tüm kırılımlarda gizlidir (`display: none !important`); mobilde üstte hiçbir menü butonu yoktur. Alt gezinme çubuğundaki (`nav.mobil-alt-bar`) **Muhasebe** sekmesine basıldığında doğrudan alt barın üzerinden 2 sütunlu **Bottom Sheet Muhasebe Menüsü** (`nav.yan`) açılır.
  - **Özel Zümrüt Onay Kutuları (`temel.css`, `kit.css` — `1.webp` Expinova):** Tüm `input[type='checkbox']` ve `input[type='radio']` denetimleri yerel tarayıcı kutusu yerine `18×18px` (`border-radius: 5px`) `#16a34a` zümrüt yeşili dolgulu ve beyaz SVG tik işaretli özel bileşenlerdir; `.onay` etiketlerinin etrafında ekstra kutu/hap yoktur.
  - **Kutu İçi Kutu (Box-in-Box) Yok — Tek Katmanlı Tablo ve Liste Mimarisi (`temel.css`, `Kasa.tsx`, `muhasebe.css`):** Filtre şeritleri (`.liste-arac-cubugu`) ve bölüm kapsayıcıları (`.muhasebe-sayfasi .panel`, `.cari-sayfasi .panel`, `.urun-listesi.panel`) dış kutu olmadan doğrudan zemin üzerinde yer alır; `.tablo` satırları `border: 0` ile kenarlıksız tek katmanlı beyaz şeritlerdir (`1.webp` Expinova); `Muhasebe` `Son hareketler` ve `Muhasebe seçenekleri` ise `örn.jpg` (`Coinview` Market) gibi kutusuz düz satırlar olarak sunulur.
  - Sayfa başlıklarında (`Baslik`) sağ üstte Türkçe biçimlendirilmiş güncel tarih rozeti (`.baslik-tarih`).
- **Fişler Ekranı — `bitepoint` (`örnekfiş.jpg`) Fiş Kartları Izgarası + `MetricFlow` (`2.webp`) Tablosu (`Fisler.tsx`, `fisler.css`, `fis.css`):**
  - Üstte koyu zümrüt aktif haplı tür filtre şeridi (`.fis-durum-haplari`: `Tümü`, `Satış`, `Cari & Tahsilat`, `Mal Alışı & Kasa`, `İade & İptal`).
  - Ortada 3 sütunlu **Fiş Kartları Izgarası** (`.fis-kart-izgarasi` / `article.fis-siparis-karti`): `44×44px` zümrüt/altın kod rozeti, müşteri/cari adı ve `#no / tür` alt başlığı, pastel durum hapı (`✓ Tamamlandı`, `◷ Kalanlı`, `↺ İptal`), tarih/saat satırı, kalem dökümü, kalın toplam satırı ve `Detayları Gör` + `Fişi Yazdır` çift aksiyon düğmesi.
  - Altta `table.fis-tablosu` içinde yüzen beyaz satır kartları ve renkli `.simge-islem` eylem düğmeleri.
- **Raporlar Ekranı — `DealDeck` (`referans/rapor.jpg`) Asimetrik Bento Gösterge Paneli (`Raporlar.tsx`, `KarRaporu.tsx`, `MaliyetRaporu.tsx`, `muhasebe.css`):**
  - Sol üstte 2×2 KPI metrik kartları (`.rapor-kpi-izgara`): İlk kart koyu zümrüt/antrasit vurgulu (`.birincil-vurgu`) `Has raporu (toplam değer)`, diğer 3 kart saf beyaz yüzeyde `Altın pozisyonu`, `Stoktaki altın` ve `Kasa ve banka (TL)`.
  - Sol altta `DealDeck Customer Habbits` karşılığı `Has varlığı ve pozisyon dökümü` kartı (`.rapor-aliskanlik-karti`): Koyu bilgi hapı (`.rapor-grafik-ipucu`), `v.hasKalemleri` için dikey yuvarlatılmış sütun grafiği (`.rapor-sutun-grafik`) ve `TabloKabi` içinde tam döküm tablosu.
  - Sağ üstte `DealDeck Product Statistic` karşılığı `Stok dağılımı` kartı (`.rapor-halka-karti`): Gerçek stok kalemlerinin (`Tekil ürünler`, `Ziynet kalemleri`, `Hurda / has partileri`) oranlarını gösteren 3 katmanlı konsantrik SVG halka grafiği (`svg.rapor-halka-svg`) ve yüzdelik kategori satırları.
  - Sağ altta `DealDeck Customer Growth` karşılığı `Kasa, banka ve cari bakiye` kartı (`.rapor-dagilim-karti`): İç içe yuvarlak balon kümesi (`.rapor-balon-kumesi`) + yatay ilerleme çubuklu (`.rapor-cubuk-satir`) ve birim bazlı bakiye dökümü.
- **Alttan Pop-up Aksiyon Çubukları & Native Mobil Alt Bar (`Ayarlar.tsx`, `Urunler.tsx`, `App.tsx`, `cerceve.css`, `ayarlar.css`, `urunler.css`, `tezgah.css`, `malalisi.css`):**
  - **Ayarlar Pop-up Kaydetme Barı (`.ayar-alt-popup`):** Üstteki kaydet butonu kaldırıldı; alttan yaylanarak çıkan (`@keyframes alt-popup-cikis`) koyu antrasit cam bar, değişiklik yapıldığında altın halka ile parlar ve `Vazgeç` + `Ayarları kaydet` aksiyonlarını başparmak hizasında sunar.
  - **Barkod & Etiket Seçim Pop-up Barı (`.barkod-alt-popup`):** Ürün listesinde veya etiket ekranında ürün seçildiği anda alttan pop-up efektiyle (`@keyframes barkod-popup-cikis`) çıkar; seçili ürün/etiket sayısını, `Seçimi temizle`, `Kuyruğu düzenle` ve doğrudan `N etiketi yazdır` butonunu sunar.
  - **Native iOS/Android Alt Gezinme Çubuğu (`nav.mobil-alt-bar` & `nav.yan`):** `64px` yüksekliğinde bulanık cam (`backdrop-filter: blur(20px)`) alt bar, dokunma ölçekleme tepkisi (`:active { transform: scale(0.94) }`), tutamak çubuklu (`::before`) Bottom Sheet Muhasebe çekmecesi ve alt barla çakışmayan yapışkan alt aksiyon barları (`bottom: calc(72px + env(safe-area-inset-bottom))`).

- **Sistematik Sadeleştirme, Tekrar Temizliği ve 11 Yeni 3B Görsel (`kit/Sayfa.tsx`, `gelirgider.css`, `raporlar.css`, `scripts/gorsel-uret.py` — 23 Ekim 2026):**
  - Sayfa başlıklarındaki (`Baslik`) tekrar eden tarih rozeti ve sol menüyü kopyalayan `Muhasebe özeti` / `Fiş geçmişi` / `Dönem kapanışı` bağlantıları kaldırıldı; her sayfa başlığında yalnız o sayfanın birincil eylemi yer alır.
  - `scripts/gorsel-uret.py` ve `scripts/gorsel-istemleri.json` ile 11 yeni şeffaf 3B WebP görsel (`ozet-nakit`, `ozet-banka`, `ozet-alacak`, `ozet-borc`, `ozet-satis`, `ozet-gelir`, `ozet-gider`, `ozet-has`, `durum-gelir-gider`, `durum-tamam`, `durum-fis`) üretilerek `Olcu` ve `BosDurum` bileşenlerine bağlandı.
  - `İşletme gelir / giderleri` (`#/giderler`) yalnızca üstte duran form görünümünden çıkarılıp seçili ayın `Gelir / Gider / Net` özeti, `Kayıtlar · Aylık sabit giderler · Kategoriler` sekmeleri, kayıt tablosu + kategori dağılım çubukları ve `Pencere` içi kayıt/plan/kategori formlarıyla dengelendi.
  - `Raporlar` (`#/raporlar`) ve `Fişler` (`#/fisler`) ekranlarında aynı veriyi hem kart/grafik hem tablo olarak iki kez gösteren bloklar ve dekoratif rozetler kaldırıldı; `Ayarlar` pop-up kaydetme çubuğu yalnız kaydedilmemiş değişiklik varken görünecek şekilde düzeltildi ve milyem/grup tablolarında satır başı etiket tekrarı kaldırıldı.
- **Abonelikli Kullanıcı Giriş Ekranı (`KimlikKapisi.tsx`, `ortak-tasarim.css`, `KullaniciPaneli.tsx` — 23 Ekim 2026):**
  - Açık ilk yönetici kurulum formu kaldırıldı; giriş ekranı her durumda yalnızca `Kullanıcı adı` ve göster/gizle düğmeli `Şifre` alanlarını içeren normal kullanıcı girişi sunar.
  - Masaüstünde sol tarafta koyu antrasit/zümrüt vitrin paneli (`.giris-vitrin`), sağ tarafta `Yetkili Abone Girişi` rozetli saf beyaz form paneli (`.giris-paneli`) yer alır; `≤960px` mobil/tablet görünümde vitrin gizlenip kompakt marka başlıklı tek sütunlu giriş kartına dönüşür.
- **Simetrik Tablo/Kart Izgaraları (`1fr 1fr` + `stretch`), Barkod & Etiket Pop-up Tepsisi, Ortalanmış Kurlar ve Çentiksiz Mobil Üst Kur Bandı (`cerceve.css`, `temel.css`, `urunler.css`, `kurlar.css`, `piyasa.css`, `raporlar.css`, `gelirgider.css`, `muhasebe.css` — 23 Ekim 2026):**
  - Yan yana duran tüm tablo ve analitik kartları (`Raporlar`, `İşletme gelir / giderleri`, `Muhasebe genel görünüm`) `repeat(2, minmax(0, 1fr))` ve `align-items: stretch` (`height: 100%`) ile birebir eşit genişlik ve yüksekliğe kavuşturuldu; beyaz kart içindeki tablolar (`.panel .tablo:not(.fis-tablosu)`) net satır çizgileriyle standartlaştırıldı.
  - `Barkod ve etiket` (`#/etiketler`) sayfasında sağ kenar sütunu kaldırılıp ürün tablosu ortalandı (`max-width: 1080px`); ürün seçildiğinde adet, kod türü (`Code 128` / `QR kod`), canlı etiket önizlemesi ve yazdırma butonu alttan pop-up tepsi (`.etiket-hazirlik.barkod-alt-popup`) olarak çıkar.
  - `Kurlar` (`#/kurlar`) sayfasında tablo ve veriler sayfa içine yatay/dikey ortalanarak sütun hizaları dengelendi.
  - Mobilde (`≤960px` ve `≤600px`) üst kur şeridi (`.kur-seridi`) `max(env(safe-area-inset-top, 0px), 12px)` üst boşlukla ekranın en tepesinden aşağı alındı ve `calc(100% - 24px)` genişliğinde yuvarlatılmış yüzen hap banda dönüştürüldü.
## Doğrulama
- 23 Ekim 2026: Şef koordinasyonu ve paralel alt ajanlarla (`DealDeckReportRedesign`, `NativeMobileBottomUX`) tamamlandı; `npm run typecheck`, **78 dosya / 532 test** (`npm test`), `npm run build`, `npm run mobil:build` ve gerçek Chromium (`1440×920` masaüstü + `390×844` mobil) görsel kontrolü başarılı.
