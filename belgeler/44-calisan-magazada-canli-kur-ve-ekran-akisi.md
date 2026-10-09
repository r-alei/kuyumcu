# Çalışan mağazada Bingöl kaynağı ve canlı ekran akışı

Arayüzde seçili ortak döviz kaynağı artık Ayarlar/Kurlar/kur şeridinde açıkça **Bingöl Sarrafiye · Canlı** olarak adlandırılır; teknik `elle` değeri kullanıcıya yanlış kaynak bilgisi olarak gösterilmez.

9 Ekim 2026. Kullanıcı 43 numaralı teslimden sonra fiyatların yanlış olduğunu ve sürekli değişmediğini bildirdi. Önceki teslim canlı adaptörü geçici veride doğrulamış, fakat mağazanın kaynağını değiştirmemişti. Bu görev çalışan mağazanın kur kaynağını açık kullanıcı talebine uygun değiştirdi; yalnız kod teslimiyle sınırlı kalmadı.

## Somut neden

Canlı SQLite salt okunur incelendi: `kurKaynagi.tur=bingolder`, `doviz=truncgil`, `makas={}`, aralık 5 dakikaydı. Altın kayıtları “Bingöl Kuyumcular Derneği”, USD/EUR “Trunçgil · Serbest piyasa” kaynaklıydı. Sarrafiye adaptörü uygulamada seçili değildi. Arayüz de genel durumu 10 saniyede bir sorguluyordu; socket'te gelen fiyatın ekrana doğrudan iletilmesi yoktu.

## Kaynak ve etkinleştirme

