---
baslik: Kuyumcu Yönetim — Merkez Beyin Haritası
durum: Referans Görseller Tabanlı Kapsamlı UI/UX Tasarım Sistemi (DealDeck × bitepoint × Coinview × Expinova × MetricFlow), Alttan Pop-up Aksiyon Çubukları ve Native Mobil Alt Bar, üretim paketleri (.exe + .apk + /ios) tamam — 78 dosya / 532 test (23 Ekim 2026)
guncelleme: 2026-10-23
etiketler:
  - merkez
  - mimari
  - yol-haritasi
---

# Kuyumcu Yönetim — Merkez Beyin Haritası

Bu Obsidian kasası (`uygulama/beyin/`), projenin **nasıl çalıştığını**, **bir şeyi değiştirdiğinde nerenin etkileneceğini**, **güvenlik/sorun giderme noktalarını**, **farklı şehirlere farklı kur yansıtma mimarisini** ve **cihazlara kurulum adımlarını** tek bakışta görebilmen için yaşayan ikinci beynindir.

> [!success] Güncel Durum Özeti (23 Ekim 2026)
> - **Simetrik Tablo/Kart Dengesi (`50% / 50%`), Barkod & Etiket Alttan Pop-up Baskı Tepsisi, Ortalanmış Kurlar Sayfası ve Çentiksiz Mobil Üst Kur Bandı (23 Ekim 2026):** Kullanıcının geri bildirimleri üzerine: (1) `Raporlar.tsx`, `GiderPaneli.tsx` ve `Muhasebe.tsx` içindeki yan yana kart ve tablo ızgaraları tam simetrik `repeat(2, minmax(0, 1fr))` ve `align-items: stretch` (`height: 100%`) yapısına geçirildi; (2) `Barkod ve etiket` (`#/etiketler`, `Urunler.tsx`, `urunler.css`) ekranındaki sağ baskı sütunu kaldırılarak ürün tablosu sayfa ortasına (`max-width: 1080px; margin: 0 auto`) alındı, baskı kuyruğu / kod türü seçimi / adet girişi ve barkod önizlemesi ürün seçildiğinde alttan yaylanarak çıkan `.etiket-hazirlik.barkod-alt-popup` tepsisine taşındı; (3) `Kurlar` (`#/kurlar`, `kurlar.css`, `piyasa.css`) ekranı sayfa içinde hem yatay hem dikey ortalandı ve tablo sütunları (`Alış`, `Satış`, `Son değişim`, `Fiyat zamanı`) simetrik hizalandı; (4) Mobilde (`≤960px` / `≤600px`) `.uygulama-kabugu` ve `.kur-seridi` için `max(env(safe-area-inset-top, 0px), 12px)` üst boşluk ve yuvarlatılmış yüzen hap görünümü uygulanarak çentiksiz ekranlarda dahi kur bandının ekranın en tepesine yapışması önlendi.
> - **Abonelikli Kullanıcı Giriş Ekranı Yenilemesi ve Açık İlk Kurulumun Kapatılması (23 Ekim 2026):** Kullanıcının *"ilk kez yükleyen kişi direkt hesap açma yetkisine sahip oluyor, böyle bir şey istemiyoruz; abonelikle hizmet vereceğimizden giriş kısmında kullanıcı adı ve şifre olacak, benim oluşturmadığım hiçbir hesap giriş yapamamalı"* kararıyla `POST /api/oturum/kurulum` açık kurulum ucu `403` ile kapatıldı, `GET /api/oturum` üzerinde `kurulum: false` sabitlendi ve `KimlikKapisi.tsx` (`ortak-tasarim.css`) sol koyu zümrüt/antrasit marka vitrini + sağ `Kullanıcı adı` ve göster/gizle düğmeli `Şifre` formundan oluşan abonelikli kullanıcı giriş ekranına dönüştürüldü.
> - **Sistematik Arayüz Sadeleştirmesi (`Sayfa`, `OlcuSeridi`, `BosDurum`), 11 Yeni 3B Raster Görsel (`ozet-*`, `durum-*`) ve İşletme Gelir/Giderleri & Raporlar Yeniden Kurgusu (23 Ekim 2026):** Kullanıcının *"raporlarda ekstra başlıklarla veriyi boğduk, İşletme gelir/giderleri gibi sayfalar üstte yığılıp altı boş kalıyor, sürekli tekrarlayan veriler ve amacı belirsiz butonlar var, asset üretip kullanalım"* geri bildirimi üzerine: (1) `kit/Sayfa.tsx` ile ortak `<Sayfa dar?>`, `<OlcuSeridi>`/`<Olcu>` ve dikey ortalanabilen `<BosDurum ortala?>` bileşenleri kuruldu; `Baslik` bileşeninden tekrarlayan tarih rozeti ve sol menüyü kopyalayan `Muhasebe özeti` / `Fiş geçmişi` / `Dönem kapanışı` / `Barkod ve etiket` kısayol butonları kaldırıldı; (2) `scripts/gorsel-uret.py` ve `gorsel-istemleri.json` ile mevcut gümüş/altın 3B ürün estetiğinde 11 yeni şeffaf WebP görseli (`ozet-nakit`, `ozet-banka`, `ozet-alacak`, `ozet-borc`, `ozet-satis`, `ozet-gelir`, `ozet-gider`, `ozet-has`, `durum-gelir-gider`, `durum-tamam`, `durum-fis`) üretilip KPI ve boş durumlara bağlandı; (3) `İşletme gelir / giderleri` (`GiderPaneli.tsx`, `SabitGiderPaneli.tsx`, `gelirgider.css`) aylık özet ölçüleri + `Kayıtlar / Aylık sabit giderler / Kategoriler` sekmeleri + kayıtlar tablosu ve kategori dağılım çubuklarıyla dengeli bir çalışma alanına dönüştürüldü (kayıt/plan/kategori formları `Pencere` içinde); (4) `Raporlar` (`Raporlar.tsx`, `KarRaporu.tsx`, `MaliyetRaporu.tsx`, `raporlar.css`) ve `Fişler` (`Fisler.tsx`, `fisler.css`) ekranlarındaki kart+tablo ve grafik+tablo tekrarları kaldırıldı; `Ayarlar` alt pop-up kaydetme barı yalnız kaydedilmemiş değişiklik varken çıkacak şekilde düzeltildi ve milyem/grup tablolarında satır başı etiket tekrarı kaldırıldı.
> - **DealDeck Raporlar Bento Gösterge Paneli, Alttan Pop-up Aksiyon Çubukları & Native Mobil Alt Bar (`referans/rapor.jpg` — 23 Ekim 2026):** Raporlar ekranı (`#/raporlar`, `Raporlar.tsx`, `KarRaporu.tsx`, `MaliyetRaporu.tsx`, `muhasebe.css`) `referans/rapor.jpg` (`DealDeck Sales Report`) Bento mimarisine göre yeniden tasarlandı (sol üstte koyu zümrüt/antrasit vurgulu 2×2 KPI kartları, sol altta dikey sütun grafikli + tablolu `Has varlığı ve pozisyon dökümü`, sağ üstte 3 katmanlı konsantrik SVG halkalı `Stok dağılımı`, sağ altta balon kümesi + yatay oran çubuklu `Kasa, banka ve cari bakiye` kartı). Ayrıca Ayarlar (`Ayarlar.tsx`, `.ayar-alt-popup`), Ürün Listesi/Barkod seçimi (`Urunler.tsx`, `.barkod-alt-popup`) ve Ürün Ekle/Düzenle (`.urun-form-islemleri`) ekranlarında üstteki/uzaktaki kaydet butonları yerine alttan yaylanarak çıkan (`@keyframes alt-popup-cikis` / `barkod-popup-cikis`) koyu cam **Pop-up Aksiyon Çubukları** ve `64px` cam **Native iOS/Android Alt Gezinme Çubuğu** (`nav.mobil-alt-bar` + tutamaklı Bottom Sheet menü) devreye alındı → [[08-Arayuz-Kiti-ve-Sadelestirme]], [[05-Ekranlar-ve-Moduller-Haritasi]].
> - **Üretim Temizliği & Paketleme (`.exe` + `.apk`):** Klasördeki eski prototip (`prototip/`), geçici üretim (`output/`, `.claude/`) ve 58 tarihsel belge temizlendi; yalnız yaşayan belgeler (`28`, `58`, `api-yol-haritasi.json`) ve Obsidian Beyin (`uygulama/beyin/`) korundu.
> - **Masaüstü (`.exe`) & Otomatik Güncelleme:** `electron` (Node 24.22 + `node:sqlite`), `electron-updater`, `esbuild` ve `electron-builder` bağlandı (`npm run masaustu:paket`). Açılışta GitHub Releases (`r-alei/kuyumcu`) kontrolü yapan, indirme öncesi otomatik SQLite yedeği alan ve üstte **"Yeni güncelleme var, indirilsin mi?"** (`GuncellemeCubugu.tsx`) çubuğu çıkaran akış devreye alındı → [[04-Otomatik-Guncelleme-ve-Surum-Mimarisi]].
> - **Mobil (`.apk` & iPhone `/ios`):** Android SDK 36 + Gradle 8.14.3 ile `teslimler/mobil/Kuyumcu-Yonetim-0.2.3.apk` üretildi; iPhone (iOS) için özel `https://kuyumcu-j7t6.onrender.com/ios` tam ekran (`standalone`) uygulama kapısı açıldı (ana adres `/` yine `403` ile kapalı). Her `git push` sonrasında `paketOzeti` (`SHA-256`) parmak iziyle hem Android hem iPhone uygulaması uygulama içinden tek tuşla güncellenir (`v0.2.3`, **78 test dosyası / 532 test** başarılı).
> - **Kanıt:** 23 Ekim 2026, Node v24.18.1 — **78 test dosyası / 532 test**, typecheck, web/mobil build ve Chromium masaüstü (`1440×900`) + mobil (`390×844`) görsel doğrulaması başarılı. Gerçek telefon, fiziksel yazıcı/okuyucu ve saha denemesi kullanıcı tarafından yapılacak.
---

