# 46 — Tasarım dili incelemesi: muhasebe yüzey parçalanması

**Tarih:** 9 Ekim 2026
**Görev:** Kullanıcı "projenin tasarım dilinde problemler yaşıyorum, özellikle muhasebe kısmında" dedi ve seçenek sunulmadan, projeye yakışır bir araştırma istedi.
**Yöntem:** Salt kaynak kodu incelemesi. `belgeler/37`'deki yöntemin ilk adımı (canlı demo ve tarayıcı doğrulaması) uygulanmadı; tarayıcı otomasyonu yönetici politikasıyla kapalı. Bu nedenle aşağıdaki her bulgu **kaynaktan okunmuş CSS/TSX kurallarının çakışmasıdır**, ekran görüntüsü veya canlı davranış kanıcı değildir.
**Kapsam:** `uygulama/src/web/` altındaki 10 stil sayfası ve 20 sayfa/panel bileşeni. `prototip/` dahil değil.

Kanıt etiketleri: **Kod** (kural dosya:satır ile kanıtlandı) · **Çıkarım** (kurallardan zorunlu sonuç) · **Bilinmiyor** (kodla belirlenemez)

---

## 1. Kök neden: üç taban katman, aynı seçiciler

`main.tsx` stilleri şu sırada yükler (son kazanır):

```
stil.css → tasarim.css → piyasa.css → form.css → calisma.css → kurlar.css → gorseller.css → tezgah.css → muhasebe.css
```

Üç sayfa temel amacı olan katman, neredeyse her ilkel öğeyi yeniden tanımlıyor. **Kod** ile kanıtlanmiş çakışma tablosu:

| Öğe | stil.css | tasarim.css | form.css | Kazanan | Sonuç |
|---|---|---|---|---|---|
| `button.birincil` | `:83` altın zemin, `--lacivert` yazı | `:84` **grafit zemin, #fff8e8 yazı** | `:65` altın zemin, 42px, `--altin-dugme-yazi` | **form.css** | tasarim.css'in "koyu ana düğme" niyeti ölü; proje iki farklı ana-düğme kararı taşıyor |
| `input, select` | `:72-74` 1px `#d6d0c3`, 8px | `:81` çizgisiz, alt-çizgi, saydam | `:17-22` 1px `--alan-cizgi`, 5px, 44px | **form.css** | tasarim.css'in çizgisiz alan dili ölü |
| `.panel` | `:56` beyaz kart, kenarlık + gölge | `:68` saydam, kenarlıksız, 0 köşe | — | tasarim.css, **muhasebe'de muhasebe.css:4 tekrar kart** | iki yüzey dili (bölüm 2) |
| `.uyari` | `:170` kırmızı kart, 8px, 13px | `:118` sol kırmızı çizgi, 11px | — | tasarim.css (+ muhasebe.css:17 flex) | hata uyarısı 11px; bazı yüzeylerde hâlâ `<p class="kirmizi-yazi">` |
| `.aciklama` | `:53` 14px / 820px | `:66` 12px / 720px | — | tasarim.css (+ muhasebe.css:16) | aynı sınıf üç farklı genişlik |
| `.izgara` boşluğu | `:68` 12px | `:90` 20px | `:54` 18px 20px | form.css (+ muhasebe.css:10: 14px 18px) | **tek sınıf, dört değer** |
| `:root font-family` | `:3` 'Segoe UI' | `:3` 'Inter Variable' | — | tasarim.css | stil.css'in font boyutu 15px kök değer olarak yaşıyor |
| `.sekmeler > button.aktif` | `:143` grafit, beyaz | `:107` altın-acık | `:72` kenarlık sıfırlama | tasarim.css + calisma.css:43 | Ürünler'de altın-acık; Cariler'de tamamen başka bir bileşen (bölüm 4) |
| `.buyuk-secenek label` | `:106-108` 2px kenarlık, altın | `:115-116` kenarlıksız, gümüş | — | tasarim.css (+ muhasebe.css:70-71 tekrar 7px) | ödeme formunda kenarlık/gölge karışımı |
| Odak halkası | `:75` `outline: 2px solid var(--altin)` | `:82` aynı outline | `:26` `outline: none` + kutu gölgesi `--alan-halka` | **form.css** (alanlar), tasarim.css (düğme/bağlantı) | **iki odak dili** aynı ekranda |

