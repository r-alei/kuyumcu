# 58 — Esnaf odaklı sadeleştirme planı

Tarih: 18 Ekim 2026. Kullanıcı projeyi "derli toplu değil, çok fazla gereksiz minik yama var; Tezgâh'ta 2-3 barkod seçeneği, mobil uyumsuz, inputlar her sayfada farklı" diye değerlendirdi ve Claude'u şef olarak yetkilendirdi: işleri alt ajanlara bölerek yönetmesini istedi. Bu belge keşif bulgularını ve verilen kararları kaydeder; sonraki dalgalar buna göre yürür.

## Keşif bulguları (salt okuma + geçici veriyle tarayıcı)

Üç ayrı keşif ajanı kaynak kodu okudu; şef geçici veritabanıyla (canlı veri değil) uygulama içi tarayıcıda 375 px telefon görünümünü inceledi.

**Kapsam:**
- Tezgâh'ta barkod kutusundan önce üç araç duruyor: "Telefonu okuyucu olarak bağla", "Kamerayla okut", "USB okuyucuyu dene" (`Tezgah.tsx:297-301`). Hiçbiri gerçek cihazda doğrulanmadı.
- `GuncellemeYoneticisi` üretim kodunda hiçbir yerden çağrılmıyor; `electron` paketi `package.json`'da yok. 57'deki "otomatik güncelleme tamamlandı" ifadesi kodla örtüşmüyor.
- Şehir bazlı kur (`sehirKurMimarisi.ts`, `sehirKurMerkezi.ts`) web'den çağrılmıyor, satışta kullanılmıyor.
- `package.json` sürümü `0.1.0`; belgeler `v0.2.0` diyor. `app.ts` içinde 113 `/api` kaydı var.
- Varsayılan açılış rotası `urunler` (`App.tsx:58`), menüde ilk sıra Tezgâh.
- Lisans anahtarı girilip süresi dolarsa bütün yazma işlemleri reddedilir (`lisans.ts:353-358`); tek şube için risk.

**Arayüz:**
- `arayuz.css` katman sırası `ekranlar, ortak`: `ortak-tasarim.css` sayfa CSS'ini her zaman ezer; sayfa dosyalarında ölü kurallar birikmiş. `ortak-tasarim.css` kendi içinde çelişiyor ve sayfaya özel kurallarla dolu.
- `input` 10, `button` 9, `.tablo` 9 dosyada yeniden tanımlı; 13 farklı `@media` genişliği; belirteç dışı 96 sabit renk; ~140 sınıfsız düğme; 41 tablonun 14'ü kaydırma kabında.
- Etiket/girdi 4, ızgara 5, araç şeridi 6, form alt şeridi 6, sekme 5 farklı desenle yazılmış; ortak pencere (modal) bileşeni yok.
- Telefonda: menü 16 öğelik yatay kayan şerit, kur bandı ekranın üçte birini kaplıyor, **"Oturumu kapat" telefonda gizli**, ürün/Tezgâh/mal alışı/cari tabloları yana taşıyor. Tarayıcıda Tezgâh ve Cariler görünümüyle doğrulandı; Ürün ekle formu telefonda düzgün.

**Kur:**
- Hafta sonu/kapanış kilidi (dış istekle doğrulandı): Harem Cumartesi öğleden sonra yeni fiyat göndermiyor; 60 dakikadan eski fiyat reddediliyor, `kurAl` satışı durduruyor. Pazar 06:32'de gelen son fiyat Cumartesi 13:39 tarihli.
- Sarrafiye modunda elle düzeltme ve başka kaynağa dönme yolu yok (`Kurlar.tsx:31`, `Ayarlar.tsx:171`).
- `ayarlar.bingolder.com` 403'ü artık kök neden değil; katsayılar herkese açık Google CSV'den okunuyor ve erişilebilir.
- Render `plan: free` uyuyunca socket ve zamanlayıcılar durur (tahmin, denenmedi). Masaüstü motoru `kurAyariDegisti` vermiyor.
- `server/sarrafiye.ts` (`sarrafiyeErisiminiDene`) ölü; bingolder/csv/truncgil/tcmb arayüzden seçilemiyor.

## Kararlar

