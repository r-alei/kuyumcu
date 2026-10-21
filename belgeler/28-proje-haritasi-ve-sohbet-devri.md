# Proje haritası ve sohbet devri

**Ekstra Menü Çubuklarının Kaldırılması, Tek Alt Bar Navigasyonu ve Muhasebe Seçeneklerinin Doğrudan Ekranda Sunulması — 21 Ekim 2026:** Kullanıcının *"ekstra menü çubuğu istemiyorum, alt barda muhasebe kısmına basıldığında muhasebeye ait seçenekler olsun, menü çok fazla kafa karıştırıyor"* geri bildirimi üzerine: (1) Sol kenar menüsü (`.yan`), üst menü çubuğu (`.ust-cubuk`) ve alt bardaki ekstra `"Menü"` çekmece butonu kaldırılarak tüm uygulamada yalnızca **Alt Bar (`Tezgâh · Ürünler · Kurlar · Muhasebe · Ayarlar`)** tek gezinme çubuğu yapıldı; (2) Alt barda **Muhasebe** sekmesine basıldığında ekstra menü açmadan tüm muhasebe bölümleri (`Kasa`, `Cariler`, `Fişler`, `Mal alışı`, `Hesaplar`, `Gelir/gider`, `Raporlar`, `POS`, `Dönem kapanışı`, `Stok sayımı`) doğrudan ekranda sunulacak şekilde `Muhasebe.tsx` düzenlendi ve alt ekranların sağ üstüne `Muhasebe özeti` dönüş bağlantısı eklendi; (3) `Ürünler` ekranının sağ üstüne de doğrudan `Barkod ve etiket` ve `+ Ürün ekle` geçişleri yerleştirildi (**78 dosya / 532 test**, `npm run build` ve Chromium masaüstü/mobil görsel kontrolü başarılı).

**Sürekli Kayan Flash-News Kur Bandı (En Üst Tam Genişlik), Ayarlar'da Tema Seçimi, Kutusuz Sekmeler/Kurlar/Muhasebe ve Optik Kontrast — 21 Ekim 2026:** Kullanıcının geri bildirimleri doğrultusunda arayüz güncellendi: (1) Kayan kur şeridi (`App.tsx`, `KurSeridi.tsx`, `BingolPiyasasi.tsx`, `cerceve.css`) sol menünün ve sayfanın en üstüne (`.uygulama-kabugu` tam genişlik) alındı, başındaki `"CANLI PİYASA"` yazısı kaldırıldı ve tüm genel kurları (Alış/Satış) sürekli kayarak gösteren **Flash-News Marquee Ticker** bandına (`@keyframes kur-kayan-bant`) dönüştürüldü; (2) Üstteki/sol menüdeki açık-koyu tema değiştirme butonu kaldırılarak **Ayarlar → Genel → Dükkân** altına **Görünüm teması** seçimi olarak taşındı; (3) Sol menüdeki `Mağaza / Muhasebe` seçimi (`.calisma-secimi`) ve tüm `Sekmeler` (`Tekil ürünler / Ziynet`, `Tahsilat / Ekstre`, `Tümü / Altın / Döviz`) kutularından çıkarılıp `2px` alt çizgili kutusuz sekmelere geçirildi; (4) Ürün listesinde `Excel / CSV aktarımı` ve `0 ürün kuyrukta` yazısı kaldırıldı; (5) `Kurlar` sayfası kutusuz açık finans panosuna dönüştürüldü ve `Kurları düzenle` butonu kaldırıldı; (6) Muhasebe ve Cariler sayfalarındaki tüm iç içe tablo/panel kutuları kaldırıldı ve zemin/metin/başlık optik kontrastı güçlendirildi (**78 dosya / 532 test**, `npm run build` ve Chromium görsel doğrulama başarılı).

**Qonto Cash Compass Açık Kabuk, Kutusuz Listeler, Büyütülmüş Tipografi ve Açıklama Temizliği — 21 Ekim 2026:** Kullanıcının Qonto `Cash compass` ekran görüntüsüyle verdiği *"fazla koyu oldu, metinler küçüldü, her başlığın altında ek bilgi ve kutu içinde kutu var, cari listesinde bile ekstra kutu koymamışlar"* geri bildirimi üzerine 3 paralel ajan (`QontoLightShellAndTypography`, `UnboxAccountingAndCariler`, `UnboxPosInventoryAndSettings`) ile arayüz sadeleştirildi: (1) Sol kenar çubuğu (`.yan`), üst kur şeridi (`.kur-seridi`) ve mobil çubuklar koyu lacivertten Qonto'nun sıcak açık taş/kum kabuğuna (`#ebebe6` menü, `#f5f5f2` zemin, `#141519` antrasit birincil butonlar) geçirildi; (2) Kök yazı boyutu `15px`, sayfa başlıkları `26–28px` (başlık yanı dekoratif ikonlar gizlendi), tablo metinleri `14.5px`, girdiler `42px` ve etiketler `13px` normal harf düzenine büyütüldü; (3) `Cariler`, `Ürün listesi`, `Fişler`, `Tezgâh` ve `Muhasebe Son hareketler` listelerinin etrafındaki dış `.panel` kutuları ve filtre çerçeveleri kaldırılarak doğrudan zemin üzerinde ince yatay çizgili (`1px`) Qonto listelerine dönüştürüldü; (4) Başlık ve özet kartları altındaki yorucu açıklama/ipucu metinleri temizlendi (**78 dosya / 532 test**, `npm run build` ve Chromium `1440×900` görsel doğrulama başarılı).

**Bütüncül Linear × Qonto Ürün Tasarımı (Sıcak Alabaster / Karbon Tema Sistemi, `Ctrl+K` Komut Paleti, Birleşik Bakiye Şeritleri ve Son Hareketler) — 21 Ekim 2026:** Kullanıcının şef/alt-ajan koordinasyonuyla ilettiği Linear × Qonto ürün tasarımı vizyonu doğrultusunda 4 paralel alt ajan (`DesignSystemAndShell`, `OverviewAndAccounting`, `PosAndInventory`, `RatesAndSettings`) ile tüm uygulama ekranları sıfır iş kuralı/hesap kaybıyla rafine edildi: (1) `degiskenler.css`, `temel.css`, `ortak-tasarim.css`, `kit.css` ve `cerceve.css` içinde Qonto sıcak nötr açık tema (`#f7f7f5` zemin, `#ffffff` yüzey, `#e4e6eb` ince kenarlık, kontrollü şampanya/amber vurgu) ve Linear karbon koyu tema (`#090a0f` zemin, `#11131a` yüzey, `#222634` kenarlık) tokenları, disiplinli tipografik ölçek ve `236px` kompakt kenar çubuğu devreye alındı; (2) `App.tsx` içine klavye odaklı **Linear Komut Paleti (`Ctrl+K` / `⌘K`)** ve yan menü hızlı geçiş tetikleyicisi eklendi; (3) `Muhasebe.tsx` (Genel görünüm) parçalı kartlar yerine `1px` ayırıcılı **birleşik Qonto finansal bakiye şeridi**, hızlı işlemler ve altta iki sütunlu canlı **Son hareketler** (`/fisler?limit=6&sayfa=1`) + **Muhasebe modülleri** listesine dönüştürüldü; (4) `Tezgah`, `Urunler`, `MalAlisi`, `Sayim`, `Kasa`, `Cariler`, `Fisler`, `Raporlar`, `Kurlar` ve `Ayarlar` ekranları Linear tablo yoğunluğu ve Qonto finansal hiyerarşisiyle hizalandı (**78 dosya / 532 test**, `npm run build`, `npm run mobil:build` ve Chromium `1440×900` / `390×844` açık-koyu görsel doğrulama başarılı).

**Linear + Qonto Native Mobil Uygulama Mimarisi (Alt Sekme Çubuğu, Bottom Sheet Menü, Sıfır Kaydırmalı Muhasebe Formları) — 20 Ekim 2026:** Kullanıcının şef/alt-ajan koordinasyonu ve "responsive web sitesi değil, gerçek mobil uygulama deneyimi" talebi doğrultusunda 4 paralel alt ajan (`MobilKabukVeNavigasyon`, `KitVeFormMimarisi`, `MuhasebeMobilDeneyimi`, `MagazaMobilDeneyimi`) ile arayüz mimarisi yenilendi: (1) Mobil/tablette (`≤960 px`) sabit iOS/Android **Alt Sekme Çubuğu** (`nav.mobil-alt-bar`: Tezgâh, Ürünler, Kurlar, Muhasebe, Menü) ve yandan açılan web menüsü yerine alttan yukarı kayan 2 sütunlu bento **Bottom Sheet Menü** (`nav.yan#ana-menu`) ile **Bottom Sheet Pencereler** (`.kit-pencere`) eklendi; (2) Mobilde üst çubukta sayfa adı zaten yazdığı için sayfa içindeki mükerrer başlık/illüstrasyon (`baslik-kimligi`) gizlendi ve 3'lü kur şeridi (Gram Altın, Dolar, Euro) kompakt finans rozetlerine (`46 px`) dönüştürüldü; (3) Form etiketleri (`.alan-etiket`) Qonto/Linear tarzı `11.5px` büyük harf mikro-başlıklara geçirildi ve mobilde eşli alanlar 2 sütunlu kompakt ızgaraya alındı; (4) Muhasebe'de dev modül kutuları tek bir Linear liste grubuna (`muhasebe-modul-grubu`) dönüştürüldü, Kasa'da "Sayım farkını işle", Cariler'de "Tahsilatı kaydet" ve Gelir/Gider'de "Kaydı kesinleştir" formları ve birincil butonları **hiç kaydırmadan ilk ekranda** görünür hale getirildi (`npm run build`, Vitest arayüz testleri ve Chromium `390×844` açık/koyu tema görsel kontrolü başarılı).

