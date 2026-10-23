---
baslik: Arayüz Kiti ve Esnaf Odaklı Sadeleştirme
kategori: Arayüz
durum: Tamamlandı — Referans Görseller Tabanlı UI/UX Tasarım Sistemi (bitepoint × Coinview × Expinova × MetricFlow), Fiş Kartları Izgarası, Pastel Varlık Kartları ve Yüzen Satırlı Tablolar (23 Ekim 2026)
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
- **Muhasebe, Kasa, Raporlar, Hesaplar ve Kurlar — `Coinview` (`örn.jpg`) Pastel Varlık Kartları (`Muhasebe.tsx`, `Kasa.tsx`, `Raporlar.tsx`, `ParaHesapPaneli.tsx`, `Kurlar.tsx`, `muhasebe.css`, `kurlar.css`, `piyasa.css`):**
  - `.muhasebe-ozet-grid`, `.hesap-kartlari`, `.raporlar-sayfasi .kartlar`, `.bakiye-kartlari` ve `.kur-durum-bandi` 18px yuvarlatılmış pastel kartlardan ve içlerindeki `40×40px` saf beyaz simge kutularından oluşur.
  - `Son hareketler` (`.muhasebe-hareket-satiri`) ve `Kurlar` (`.kur-piyasa-tablosu`) satırlarında `40×40px` koyu antrasit (`#16181f`) kare rozetler yer alır.
- **Tezgâh, Ürünler, Cariler, Mal Alışı, Sayım ve Ayarlar (`Tezgah.tsx`, `Urunler.tsx`, `Cariler.tsx`, `tezgah.css`, `urunler.css`, `cariler.css`, `malalisi.css`, `ayarlar.css`):**
  - Tüm ana veri tabloları `Expinova` (`1.webp`) yüzen beyaz kart satırları (`border-collapse: separate; border-spacing: 0 8px;`) ve yumuşak taş başlık kuşağı kullanır.
  - Tezgâh alt ödeme şeridi (`.satis-alt-serit`) `Coinview` koyu antrasit vurgu barı (`#16181f` zemin, beyaz toplam, altın sarısı `#f6c445` `Ödemeye geç` butonu), ödeme penceresi hızlı tahsilat seçenekleri ise pastel kartlar (`Nakit` yeşil, `Kart` mor, `Havale` mavi) olarak tasarlandı.

## Doğrulama
- 23 Ekim 2026: 4 paralel alt ajan (`CoreTokensAndShell`, `ReceiptsAndOverview`, `PosAndInventory`, `CarilerRatesAndSettings`) ile tamamlandı; `npm run typecheck`, **78 dosya / 532 test** (`npm test`), `npm run build`, `npm run mobil:build` ve gerçek Chromium (`1440×900` masaüstü + `390×844` mobil) görsel kontrolü başarılı.
