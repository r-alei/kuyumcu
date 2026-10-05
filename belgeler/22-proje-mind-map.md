# Proje mind map — 5 Ekim 2026

Derin geliştirme ve ek testler kullanıcının isteğiyle durduruldu. Ana ayarlar mevcut; bütün proje tamamlanmış değil. Aşağıdaki harita mevcut kodu ve bu çalışma boyunca eklenen bölümleri gösterir. Özelliklerin mevcut olması, saha ve gerçek cihaz doğrulamasının tamamlandığı anlamına gelmez.

```mermaid
mindmap
  root((Kuyumcu Yönetimi))
    Arayüz
      Daha az kutu ve güçlü başlıklar
      Inter font ve hizalı rakamlar
      SVG simgeler ve atölye görseli
      Çerçeveli form dili ve numaralı bölümler
    Kurlar
      Büyük üst kur şeridi
      Yeşil ve kırmızı güncelleme efekti
      Bingolder veri kaynağı
      Manuel kur ve kaynak durumu
    Ticaret ve stok
      Tezgâh ve barkod
      Ürünler ve etiket
      Çok ürünlü mal alışı
      FIFO maliyet takibi
      Kısmi iade ve değişim
      Stok sayımı ve düzeltme fişi
    Cari ve fişler
      Açılış bakiyesi ve vade
      Tahsilat ve borç eşleştirme
      Değiştirilemeyen hareket kayıtları
      Fişe PDF ve görsel ekleri
    Kasa ve muhasebe
      Kasa ve banka hesapları
      Hesaplar arası transfer
      POS alacağı ve banka yatışı
      Gider ve sabit gider planı
      Gün ve dönem kapanışı
    Raporlar
      Stok ve maliyet
      Kaydedilmiş kâr farkı
      Faaliyet sonucu
      Kasa ve cari durum
    Ayarlar ve güvenlik
      Kullanıcılar ve roller
      Oturum ve işlem günlüğü
      Kur ve fiyatlandırma ayarları
      Yedekleme ve ayrı kopyaya kurtarma
    Kalan işler
      Tam net kâr ve kur farkları
      Stok konumu ve tepsi
      Emanet ve konsinye
      Sipariş ve tamir
      Gelişmiş rapor ve dışa aktarım
      E fatura ve gerçek cihaz entegrasyonu
      Çok şube ve saha doğrulaması
```

## Nerede ne var, nereye ne eklendi?

Tüm aşağıdaki yollar proje köküne göredir: `C:\Users\ralei\Desktop\Kuyumcu Yonetim Projesi`.