**Mobil Uygulama İçi Doğrudan Güncelleme (`MobilGuncellemePlugin.java` & `/api/uygulama/arayuz-paketi`, `v0.2.2`) — 20 Ekim 2026:** Kullanıcının "İndir butonuna bastığımda GitHub açılmasın, doğrudan uygulama içinde güncellesin" geri bildirimi üzerine harici tarayıcı/GitHub yönlendirmesi kaldırıldı. Sunucuya `GET /api/uygulama/arayuz-paketi` (`SHA-256` imzalı dosya manifesti) ve `GET /api/uygulama/arayuz/*` uçları, Android katmanına ise `MobilGuncellemePlugin.java` ve `MainActivity.java` kalıcı OTA dizin yükleyicisi eklendi. Kullanıcı **"Evet, Güncelle"** dediğinde yeni sürüm doğrudan uygulama içinde (`%5 -> %100`) doğrulanarak indirilir ve dış tarayıcı açılmadan anında devreye alınır (`v0.2.2`, **78 dosya / 532 test** başarılı).

**Şehir/Bölge Bazlı Kur Mimarisi ve Obsidian Güvenlik/Kurulum Rehberleri — 17 Ekim 2026:** Farklı şehirlerdeki abonelere kendi şehirlerinin (`bingol`, `istanbul_kapalicarsi`, `ankara`, `izmir`, `diyarbakir`, `gaziantep`, `genel_turkiye`) kur ve ek makas profilini yansıtan `uygulama/src/shared/sehirKurMimarisi.ts` ve `uygulama/src/server/sehirKurMerkezi.ts` (`GET /api/kurlar/sehir-profilleri`, `PUT /api/kurlar/sehir-profili`) eklendi (**73 dosya / 493 test**, **113 API ucu**). Ayrıca `uygulama/beyin/` içine `02-Guvenlik-ve-Veri-Koruma-Standartlari.md` (Hangi güvenlik durumunda hangi dosyaya bakılacağını gösteren acil müdahale tablosu), `06-Sehir-ve-Bolge-Bazli-Kur-Mimarisi.md` ve `07-Telefona-ve-Bilgisayara-Kurulum-Rehberi.md` eklendi ve `Mimari-Tuval.canvas` güncellendi.

**Canlı Web Sitesinin Kapatılması (`KUYUMCU_SADECE_API=1`) ve Masaüstü Uygulama Penceresinin Başlatılması — 17 Ekim 2026:** Kullanıcının onayıyla `Dockerfile` ve `render.yaml` içine `KUYUMCU_SADECE_API=1` eklendi ve GitHub/Render (`origin/master`) üzerine push edildi; böylece canlı bulut sunucusu tarayıcıdan giren herkese `403 — Bu adres bir web sitesi değildir` döndüren kapalı API kapısına dönüştürüldü. Bilgisayarda adres çubuksuz/sekmesiz bağımsız masaüstü penceresi açan `uygulama/src/desktop/baslat.ts` (`npm run masaustu:baslat`) ve kökte çift tıklanabilir `Kuyumcu-Masaustu.cmd` başlatıcısı eklendi; masaüstü uygulaması yerel `127.0.0.1` loopback üzerinde canlı başlatıldı.

**4 Aşamalı Cihaz-Merkezli Uygulama, Kapalı API, Lisans/Abonelik, Otomatik Güncelleme ve Obsidian İkinci Beyin (`uygulama/beyin/`) — 17 Ekim 2026:** [57 numaralı teslim](57-kapali-api-masaustu-mobil-lisans-ve-guncelleme.md). Kullanıcının projenin açık bir web sitesi olmaktan çıkarılıp bilgisayar (`.exe`), mobil (`iOS/Android`), kapalı API, müşteri başına izole abonelik/lisans ve veri kaybetmeden sürekli özellik/bugfix gönderebilen otomatik güncelleme mimarisine oturtulması talebi 4 aşamada tamamlandı ve doğrulandı (**72 dosya / 491 test**, **111 API ucu**, `npm run build` ve `npm run mobil:build` başarılı, sürüm `0.2.0`): (1) `KUYUMCU_SADECE_API=1` headless modu, `X-Kuyumcu-Uygulama-Anahtari` sabit zamanlı anahtar kilidi ve `X-Kuyumcu-Istemci-Surumu` `426` sürüm kapısı (`src/shared/uygulamaKapisi.ts`, `src/server/app.ts`); (2) `127.0.0.1:0` loopback, CSP ve dış URL kilidine sahip `MasaustuMotoru`, Electron ana/preload süreçleri ve güncelleme öncesi otomatik SQLite yedeği + SHA-256 paket doğrulaması yapan `GuncellemeYoneticisi` (`src/desktop/`, `electron/`); (3) Native Capacitor uygulamasında 17 ekranlı tam mağaza yönetimi + okuyucu modu geçişi ve güvenli sunucu bağlantı katmanı (`src/shared/istemciBaglanti.ts`, `src/web/App.tsx`); (4) `KYM1` HMAC-SHA256 imzalı abonelik/lisans motoru, süresi dolan abonelikte okuma/yedek iznini koruyup yazmayı durduran kilit, mağaza başına izole PostgreSQL şeması (`magaza_<kod>`) ve Ayarlar içindeki `UygulamaVeLisansPaneli.tsx` (`src/server/lisans.ts`, `src/server/postgresSema.ts`). Ayrıca `uygulama/beyin/` altındaki Obsidian bilgi ağı (`00-Merkez-Harita.md` – `05-Ekranlar-ve-Moduller-Haritasi.md`, `Mimari-Tuval.canvas`) güncellendi. **Kural:** Bundan sonraki her kod, mimari, güvenlik ve özellik adımında `uygulama/beyin/` altındaki Obsidian notları eşzamanlı güncellenecektir.

**Canlı Render + Supabase PostgreSQL 17.11 bulut yayını ve yeni sohbet devri — 17 Ekim 2026:** [56 numaralı kayıt](56-supabase-bulut-veritabani-ve-qr-kamera.md). GitHub (`https://github.com/r-alei/kuyumcu.git`) ve Render (`https://kuyumcu-j7t6.onrender.com`) canlı yayını tamamlandı; kullanıcı sistemin çalıştığını doğruladı (*"mükemmel istediğimizi başardık"*). Bulut açılışında Supabase'den `ayar` tablosu yüklendikten hemen sonra canlı `sarrafiye` kur adaptörünün başlaması için `index.ts` içine `kurAyariDegisti(magaza)` eklendi (**68 dosya / 464 test**, **107 API ucu**). **Yeni sohbette ilk bakılacak konu:** `https://kuyumcu-j7t6.onrender.com/#/kurlar` üzerinde kur güncellemesinin durumu (Render deploy sonrası `sarrafiye` akışı veya dış kur kaynağının bulut veri merkezi IP/hafta sonu davranışı) ve iPhone Safari kamera/QR saha kontrolüdür; ayrıntılar [56 numaralı kayıttadır](56-supabase-bulut-veritabani-ve-qr-kamera.md).

**Hazır telefon okuyucu denemesi — 12 Ekim 2026:** [55 numaralı kayıt](55-hazir-telefon-okuyucu-denemesi.md). Kullanıcının talebiyle Barcode to PC resmî Windows indiricisi indirildi, geçerli Authenticode imzası ve 4.9.0 dosya sürümü okundu; kurulum programı açıldı. **Kurulum tamamlanması, iPhone eşleştirme ve gerçek okutma henüz teyit edilmedi.** İlk deneme mevcut, API/stok/fiş değiştirmeyen USB okuyucu test alanında yapılacak. Tam mobil mağaza yönetimi ayrı ihtiyaçtır. Ağ/canlı veri değiştirilmedi; salt belge kaydı, test/build tekrarlanmadı.

**USB + Capacitor denemesi — 12 Ekim 2026:** Kullanıcı iki yolu da açıkça istedi; son durum [54 numaralı kayıtta](54-usb-ve-capacitor-okuyucu-denemesi.md). Tezgâh'ta API/stok/fiş değiştirmeyen USB tanı formu; Capacitor iOS/Android okuyucu projeleri, native kamera ve QR ile eşleşen TLS kimliğini doğrulayan yerel bağlantı köprüleri hazırlandı. **65 dosya / 453 test**, masaüstü build ve mobil web build/sync başarılı; audit 0. **Native Swift/APK/IPA derlemesi ve gerçek cihaz denemesi yapılmadı:** kullanıcıda Mac ve USB okuyucu yok, Android SDK yok, Apple Developer üyeliği bilinmiyor. Bulut workflow hazır ama çalıştırılmadı; Git remote/push yok. Mobil kapsam ilk aşamada okuyucudur; mağaza verisi/finans PC'de kalır. Cihaza kök profil yüklenmez. Yaşayan PC'deki telefon ayarı hâlâ `etkin:false`. 53'teki “yöntem seçilmedi” durumu bu açık USB+Capacitor talebiyle aşılmıştır; Windows/Electron paketleme başlatılmadı.

