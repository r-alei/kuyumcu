# Bingöl Sarrafiye canlı kur kaynağı: yapılanlar ve amaç

> Sonraki doğrulama: [42 numaralı bağımsız inceleme](42-sarrafiye-kod-incelemesi.md) bu ilk adaptörde altı güvenilirlik sorunu buldu. Düzeltmeler ve yeni kur tablosu [43 numaralı teslimde](43-canli-kur-guvenilirligi-ve-kur-tablosu.md); güncel sürüm ve test kanıtı için 43 esas alınmalıdır.

9 Ekim 2026. Bu belge, `bingol.sarrafiye.net` ile sürekli örtüşen canlı altın kaynağının durumu ve amacıdır; araştırma kanıtları `belgeler/sarrafiye-kaynak-erisim-arastirmasi.md` içinde kalır.

## Amaç (kullanıcının netleştirdiği hedef)

Kullanıcının isteği tek cümleyle: *"veri aynı olsun, sistemi birebir aynı kuralım, fakat aynı siteyi kullanmamıza gerek yok zaten. Sadece sana verdiğim website ile bizim verimiz sürekli örtüşsün, başka bir şey istemiyorum."*

Yani sitenin özel altyapısını (`ayarlar.bingolder.com` proxy'si) kullanmamız gerekmiyor. Amaç bizim kur tablomuzun verilen siteyle **aynı anda, aynı formülle** güncellenmesi.

## Çözüm: sitenin okuduğu aynı açık kanallar

403, operatörün **kendi özel proxy'sinde**dir. Altındaki veri operatörlerin **halka açık Google tablosudur** — uygulamanın zaten "Bingöl Kuyumcular Derneği" kaynağı olarak okuduğu tablonun **aynısı**, sadece **`bingol` sekmesi**. Canlı taban fiyatlar ise sitenin public JS'sinde yayımlanan Harem Altın socket yayınından gelir. **Hiçbir erişim kısıtı aşılmadı**: her iki kanal da kimlik, Origin, anahtar istemeyen açık uç noktalar.

| Kanal | Sonuç | Kanıt (9 Ekim 2026) |
| --- | --- | --- |
| `ayarlar.bingolder.com/bingol` (özel proxy) | 403 | Değişmedi; kullanılmıyor |
| Aynı tablonun `bingol` sekmesi, public CSV (`gviz/tq?tqx=out:csv&sheet=bingol`) | 200 | İki okuma arasında `kur` **6572 → 6615** değişti → tablo canlı |
| `wss://hrmsocketonly.haremaltin.com:443` (sitenin public JS'sinde) | El sıkışma 101, `price_changed` geldi | ALTIN/USDTRY/EURTRY/ONS + `meta.time` |
| Eski `bingolder` sekmesi | 200 | Eski Dernek sayfasının kaynağı; yeni site bunu **kullanmıyor** |

`bingol` sekmesinin yeni sitenin kaynağı olduğunun kanıtı: satır dizinleri sitenin public JS'siyle birebir örtüşüyor — `v[18]`=fark (fal/fsat), `v[19]`=base64 socket adresi, `v[20]`=nöbetçi satırı `verial`=1. Ürün listesi yeni siteye ait (Külçe, Burma/CNC Bilezik, Tam Ziynet, Reşat…); eski sekmenin "has/tel/mega" listesi değil.

Sitenin hesabı public JS'sinden birebir çoğaltıldı: `kur = ALTIN×verial − fal` / `+ fsat`; ürün = `kur × mAl` / `kur × mSat`; ilk iki grupta `roundToNearest5 = Math.round(n/5)*5`; dövizde `socketAlis − mAl` / `socketSatis + mSat`.

## Yapılan değişiklikler

**Veri yolu ve hesap (saf, test edilebilir)**
- `src/shared/sarrafiye.ts`: `SARRAFIYE_TABLO_URL` (public CSV dışa aktarımı), `socketAdresi()` (base64 çözülmüş adrese Engine.IO sorgusu ekler), bilinen socket adresi, `SARRAFIYE_KAYNAK = 'Bingöl Sarrafiye · Canlı'`, geri besleme ve katsayı tazeleme süreleri.
- **Yeni** `src/shared/sarrafiyeHesap.ts`: `tabloAyristir(csv)` → katsayılar + ürünler + socket adresi + taban `kur` satırı; `fiyatHesapla(katsayi, socketVeri)` → siteyle aynı yuvarlama. **Deterministik** ürün → `KurKod` eşlemesi (`kodTahmin` kullanılmaz; "Beşli Ata Lira" yanlış ATA olurdu).

**Canlı bağlantı (yeni bağımlılık yok)**
- **Yeni** `src/server/sarrafiyeCanli.ts`: Engine.IO v4 doğrudan WebSocket üzerinden (socket.io-client yok). Açılınca `40` bağlantı paketi gönderilir; **sunucu `2` ping gönderir, biz `3` pong cevabı veririz** (60 sn'lik gerçek dinleme ile doğrulandı: sunucu +25.5 sn'de pingler, pong gelmezse 1005 ile kapatır). Olaylar **artımlıdır** (yalnızca değişen anahtarlar), site gibi biz de biriktiririz.
- Katsayılar 5 dakikada bir tazelenir; tablo okunamazsa son katsayılar korunur ve hata kaydedilir. Socket adresi tabloda değişirse eski yayın kapatılıp yenisi açılır.
- Kopmada geri beslemeli yeniden bağlanma (2 sn → üst sınır 15 sn). 90 sn sessizlikte bağlantı yenilenir.
- Yazma `magaza.kurKaydet(..., SARRAFIYE_KAYNAK, meta.time → ISO, { yalnizFiyatDegisimi: true })` ile; fiyat değişmeyince geçmiş şişmez. `meta.time` geçersizse **son fiyat kendi zamanıyla korunur, uydurma zaman yazılmaz** (eski kur satışı engellemi için).

**Entegrasyon**
- `KurKaynagiAyari.tur` → `'elle' | 'csv' | 'bingolder' | 'sarrafiye'`; istek şeması, `magaza.ts` doğrulaması ve `/api/kurlar/dene` kabul eder.
- `kurKaynagi.ts`: `kaynakOku` sarrafiye için tablodan **örnek hesaplama** döner (önizleme; socket bağlanmadan). `kurCek` içinde `tur === 'sarrafiye'` için **kalıcı canlı bağlantı** başlatılır; anlık olduğu için yoklama zamanlayıcısı çalışmaz. TCMB/Trunçgil seçiliyken altın kaynağı USD/EUR yazmaz.
- `kur.ts`: canlı kaynaktan USD/EUR için süre sınırı 10 dk (canlı piyasayla aynı mantık).
- Arayüz: Ayarlar'a **"Bingöl Sarrafiye · Canlı"** seçeneği eklendi (URL salt okunur, "Canlı fiyatları dene" düğmesi gerçek önizleme verir); Kurlar ve Kur şeridi kaynak adını gösterir.

**Testler**
- `tests/sarrafiye.test.ts` yeniden yazıldı: gerçek tablo okuma, 403'ün net hata vermesi, ayar kaydının kabulü, önizlemenin hesaplanan satırları vermesi.
- **Yeni** `tests/sarrafiye-canli.test.ts` (16 test): 9 Ekim 2026 tarihli **gerçek** CSV ve socket payload'larıyla — hesabın siteyle birebirliği (5 yuvarlama ve döviz), ürün eşlemesi ve boşluk normalleştirme, ping/pong, geri beslemeli yeniden bağlanma, `meta.time` eksikse son fiyatın korunması, geçmişin şişmemesi, kapanınca yazmama, tablo değişince yeni yayına geçiş.
- `tests/sarrafiye-arayuz.test.ts`: yeni kaynak seçeneği, salt okunur bağlantı ve kaynak adları.

## Doğrulama durumu

- `npm test`: **53 dosyada 390 test başarılı** (2 işçi, süre sınırları korundu).
- `npm run build` (tsc --noEmit + vite build): **başarılı**.
- `git diff --check`: temiz.
- Önceki tam paket çalışmasında `tests/etiket-kuyrugu.test.ts` bir kez başarısız oldu; tek başına ve sonraki tam çalıştırmada geçti — happy-dom zamanlamasıyla ilgili flaky, bu görevin koduyla ilgisi yok.

## Açık sınırlar (dürüst kayıt)

- **Birebirlik kanıtı:** sitenin canlı ekrandaki rakamlarıyla piksel karşılaştırması yapılamadı; tarayıcı otomasyonu yönetici politikası gereği engelli. Bunun yerine sitenin public JS'sindeki hesap ve tablonun **kendi önhesaplı sütunları** ile tutarlılık doğrulandı. Canlı ekran `roundToNearest5` kullanırken tablo tamsayı yuvarlaması kullanır; ikisi arasında ~2 TL fark olabilir — **siteyi esas alıyoruz**.
- `ayarlar.bingolder.com` proxy'si kullanılmaz; eski "erişim denemesi" kaldırıldı.
- Kaynak işletmecisi tabloyu veya socket'i kapatırsa bağlantı hata verir ve son fiyat korunur; sessizce uydurma veri yazılmaz.
- Açık kalır: gerçek tarayıcı/piksel kontrolü, fiziksel barkod okuyucu/yazıcı, saha mutabakatı.

## Bekleyen iş

- `belgeler/sarrafiye-kaynak-erisim-arastirmasi.md` güncellenmeli (oradaki "üretim adaptörü tamamlanmadı" sonucu artık geçersiz).
- 28 numaralı proje haritası/devri güncellenmeli.
- Doğrulama tamamlandığı için commit hazır; push için ayrı kullanıcı talebi gerekir.
