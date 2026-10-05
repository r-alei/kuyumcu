# Kuyumcu Yönetim — Faz 1

Kuyumcu için **has (saf altın) tabanlı** yönetim programı: tezgâh satışı, çok birimli cari defter, kasa, stok, barkod etiketi, has raporu ve altın pozisyonu.

5 Ekim 2026: Görsel dil, ortak çalışma yüzeyleri ve açık veri satırlarıyla yenilendi. Tezgâha kuyumcu görseli, menüye SVG ikonlar ve monogram eklendi. [AltınBarkod görüntüleriyle özellik karşılaştırması ve tasarım kaydı](../belgeler/12-altinbarkod-karsilastirmasi-ve-gorsel-dil.md). 27 test ve derleme başarılı; tarayıcı görsel kontrolü yönetici politikası doğrulaması engeli nedeniyle yapılamadı.

Son teslimat: daha büyük kur bandı, önceki okumaya göre yeşil/kırmızı değişim efekti, alış/satış sütun hizası ve yerel Inter fontu. [Güncel durum, kritik hesap açıkları, kapsamlı modül listesi ve mühendislik yol haritası](../belgeler/13-muhendislik-eksik-listesi-ve-yol-haritasi.md). 31 test geçti. Muhasebe/rapor/sipariş/tamir genişletmeleri bu planda tanımlı, henüz uygulanmış değil.

## Çalıştırma

Gerekli: Node.js 22.13+ (bilgisayarda 24 kurulu). İlk kez:

```powershell
npm install
npm run build
npm start
```

Tarayıcıda **http://127.0.0.1:8787** adresini açın.

Geliştirme sırasında (kod değişince kendiliğinden yenilenir): `npm run dev` → http://localhost:5173

| Komut | Ne yapar |
| --- | --- |
| `npm start` | Sunucu + derlenmiş arayüz (günlük kullanım) |
| `npm run dev` | Geliştirme modu |
| `npm test` | Otomatik testler |
| `npm run build` | Tür kontrolü + arayüz derleme |

**Veriler:** `veri/kuyumcu.db` dosyasında (SQLite). **Yedek için bu dosyayı kopyalayın** (sunucu kapalıyken). Otomatik yedekleme Faz 2'de.

**Diğer cihazlar:** Varsayılan olarak yalnız bu bilgisayardan erişilir. Aynı Wi-Fi'deki tablet/telefon için `$env:KUYUMCU_AG='1'; npm start`. Henüz kullanıcı girişi olmadığından yalnız güvendiğiniz ağda açın.

## İlk kurulum adımları

1. **Ayarlar** → dükkân adı, milyem tablosu (satış ve hurda milyemleri), ürün grupları, etiket ölçüsü.
2. **Kurlar** → has altın, ziynet ve döviz alış/satış. **Ayarlar → Kur kaynağı → Bingöl Kuyumcular Derneği** ile dernek fiyatları otomatik alınabilir.
3. **Kasa** → Açılış bakiyesi.
4. **Ürünler** → Mevcut parçaları gram/ayarla girin, etiket basın. Ziynet stoku için "Ziynet ve partiler" sekmesinde "Stok düzelt".
5. **Cariler** → Müşteri ve toptancılar; defterdeki eski bakiyeler için Al/Ver ile açılış girin.
6. **Tezgâh** → Barkod okut, sat.

## Temel kurallar

### Bingöl Kuyumcular Derneği fiyatları

