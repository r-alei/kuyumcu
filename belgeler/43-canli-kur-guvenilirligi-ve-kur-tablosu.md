# Canlı kur düzeltmeleri ve yeni kur tablosu

> Sonraki kullanıcı doğrulaması: bu teslim mağazanın eski kaynak seçimini değiştirmemiş ve fiyatları ekrana anlık aktarmamıştı. Çalışan mağazada etkinleştirme, SSE ve aynı saniyedeki gerçek fiyatların kabulü [44 numaralı kayıtta](44-calisan-magazada-canli-kur-ve-ekran-akisi.md) tamamlandı.

9 Ekim 2026. Kullanıcı 42 numaralı incelemedeki sorunların çözülmesini ve kur tablosunun yeniden tasarlanmasını istedi. Etkin `uygulama/` değiştirildi. Canlı mağaza verisi, kullanıcı/parola ve çalışan sunucular değiştirilmedi.

## Canlı aktarım

- ALTIN'dan türeyen altı kalem yalnız ALTIN olayında; USD/EUR kendi olaylarında, kendi kaynak zamanlarıyla güncellenir. Satırda `tarih` varsa Türkiye saat diliminde doğrulanarak kullanılır; yoksa doğrulanmış `meta.time` kullanılır. Döviz veya ons olayı eski altını yeniymiş gibi zamanlayamaz. Farklı kalem zamanları tek transaction içinde korunur.
- Eksik/bozuk zaman, geçersiz fiyat, geri giden veya aynı zamanda çelişen değer, gelecek zaman ve yaş sınırını aşan satır reddedilir. Doğrulama/kayıt başarısızsa aday birikim etkinleşmez. Yeniden bağlantı birikimi temizler; eski socket callback'leri yok sayılır. Kayıtlı aynı kaynak fiyatıyla zaman/fiyat çelişkisi yeniden bağlantı sonrasında da kontrol edilir.
- İlk CSV hatası tekrar denenir: başarısız okumalar 2 saniyeden başlayıp en fazla 15 saniyede bir; başarılı okumalar 5 dakika aralıklıdır. İstekler üst üste binmez. Kaynak değişimi/kapanış bekleyen isteği, zamanlayıcıları ve socket'i durdurur. 90 saniye mesaj sessizliği kontrolü korunur.
- Başarı yalnız gerçek fiyat kaydından sonra yazılır. Bağlantı başlatmak veya periyodik `kurCek`, `sonBasari` yazmaz ve hatayı silmez. Bağlantı durumu, katsayı zamanı/hatası API'de ayrıdır. Katsayı hatası fiyat mesajıyla silinmez. Katsayılar 10 dakikadan fazla yenilenemezse yeni fiyat kaydı durur; son geçerli fiyat/tarih korunur.
- Gerçek sunucuda kur ayarı değişince eski yayın hemen kapanır ve seçili Sarrafiye yayını başlar. İlgisiz/başarısız ayar kaydı yayını bozmaz. Test sunucuları bu kanca verilmedikçe ağ bağlantısı açmaz.
- Ayarlar'daki **Tablo önizlemesi** yalnız CSV hesabıdır; socket testi değildir. Tablonun hesaplanmış tabanına fark/verial ikinci kez uygulanmaz, fiyat kaydedilmez. Dükkân makası ve bağımsız döviz kaynağı korunur; site fiyat eşitliği bunlara bağlıdır.

42'deki altı somut sorun kalıcı regresyonlarla kapatıldı. Bu teslim, sağlayıcının sürekli erişilebilirliği veya gerçek ekrandaki fiyatların her an eşitliği garantisi değildir.

## Tasarım

Üstte altın/döviz kaynağı ve işlem süresi içindeki kalem sayısı görünür. Socket bağlantısı fiyat güncelliğinden ayrı ifade edilir. Sütunlar **Kalem → Alış → Satış → Son değişim → Kayıtlı seyir → Güncellik/kaynak** sırasındadır. Satış sütunu hafif altın zeminli, sayılar hizalıdır; yüzde ve tutar farkı aynı hücrededir.

Her satır **Güncel / Elle girildi / Eski kur / Zaman hatası / Veri yok / Önceki kaynak** etiketi taşır. Geçersiz/gelecek zaman güncel sayılmaz; TCMB bülten yaşı korunur. Filtre, sıralama, yetki ve yalnız değişen satırların elle kaydı sürer. Değişim aynı kaynağın son farklı satış fiyatına göredir; günlük getiri değildir. Yalnız fiyat zamanı yenilenince sekiz geçmiş isteği tekrar başlatılmaz.

Dar görünümde grafik gizlenir, ana tablo yatay kayabilir; mobilde üst özet iki sütuna geçer. Diğer kaynak satırları isteğe bağlı açılır; işlem kuru veya makas uygulanmış fiyat gibi sunulmaz. Gerçek tarayıcı piksel kontrolü yapılmadı.

## Kanıt

- `npm test`: **54 dosya / 411 test başarılı**, 38,49 saniye. En fazla 2 işçi; süre sınırları değişmedi.
- Yeni `sarrafiye-guvenilirlik.test.ts`: **17 test**. İlk istek toparlanması, bağımsız zaman, reddedilen mesaj, çelişki/bozuk veri, katsayı eskimesi, kopma/gecikmiş callback, kayıt zamanı/geçmiş, kapanışta bekleyen istek, önizleme ve ayar kancası.
- Arayüz paketine **4 test** eklendi: sütun düzeni ve geçersiz/gelecek/eksik/eski zaman, TCMB süresi/önceki kaynak, zaman yenilenmesinde geçmiş indirmeme, son farklı fiyat değişimi. Önceki protokol testleri kontrollü saate taşındı; gerçek fixture'ın satır tarihleri ayrıca sınandı.
- `npm run build` ve tür kontrolü başarılı. Son küçük CSS/düğme metni değişikliğinden sonra hedefli UI paketi ve derleme tekrar kontrol edildi.
- **Gerçek ağ + bellek içi DB:** yeni adaptör açık CSV/socket ile sekiz kalemi kaydetti; bağlantı `bagli`, hata `null`. Kontrol örneğinde altın zamanı `2026-10-09T06:11:59.000Z`, USD `06:11:13.000Z`, EUR `06:11:56.000Z` olarak ayrı korundu. Bunlar kontrol anının UTC zamanlarıdır; güncel satış fiyatı değildir. Mağaza DB'si kullanılmadı.
- API envanteri 93 endpoint olarak kaldı; satırlar ve UTF-8/LF SHA-256 `52fb0197c08d6ed8111a90033a6d9aca7e7864656af2e33d643bbf658e3b4d20` güncellendi.

Gerçek tarayıcı/mobil klavye, fiziksel yazıcı/okuyucu ve saha mutabakatı açık. Yönetici politikasının engellediği tarayıcı otomasyonu dolanılmadı. Çalışan sunucuda yeni sürümün etkinliği veya canlı mağazanın kaynak ayarı değiştirilmedi; derlenen/test edilen kaynak teslim edilir.