**Telefon okuyucu altyapısı ve son yöntem sınırı — 12 Ekim 2026:** [53 numaralı kayıt](53-telefon-okuyucu-altyapisi-ve-mobil-yontem-karari.md). Tezgâh/sayım için hedefe bağlı eşleştirme, bilgisayardan onay, yerel Code 128 kamera/elle giriş, sınırlı telefon anahtarı, sonuç/tekrar koruması ve aynı mağazanın ikinci HTTPS dinleyicisi eklendi. **61 dosya / 448 test ve derleme başarılı; 102 API ucu, şema 15.** Kullanıcı iPhone'da kurulum sayfasının açıldığını teyit etti; gerçek barkod/kamera teyidi yok. **Her cihazda kök sertifika kurmayı reddetti.** Bu yüzden sertifika dağıtım yardımcısı ve yerel HTTPS denemesi kapatıldı (`.yerel-https/ayarlar.json`: `etkin:false`); mağaza 127.0.0.1:8787'de çalışıyor. Windows deneme kökü UI gerektiren kaldırma hatası yüzünden hâlâ var; ayrıntı/kimlik 53'te. Capacitor/yerel iPhone okuyucu, güvenilir sunucu sertifikası/DNS ve VPN seçenekleri yalnız konuşuluyor; **yöntem seçilmedi, mobil paket/alan adı kaydı başlatılmadı**. Aşağıdaki 52'nin önerileri güncel onaylı yöntem sayılmaz.