[Fiyat sayfası](https://www.bingolder.com/p/altin-fiyatlari.html) tarafından kullanılan herkese açık tablonun ilk üç sütunu okunur. Sayfanın hesabı uygulanır: **Kur alış/satış × ilgili ürün katsayısı**, en yakın **5 TL**; ana Kur satırı yuvarlanmaz. Ek sütunlardaki rakamlar kullanılmaz. Kur satırı uygulamanın HAS fiyatının temelidir; Çekme Altın farklı bir ticari satır olarak bilgi amaçlı gösterilir.

HAS, gram 24 altın, çeyrek, yarım, ziynet tam ve Ata olmak üzere 6 kur aktarılır. Bilezik, 14 ayar ve işçilikli ürün fiyatları kaynak tablosunda bilgi amaçlı görünür; ürünlerin kayıtlı işçilik/milyem kuralları değişmez. Döviz ve ons aktarılmaz. Dükkân makası varsa hesaplanan fiyatlara eklenir.

5 Ekim 2026'da bu çalışma kopyasının kayıtlı kaynağı Bingöl olarak açıldı; makas sıfırlandı ve ilk fiyatlar çekildi. Sunucu açıkken varsayılan olarak 5 dakikada bir yenilenir; Kurlar ekranında **Kaynaktan şimdi çek** düğmesi vardır. Sunucu yeniden açıldığında da kaynak okunur. Kaynak tablo kendi yayın zamanını sağlamadığından kur zamanı son başarılı okuma anıdır; bu, piyasa verisinin o anda değiştiğini kanıtlamaz. Bağlantı veya veri hatasında eski kayıtlar ve zamanları korunur, hata gösterilir. Kaynağın sayfa/tablo yapısı değişirse bağlantının güncellenmesi gerekebilir.

Doğrulama: 27 otomatik test ve tür kontrolü/derleme geçti; gerçek kaynaktan 11 TL satırı okunup 6 kur kaydedildi.

### İşlem kuralları

- **Fiyat kaydedilmez.** Her okutmada güncel kurla hesaplanır: `gram × satış milyemi / 1000 × has satış kuru` (milyem yöntemi). Ürün/grup bazında gram başı TL veya sabit fiyat da seçilebilir.
- **Kur eskiyse satış yapılmaz** (varsayılan 60 dk, Ayarlar'dan).
- **Okutulan fiyat ile kesinleşen fiyat aynı olmalı.** Arada kur değişirse satış durur, ürün yeniden okutulur.
- **Bakiyeler hareketlerden hesaplanır**, ayrıca saklanmaz. TL, döviz, has ve ziynet birbirine kendiliğinden çevrilmez.
- **Fiş silinmez, değiştirilmez.** Hata → Fişler → İptal et (ters fiş). Veritabanı tetikleyicileri de bunu zorlar.
- **Fiziksel altın stokta, para kasada.** Müşteriden alınan hurda/ziynet stoka girer; kasa yalnız TL/USD/EUR tutar.
- **Has raporu** = stok + cari altın + (kasa, banka ve para alacak/borçları güncel kurla has'a çevrilmiş).
- **Altın pozisyonu** = stoktaki altın + carilerdeki net altın (kur gerektirmez). Negatifse altın yükselince zarar edilir.

## Klasörler

```
src/shared/   İş kuralları (sunucu ve arayüz ortak, saf fonksiyonlar)
  sayi.ts       Ondalık hesap, Türkçe sayı okuma
  tipler.ts     Birimler, türler, başlangıç ayarları
  fiyat.ts      Ürün fiyatı, hurda değeri, birim dönüşümleri
  fis.ts        Satış, cari al/ver, kasa, stok, ters fiş kuralları
  rapor.ts      Bakiye, has raporu, pozisyon
  kurCsv.ts     Dernek tablosu (CSV) ayrıştırma
src/server/   Fastify API + SQLite
src/web/      React arayüz
tests/        Otomatik testler
```

## Faz 1'de olmayanlar

Kullanıcı girişi ve yetkiler, otomatik yedek, bulut/çoklu şube, mobil uygulama, e-fatura, tamir/sipariş, TV fiyat panosu, telefonla sayım, terazi bağlantısı, ürün fotoğrafı. Başlangıç milyem ve ziynet değerleri örnektir; kuyumcuyla doğrulanmalıdır.