## Temel Düğümler

1. **[[01-Mimari-ve-Uc-Kutu-Kurali|Mimari ve 3 Kutu Kuralı (Neyi Değiştirirsen Ne Etkilenir?)]]**
   - Vitrin (`src/web`), Matematik Motoru (`src/shared`), Kasa/Veritabanı (`src/server`) ve Masaüstü/Güncelleme (`src/desktop`) ayrımı.
   - Neden görünümü değiştirmek veritabanını veya hesapları asla bozmaz?

2. **[[02-Guvenlik-ve-Veri-Koruma-Standartlari|Güvenlik Katmanları ve "İleride Nereye Bakmalıyım?" Rehberi]]**
   - İleride güvenlik kontrolü yapacağın veya sorun yaşayacağın zaman **hangi dosyaya bakman gerektiğini** gösteren acil müdahale tablosu.
   - 39 Değişmezlik Kilidi, Kapalı API (`KUYUMCU_SADECE_API=1`), Uygulama Anahtarı ve Mağaza İzolasyonu.

3. **[[03-Uygulama-Donusum-Yol-Haritasi|Masaüstü + Mobil Uygulama ve Abonelik Mimarisi (Tamamlanan Aşamalar)]]**
   - ✅ **Aşama 1:** Kapalı API (`Headless`) + Cihaz/Uygulama Kilidi
   - ✅ **Aşama 2:** Bilgisayar uygulaması (`Kuyumcu-Masaustu.cmd` / `MasaustuMotoru`)
   - ✅ **Aşama 3:** Tam kapsamlı mobil uygulama (`Capacitor 17 Ekran` + `istemciBaglanti.ts`)
   - ✅ **Aşama 4:** Çoklu mağaza kurulum ve abonelik/lisans sistemi (`KYM1` + `magaza_<kod>` izole şema)