**iPhone / yerel kullanım tercihi — 12 Ekim 2026:** Kullanıcı önceki okuyucu önerilerini eski/güven konusunda yetersiz buldu, iPhone için yerel ve veri toplamayan seçenek istedi. [52'nin takip araştırması](52-telefonla-barkod-okutma-arastirmasi.md): Barcode to PC v5'te lisans/kullanım dış bağlantıları ve şifresiz LAN; DLO Scan'de yanlış uygulamaya açılan gizlilik belgesi ve doğrulanamayan Windows indirmesi nedeniyle tam uygun güvenilir hazır öneri doğrulanmadı. Yerel HTTPS/Safari okuyucu ve bilgisayardaki hedef oturumla eşleştirme önerildi; **henüz geliştirilmedi**. Telefon türü artık iPhone, aşağıdaki ilk araştırmanın cihaz belirsizliği tarihsel.

**Telefonla barkod araştırması — 12 Ekim 2026:** [52 numaralı kayıt](52-telefonla-barkod-okutma-arastirmasi.md). Tezgâh/sayım barkod + Enter girdisine uygun; etiket Code 128. Kamera taraması ve telefonu bilgisayardaki açık sepete eşleştirme yok; sepet sekmeye ait. İnceleme anında 8787/5173 yalnız loopback dinliyordu. Android için Barcode2Win ile klavye aktarımı, iOS için Scan-IT to Office araştırıldı; gerçek cihazla denenmedi. Doğrudan telefon erişimi güvenilen HTTPS/ağ yapılandırması gerektirir. Salt araştırma/belge; kod, canlı veri ve sunucu değişmedi, test/build tekrarlanmadı. Telefon türü ve kullanım hedefi henüz bilinmiyor.

**Son kur rengi — 9 Ekim 2026:** [51 numaralı teslim](51-kur-tablosunda-parlak-piyasa-renkleri.md). Kullanıcının isteğiyle artış parlak açık yeşil `#32ff32`, düşüş tam kırmızı `#ff0000`, sabit fiyat canlı sarı `#ffd600`. Kur tablosu renkleri görünür tutan koyu lacivert yüzeye geçti; üst şerit aynı fiyat renklerini kullanır. Yerleşim, oklar ve canlı davranış korunur. Hedefli 3 dosya / 15 test ve derleme başarılı; gerçek piksel kontrolü açık.

**Güncel palet düzeltmesi — 9 Ekim 2026:** [50 numaralı teslim](50-lacivert-altin-palet-ve-kutusuz-simgeler.md). Kullanıcı 49'daki soluk/pastel ve beyaz ağırlıklı tasarımı reddetti. Üst şerit ve menü ortak koyu lacivert; çalışma zemini/yüzeyler gümüş; vurgular doygun altın oldu. Pastel simge kutuları kaldırıldı. “Stok düzeltme” dahil fiş türleri simge + düz metin; ürün/fiş/hesap ikincil işlemleri açıklamalı, erişilebilir simge düğmeleri. 431 test ve derleme başarılı; yerel sunucu yeni CSS'yi sunuyor. Gerçek tarayıcı/piksel kontrolü açık; canlı veri/sunucu süreci korunur. 48–49'un açık menü ve pastel simge görünümü güncel karar değildir.


**Güncel tasarım geri bildirimi — 9 Ekim 2026:** [49 numaralı teslim](49-kullanim-onceligi-ve-canli-tasarim.md). Daha belirgin altın vurgu, kutusuz Mağaza/Muhasebe sekmeleri, günlük kullanım öncelikli muhasebe menüsü, aramaya bitişik barkod sonuçları uygulandı. Cariler tam genişlikli filtreli kişi dizini ve seçilen kişinin çalışma alanı; hesaplar ayrı birimli kartlar; kasa/mal alışı/raporlar renkli simgeler; raporlar eşit kolonlar; fişler renkli türler ve kompakt işlemler aldı. POS alta taşındı; kart tahsilatı ve işletme giderleri somut açıklamalarla anlaşılır hale getirildi. **56 dosya / 431 test** ve derleme başarılı. Gerçek tarayıcı/piksel/saha kontrolü açık; canlı veri ve sunucu süreci değiştirilmedi.


**Son tasarım uygulaması — 9 Ekim 2026:** [48 numaralı teslim](48-tum-uygulamada-ortak-tasarim-dili.md). Kullanıcı Stripe referansının **tüm uygulama** için olduğunu düzeltti. Mağaza ve Muhasebe ortak renk/ölçü kaynağına, açık yan menüye, kompakt başlıklara, tutarlı yüzey/tablo/seçim görünümüne geçirildi. Fiş/Kasa/Kapanış filtre şeritleri, muhasebe sarmalayıcıları, Mal alışı özeti ve menü simgeleri düzenlendi; kapanış JSON'u saklanan stok/bakiye tablolarına dönüştü. **56 dosya / 429 test** ve derleme başarılı. Finansal iş akışları ve canlı mağaza verisi korunur. Gerçek tarayıcı/piksel ve saha doğrulaması açık.

**Son kur okunabilirliği — 9 Ekim 2026:** [47 numaralı teslim](47-kur-ekrani-okunabilirlik-ve-stripe-referansi.md). Kullanıcının iç içe tablo eleştirisi ve Stripe referansıyla tek fiyat yüzeyi 24 px grup boşlukları, belirgin üç grup başlığı, 16–19 px kalem adları ve sabit hizalı 16–22 px fiyatlarla düzenlendi. Geniş alanda 24 kalem / 9 veri satırı; satış hafif altın yüzeyde. Arama/filtre yok, üst üç kur ve tek saat, gerçek değişimde yeşil/kırmızı vurgu korunur. **3 dosya / 31 test** ve derleme başarılı. Gerçek piksel kontrolü açık; bu düzenleme bütün muhasebe tasarımının yenilenmesi değildir. Stripe resmi kaynakları ve araştırma sınırı 47'dedir.

**Önceki kur görünümü — 9 Ekim 2026:** [46 numaralı teslim](46-tek-ekranda-kurlar-ve-degisim-vurgusu.md). Büyük Gram Altın/Dolar/Euro alış-satışı, tek saniyeli Türkiye kaynak saati; her gerçek fiyat değişiminde alış/satış ayrı yeşil/kırmızı vurgu. Kurlar tek tablo, masaüstünde 24 kalem yan yana üç blokta **9 görsel satır**; arama/filtre/ek başlık kaldırıldı. Dar alanlar 2/1 blok; gerçek piksel doğrulaması açık. Gerçek ağ + bellek içi adaptör + HTTP SSE ölçümünde 20 saniyede 12 farklı fiyat durumu, 16 eşleşmiş teslimde medyan 2,18 ms / en fazla 4,84 ms yerel teslim: 10 saniye fiyat beklemesi yok. **4 dosya / 35 test** ve derleme başarılı. 45 aşağıda tarihsel görünüm kaydıdır.

**Önceki kur görünümü — 9 Ekim 2026:** [45 numaralı teslim](45-tum-bingol-fiyatlari-ve-sade-kur-seridi.md). Üst şerit yalnız **Gram Altın, Dolar, Euro; her birinde alış ve satış**. Kurlar sayfasında sitenin **24 fiyat satırı**, grup/arama ve dernek duyurusu bulunur. Eski sekizli tablo ve kaynak önizleme/eşleştirme kalabalığı etkin Bingöl görünümünden kaldırıldı. Ons dahil bilgi satırları da olay geldikçe SSE ile güncellenir; 10 saniye sadece yedek kontrol aralığıdır. Gerçek ağ/bellek içi 20 saniyede 23 olayın tüm 24 fiyatı bağımsız hesapla eşleşti; 13 farklı fiyat durumu görüldü. **55 dosya / 422 test**, son üst şerit değişikliğinden sonra **3 dosya / 31 test** ve derleme başarılı. Ayrıntılı kapsam ve tarayıcı/saha sınırları 45'tedir; önceki sayılar tarihsel kanıttır.

**Çalışan mağaza — 9 Ekim 2026:** [44 numaralı teslim](44-calisan-magazada-canli-kur-ve-ekran-akisi.md). Kullanıcının yanlış/durmayan fiyat bildirimi sonrasında canlı mağazanın hâlâ eski `bingolder + truncgil` kaynağında olduğu bulundu. Mevcut doğrulama/transaction ve denetim kaydıyla `sarrafiye + seçili altın kaynağından döviz + boş makas` etkinleştirildi; diğer mağaza verisi korunuyor. Sekiz kalem canlı mağazada Sarrafiye kaynağına geçti; 20 saniyede 12 farklı fiyat durumu gözlendi. SSE ile fiyatlar ekrana doğrudan gönderiliyor, 10 saniye HTTP yalnız yedek. Saniyelik satır tarihi ile milisaniyeli olay sırası ayrıldı; aynı saniyedeki gerçek yeni fiyatlar reddedilmiyor. Güncel doğrulama ve sınırlar 44'tedir. Kaynak ayarı yaşayan DB'dedir, Git ile başka mağazaya taşınmaz.

**Son uygulama — 9 Ekim 2026:** [43 numaralı teslim](43-canli-kur-guvenilirligi-ve-kur-tablosu.md), 42'deki altı canlı kur sorununu kapatır ve kur tablosunu yeniden düzenler. Kalemlerin kaynak zamanı ayrıdır; ilk CSV hatası yeniden denenir, reddedilen mesaj birikime sızmaz, katsayı hatası korunur, başarı yalnız fiyat kaydından sonra yazılır. Yeni tablo alış/satış öncelikli, kaynak/güncellik satır bazındadır. **54 dosya / 411 test**, derleme ve gerçek ağ + bellek içi adaptör kontrolü başarılı. Canlı mağaza/sunucu değiştirilmedi; tarayıcı/piksel ve saha doğrulaması açık. Aşağıdaki 40–42 durumları tarihsel kayıttır; kurun güncel durumu için 43 esas alınmalıdır.

**9 Ekim 2026 bağımsız kur incelemesi:** [42 numaralı kayıt](42-sarrafiye-kod-incelemesi.md), 41 numaralı canlı adaptörü kod ve geçici bellek içi senaryolarla değerlendirdi. Açık CSV/socket erişimi ve ana hesap mevcut; ilk CSV hatasında toparlanmama, eski altının döviz mesajıyla yeni zaman alması, zamanı olmayan mesajın sonradan kayda sızması ve yanıltıcı başarı/hata göstergeleri tekrar üretildi. 41 numaralı “tamamlandı/sürekli örtüşür” iddiası bu sorunlar kapanmadan güvenilirlik garantisi değildir. Bu inceleme üretim kodunu düzeltmedi; aşağıdaki 40 numaralı eski erişim engeli açıklaması da 41–42 ile birlikte okunmalıdır.

Durum tarihi: **9 Ekim 2026**. Bu belge yeni bir AI'ın projeyi tekrar baştan keşfetmeden devam etmesi için hazırlanmıştır. Kullanıcı kararları ile kaynakta/testte doğrulanan mevcut durum ayrıdır. Etkin uygulama tek mağazaya yönelik yerel alfadır; saha için tamamlanmış veya AltınBarkod'un birebir eşdeğeri olduğu iddia edilmez.

Son görev [40 numaralı kayıtta](40-odeme-fis-ve-muhasebe-duzenlemesi.md): görünür parçalı ödeme, cari açmadan kişi/not, atomik hızlı müşteri borcu, fiş önizleme/yazdırma, kısmi barkod listesi, ödeme sırasında borca tahsis ve muhasebe/kasa/kapanış düzeni. **Bingöl Sarrafiye canlı kur geçişi tamamlanmadı**: temel canlı besleme bulundu, Bingöl özel katsayı servisi 403 veriyor. [Kaynak araştırması](sarrafiye-kaynak-erisim-arastirmasi.md) kanıt ve açık erişim ihtiyacını içerir; mevcut kaynak ayarı/veri değiştirilmedi.

## İlk beş bilgi

1. Etkin proje `uygulama/`; eski `prototip/` referanstır. TypeScript, React, Vite, Fastify, Node `node:sqlite`, Decimal.js, JsBarcode kullanılır.
2. Ana amaç ürün kaydı, ürün listeleme, barkod ve etiket. Satış, cari ve ön muhasebe modülleri kodda mevcut.
3. **Tezgâh ilk menü öğesi**; ardından Ürün ekle → Ürün listesi → Barkod ve etiket → Kurlar → Stok sayımı. Muhasebe kendi çalışma alanındadır. İlk açılışın varsayılan rotası hâlâ `#/urunler`.
4. Son satış düzeni: tek ürün tablosu, altta toplam ve Ödemeye geç; ödeme geniş modal pencerede. Uzun sağ ödeme paneline veya ayrı ürün kartlarına dönülmez.
5. Son doğrulama: **9 Ekim 2026, 56 test dosyası / 431 başarılı test**, `npm run build` başarılı; [50 numaralı teslim](50-lacivert-altin-palet-ve-kutusuz-simgeler.md). Ödeme/fiş/muhasebe iş akışları [40](40-odeme-fis-ve-muhasebe-duzenlemesi.md), önceki mantık/etiket/filtre/aktarımı/ekstre kayıtları 30–35'tedir. Fiziksel baskı ve gerçek tarayıcı/Excel/saha kontrolü açık.

Bu devrin teslim commit'ini bulmak için `git log -1 --oneline -- belgeler/28-proje-haritasi-ve-sohbet-devri.md` kullan. Gelecekte dosya güncellenirse bu komut en son devir kaydını gösterir; tarih ve test kanıtını da birlikte değerlendir.

Kullanıcı 8 Ekim 2026'da yapılan bütün işlerin commit edilmesini kalıcı olarak istedi. Bundan sonraki tamamlanan görevleri doğrulama ve devir güncellemesiyle commit et; push için ayrıca açık talep gerekir. 29–35 numaralı kayıtların birikmiş kod/test/belge değişiklikleri bu talep üzerine birlikte commit'e alınır; canlı veri dahil edilmez.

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

`src/server/index.ts` sunucu başlangıcıdır. Varsayılan veri `uygulama/veri/kuyumcu.db`; `KUYUMCU_VERI` başka veri dizini seçebilir. `PORT` varsayılan 8787. Varsayılan yalnız 127.0.0.1 HTTP. `KUYUMCU_AG=1` artık `KUYUMCU_TLS_SERTIFIKA` ve `KUYUMCU_TLS_ANAHTAR` ile geçerli HTTPS yapılandırması gerektirir; yoksa DB açılmadan reddedilir. LAN ihtiyacı olmadan bunu açma. Gerçek başlangıçta kimlik denetimi etkindir; test sunucusu seçenekleri ayrıca belirlenir.

Sunucu çalışırken otomatik yedek kontrolü başlangıçta ve saatte birdir; son 48 saat noktaları + son 30 yedek gününün en yeni noktası korunur. İkinci kopya varsayılanı kullanıcı ana klasöründeki `Kuyumcu Yedekleri/magaza-<kimlik>`; `KUYUMCU_YEDEK_HEDEF` harici hedef seçebilir. Proje dışındaki aynı bilgisayar kopyası fiziksel bağımsız yedek değildir. Hedef/başarı/hata Ayarlar → Yedekler'dedir. Canlı veriyi bu görevde dışarı kopyalama veya kurtarma provası yapılmadı.

Şema **15** (`server/sema.ts`, `server/gecis.ts`). Yedek, kurtarma ve belge ekleri yaşayan veri alanıyla ilişkilidir. DB, WAL/SHM ve `veri/` Git dışında; commit mağaza verisini, kullanıcı parolasını veya eski yedeklerin içeriğini taşımaz. `node_modules/` ve `dist/` yeniden üretilir, Git dışında.

## 17 sayfanın yolu

Rotalar hash tabanlıdır. Geliştirmede URL `http://localhost:5173/#/<id>`; üretimde aynı hash 8787 adresine eklenir. Ekranlar `SayfaYukleyici.tsx` ile açılırken yüklenir; menü bilgisi `muhasebeMenu.ts` içindedir. Menü, roller ve sayfa bağlama **`uygulama/src/web/App.tsx`** içindedir. Muhasebe sırası `muhasebeMenu.ts` içindeki `MUHASEBE_MENU` listesinden gelir. Ayarlar her iki çalışma alanında ayrı bağlantıdır.

Aşağıdaki kod yolları `uygulama/src/web/` altındadır.

| Rota | Alan | Giriş dosyası / ilgili parçalar | Ne var? |
| --- | --- | --- | --- |
| `#/tezgah` | Mağaza | `sayfalar/Tezgah.tsx`, `tezgah.css`, `HesapSecimi.tsx`, `PosSecimi.tsx`, `FisCiktisi.tsx` | Kısmi barkod listesi, tek tablo, taslak, parçalı ödeme/not, cari olmadan kişi, atomik hızlı borç kaydı, fiş önizleme/yazdırma |
| `#/urunekle` | Mağaza | `sayfalar/Urunler.tsx`, görünüm `ekle`, `calisma.css` | Ürün/grup/barkod, ayar/gram/fiyat yöntemi, stok kaynağı, temsili görsel ve fiyat özeti, kaydet/sil |
| `#/urunler` | Mağaza | `sayfalar/Urunler.tsx`, görünüm `liste`; `UrunAktarimPaneli.tsx` | Tekil/parti, grup/ayar/gram filtreleri ve 50'lik sayfalar, etiket seçimi, düzenleme/silme, parti stok düzeltme; tekil ürün Excel/CSV açılış aktarımı/çıktı |
| `#/etiketler` | Mağaza | `sayfalar/Urunler.tsx`, görünüm `etiket`; `Etiket.tsx`, `EtiketKuyrugu.tsx` | Ürün seçimi, ürün başına adet/kuyruk, Code 128, mm ölçülü kopya önizlemesi, toplu tarayıcı baskısı |
| `#/kurlar` | Mağaza | `sayfalar/Kurlar.tsx`, `kurlar.css`, `KurSeridi.tsx`, `kurDegisimi.ts` | Altın/döviz alış-satış tablosu, gerçek geçmiş grafikleri, kaynak/zaman/hata, yenileme, elle satır düzenleme |
| `#/sayim` | Mağaza | `sayfalar/Sayim.tsx` | Sayım açma, barkod/miktar, karşılaştırma, onay/iptal |
| `#/muhasebe` | Muhasebe | `sayfalar/Muhasebe.tsx` | Diğer muhasebe bölümlerine görselli bağlantılar |
| `#/cariler` | Muhasebe | `sayfalar/Cariler.tsx`, `CariMutabakatPaneli.tsx`, `muhasebe.css` | Kişi ödeme/teslim/kalan özeti, tahsilat anında kısmi borç tahsisi, ekstre/açık kalem/açılış sekmeleri ve vade |
| `#/kasa` | Muhasebe | `sayfalar/Kasa.tsx`, `muhasebe.css` | Tarihli kasa/banka/net satış özeti, hareketler, ana kasa sayımı ve beklenen bakiye onayı |
| `#/hesaplar` | Muhasebe | `sayfalar/Muhasebe.tsx` → `ParaHesapPaneli.tsx` | Kasa/banka kartları, desteklenen birimler, transfer |
| `#/pos` | Muhasebe | `sayfalar/Muhasebe.tsx` → `PosPaneli.tsx` | Terminal, komisyon/bloke/taksit, POS bekleyen alacağı ve banka yatışı kayıtları; fiziksel banka çekim entegrasyonu değildir |
| `#/giderler` | Muhasebe | `sayfalar/Muhasebe.tsx` → `GiderPaneli.tsx`, `SabitGiderPaneli.tsx` | Gelir/gider sınıfları, işletme giderleri ve aylık planlar |
| `#/malalisi` | Muhasebe | `sayfalar/MalAlisi.tsx`, `form.css` | Tedarikçi, borç birimi, tekil/parti alış ve maliyet |
| `#/raporlar` | Muhasebe | `sayfalar/Raporlar.tsx`, `MaliyetRaporu.tsx`, `KarRaporu.tsx` | Has varlığı, altın pozisyonu, maliyet ve kâr |
| `#/kapanis` | Muhasebe | `sayfalar/Muhasebe.tsx` → `KapanisPaneli.tsx` | Tarihli defter, kapanış ve yeniden açma |
| `#/fisler` | Muhasebe | `sayfalar/Fisler.tsx`, `FisCiktisi.tsx`, `fisYazdir.ts`, `IadeFormu.tsx`, `DegisimFormu.tsx`, `BelgeEkleri.tsx` | Fiş geçmişi, tarihsel ödenen/kalan, ödeme kanalları, önizleme/yazdırma, ters fiş, iade/değişim, belge ekleri |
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
| HTTP istemcisi / satış taslağı | `src/web/api.ts`, `SatisTaslagi.tsx` | Hata/401, SHA-256, tekrar anahtarı; kullanıcıya bağlı aynı sekme taslağı, belirsiz satışın aynı gövdeyle kontrolü |
| Ertelenen ekran / menü | `src/web/SayfaYukleyici.tsx`, `muhasebeMenu.ts` | Ekran bazlı dinamik yükleme, durum/hata/tekrar deneme; menü ve taslak sağlayıcıları açık kalır |
| Ekran hata sınırı | `src/web/HataSiniri.tsx` | Render hatasında boş beyaz ekran yerine görünür hata |
| API | `src/server/app.ts`, `istekSemalari.ts` | Endpoint, kaynak denetimi, roller, istek doğrulaması ve tekrar işlemleri |
| Kalıcılık / servis | `src/server/magaza.ts` | Transaction, fiş, stok, kur, maliyet, rapor ve SQL bağlantısı |
| DB yapısı | `src/server/sema.ts`, `gecis.ts` | Şema 15, migration ve sürüm koruması |
| Sayı / fiyat / satış | `src/shared/sayi.ts`, `fiyat.ts`, `fis.ts`, `tipler.ts` | Decimal.js, birimler, fiyat ve mutabakat kuralları |
| Diğer saf iş kuralları | `src/shared/` | Alış, FIFO/rapor, iade, cari mahsup, kapanış, hesap, POS, gider, sayım |
| Sayım / maliyet / cari / belge | `src/server/sayim.ts`, `partiMaliyeti.ts`, `cariMutabakat.ts`, `belgeEkleri.ts` | Özel kalıcılık bileşenleri |
| Cari dönem / çıktı | `src/shared/cariEkstre.ts`, `src/server/cariEkstreDosyasi.ts`, `src/web/CariEkstrePaneli.tsx` | İstanbul fiş tarihi, devir/dönem/kapanış; ekran özeti doğrulanmış CSV/XLSX |
| Kur akışı | `src/server/kurKaynagi.ts`, `doviz.ts`, `tcmb.ts`, `truncgil.ts`, `sarrafiye.ts`; `src/shared/bingolder.ts`, `kurCsv.ts`, `kur.ts`, `sarrafiye.ts` | Mevcut adaptörler/periyot/geçerlilik; Sarrafiye yalnız değişiklik yapmayan erişim denemesi, canlı aktarım tamamlanmadı |
| Kişi ödeme / fiş çıktısı | `src/shared/cariOdemeOzeti.ts`, `src/web/FisCiktisi.tsx`, `fisYazdir.ts`, `fis.css` | Satış peşini ve sonraki farklı birimli para/altın teslimleri ayrı; güvenli mağaza işlem fişi, fiziksel baskı açık |
| Yedek / ağ güvenliği | `src/server/yedek.ts`, `agGuvenligi.ts`, `src/web/YedekPaneli.tsx` | Saatlik tutarlı kopya, ikinci hedef, saklama/kurtarma; LAN için TLS zorunluluğu |
| Demo | `src/server/ornekVeri.ts`, `ornekDoldur.ts` | Tek transaction, tekrar çoğaltmayan `[ÖRNEK]` paketi |

API yolları kaynak dosyadan çıkarıldı: [93 endpoint'in tam listesi](api-yol-haritasi.json). Her öğe HTTP yöntemi, yol ve `app.ts` satırını içerir; UTF-8/LF satır sonlarıyla hesaplanan kaynak SHA-256 da kayıtlıdır. API dosyası değişirse bu envanteri güncelle. JSON'daki satır numaraları yalnız o kaynak sürümü içindir. Son iki ek: `/api/barkod/ara`, `/api/cariler/:id/odeme-ozeti`.

Temel uç grupları: `/api/oturum*`, `/kullanicilar`, `/denetim`, `/durum`, `/ayarlar`, `/urunler*`, `/barkod*`, `/kurlar*`, `/cariler*`, `/fis/*`, `/fisler`, `/sayimlar*`, `/para-hesaplari*`, `/pos/*`, `/gider-kategorileri*`, `/sabit-giderler*`, `/rapor`, `/maliyet-raporu`, `/kar-raporu`, `/gunsonu`, `/kapanislar`, `/tarihli-defter`, `/yedekler*`. Bu kısa listede yollar `/api` öneki altında değerlendirilir; tam imzalar JSON'dadır.

## Kullanıcı tarafından belirlenen tasarım

**Kur renkleri — 9 Ekim 2026:** Açık/parlak yeşil ve tam kırmızı istenir; 51'de kur tablosu ve üst fiyatlar için ayrı doygun renkler uygulanmıştır.

**Son karar — 9 Ekim 2026:** Soluk/pastel sarı, beyaz ağırlığı, gri üst şerit ve kutulu etiketler reddedildi. [50 numaralı teslim](50-lacivert-altin-palet-ve-kutusuz-simgeler.md) ortak lacivert çerçeve, gümüş yüzey, doygun altın vurgu ve kutusuz simgeleri uygular. Araştırma kaynakları ve renk ölçümleri 50'dedir.

**Güncel geri bildirim — 9 Ekim 2026:** Soluk sarı ve kutulu çalışma alanı seçimi reddedildi. Daha belirgin altın, kutusuz sekmeler, kullanım öncelikli muhasebe sırası, renkli bölüm simgeleri ve filtreli kişi dizini [49 numaralı teslimde](49-kullanim-onceligi-ve-canli-tasarim.md) uygulandı. POS/Kart tahsilatları menüde aşağıdadır; gelir/gider somut örneklerle açıklanır.

**Önceki karar — 9 Ekim 2026:** Stripe yalnız kurlarda değil tüm uygulamada referanstır. Ortak sistem [48 numaralı teslimde](48-tum-uygulamada-ortak-tasarim-dili.md) uygulanmıştır. Aşağıdaki Logo/WOLVOX araştırması eski yönlendirmelerin kaydıdır; güncel ortak tasarımı geri almak için gerekçe değildir.

Sonraki kullanıcı düzeltmesi: Eski Logo görüntülerini referans olmaktan çıkardı; WOLVOX Cloud'un yeni ekranını gönderdi. Her kategori için SS göndermek yerine güncel resmî video/rehber ve demo kaynaklarıyla yurt içi/yurt dışı arayüzleri araştırmak istiyor. [37 numaralı kaynak ve yöntem kaydı](37-guncel-arayuz-arastirma-yontemi.md) erişim sınırlarını ve aynı görev üzerinden karşılaştırmayı içerir. Kapsamlı canlı rakip arayüz değerlendirmesi henüz yapılmadı; eski 36 numaralı yönlendirme bu kararla tarihsel kalır.

WOLVOX araştırması için resmî [konu başlıklarına ayrılmış yardım/video dizini](https://bilgibankasi.akinsoft.net/tr/home/makale/4078-wolvoxcloud-yardim) doğrudan okundu; 1 Ekim 2026 güncelleme bilgisi var. Beş öncelikli video bağlantısı 37 numaralı kayda eklendi. Kullanıcı video bulma yükünü üstlenmek istemiyor; kanal taramasını ona geri verme. Bağlantı/başlık doğrulaması yapıldı, video oynatım/transkript içeriği erişilemedi; videoların izlendiğini ileri sürme. Yeni ana sayfa referansı da aynı kayıtta değerlendirildi.

8 Ekim 2026: Kullanıcı Logo İşbaşı'ndan üç ekran görüntüsüyle temiz, ferah ve rahat muhasebe çalışma düzenini yeni referans olarak istedi. [36 numaralı inceleme](36-logo-isbasi-arayuz-incelemesi.md) liste, seçim penceresi, form, mevcut CSS farkları ve önerilen ortak tasarım sözleşmesini içerir. Bu bir inceleme teslimidir; arayüz henüz bu önerilerle değiştirilmedi. Kırmızı Logo paleti veya yeni resmî fatura işlevleri talep edilmiş sayılmaz. İlk uygulama önerisi Fişler → Cariler → Mal alışı; kategori referansları kullanıcıdan geldikçe detaylandırılır.

- Ana amaç ürünleri kaydetmek, listelemek ve barkodlamak. Ürün/etiket geçişlerini üstte tekrar eden üçlü adımlarla gösterme; sol menü yeterli.
- Altın **`#d4af37`**, gümüş **`#eef0f3`**, grafit **`#34373d`**. Güncel kaynak token'lar `degiskenler.css`; açık yüzeyler ve metin tonları 48 numaralı teslimde güncellendi. Önceki 25 numaralı belgedeki eski sarı tonları tarihsel kayıttır.
- Kompakt görünüm; dengeli boşluk, az çizgi, hafif yüzey ayrımı. Kutusuz görünümde alan sınırları kaybolmasın: inputlarda temiz beyaz yüzey, tek ince sınır ve odak kalır.
- Sayfa başlığında yalnız ana başlık; pazarlama üst etiketi ve alt açıklama yok. İşlevsel alan etiketi, hata, kaynak tarihi ve hesap ayrıntıları kaldırılmaz.
- Kategoriler arası geçişte ürün ve kur tablolarının ortak sütun şablonu korunur. Ürün listesi tekil/parti görünümlerinde beş sütun; label görünümünün ayrı şablonu var. Gerçek tarayıcı ölçümü hâlâ açık.
- Tezgâhta ürünler ortak tabloda; altta temizleme/toplam/Ödemeye geç. Ödeme pencere içinde, büyük yöntem düğmeleri ve sabit başlık/alt işlem alanıyla. Küçük ekranda pencere içeriği tek sütun.
- Gerçek ürün fotoğrafı eklemek şu an hedef değil. Temsili takı görselleri gerçek stok parçasının fotoğrafı gibi sunulmaz.

CSS girişi `main.tsx` → `arayuz.css`: tek değişken kaynağı `degiskenler.css`, önceki sayfa dosyaları `ekranlar` katmanında, ortak görünüm `ortak-tasarim.css` ile `ortak` katmanında yüklenir. `FisCiktisi.tsx` baskı/fiş için ayrıca `fis.css` yükler. Yeni ortak renk/ölçü/denetim değişikliklerini tek kaynaklarda, iş akışı yerleşimlerini ilgili sayfada yap; [48 numaralı kayıt](48-tum-uygulamada-ortak-tasarim-dili.md).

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
8. Gram/ayar/milyem değişimi stoktaki tekil üründe gerekçeli, beklenen eski ölçülü `urunOlcu` fişi oluşturur. Eski/yeni ölçü ve has farkı saklanır; adet/alış maliyeti değişmez. Açık sayım/kapalı gün/satılmış ürün engelleri ve kontrollü ters fiş korunur.
9. Satış taslağı menüde ve aynı sekmede yenilemede korunur; geri dönüş stok/fiyat kontrolü ister. Normal taslak 8 saat; sonucu belirsiz satış zaman aşımıyla silinmez ve aynı gövde/anahtarla sonuç kontrolü gerektirir. Açık çıkış temizler; belirsiz satışta çıkış engellenir. Ürün/etiket seçimi de ayrı kullanıcı/sekme kaydında 8 saat korunur; yalnız id/adet saklanır ve ürün kartları güncel API'den okunur.
10. Etiket önizleme/baskı `border-box`; gerçek Code 128 modülleri, iki taraf boşluğu ve tam yazıcı noktasıyla genişlik kontrolü yapılır. Sığmayan barkod sıkıştırılmaz. 203 dpi varsayılanı fiziksel yazıcı doğrulaması değildir.

## Kurlar ve geçmişte tamamlanan istekler

USD/EUR için kullanıcı önce TCMB günlük kur istemiş, daha sonra gün içi başka kaynağı yetkilendirmiştir. Çalışan mağazada **Trunçgil v4** etkinleştirilmişti; bu ayar DB'dedir ve Git'le başka bilgisayara taşınmaz. **Yeni kurulumun varsayılanı TCMB**; TCMB/Trunçgil/elle seçenekleri Ayarlar'dadır. Trunçgil 30 saniye, TCMB 60 saniye kontrol edilir; genel UI 10 saniyede yenilenir. Bu aralıklar sağlayıcının fiyat yayımlama garantisi değildir.

Kaynak zamanı ile okuma zamanı ayrıdır. Hatalı/bayat/geri giden/çelişen yayın reddedilir; son geçerli fiyat ve tarih korunur, başka kaynağa sessiz geçiş yapılmaz. Üst bant yeşil/kırmızı yönü aynı kaynağın **son farklı satış fiyatıyla** karşılaştırır; günlük değişim veya sahte yön değildir. Önceki uygun kayıt yoksa nötrdür. Altın kaynağı ve USD/EUR bağımsızdır.

Kullanıcı isteğiyle önceden beş `[ÖRNEK]` ürün (dört stokta, biri satılmış), iki cari, ayrı deneme kasası ve dört fiş eklendi. Bu geçmiş işlem yeni sohbette tekrar seed etme talimatı değildir; mevcut canlı sayıları burada yeniden sorgulanmadı. 16 yedek önceden silindi; otomatik yedek etkin olduğundan sonradan yeni yedek çıkabilir. Çalışan veritabanı ve kullanıcı parolası sıfırlanmadı.

## Doğrulama kaydı ve ilgili testler

9 Ekim 2026, Node v24.18.1: `npm run build` başarılı; `npm test` **52 dosya / 370 test başarılı**, 48,41 saniye, en çok 2 işçi ve değişmeyen süre sınırları. Yeni ödeme/fiş/kısmi barkod/muhasebe/kasa onayı/kur erişim testleri [40 numaralı kayıtta](40-odeme-fis-ve-muhasebe-duzenlemesi.md). Canlı veri/sunucu yeniden başlatılmadı; tarayıcı pikseli, mobil klavye, fiziksel cihazlar, saha ve Sarrafiye fiyat eşleşmesi doğrulanmış sayılmaz. Aşağıdaki 8 Ekim kanıtları o sürüme aittir.

8 Ekim 2026, Node v24.18.1:

- `npm run build` başarılı. Giriş JS 293,41 kB; giriş + varsayılan ürün ekranı 392,19 kB; bütün JS 558,27 kB. 500 kB tek parça uyarısı kalktı; gerçek cihaz açılış süresi ölçülmedi. Yöntem ve gzip ayrımı [35 numaralı kayıtta](35-js-bolumleme-ve-yukleme-dayanikliligi.md).
- `npm test`: **43 dosya, 318 test başarılı**. `vitest.config.ts` varsayılan işçi 2. Önceki 37/299, 37/295, 36/291, 31/270 ve eski belgelerdeki 242/262/263 sayıları geçmiş paketlerdir.
- `sayfa-yukleme.test.ts` / `arayuz-sunum.test.ts`: dört yeni test; bekleyen/hatalı/yeniden açılan modül, dış durum, gerçek JS MIME ve eksik parça 404. Gerçek dist içindeki 15 JS dosyasının bellek içi API sunumu da doğrulandı.
- `cari-ekstre.test.ts` ve `cari-ekstre-arayuz.test.ts`: altı yeni test; tarih sınırları, devir/dönem/kapanış, ters fiş, dosya eşleşmesi/stale indirme, rol ve filtre hata ekranı.
- `urun-aktarim.test.ts`, `urun-aktarim-arayuz.test.ts`: dokuz test; CSV/gerçek XLSX worker, önizleme/şablon/çıktı, KY ve arşiv/mükerrer kontrolü, atomik geri alma, stale onay/sayım, yetki/audit, onay/çift tıklama, kaybolan cevabın yenilemede aynı anahtarla sonucu. `npm audit --omit=dev`: 0 bilinen açık. ExcelJS 4.4.0 sunucuda; transitif uuid 11.1.1 override'ı kilitli.
- `tests/etiket-kuyrugu.test.ts`: sekiz senaryo; gerçek API/bellek içi DB ile kopya adedi/sırası, birleşik filtre/gram sıralama, 53 ürünün sayfa seçimi, menü/yenileme devamı, kullanıcı ayrılığı/çıkış/bozuk kayıt/depo hatası, çift tıklama, hatalı adet/500 sınırı, değişen/silinen ürün, baskı hatasında kuyruk koruma. 31 numaralı görevde 8787/5173 ana sayfalarına ulaşılamadı; bu görevde çalışan süreçte etkinlik ayrıca doğrulanmadı, sunucu elle başlatılmadı/durdurulmadı.
- `tests/urun-olcu.test.ts`, `fis-sayfalama.test.ts`, `etiket-olcu.test.ts`, `ag-guvenligi.test.ts`, `taslak-kimlik.test.ts`: fiziksel ölçü/ters fiş, bütün fişlere erişim, barkod profil sınırları, gerçek HTTPS/Secure cookie, kullanıcı taslağı ve güvenli temizleme. Yedek/Tezgâh/ürün akışı testleri de genişletildi; ayrıntı [30 numaralı kayıtta](30-mantik-duzeltmeleri-ve-dogrulama.md).
- `tests/tezgah-akisi.test.ts`: gerçek Fastify API ve bellek içi SQLite; nakit/para üstü, çift tıklama, POS/3 taksit, havale/nakit, döviz/nakit, fiyat değişikliği/toparlanma, temizleme ve modal Escape/Enter davranışı.
- `tests/urun-akisi.test.ts`, `urunSilme.test.ts`: oluşturma, düzenleme, etiket, silme/onay ve geçmiş koruma.
- `tests/arayuz.test.ts`: filtre/sütun/etiket seçimi, kur/kimlik/hata ekranları; hurda/döviz/cari HAS isteğinin doğru satırlara eşlenmesi.
- `tests/gelistirme.test.ts`: gerçek Vite/HTTP; eski `/api.ts` proxy 502 ve Origin/Host giriş uyuşmazlığının düzeltmesi.
- `tests/tcmb.test.ts`, `truncgil.test.ts`, `kurSeridi.test.ts`, `kurDegisimi.test.ts`: kaynak, zaman, doğrulama, geçmiş/yön.
- `tests/dogruluk.test.ts`, `fiyat.test.ts`, `api-tekrar.test.ts`, `webApi.test.ts`: tutar, kur onayı, barkod serisi, tekrar ve LAN HTTP.
- Diğer testler API sözleşmesi, kimlik, iade/değişim, mahsup, belge, FIFO maliyet, hesap/POS, gider/sabit gider, sayım, kapanış ve yedek kurtarmayı kapsar.

Bu kayıt test edilen sürümün kanıtıdır. Yeni kod değişikliğinde uygun kapsamı tekrar doğrula; her yeni sohbette kaynak envanterini ve başarılı bütün testleri nedensiz tekrar üretme. DOM/API sonucu piksel doğrulaması değildir.

## Açık işler ve karar sınırı

9 Ekim 2026 tasarım dili incelemesi: Kullanıcı "projenin tasarım dilinde problemler yaşıyorum, özellikle muhasebe kısmında" dedi; seçenek sunulmasını istemedi. [46 numaralı inceleme](46-tasarim-dili-incelemesi-muhasebe.md) salt kaynak kodu okumasıyla üç taban katmanın (stil → tasarim → form) aynı ilkel öğeleri yeniden tanımladığını, muhasebe'de Fişler/Raporlar/Mal alışı'nın `.muhasebe-sayfasi` sarmalamadığı için üç farklı yüzey bir arada olduğunu, 15 farklı köşe yarıçapı ve dört "birini seç" bileşeni olduğunu kanıtladı. Ortak token/yüzey/tablo/araç şeridi/seçim görünümü/simgeler/başlık görseli önerileri tüm uygulama kapsamında [48 numaralı teslimde](48-tum-uygulamada-ortak-tasarim-dili.md) uygulandı. Genel geri bildirim bileşenlerinin tamamen birleştirilmesi, native onay pencereleri ve eski sayfa CSS tasfiyesi ayrı işlerdir. 46 numaralı inceleme sırasında kod/canlı veri/test değiştirilmedi. Sonraki uygulama ve test kanıtı 48'dedir; tarayıcı erişimi kapalı olduğu için canlı görsel karşılaştırma açık kalır.

9 Ekim 2026: [40 numaralı teslim](40-odeme-fis-ve-muhasebe-duzenlemesi.md) ödeme/not/kişi/fiş/barkod ve muhasebe düzenlemelerini içerir. 39 numaralı ikinci kullanım ihtiyacı (normal tahsilatta aynı birimli borca tahsis) giderildi; HAS–TL dönüşümlü kapama ve hurda ticari sonuç modeli ayrı açık işlerdir. Bildirilen canlı nakit/POS onay sorununun kesin nedeni yeniden üretilmedi; kod/DOM/API satış testleri ve görünür alan doğrulaması eklenmiştir. Sarrafiye özel katsayıları 403 nedeniyle okunamıyor, tam kur geçişi engelli. Canlı temel fiyatın bulunması Bingöl fiyat eşleşmesi kanıtı değildir. Gerçek tarayıcı/mobil/fiziksel/saha doğrulaması ve çalışan süreçte bu sürümün etkinliği ayrıca açık.

8 Ekim 2026 ilk iş günü incelemesi: [39 numaralı kayıt](39-kuyumcu-is-gunu-senaryolari-ve-bulgular.md) ve `tests/kuyumcu-is-gunu.test.ts` eklendi. İki günlük alış/karma satış/tahsilat/POS/iade/kapanış zincirinde bağımsız tutarlar eşleşti; iade ürününün yeniden satış maliyeti korundu. Üç somut kapsam/kullanım ihtiyacı: HAS borcunu gerçek TL tahsilatla kapayacak dönüşüm komutu yok; normal Al/ver formu borç tahsisini ikinci mahsup işlemine bırakıyor; hurda toptancı çıkışı stok/HAS hesabında izleniyor ama ticari satış/maliyet sonucunu kapsamıyor. Hesap hatasıyla eksik akış ayrıldı. 7 dosya/70 test (ilk dört senaryo dahil), son yeni dosyada 5/5 senaryo ve typecheck başarılı. Üretim kodu/canlı veri değişmedi; tam paket/build yeniden çalıştırılmadı, saha/tarayıcı kanıtı yok.

8 Ekim 2026 son yönlendirme: Kullanıcı arayüz uygulamasından önce “mevcut uygulama kuyumcuya yeter mi, daha fazlası gerekli mi, muhasebe ne kadar verimli?” araştırmasını istedi. [38 numaralı değerlendirme](38-kuyumcu-yeterlilik-ve-muhasebe-degerlendirmesi.md) mevcut kaynak ve resmî rehberleri karşılaştırır. Kullanıcının açıklaması: belirli kişiyi veya onun tuttuğu defteri referans alma; genel bir kuyumcuya göre değerlendir. Referans, tek şubeli perakende kuyumcunun temel iş senaryolarıdır; emanet/tamir/farklı ürün modelleri ayrıca değerlendirilir. Sonuç koşulludur: altın ağırlıklı ön muhasebe çekirdeği mevcut; saha yeterliliği/verimlilik ölçülmedi, resmî genel muhasebe ve tam net kâr kapsamı yok. Yeni modüllerden önce açılış/maliyet niteliği, gerçek mutabakat, resmî belge akışı ve bağımsız kurtarma önerildi. Fişler yeniden tasarımı uygulanmadı. Bu görev salt araştırmadır; kod/canlı veri/test kanıtı değişmedi.

| Öncelik / durum | İş | Kapanış ölçütü |
| --- | --- | --- |
| Tamamlandı — kod/DOM/API | Etiket kopya adedi / baskı kuyruğu | Ürün başına 1–99, iş başına 500; sıralı önizleme/baskı eşleşmesi. Fiziksel baskı açık; [31 numaralı kayıt](31-etiket-adetleri-ve-baski-kuyrugu.md) |
| Tamamlandı — kod/DOM/API | Grup/ayar/gram filtreleri, sıralama/sayfalama | Birleşik ondalık filtre, 50 satırlık istemci sayfaları; sayfa/filtre seçimi korunur. Büyük veri performansı ayrı açık iş; [32](32-urun-filtreleri-sayfalama-ve-secim-devami.md) |
| Tamamlandı — dosya/kod/DOM/API | Tekil ürün CSV/Excel içe-dışa aktarımı | Şablon, hata/mükerrer/has önizlemesi ve atomik yeni ürün açılışı; gerçek Excel/indirme ve büyük veri kontrolü açık. Ziynet/parti ve mevcut ürün güncellemesi ayrı kapsam; [33](33-urun-excel-csv-aktarimi.md) |
| Tamamlandı — kod/DOM/API | Ürün listesindeki seçimin yenileme sonrası devamı | Kullanıcı/sekme kapsamında sıra/adet, 8 saat, açık çıkış temizliği; filtre/sıralama ayarları yenilemede varsayılana döner |
| Tamamlandı — kod/DOM/API/dosya | Cari tarih filtresi ve Excel/CSV ekstre | Devir + dönem = kapanış, birimler ayrı; değişen ekstre indirmesi engellenir. Gerçek Excel/tarayıcı/saha kontrolü açık; [34](34-cari-tarih-filtresi-ve-ekstre-ciktisi.md) |
| İşletme | Fiziksel dış ortam yedeği / yönetici erişim kurtarma | İkinci hedef kodu hazır; harici cihaz/hedef ve yetkili canlı kurtarma provası açık |
| Kod/derleme tamamlandı; cihaz ölçümü açık | JS bölümleme / açılış performansı | Varsayılan ürün ekranı JS toplamı ~%28,9 azaldı; hata/yeniden deneme ve üretim parça sunumu testli. Gerçek cihaz süreleri açık; [35](35-js-bolumleme-ve-yukleme-dayanikliligi.md) |
| Görsel doğrulama | Gerçek tarayıcı, mobil klavye, modal scroll/fokus | Gerçek ekran ve cihaz kontrolü; otomasyon önceki yönetici politikasıyla engellendi |
| Fiziksel doğrulama | Etiket yazıcısı / barkod okuyucu | Yazıcı henüz seçilmedi; ölçülü baskı ve tekrar okutma |
| Saha doğrulama | Gerçek defter ve büyük veri | Satış/alış/iade/kapanış mutabakatı, ölçülen süreler |
| İsteğe bağlı, ertelenmiş | Gerçek ürün fotoğrafı/model/konum | Kullanıcı fotoğraf istemiyor; öncelikli zorunlu eksik gibi sunma |
| Yalnız konuşuldu | Windows/Electron kurulum paketi | Kullanıcı sadece nasıl yapılacağını sordu; henüz kod/bağımlılık/installer yok |
| Ayrı kapsam | Bulut/şube, resmî muhasebe/e-fatura, tamir/sipariş, TV, kamera/terazi | Yeni açık talep ve kapsam gerekir |

AltınBarkod'un tüm güncel kapalı ekranları görülmedi; benzerlik yüzdesi veya eksik listesinin mutlak tamlığı ileri sürülmez. Kullanıcı gerçek hesabıyla başarılı giriş teyidi ile test hesabının başarılı girişini de birbirinden ayır.

## 7 Ekim 2026 hedefli mantık incelemesi

Kullanıcının araştırma isteğiyle [29 numaralı mantık ve işletme riskleri incelemesi](29-mantik-ve-isletme-riskleri-incelemesi.md) eklendi. Araştırma aşamasında ürün kodu ve canlı veri değiştirilmedi. Bellek içi deneyde 22 ayar ürünün gramı 10 → 20 düzeltilince stok hası 9,160 → 18,320 g oldu, yeni stok fişi oluşmadı. Genel HTTP denetim kaydı vardır; bu bulgu “hiç denetim yok” anlamına gelmez. Sonraki düzeltmede gerekçeli ölçü fişi ve kontrollü geri alma eklendi.

Geçici React DOM + gerçek Fastify API deneyi Tezgâh → Kurlar → Tezgâh geçişinin kaydedilmemiş sepeti kaybettirdiğini doğruladı. Taslak devamı işi yalnız yenilemeyi değil, menü geçişini de kapsamalı. Geçici inceleme senaryosu ve mevcut ürün/satış akışı testleri birlikte 3 dosyada 9 başarılı test verdi (1 geçici, 8 mevcut); geçici dosya kaldırıldı. Bu kayıt yeni bütün paket/build doğrulaması değildir.

Araştırma anında etiket önizleme/baskı hesabı farklıydı ve uzun barkod genişliği kontrol edilmiyordu; fişlerin 302/300 sınırı bellek içinde doğrulandı. Günlük yerel yedek ve HTTP LAN da kaydedildi. Kullanıcının sonraki “önce sorunları incele ve çöz” isteğiyle bu altı kod bulgusu düzeltildi: [30 numaralı teslim ve doğrulama](30-mantik-duzeltmeleri-ve-dogrulama.md). Fiziksel baskı/tarayıcı/saha ve bağımsız harici cihaz kanıtı hâlâ açık. Çalışan süreçte yeni sürümün etkin olduğu doğrulanmadı; elle sunucu yeniden başlatılmadı.

## Belgeleri hangi sırada oku?

- **Bu belge + kök `AGENTS.md`:** mevcut durum, kararlar ve dosya haritası.
- **29:** hedefli mantık araştırması, yeni deney kanıtları ve öncelik önerisi; düzeltme teslimi değildir.
- **30:** bu bulguların kod düzeltmeleri, 291 testlik kanıt, yedek hedefi kararı ve kalan işletme/cihaz sınırları.
- **31:** ürün başına etiket adedi, menüler arasında kuyruk devamı, önizleme/baskı eşleşmesi ve fiziksel sınırlar.
- **32:** ürün filtre/sıralama/sayfalama ve aynı kullanıcı/sekmede seçim/adet yenileme devamı; 299 testlik güncel kanıt.
- **33:** tekil ürün Excel/CSV şablon/önizleme/açılış aktarımı/çıktı; 308 test, 90 endpoint; maliyet ve cihaz/Excel sınırları.
- **34:** cari tarih filtresi ve CSV/Excel çıktısı; devir/dönem/kapanış, değişen kayıt kontrolü, 314 test ve 91 endpoint.
- **35:** JS bölümleme, yükleme hatası/yeniden deneme, dosya ölçümü ve üretim sunumu; 318 test, gerçek cihaz süresi açık.
- **36:** Logo İşbaşı üç ekran referansı, resmî araştırma sınırları ve ortak liste/form önerisi; salt inceleme, yeniden tasarım henüz uygulanmadı.
- **37:** Kullanıcı eski Logo referansını bıraktı; WOLVOX Cloud + Paraşüt/Zoho/QuickBooks/Xero resmî kaynak haritası ve ortak görevle güncel arayüz araştırma yöntemi. Canlı karşılaştırma henüz tamamlanmadı.
- **38:** Kuyumcu için koşullu yeterlilik, ön muhasebe/resmî muhasebe ayrımı, tarihsel maliyet/has/ekonomik sonuç sınırları, ihtiyaç temelli kapsam ve paralel pilot ölçütleri. Salt araştırma; saha verimi henüz ölçülmedi.
- **39:** Beş çalıştırılmış API/bellek içi iş günü senaryosu; temel zincir hesapları, HAS–TL kapama eksikliği, ayrı tahsis işlemi ve hurda ticari sonuç sınırı. Üretim kodu değişmedi; saha verimi ölçülmedi.
- **40:** Parçalı ödeme/kişi/not, hızlı cariyle atomik borç, kalıcı fiş çıktısı, kısmi barkod listesi, tahsilatta borca tahsis, kişi ödeme özeti ve muhasebe/kasa/kapanış düzeni. Sarrafiye canlı kur geçişi erişim engeli nedeniyle tamamlanmadı; kaynak kanıtı ek araştırma kaydında.
- **50:** Palet araştırması, lacivert menü/üst şerit, gümüş yüzeyler, doygun altın, kutusuz fiş türleri ve gerçek simge işlemleri; 431 test, yerel HTTP dosya doğrulaması, piksel kontrolü açık.
- **49:** Kullanıcı geri bildirimiyle belirgin altın, kutusuz alan seçimi, muhasebe sırası, bitişik barkod sonuçları, cari dizini/filtreleri, hesap kartları, renkli simgeler, rapor/fiş düzeni; 431 test, gerçek piksel kontrolü açık.
- **46:** tasarım dili ve muhasebe yüzey incelemesi; üç taban katman çakışması, yüzey/köşe/sekme/tablo/menü simgesi bulguları ve öneri sırası. Salt inceleme; kod değişmedi.
- **27:** son Tezgâh tasarımının ve modal davranışının ayrıntısı.
- **26 + görsel manifesti:** üretim planı, kaynaklar ve yerleşim.
- **25:** mühendislik sorunlarının kanıtları ve kapanış koşulları; renk/test sayısı gibi tarihsel bölümler için bu devri esas al.
- **24:** AltınBarkod karşılaştırmasının sınırları ve önceki açık liste.
- **14–23:** yedek, alış/maliyet, kullanıcı/iade, kapanış, hesap, POS, gider, sabit gider, sayım modüllerinin gerekçeleri.
- **01–13 ve `prototip/`:** başlangıç keşfi/tasarım; bugünkü bütün modüllerin mevcut olmadığını gösteren eski ifadeleri güncel eksik listesine taşıma.

## Yeni AI'a verilecek kısa başlangıç mesajı

> Bu projeye kaldığımız yerden devam et. Önce kökteki `AGENTS.md`, `belgeler/28-proje-haritasi-ve-sohbet-devri.md` ve `uygulama/beyin/00-Merkez-Harita.md` dosyalarını oku. Etkin uygulama `uygulama/` içinde; 4 aşamalı kapalı API, masaüstü/mobil uygulama, izole mağaza lisansı, şehir bazlı kur ve otomatik güncelleme mimarisi (`v0.2.0`, 73 dosya / 493 test, 113 API ucu) tamamlandı. Yaptığın her adımda `uygulama/beyin/` altındaki Obsidian beynimizi güncel tut. Canlı veriyi/parolayı sıfırlama, emin olmadığın kodu ekleme ve yeni isteğime ait dosyaları inceleyerek şef olarak ilerle.
