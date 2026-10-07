# Mantık düzeltmeleri ve doğrulama

Tarih: **7 Ekim 2026**. Kullanıcının “önce sorunları incele ve çöz” isteği üzerine, [29 numaralı incelemenin](29-mantik-ve-isletme-riskleri-incelemesi.md) altı somut kod bulgusu düzeltildi. Başlangıç AGENTS.md ve 28 numaralı devirdir; yeni muhasebe modülü veya paketleme yapılmadı. Canlı mağaza verisi/parolası sıfırlanmadı, örnek veri eklenmedi; doğrulama bellek içi/geçici mağazalarda yapıldı. Çalışan sunucu elle yeniden başlatılmadı; çalışan süreçte bu sürümün etkin olduğu ayrıca doğrulanmadı.

## Değişen davranış

| Sorun | Çözüm | Kanıt |
| --- | --- | --- |
| Gram/ayar değişimi has varlığını açıklamasız değiştiriyordu | Stoktaki tekil üründe gerekçe ve beklenen eski ölçü zorunlu. `urunOlcu` fişi eski/yeni gram, ayar, milyem ve has farkını saklar. Adet, kasa ve alış maliyeti değişmez. Açık sayım/kapalı gün ve eski form engelleri vardır. Ters fiş ölçüyü geri alır; sonraki düzeltme veya stok hareketi varsa doğrudan geri dönüş engellenir. | `urun-olcu.test.ts`, gerçek API/DOM `urun-akisi.test.ts`, `malAlisi.test.ts` |
| Menü geçişi sepeti kaybettiriyordu | Satış taslağı sayfanın üstündeki bağlamda korunur. Kullanıcıya bağlı sürümlü `sessionStorage` aynı sekmedeki yenilemeyi destekler. Dönüşte stok/fiyat kontrolü zorunludur; satış kendiliğinden yapılmaz. | `tezgah-akisi.test.ts`, `taslak-kimlik.test.ts` |
| Satış cevabı kaybolduğunda yeni işlem riski | Belirsiz satışın gönderilmiş gövdesi korunur, düzenleme/yeni işlem engellenir. “Önceki satış sonucunu kontrol et” aynı gövde/tekrar anahtarıyla sonucu alır. Başarı taslağı temizler; 401/403 bekleyen anahtarı silmez. | Cevabı kaybolan satış, yenileme ve tekrar sonucunda yalnız bir fiş senaryosu |
| Etiket önizleme/baskı hesabı farklıydı | İkisi de `border-box`. Code 128 gerçek modül sayısı, iki yanda 10 modül boşluk, tam yazıcı noktası ve 203/300/600 dpi profiliyle ölçülür. Dar etikete uzun barkod sıkıştırılmaz; gereken genişlik görünür ve baskı engellenir. Baskıya basıldığı anda ürün/ölçü/profil kopyası alınır. | `etiket-olcu.test.ts`, ürün/etiket DOM testleri |
| Otomatik yedek gün başına tek kopyaydı | Sunucu çalışırken başlangıçta ve saatlik kontrolde yeni yedek noktası. Son 48 saat noktaları ve son 30 yedek gününün en yeni noktası korunur. Elle/geçiş/bozuk yedekler bu politikayla silinmez. İkinci kopya SHA-256 ve DB kontrolüyle doğrulanır; hedef hatasında yerel kopya korunur, hata ekranda gösterilir. | `yedek.test.ts`: saatlik kopya, hedef hatası, kurtarma, ölçü fişi dahil mutabakat |
| Fişler son 300 kayıtla sınırlıydı | UI 50'lik sayfalar, toplam/sayfa sayısı, başlangıç/bitiş tarihi ve fiş numarası filtresi sunar. `/api/fisler?sayfa=...` sayfa zarfı döndürür; eski sayfasız API dizisi korunur. | `fis-sayfalama.test.ts`: 351 kaydın tüm sekiz sayfada erişimi ve filtreler |
| LAN şifresiz HTTP ile açılabiliyordu | `KUYUMCU_AG=1` geçerli TLS sertifikası ve anahtarı olmadan DB açılmadan reddedilir. Yerel 127.0.0.1 HTTP varsayılanı korunur. HTTPS TLS 1.2 alt sınırıyla sunulur. | `ag-guvenligi.test.ts`: yanlış yapılandırma ve gerçek HTTPS isteği/Secure cookie |