[Bingöl sayfasının](https://bingol.sarrafiye.net/) güncel public JS'si tekrar normal GET ile incelendi. `ALTIN × verial − fal / + fsat` ve ürün katsayıları, ilk iki gruptaki 5 TL yuvarlaması duruyor. [Harem canlı piyasalarının](https://canlipiyasalar.haremaltin.com/) public `js/vue.js?v=20&t=1` dosyası da `wss://hrmsocketonly.haremaltin.com` ve `price_changed` kullanıyor. Harem tabanını doğrudan perakende fiyatı saymak yerine Bingöl hesabı uygulanmalıdır. Özel proxy/Origin/IP kontrolü aşılmadı.

Mağazanın kur yapılandırması mevcut `Magaza.ayarlarKaydet` doğrulaması ve transaction içinde **sarrafiye + seçili altın kaynağından döviz (`doviz=elle`) + boş mağaza makası** olarak değiştirildi. Eski ayarın inceleme sonrası değişmediği kontrol edildi. Mevcut “elle” döviz seçeneği otomatik altın kaynağından döviz alınmasına da izin veren eski semantiktir; bu yapılandırmada USD/EUR fiilen Sarrafiye'den gelir. Yapılandırma değişimi `Kimlik.denetim` ile sistem günlüğüne yazıldı. Diğer ayarlar, kullanıcı/parola, ürün, satış/fiş veya yedekler değiştirilmedi. Kur/geçmişin yeni yayınla normal şekilde güncellenmesi amaçlanan davranıştır. Mağaza DB'si Git'e eklenmez; bu seçim başka kurulumlara commit ile taşınmaz.

Çalışan geliştirme sunucusu `tsx watch` kullanıyordu; kod değişikliklerini kendi izleyicisi yükledi. Süreçler elle sonlandırılmadı, ikinci üretim sunucusu açılmadı. Canlı mağaza kayıtlarının sekizinde de “Bingöl Sarrafiye · Canlı” kaynağı ve değişen fiyatlar doğrulandı.

## Ekrana anlık aktarım

- Mevcut `GET /api/kurlar`, normal JSON davranışını korur. `Accept: text/event-stream` isteğinde SSE akışı açar; yeni endpoint yoktur.
- Kur transaction'ı sonuçlandıktan sonra bildirim yapılır. Akış güncel `Durum` snapshot'ını gönderir. Geri alınan işlemden fiyat sızmaz. Kopan/yavaş istemci finansal kaydı geri alamaz; sınırsız tampon tutulmaz.
- Aynı oturum çerezi ve rol denetimleri geçerlidir; URL'de token bulunmaz. Gönderim sırasında oturum/yetki yeniden denetlenir. Sunucu kapanışı ve istemci kopmasında abonelik/zamanlayıcı bırakılır.
- `App.tsx` EventSource ile tablo ve kur şeridini doğrudan günceller. 10 saniyelik HTTP kontrolü yedek olarak kalır. Gecikmiş HTTP/eski akış snapshot'ı daha yeni fiyatı geri alamaz. Çıkış/arayüz kapanışında bağlantı kapatılır.
- Kaynak değiştirilirken gecikmiş eski CSV/döviz yanıtı yeni kaynak fiyatlarının üzerine yazamaz.

## Aynı saniyede birden fazla gerçek fiyat

İlk gerçek karşılaştırmada aynı `tarih` saniyesi altında farklı fiyatlar görüldü. Önceki sıkı kontrol saniyelik satır saatini tam hassasiyetli olay zamanı gibi ele alıyordu. Artık her kalem kaynak saatinin yanında milisaniyeli `meta.time` olay sırasını taşır: aynı kaynak saniyesinde **daha yeni olay** fiyatı güncelleyebilir; eski veya aynı olay zamanında çelişen yük reddedilir. Saniye hassasiyetindeki fiyat zamanı uydurma hassasiyetle değiştirilmez. Tarihi olmayan tam hassasiyetli olayların önceki sıkı kontrolü korunur.

## Doğrulama ve sınır

- Gerçek mağaza DB'si **salt okunur** 20 saniye izlendi: **12 farklı fiyat durumu** oluştu.
- Ayrı normal WebSocket dinleyicisi ve CSV okumasıyla, uygulamanın fiyat hesaplama işlevini çağırmadan public JS formülü/`Math.round` hesabı yapıldı. Aynı kaynak saniyesindeki birden fazla olay ayrı adaylar olarak tutuldu. 98 DB örneklemesinin **96'sında sekiz kalemin tamamı** yakalanmış kaynak fiyatları ve Bingöl hesabıyla eşleşti. Diğer iki örnekte bütün kalemler için yakalanmış eş bulunmadı; bunlar birebirlik kanıtı sayılmadı. Karşılaştırma gerçek site ekranının piksel karşılaştırması değildir, iki ayrı dinleyicinin aynı olayı eşzamanlı aldığı varsayılmadı.
- Yeni `kur-canli-ekran.test.ts`: gerçek geçici HTTP sunucusu/SQLite belleği ile SSE iletim, normal JSON, sunucu kapanışı, kimlik/kasiyer, oturum iptali ve rollback davranışı.
- React testinde SSE fiyatının 10 saniye beklenmeden tabloya gelmesi, eski HTTP/akış yanıtının yeni fiyatı geri alamaması ve kapanış temizliği doğrulandı. Ek kaynak değişim yarışı ve aynı saniyedeki yeni fiyat regresyonları var.
- Hedefli paket: **4 dosya / 56 test başarılı**, tür kontrolü başarılı. Nihai tam paket: **55 dosya / 417 test başarılı**, 42,27 saniye; 2 işçi ve mevcut süre sınırları korundu. Son kaynak etiketi düzenlemesi ayrıca hedefli UI testleriyle kontrol edildi.
- `npm run build` başarılı. API envanteri 93 endpoint, UTF-8/LF SHA-256 `20744ac311a4ad46a367f77438b381de4b26a8b9caf741f6c6f5be14c5dfa8d2` olarak güncellendi.

Gerçek tarayıcı/piksel ve sahada işlem mutabakatı açık; önceki otomasyon kısıtı dolanılmadı. Kısa gerçek yayın gözlemi sağlayıcının gelecekte kesintisiz çalışacağı veya ekranla her milisaniyede eşitlik garantisi değildir. Kullanıcının hedefi değişmedi: Harem tabanı ve Bingöl hesabından sürekli güncellenen Bingöl fiyatları.
