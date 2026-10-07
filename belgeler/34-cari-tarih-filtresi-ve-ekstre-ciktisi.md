# Cari tarih filtresi ve ekstre çıktısı

7 Ekim 2026. Kullanıcının devam isteğiyle 28 numaralı devirde açık kalan cari tarih/çıktı işi uygulandı. Canlı veri, kullanıcı/parola ve yedekler değiştirilmedi; sunucu elle yeniden başlatılmadı. Çalışan süreçte yeni sürümün etkinliği ayrıca doğrulanmadı.

## Kullanım ve hesap

Cariler → cari kartı → Ekstre bölümünde başlangıç/bitiş tarihi seçilir. İki sınır da dahildir; tek sınır ve tüm tarihler desteklenir. Gerçek takvim tarihi ve başlangıç ≤ bitiş kontrol edilir. Filtre, UTC zamanının ilk on karakteri yerine fişin kayıtlı İstanbul tarihini kullanır.

Devir, başlangıçtan önceki bütün cari hareketlerinin toplamıdır. Dönem net hareketi seçili tarihlerin toplamı; kapanış devir + dönemdir. TL, döviz, HAS ve ziynet birimleri ayrı Decimal hesaplarıyla gösterilir; kurla otomatik çevrilmez. Üst cari kartı güncel bakiyeyi göstermeye devam eder. Hareket olmayan dönemde de devir ve kapanış görünür. Orijinal ve ters fişler birlikte korunur; iptal işareti hareketi toplamdan çıkarmaz.

Filtre değiştiğinde önceki sonuç kaldırılır; yeni istek hatası eski satırları yeni döneme aitmiş gibi göstermez. Yeni cari hareketinden sonra üst ekstre özeti değişince dönem sonucu yeniden okunur. Hareket tablosu ve çıktı en yeni fiş önce olacak şekilde aynı sıradadır; satır bakiyesi kayıt sırasındaki yürüyen bakiyedir.

## Dosya ve API

- `GET /api/cariler/:id?baslangic=YYYY-MM-DD&bitis=YYYY-MM-DD`: önceki cari/güncel bakiye/hareket alanlarını korur; filtre, açılış, dönem hareketi, kapanış ve SHA-256 özet kimliği ekler.
- `GET /api/cariler/:id/ekstre/indir`: aynı tarih parametreleri, `bicim=csv|xlsx` ve zorunlu `beklenenOzet`. Sunucu güncel ekstreyi tekrar hesaplar; ekranda alınan özet değişmişse indirmeyi reddeder ve yenileme ister. Böylece indirme, kontrol anında ekranla aynı hesaba dayanır.
- İndirme yönetici/muhasebeye açık, kasiyere kapalıdır. UI aynı rol ayrımını uygular; oturum süresi bitmesi normal giriş akışını tetikler.
- CSV UTF-8 BOM ve noktalı virgül kullanır. Formül başlangıcı taşıyan metinlere koruyucu tek tırnak eklenir; negatif miktarlar da CSV'de bu korumayı alır. XLSX hücreleri literal metindir. Miktarlar metin olarak saklanarak Excel'in 15 haneli sayı hassasiyeti nedeniyle finansal veriyi değiştirmesi önlenir; otomatik toplama isteyen kullanıcı açık sayı dönüşümü yapmalıdır.
- Cari kimliği/adı, dönem sınırları, işaret yönü, birim bazlı devir/dönem/kapanış ve tüm dönem hareketleri dosyada bulunur. Güncel üst kart bakiyesi dönem sonu gibi dosyaya yazılmaz. `no-store` ve `nosniff` başlıkları vardır.

Dosyalar: `src/shared/cariEkstre.ts`, `src/server/cariEkstreDosyasi.ts`, `src/server/magaza.ts`, `src/server/app.ts`, `src/server/istekSemalari.ts`, `src/web/CariEkstrePaneli.tsx`, `src/web/sayfalar/Cariler.tsx`. API envanteri 91 endpoint, kaynak hash ve satırlar güncellendi.

## Doğrulama ve açık sınırlar

Node v24.18.1, işçi 2; `npm test`: **41 dosyada 314 test başarılı**. Altı yeni test bellek içi DB / gerçek Fastify / React DOM üzerinde çalıştı: İstanbul gece tarih sınırı, çok birimli devir+dönem=kapanış, boş dönem, dönemler arası iptal, geçersiz tarihler, gerçek XLSX okuma ve CSV eşleşmesi, değişen özet reddi, rol kontrolü, hatada eski ekranı kaldırma ve indirme isteğinin ekran özetini taşıması. Mevcut cari mutabakat testleri de geçti.

`npm run build` başarılı: JS 551,53 kB, gzip 155,81 kB. Mevcut 500 kB uyarısı sürüyor; bölümleme/gerçek cihaz performansı ayrı açık iş. Test süre sınırları değiştirilmedi.

DOM/dosya testleri gerçek tarayıcı indirmesi veya Microsoft Excel görünüm kontrolü değildir. Tarayıcı otomasyonuna önceki yönetici engeli dolanılmadı. Gerçek mağaza defteriyle dönem karşılaştırması, büyük hareket listesi performansı ve fiziksel çıktılar açık. Bu görev PDF, yazıcı entegrasyonu veya resmî muhasebe belgesi üretimi eklemez.