1. **Silme yok, dondurma var.** Çevresel özelliklerin kodu, API uçları ve testleri kalır; ekrandan/menüden kaldırılır veya Ayarlar altına taşınır. İstisna: ölü kur kodu (`server/sarrafiye.ts`, şehir bazlı kur) kur işinde kaldırılabilir.
2. **Tezgâh'ta tek barkod kutusu.** USB okuyucu klavye gibi çalışır. USB testi, telefon eşleştirme ve kamera **Ayarlar → Cihazlar** bölümüne taşınır. Kamera yalnız telefon genişliğinde barkod kutusunun içinde küçük simge olarak kalabilir.
3. **Ayarlar düzeni:** Genel · Kullanıcılar · Yedek · Cihazlar · Gelişmiş (lisans/uygulama kapısı, bulut). Gelişmiş varsayılan kapalı ve yalnız yöneticide.
4. **Varsayılan açılış Tezgâh.**
5. **Tek bileşen kiti ve tek kırılım seti** (600 telefon / 960 tablet, gerekirse 1280). Sayfalar kite taşınırken yerleşim ve finansal iş akışı değişmez. Palet belirteçleri (`degiskenler.css`) korunur; 50/51'deki lacivert-gümüş-doygun altın kararı geçerli.
6. **Telefonda çerçeve:** kompakt üst çubuk + açılır menü, görünür oturum kapatma, katlanır/kısa kur bandı.
7. **Kur:** Kullanıcı cevabı (18 Ekim 2026): *"Hafta sonu Cumartesi son kapanış fiyatıyla satıyorum; fiyatı bingol.sarrafiye.net ekranından takip ediyorum. Gerekirse elle düzeltirim."* Buna göre:
   - Tek birincil kaynak Bingöl Sarrafiye (Harem ALTIN × Bingöl katsayıları) + dükkân makası.
   - Piyasa kapalıyken son kapanış fiyatı reddedilmez; kaynak zamanıyla saklanır, "Piyasa kapalı · son kapanış Cmt 13:39" etiketiyle gösterilir ve satışta ek tıklama olmadan kullanılır. Kapanış çok eskiyse (72 saati aşarsa) satış elle fiyat ister.
   - Elle düzeltme her modda açıktır; elle girilen fiyat, kendisinden yeni bir canlı fiyat gelene kadar geçerlidir.
   - Ayarlar'da kaynak seçimi: "Bingöl Sarrafiye (canlı)" / "Elle". Ölü kaynaklar kaldırılır; bingolder/csv/tcmb/truncgil dondurulur.

## Dalgalar

| Dalga | İş | Yürütme |
| --- | --- | --- |
| 1 | Keşif: arayüz, kur, kapsam | 3 paralel salt okuma ajanı — tamamlandı |
| 2 | Bileşen kiti, temel CSS birleştirme, katman düzeni, telefon çerçevesi, varsayılan rota | Tek ajan (ortak dosyalar) |
| 3 | Sayfa grupları: A Tezgâh, B Ürünler/etiket, C Mal alışı+Sayım, D Cariler, E Muhasebe panelleri, F Fişler, G Kurlar, H Ayarlar (+Cihazlar/Gelişmiş) | Ayrı dosya kümeleriyle paralel ajanlar |
| Kur | Piyasa kapalı modu, elle düzeltme, ölü kaynakların kaldırılması, masaüstü `kurAyariDegisti` | Ayrı ajan; sunucu tarafı, G ile sıralı |

Ortak dosyalara (`ortak.tsx`, `Simge.tsx`, `degiskenler.css`, `form.css`, `ortak-tasarim.css`, `stil.css`, `tasarim.css`, `arayuz.css`, `App.tsx`, `HesapSecimi.tsx`, `KameraOkuyucuModal.tsx`, `FisCiktisi.tsx`) 3. dalgada yalnız şef dokunur.

## Doğrulama

Her dalga sonunda `npm run typecheck`, `npm test` (2 işçi, bellek içi), `npm run build` ve geçici veriyle uygulama içi tarayıcıda 375 px / masaüstü görsel kontrol. Canlı `uygulama/veri/` kullanılmaz. Gerçek telefon, yazıcı, okuyucu ve saha kontrolü hâlâ ayrı açık iştir.