**Çıkarım:** tasarim.css'in ilan ettiği dil (çizgisiz alanlar, koyu ana düğme, üstü kapalı kartlar) `form.css` ve `muhasebe.css` tarafından büyük ölçüde gölge edilmiş. Stil sayfalarının herhangi birinin "kasıt" metnine güvenilemez; kazanan kurallar sözcük seviyesinde okunmalı.

## 2. Muhasebe'de üç farklı yüzey

`.muhasebe-sayfasi` sarmalayıcısı sadece şu sayfalarda var: `Cariler.tsx:57`, `Kasa.tsx:84`, `Muhasebe.tsx:24` ve `Muhasebe.tsx:45` (ParaBolumu → Giderler, POS, Para Hesapları, Dönem Kapanışı).

**Kod:** `Fisler.tsx`, `Raporlar.tsx` ve `MalAlisi.tsx` çıplak `<>` fragment döndürür; `.muhasebe-sayfasi` sarmalamaz.

Sonuç olarak aynı çalışma alanında üç yüzey bir arada:

1. **Saydam düz panel** (tasarim.css:68) — Fişler `<section className="panel">`, Raporlar'daki `.panel` bölümler, FisCiktisi.
2. **Beyaz 10px köşeli kart** (muhasebe.css:4) — Cariler, Kasa, Giderler, POS, Para Hesapları, Kapanış.
3. **Beyaz 8px köşeli `.form-bolumu` + koyu grafit `.alis-ozet`** (form.css, 12px köşe) — Mal alışı. Bu, yan menü dışındaki **tek koyu yüzey**.

**Çıkarım:** Fişler, Raporlar ve Mal alışı muhasebe'de "sıradan düz bölge", diğerleri "kart" görünür. Kullanıcının "özellikle muhasebe kısmında" dediği hissinin doğrudan sebebi budur: aynı menünün arkasındaki sayfalar farklı kalıplarda.

### Köşe yarıçapı ölçeği yok

`border-radius` değer sayımı tüm `src/web/*.css` üzerinden (**Kod**): `8px`×29, `10px`×15, `6px`×10, `7px`×7, `0`×8, `999px`×4, `50%`×4, `9px`×3, `4px`×3, `3px`×3, `5px`×2, `2px`×2, `16px`×1, `14px`×1, `12px`×1 → **15 farklı değer, ölçek token'ı yok.** `--yaricap: 4px` (tasarim.css) sadece stil.css döneminden kalma seçicilerde kullanılıyor. Muhasebe içinde bile 4 değer bir arada: `.form-bolumu` 8px, `.cari-bolumler` 9px, `.muhasebe-yuzey`/`.muhasebe-ozet-karti` 10px, Tezgâh ödeme penceresi 14px, `.alis-ozet` 12px.

### İki özet kartı dili

Muhasebe ana sayfa ve Kasa `.muhasebe-ozet-karti` (10px, değer `clamp(22px, 2.2vw, 29px)`), Raporlar ise `ortak.tsx`'teki `Kart`/`.kart` (8px, `.kart-deger` 30px). **Kod:** her ikisi de muhasebe menüsünde; rakam stilleri, köşe ve dolgular farklı.

## 3. Başlık ve araç şeridi dört kalıp

**Kod:** Sayfaların `Baslik sag=` içeriği;

| Sayfa | `sag` içeriği | Sınıf |
|---|---|---|
| Fişler | 3 tarih girişi + no girişi + temizle düğmesi | `.dugmeler` |
| Kasa | 2 kısa yol + ana düğme **ve** ayrıca altta ikinci araç çubuğu | `.muhasebe-araclar` + `.muhasebe-arac-cubugu` |
| Cariler | tek ana düğme | `.dugmeler sag` |
| Muhasebe | sadece `.rozet` rozeti | `.rozet notr` |
| Raporlar | tek Yenile düğmesi | düğme |
| Mal alışı | **boş** | — |

İki sorun **Kod** ile sabit:

