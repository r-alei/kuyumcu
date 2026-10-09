# Sarrafiye canlı kur adaptörü: bağımsız kod incelemesi

> Sonraki teslim: bu kayıtta tekrar üretilen altı sorun [43 numaralı düzeltmede](43-canli-kur-guvenilirligi-ve-kur-tablosu.md) kalıcı regresyonlarla kapatıldı. Aşağıdaki bulgular inceleme anındaki sürüme aittir.

9 Ekim 2026. Kullanıcının 41 numaralı kaydı doğru varsaymadan kodu inceleme isteği üzerine yapıldı. Bu kayıt düzeltme teslimi değildir. Canlı mağaza verisi ve çalışan sunucular değiştirilmedi; üretim koduna müdahale edilmedi. İnceleme sırasında 41 numaralı görevdeki 19 dosyalık değişiklik index'te bekliyordu; bu incelemenin commit'i onları kapsamaz.

## Gerçekten uygulanmış parçalar

- `src/shared/sarrafiyeHesap.ts`: CSV katsayı ayrıştırma, ALTIN × verial − fal / + fsat hesabı, ilk iki grupta 5 TL yuvarlama, beş ürünün deterministik kur kodu eşlemesi, USD/EUR fiyat farkı. Decimal kullanılıyor. HAS tabanı ayrıca kaydediliyor.
- `src/server/sarrafiyeCanli.ts`: doğrudan Engine.IO v4 WebSocket, 40 bağlantı paketi, 2/3 ping/pong, artımlı mesaj biriktirme, kopmada yeniden bağlanma ve katsayı yenileme.
- `kurKaynagi.ts`, ayar şeması ve UI: sarrafiye seçeneği, önizleme ve canlı bağlantıyı başlatma mevcut. TCMB/Trunçgil seçiliyken socket USD/EUR'u yazmıyor. Mağaza makası hâlâ uygulanıyor; sıfır değilse site fiyatıyla eşitlik beklenemez.
- `magaza.kurKaydet`: mevcut kurun zamanı yenilenirken yalnız fiyat/kaynak değişince geçmiş kaydı ekleniyor. Bu, geçmişin gereksiz büyümesini önlüyor.

## Tekrar üretilen sorunlar

Altı geçici Vitest senaryosu, sahte socket ve bellek içi Magaza ile mevcut davranışı doğruladı. Bu testler kusurların varlığını ölçmek içindi; düzeltme testi olarak kalıcılaştırılmadı.

1. **P1 — İlk CSV isteği başarısızsa bağlantı kendiliğinden toparlanmıyor.** `baslat()` içinde `if (!katsayi) return` zamanlayıcılar kurulmadan çıkıyor (`sarrafiyeCanli.ts:238`). 10 dakika ilerletildiğinde yalnız bir fetch, sıfır socket vardı. Üst katman `canliBaglanti` nesnesini dolu tuttuğundan sonraki `kurCek` de tekrar başlatmıyor. İlk açılıştaki geçici ağ sorunu sürekli güncelleme kaybına dönüşebilir.

2. **P1 — Eski altın fiyatı yeni döviz mesajıyla güncelmiş gibi zamanlanıyor.** `isleOlay`, birikmiş bütün kalemleri her olayın ortak `meta.time` değeriyle kaydediyor (`sarrafiyeCanli.ts:132`). ALTIN kaydından 20 dakika sonraki yalnız USDTRY olayında HAS fiyatı aynı kaldı fakat zamanı 20 dakika ileri taşındı. Satışın eski kur kontrolü `kur.zaman` kullandığından altın gerçekten yenilenmeden tazelik sınırı aşılabilir. Kalemlerin fiyat zamanı ayrı tutulmalı; yeniden bağlantıda birikim de temizlenmiyor.

3. **P1 — Zamanı olmayan mesajın fiyatı sonraki olayla kayda sızıyor.** Birikim zaman doğrulanmadan güncelleniyor (`sarrafiyeCanli.ts:140–145`). Geçerli 6600 ALTIN sonrasında zamanı olmayan 7000 ALTIN doğrudan yazılmadı; ancak sonraki geçerli USDTRY mesajında HAS 7000 oldu. Belgedeki “zaman yoksa son fiyat korunur” garantisi yalnız ilk olay için geçerli.

4. **P2 — Geri giden/gelecekteki kaynak zamanı kayıt katmanında reddedilmiyor.** `zamanIso` yalnız sayının pozitif ve sonlu olmasını kontrol ediyor (`sarrafiyeCanli.ts:48`); `kurKaydet` sıralama kontrolü yapmıyor. Bir gün eski ve bir yıl gelecekteki olaylar mevcut fiyatı ve zamanı değiştirdi. Satıştaki `kurAl` eski/gelecek zamanı reddediyor; dolayısıyla bu bulgu gelecekteki fiyatla satışın kesin gerçekleştiği anlamına gelmez. Ancak mevcut sağlıklı fiyatın bozulması ve satışın durması mümkündür. Aynı zamanlı çelişen fiyat için de ayrı kontrol bulunmuyor.