Şema **15** kaldı. Ölçü düzeltmesi mevcut değişmez fiş JSON'unda tutulur; yeni tablo/migration veya canlı veri dönüşümü gerekmez. Genel HTTP denetimi, roller, transaction ve tekrar koruması korunur.

## Yedek hedefi kararı

Kullanıcı harici hedef sorusuna “anlamadım doğru olanı ayarla” dedi. Bu bilgisayarda varsayılan ikinci hedef **`C:\Users\ralei\Kuyumcu Yedekleri`** olarak kodda seçildi; her mağaza DB yolundan türetilen ayrı `magaza-<kimlik>` alt klasöre yazılır. Bu proje dışındadır fakat aynı bilgisayardadır. Disk arızası, cihaz kaybı veya fidye yazılımına karşı bağımsız dış ortam garantisi değildir.

Harici disk veya ağ klasörü hazır olduğunda sunucunun **`KUYUMCU_YEDEK_HEDEF`** değişkeni o klasörün tam yoluna ayarlanır. Hedef canlı veri klasörünün içinde olamaz; hatalı/yazılamayan hedef yerel yedeği kaybettirmez. Ayarlar → Yedekler hedefi, son başarıyı ve hatayı gösterir; aynı sürücü harfi bilgisi fiziksel disk ayrılığını kanıtlamaz. Bu görevde canlı DB dışarı kopyalanıp kurtarılmadı; kodun varsayılanı bir sonraki normal sunucu başlangıcında kullanılır.

## Taslağın sınırları

Taslak aynı tarayıcı sekmesi ve kullanıcı kapsamındadır; sekmeler/cihazlar arasında paylaşılmaz. Normal taslak 8 saat sonra geçersiz sayılır; sonucu belirsiz gönderilmiş satış bu süreyle silinmez. Başarılı satış ve açık çıkış taslağı temizler; belirsiz satış varken çıkış düğmesi engellenir. Depo kullanılamazsa bellek devamı ve yenileme kaybı uyarısı vardır. Tarayıcı deposunun kullanıcı tarafından silinmesi kalıcı veri kurtarma garantisi vermez. Ürün listesindeki seçimin yenilemede korunması ayrı açık iştir.

## Doğrulama ve açık işler

- Node **v24.18.1**, `npm test`: **36 dosyada 291 başarılı test**, varsayılan işçi 2; süre sınırları büyütülmedi.
- `npm run build`: tür kontrolü ve üretim derlemesi başarılı. JS **534,77 kB**, gzip **151,11 kB**; 500 kB bölüm uyarısı devam ediyor.
- Test TLS anahtarı/sertifikası yalnız `tests/fixtures/` içindir; üretimde kullanılmaz. Gerçek LAN kullanımı için cihazların güvendiği, kullanılacak adresi kapsayan sertifika gerekir. Canlı LAN açılmadı.
- Yazıcı seçimi, sürücü ölçeği, fiziksel çizgi/boşluk ölçümü ve okuyucuyla tekrar okuma açık. 203 dpi varsayılan profil seçilmiş yazıcının doğrulanması değildir.
- Gerçek tarayıcı piksel kontrolü, mobil klavye/fokus ve saha defter mutabakatı açık. Önceki yönetici otomasyon engeli aşılmadı; DOM testleri bunların yerine sunulmaz.
- Harici cihaz hedefi ve yetkili canlı kurtarma provası açık. Öncelik yorumu doğrultusunda yeni modül kapsamı genişletilmedi; etiket adet/kuyruk, ürün filtre/aktarım ve seçim işleri hâlâ 28 numaralı devirdedir.
- Commit/push yapılmadı.