- Fişler'de tarih filtreleri `.dugmeler` içine konmuş. `input, select { width: 100% }` (stil.css:73, form.css:18) hâlâ geçerli; `.muhasebe-araclar input[type='date'] { width: auto }` (muhasebe.css:20) kuralı `.dugmeler`'e dokunmaz. **Çıkarım:** başlık içindeki tarih girişleri satırın tamamını kaplamaya yatkın; dar ekranda başlık görseli ile çakışır. `belgeler/36`'nın "başlık ile filtre şeridini ayır" önerisinin Fişler'de uygulanmadığı görülüyor.
- Kasa'da **iki** araç çubuğu var (başlık ve hemen altındaki tarih şeridi). `belgeler/37`'nin WOLVOX incelemesindeki "filtre ayrı bölge, liste bağlamı korunsun" ilkesiyle uyuşmaz; bu şerit sadece Kasa'da var.

## 4. "Birini seç" etkileşiminden dört farklı bileşen

Aynı amaç için dört kalıp (**Kod**):

1. `.sekmeler` (stil.css:142 + tasarim.css:105-107 + form.css:72) — Ürünler; etkin = altın-acık, 6px köşe.
2. `.secim-grubu` (form.css:89-94) — Mal alışı `Secenekler`; etkin = altın-acık, 5px, zemin/track yok.
3. `.cari-bolumler` (muhasebe.css:66-68) — Cariler; gümüş track 9px, etkin = beyaz kart, `aria-selected`.
4. `.buyuk-secenek` (stil.css:106-108 + tasarim.css:115-116 + muhasebe.css:70-71) — Cariler ödeme formu; etkin = altın-acık + `#d4af3770` kenarlık, 7px.

**Çıkarım:** Cariler tek sayfada iki seçim bileşeni (`.cari-bolumler` ve `.buyuk-secenek`) yan yana kullanıyor. Erişilebilirlik de tutarsız: yalnızca `.cari-bolumler` `aria-selected` kullanıyor; `.sekmeler`/`.secim-grubu` düğme + `.aktif`/`.secili` sınıf.

## 5. Tablo dili: altı kural kümesi