| Bölüm | Dosya / konum | Mevcut ve eklenen işler |
|---|---|---|
| Menü ve genel görünüm | `uygulama/src/web/App.tsx`, `uygulama/src/web/assets/` | Rol bazlı menü, ortak görünüm, SVG işaret ve atölye görseli. |
| Üst kur panosu | `uygulama/src/web/` içindeki `KurSeridi.tsx` | Büyük rakamlar, alış/satış hizası, artış/azalışta renkli efekt. |
| Kur kaynağı | `uygulama/src/server/kurKaynagi.ts`, `uygulama/src/shared/bingolder.ts`, `uygulama/src/shared/kurCsv.ts` | Bingolder'ın yayımladığı tablo üzerinden fiyat okuma; kaynak ve eksik/eski veri durumu. Renkli değişim önceki okumaya göredir; günlük değişim değildir. |
| Satış ve ürün | `uygulama/src/web/sayfalar/Tezgah.tsx`, `Urunler.tsx` | Satış, barkod, ürün ve etiket akışları. |
| Mal alışı | `uygulama/src/web/sayfalar/MalAlisi.tsx`, `uygulama/src/server/partiMaliyeti.ts` | Çok ürünlü alış, işçilik/ek maliyet dağıtımı ve FIFO maliyet katmanları. Ekran numaralı bölümler ve yapışkan özetle yeniden düzenlendi (belge 23). |
| Form dili | `uygulama/src/web/form.css`, `uygulama/src/web/ortak.tsx` | Çerçeveli alanlar, birim ekli alan (`Ekli`), bölmeli seçim (`Secenekler`), numaralı bölüm (`FormBolumu`). |
| Stok sayımı | `uygulama/src/web/sayfalar/Sayim.tsx`, `uygulama/src/server/sayim.ts`, `uygulama/src/shared/sayim.ts` | Sayım oturumu, barkod okutma, parti miktarı, zamana dayalı karşılaştırma ve onayda düzeltme fişi (belge 23). |
| Cari hesap | `uygulama/src/web/sayfalar/Cariler.tsx`, `uygulama/src/server/cariMutabakat.ts` | Açılış bakiyesi, vadeli açık kalemler, tahsilat/ödeme eşleştirme ve mutabakat paneli. |
| Fişler | `uygulama/src/web/sayfalar/Fisler.tsx`, `uygulama/src/server/belgeEkleri.ts` | Kısmi iade, değişim; son eklenen PDF/PNG/JPEG belge ekleri, indirme ve gerekçeli pasifleştirme geçmişi. Bunlar fiş belgeleridir; ürün fotoğraf kataloğu henüz ayrı bir iş. |
| Kasa ve gün sonu | `uygulama/src/web/sayfalar/Kasa.tsx` | Para hesapları, transfer, POS tahsilatı/banka yatışı, giderler, aylık sabit gider planı ve kapanış panelleri. |
| Raporlar | `uygulama/src/web/sayfalar/Raporlar.tsx` | Maliyet, kaydedilmiş kâr farkı ve faaliyet sonucu. Tam net kâr hesabı hâlâ eksik. |
| Ayarlar | `uygulama/src/web/sayfalar/Ayarlar.tsx` | Kur/fiyatlandırma ayarları, kullanıcı/yetki ve yedekleme panelleri mevcut. |
| Güvenlik | `uygulama/src/server/kimlik.ts`, `app.ts` | Kullanıcılar, parola özeti, oturum, API yetkileri, işlem günlüğü ve tekrar gönderim koruması. |
| İş kuralları | `uygulama/src/shared/`, `uygulama/src/server/magaza.ts` | Ondalıklı hesaplar, satış/alış/iade/cari kuralları, atomik finans hareketleri ve değiştirilemeyen kayıtlar. |
| Veritabanı | `uygulama/src/server/sema.ts`, `gecis.ts`, `uygulama/veri/kuyumcu.db` | SQLite; son şema sürümü 14 (sayım tabloları). Sürüm 13'te belge ekleri ve olay geçmişi eklendi. |
| Yedek ve kurtarma | `uygulama/src/server/yedek.ts`, `uygulama/veri/yedekler/`, `uygulama/veri/kurtarma/` | Doğrulanmış yedek, belge bütünlüğü kontrolü ve ayrı dosyaya kurtarma. |
| Yol haritası | `belgeler/13-muhendislik-eksik-listesi-ve-yol-haritasi.md` | Ayrıntılı eksik listesi; 14–21 numaralı belgelerde tamamlanan paketlerin açıklamaları var. Bu harita en son belge eki paketini de içerir. |

## Ayarlar bitti mi?

Ana ayarlar kullanılabilir durumda: kur kaynağı, fiyatlandırma, kullanıcı/roller ve yedekleme. Parola kurtarma, şifreli uzak yedek ve kurulum/işletim araçları gibi ileri işler kaldı. AltınBarkod ile birebir özellik eşitliği henüz yok.

## Yeniden çalışmaya başlanırsa öncelik

1. Muhasebe doğruluğunu tamamlamak: gerçekleşmiş kur farkı, değerleme ve tam net kâr.
2. Stok operasyonunu tamamlamak: konum/tepsi, emanet ve konsinye (sayım belge 23 ile eklendi; son doğrulamada 193 test ve derleme geçti).
3. Sipariş/tamir ve ürün fotoğrafı/model ayrıntıları.
4. Gelişmiş filtre, sayfalama, hesap ekstresi ve CSV/PDF çıktıları.
5. E-fatura, cihaz ve çok şube entegrasyonları; gerçek işletme doğrulaması.

Teknik takip notu: belge yüklemelerinde sunucunun tekrar gönderim kaydı dosya gövdesini de saklıyor; depolama tekrarını azaltma işi kaldı. Son paket için ayrıca bir teslimat belgesi henüz yazılmadı. Kullanıcının durdurma isteği üzerine bu işler devam ettirilmedi.