5. **P2 — İlk veri gelmeden başarılı okuma bildiriliyor.** `kurCek` canlı bağlantı nesnesini başlatır başlatmaz `sonBasari` atıyor, hatayı temizliyor (`kurKaynagi.ts:95–102`). Fetch başarısızken ve hiçbir HAS kaydı yokken bile dolu başarı zamanı gözlendi. Periyodik `kurCek` de aynı atamayı tekrar yapıyor. Arayüz bunu “Son başarılı okuma” diye gösteriyor; bağlantı başlatma ile doğrulanmış fiyat kaydı ayrılmalı.

6. **P2 — Katsayı yenileme hatası fiyat akışıyla siliniyor.** 5 dakikalık CSV yenilemesi başarısız olunca hata görünür; sonraki ALTIN olayının `yaz` işlemi hatayı null yapıyor (`sarrafiyeCanli.ts:127–128`). Eski katsayılarla çalışıldığı kullanıcıdan gizleniyor. Katsayı ve socket sağlık durumları ayrı izlenmeli; son başarılı katsayı zamanı saklanmalı.

## Belgedeki eşitlik iddiasının sınırı

Normal GET ile Google CSV **200** verdi; normal WebSocket bağlantısında `price_changed` ve ALTIN/USDTRY/EURTRY/ONS anahtarları geldi. Origin/Referer/anahtar taklidi veya erişim kontrolünü aşma yapılmadı. Bu kontroller uygulamanın veri tabanına yazmadı.

[Sitenin](https://bingol.sarrafiye.net/) kamuya açık güncel JS'si normal GET ile okunup formül ve grup dizinleri karşılaştırıldı. Ana hesap ve grup yuvarlaması uyumlu. Ancak özel proxy'nin döndürdüğü tablonun kimliği/ham cevabı alınmadığı için Google sekmesinin proxy ile sürekli aynı olduğunu bu inceleme bağımsız olarak ispatlamaz. Şema benzerliği güçlü bir ipucudur, canlı ekran eşitliği kanıtı değildir.

“Canlı fiyatları dene” düğmesi socket'i denemiyor: `kaynakOku` yalnız CSV'deki `kur` satırıyla örnek hesaplıyor ve okuma anını zaman olarak ekliyor. Ayrıca site açılışta CSV `kur` satırını doğrudan gösterirken önizleme bu tabana verial/fal/fsat hesabını tekrar uyguluyor. Mevcut fixture'da verial=1 ve farklar=0 olduğundan bu ayrım testte görünmüyor. USD/EUR önizlemede boş. Test adındaki “gerçek tablo okuma” ağ testi değil; fetch fixture ile taklit ediliyor.

Uygulamada yalnız HAS, GRAMALTIN, ATA, TAM, YARIM, CEYREK ve koşullu USD/EUR kur olarak kaydediliyor. Bilezik/14 ayar/Reşat gibi diğer satırlar bilgi amaçlı sonuç listesinde var; ayrı satış kur kodlarına dönüşmüyor. Döviz kaynağı TCMB/Trunçgil veya mağaza makası sıfırdan farklıysa tüm fiyatların siteyle eşit olması zaten hedeflenmiş davranış değil.

## Doğrulama

- Mevcut Sarrafiye paketi: **3 dosya / 25 test başarılı**.
- Geçici bağımsız hata senaryoları: **1 dosya / 6 gözlem başarılı**; kusurları tekrar üretti, düzeltmedi. Geçici dosya inceleme sonunda kaldırıldı.
- `npm run build`: başarılı.
- Tam paket: **54 dosya / 396 test başarılı**, 37,42 saniye. Bu sayı mevcut **53 dosya / 390 test** ile incelemenin 6 geçici gözlemini birlikte içerir; geçici dosya sonradan kaldırıldı. İşçi sayısı ve süre sınırları değiştirilmedi.

Sonuç: açık veri aktarımı ve ana hesap uygulanmış; bu sürümü “sürekli birebir örtüşen, güvenilir canlı kaynak tamamlandı” diye kabul etmek için erken. Önce kalem zamanı, reddedilen mesajın birikime girmemesi, ilk açılışta tekrar deneme ve sağlık göstergeleri düzeltilmeli. Gerçek tarayıcı/piksel ve saha mutabakatı hâlâ açık.