4. **[[04-Otomatik-Guncelleme-ve-Surum-Mimarisi|Otomatik Güncelleme (Auto-Update) ve Sürüm Mimarisi]]**
   - `GuncellemeYoneticisi`: `SHA-256` paket doğrulaması + güncelleme öncesi otomatik SQLite yedeği + `semaGecisi`.

5. **[[05-Ekranlar-ve-Moduller-Haritasi|17 Ekran ve Modüller Haritası]]**
   - Mağaza ve Muhasebe ekranlarının hangi dosyalarda yaşadığı.

6. **[[06-Kur-Sistemi-ve-Piyasa-Kapali-Modu|Kur Sistemi ve Piyasa Kapalı Modu]]**
   - Bingöl Sarrafiye (Harem ALTIN × Bingöl katsayıları) + dükkân makası; hafta sonu kapanış fiyatıyla satış, elle düzeltme önceliği.
   - Şehir bazlı kur 18 Ekim 2026'da kaldırıldı (kullanılmıyordu).

7. **[[07-Telefona-ve-Bilgisayara-Kurulum-Rehberi|Uygulamayı Bilgisayara ve Telefona Nasıl Kurarım? (Basit Rehber)]]**
   - Bilgisayar (`Kuyumcu-Masaustu.cmd`), Android (`.apk`) ve iPhone (`TestFlight / App Store` veya tam ekran uygulama) kurulum adımları.

8. **[[08-Arayuz-Kiti-ve-Sadelestirme|Arayüz Kiti ve Esnaf Odaklı Sadeleştirme]]**
   - Yeni ekran/alan yazarken kullanılacak `src/web/kit/` bileşenleri, CSS katman düzeni, telefon çerçevesi ve dalga durumu.