**Kod:** `.tablo th`/`td` tanımları: stil.css:125-127 → tasarim.css:92-93 (gümüş zemin, BÜYÜK HARF 10px, 12/14px dolgu, zebra) → piyasa.css:30 (sadece `font-weight: 650` — global sızma) → muhasebe.css:12-13 (10px, 11/12px) → calisma.css:16-23 (ürün listesi: **BÜYÜK HARF'i kapatan** `text-transform: none`, 74px satır) → tezgah.css'te `.satis-urun-tablosu` (18px 10px, satırları `border-top`).

Sonuçlar:
- Ürün listesi başlıkları cümle büyüklüğünde, muhasebe tabloları BÜYÜK HARF ile. **Çıkarım:** Mağaza ve muhasebe farklı tablo dili konuşuyor.
- `muhasebe.css:60` `.cari-odeme-ozeti .tablo th` ile `text-transform: none` tekrar kapatılıyor → büyük harf dilinin muhasebe'nin kendisinde de tutarlı olmadığı kanıtlanmış.
- Zebra rengi iki yerde farklı: tasarim.css `#eef0f380` vs calisma.css `#f0f2f580`.
- Satır yükseklikleri: ürün listesi 74px, muhasebe ~46px, Tezgâh ~50px → üç yoğunluk.

## 6. Yan menü simgeleri: ölü ayar + dört çakışma

**Kod (App.tsx:138):** `Simge ad = ['urunekle','etiketler','muhasebe','hesaplar','pos','giderler','kapanis'].includes(s.id) ? s.simge : s.id`. Listedeki 9 kimlik (tezgah, kurlar, sayim, malalisi, cariler, kasa, raporlar, fisler, ayarlar) için `s.id` geçirilir ve bu kimliklerin hepsi `Simge.tsx`'te vektör yolu olarak var. Yani `SAYFALAR`'daki `◈ ◉ ☐ ◇ ◎ ▤ ▦ ≡ ⚙` Unicode karakterleri (**App.tsx:32-48**) **hiçbir zaman render edilmez** — ölü ayar. Menü gerçekte tamamen vektör simge kullanır; "karma simge stratejisi" kanıtlanmamıştır, **Çıkarım** yerine doğrudan yanlış yapılandırma.

Gerçek çakışmalar (App.tsx:32-48 → Simge.tsx yolları):

| Menü ögeleri | Aynı simge |
|---|---|
| Kasa ve gün sonu, POS ve taksitler, Kasa ve banka hesapları | `kasa` (Simge.tsx:12) — **üç öge** |
| Gelir ve giderler, Fişler | `fisler` (Simge.tsx:14) |
| Dönem kapanışı, Stok sayımı | `sayim` (Simge.tsx:11) |
| Genel görünüm, Raporlar | `raporlar` (Simge.tsx:13) |

**Çıkarım:** `banka` (Simge.tsx:5) ve `kart` (Simge.tsx:4) yolları mevcut ama menüde kullanılmıyor; POS ve banka hesapları bunlara yakışıyor. Kullanıcının "simgeler aynı" gözlemi menüde gerçek bir sorundur.

## 7. Sayfa başlığı her yerde 80px görsel

**Kod:** `ortak.tsx` `Baslik` her zaman `<SayfaGorseli>` basar; `SayfaGorseli.tsx:18` HTML özniteliği olarak `width={112} height={112}` yazar; `gorseller.css` ise `.sayfa-gorseli { width: 88px; height: 80px }` ve `.sayfa-baslik { min-height: 80px; flex-wrap: nowrap }` zorlar. **Çıkarım:** öznitelik ile CSS boyutu uyuşmuyor (112 vs 88×80) ve her sayfa başlığı en az 80px yüksek. Fişler'de filtrelerin bu `nowrap` satırı görselle paylaşması gerekir.

## 8. Geri bildirim ve boş durum dili

- **Kod:** `Bos` bileşeni (`ortak.tsx`) var; Fişler `<Bos>Fiş yok.</Bos>` kullanırken panelerde `<p>Yok</p>`, `<p>Henüz sabit gider planı yok.</p>`, `<p>Bekleyen POS tahsilatı yok.</p>` gibi çıplak paragraflar var. Yükleme de benzer şekilde dağınık: `<p>Fişler yükleniyor…</p>`, `<p>Gün sonu raporu yükleniyor…</p>`, `<section className="panel">{r.hata ?? 'Yükleniyor…'}</section>`. Paylaşılan yükleme/boş bileşeni yok.
- Hata sunumu iki yoldan: `<div className="uyari" role="alert">` ve `<p className="kirmizi-yazi">` (`role` bazen var bazen yok).
- Yıkıcı onaylar yerel `prompt()` ile: Fişler iptal (`Fisler.tsx:49`), Kapanış yeniden aç, Cari mutabakat mahsup iptal. Uygulamanın kendi modal (`.satis-odeme-penceresi`) ve bildirim diliyle çelişir.
- Kapanış geçmişinde ham `<pre>{JSON.stringify(g.snapshot.defter, null, 2)}</pre>` (`KapanisPaneli.tsx`) — üretim yüzeyinde biçimsiz JSON dökümü.
- Stil katmanını baypas eden satır içi stiller: `style={{ border: 0, padding: 0 }}` (Kapanış, Para Hesapları, Cari Mutabakat fieldset'leri), `style={{ flex: 1, minWidth: 0 }}` (Mal alışı).
- `stil.css:15` `small { display: block }` globaldir; uygulamanın her `<small>`'unu blok seviyeye zorlar ve `.onizleme small { display: inline }` gibi istisnalar eklenmesini gerekli kılar.

## 9. Ölü ve yetim kurallar

- **Kod:** `.muhasebe-liste` bloğu (calisma.css:79-96, gorseller.css:9-11) yalnızca `Muhasebe.tsx:34`'te `.muhasebe-moduller` ile birlikte kullanılır. `.muhasebe-sayfasi .muhasebe-moduller > a` özgüllüğü (0,3,1), `.muhasebe-liste a`'dan (0,2,1) yüksek; dolgu (20 vs 25/16px), köşe (10 vs 8px), boşluk (15 vs 18px) ve min-height (114 vs 104px) değerlerini eziyor. calisma.css'teki blok yetim/ölü.
- **Kod:** `--lacivert: var(--grafit)` ve `--lacivert-2: var(--grafit-hover)` (tasarim.css:7-8) takma adları hâlâ stil.css ve form.css:115'te kullanılıyor → aynı renk için iki adlandırma şeması.
- **Kod:** eski sıcak paletten `#d6d0c3` (giriş/düğme kenarlığı, stil.css:73/79), `#f0ece3` (satır kenarlığı, stil.css:126), `#f2efe8` (pasif zemin, stil.css:76) hâlâ dosyada; tasarim/form.css tarafından gölgelenmiş ama canlı kalıyor.
- **Çıkarım:** `button.birincil` için üç tanım (bölüm 1) ve `button.buyuk`/`button.sil` (stil.css) gibi form.css öncesi düğmeler katmanı kalınlaştırıyor.

## 10. `belgeler/36` ve `37`'ye göre ne uygulandı, ne kalmadı

**Kod ve belge incelemesi sonucu:** belge 36'nın önerdiği "ortak tasarım sözleşmesi" (renk, başlık, araç şeridi, tablo, form, modal, işlem güvenliği, erişilebilirlik) ile önerdiği uygulama sırası (**Fişler → Cariler → Mal alışı**) uygulamanmamış. Fişler hâlâ çıplak fragment + düz panel, Cariler hâlâ iki seçim bileşeni, Mal alışı hâlâ tek başına koyu özet panel. Belge 36 bu konuda net bir şekilde "uygulanmadı" diyebilir.

Belge 37'nin yöntemi (5 temsili ürün + görev senaryoları + kanıt etiketleri) için: tarayıcı erişimi kapalı olduğu için canlı demo adımı hiç çalışılmadı; bu inceleme yalnızca kaynak kodu incelemesidir. **Bilinmiyor:** WOLVOX/Paraşüt/Zoho/QuickBooks/Xero arayüzlerinin canlı davranışının projemizle karşılaştırılması.

---

## Öncelik sırası önerisi (kullanıcıya seçenek sunmadan, projeye yakışan sıra)

1. **Token tek kaynağı.** Yarıçap ölçeği (örn. 6/8/10px üçlüsü), `--alan-*` ve renk token'ları tek `:root`'ta; stil.css'in eski palet ve `--lacivert` takma adları kaldırılır. En yüksek kazanç, en az görsel risk.
2. **Muhasebe tek yüzey.** `Fisler.tsx`, `Raporlar.tsx`, `MalAlisi.tsx` `.muhasebe-sayfasi` sarmalı alır; `.alis-ozet`'in koyu grafit yüzeyi ya tüm özet panellere yayılır ya açık renge çekilir.
3. **Tablo dili tek kaleme.** Ürün listesinin `text-transform: none` istisnası ile muhasebe BÜYÜK HARF'i tek dile indirilir; zebra rengi tek değer; `piyasa.css:30`'daki global `.tablo th { font-weight: 650 }` sızması kaldırılır.
4. **Araç şeridi tek kalıp.** Filtreler başlıktan `.muhasebe-arac-cubugu`'na taşınır (Kasa'daki gibi), Kasa'daki başlık-altı ikinci şerit tek şeritle birleştirilir.
5. **Tek "birini seç" bileşeni.** `.cari-bolumler` ve `.secim-grubu` ilelebet yan yana kalamaz; biri seçilip diğerine geçirilir, `aria-selected` standardı tümüne yayılır.
6. **Menü simgeleri.** Ölü Unicode ayarlar temizlenir; POS/banka için `banka`/`kart`, kapanış için `belge`, raporlar için ayrı bir simge eklenir (Simge.tsx'e 2-3 yol).
7. **Geri bildirim bileşenleri.** Yükleme/boş/hata için tek bileşen; `prompt()` uygulamanın modal diliyle değiştirilir; Kapanış'taki `<pre>` JSON dökümü tablolaştırılır.
8. **Başlık görseli.** 80px'lik raster görsel küçültülür (örn. 48×48) ve HTML özniteliği/CSS boyutu uyuşmazlığı düzeltilir.

Adım 1-2 muhasebe'deki "farklı kalıp" hissinin büyük kısmını giderir; 3-5 tablo ve panel içindeki tutarsızlığı; 6-8 menü ve genel hissi.

---

## Durum

- **Kodla kanıtlandı:** bölüm 1-9'daki tüm çakışmalar dosya:satır ile.
- **Bilinmiyor:** tarayıcıda gerçek piksel görüntüsü, canlı ürün karşılaştırması (belge 37 yöntemi), fiziksel yazıcı/okuyucu. Tarayıcı otomasyonu yönetici politikasıyla kapalıydı; bu kısıtlama başka araçla aşılmadı.
- **Bu görev salt okumaydı:** kod, canlı veri veya test değiştirilmedi. Testler çalıştırılmadı (belge değişikliği).
- **Açık kalması gerekenler:** Fiş geçmişi, transaction, kur/tutar onayı, rol ve tekrar koruması — görsel düzenleme uğruna kaldırılmaz (AGENTS.md).
