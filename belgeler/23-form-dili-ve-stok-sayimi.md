# 23 — Yeni form dili ve stok sayımı (S06)

Tarih: 5 Ekim 2026. Bu paket iki işten oluşur: formların yeniden tasarımı ve stok sayımı. Sahada ve gerçek cihazla doğrulanmadı.

## 1. Form dili

Önceki alt çizgili alanlar kaba duruyordu ve doldurma isteği uyandırmıyordu. Yeni düzen:

- `uygulama/src/web/form.css` dosyası `main.tsx` içinde en son yüklenir.
  - Alanlar 44 px yüksekliğinde, çerçeveli ve beyazdır. Odaklanınca altın renkli halka çıkar.
  - Kur tablosu ve barkod gibi özel alanlar `:where()` seçicileri sayesinde kendi stillerini korur.
- `ortak.tsx` içindeki ortak bileşenler:
  - `Alan` bileşenine `istege`, `genis` ve `etiketsiz` seçenekleri eklendi.
  - `Ekli`: gr, ₺, % gibi birim ekli alan.
  - `Secenekler`: bölmeli seçim düğmeleri.
  - `FormBolumu`: numaralı form bölümü.
- **Mal alışı** baştan düzenlendi. İş mantığı ve API gövdesi aynı kaldı.
  - Üç numaralı bölüm: Tedarikçi ve belge / Alınan ürünler / Ödeme ve ortak masraf.
  - Sağda yapışkan koyu bir özet paneli durur.
- Daha önce tanımsız kalan `.form-grid` ve `.panel-baslik` sınıfları tanımlandı. Böylece diğer sayfalar da yeni dili kullanıyor.

## 2. Stok sayımı (şema 14)

Dosyalar:

- `src/shared/sayim.ts`
- `src/server/sayim.ts` (`SayimServisi`)
- `src/web/sayfalar/Sayim.tsx`
- `tests/sayim.test.ts`

Rotalar `/api/sayimlar` altındadır: aç, okut, miktar, sil, onay, iptal. Yazma rotalarının tümü tekrar gönderim korumasından ve işlem günlüğünden geçer.

Yetkiler: yönetici ve muhasebe sayım yapabilir; kasiyer sayım ekranını göremez.

### Kurallar

- Aynı anda yalnızca bir açık sayım olabilir. Bunu benzersiz bir indeks sağlar.
- Sayım ve kalemler silinemez. Kapanmış sayımın kalemleri değiştirilemez; bunu tetikleyiciler sağlar.
- **Tekil ürün** barkodla okutulur. Partili ürünün miktarı elle girilir.
- Karşılaştırma zamana dayalıdır. Partinin beklenen miktarı, sayıldığı andaki stoktur. Bu yüzden sayım sürerken satış yapılabilir.
  - Okutulup sonra satılan tekil ürün "eşleşti" sayılır ve not düşülür.
  - Sayım açıldıktan sonra stoğa giren tekil ürün "sonradan girdi" olarak gösterilir. Bu ürün eksik sayılmaz.
  - Okutulan ama stokta olmayan tekil ürün "fazla" grubuna düşer. Otomatik olarak stoğa **eklenmez**; mal alışı veya düzeltme ile elle girilmesi gerekir.
- Onayda "farkları düzelt" seçilirse fark, mevcut `stokDuzeltme` akışıyla **yeni düzeltme fişleri** olarak yazılır. Eski kayıtlar değişmez. FIFO, kapanmış dönem ve eksi stok korumaları aynen çalışır.

### Sınırlamalar

- Konum ve tepsi takibi (S05) yok. Bu yüzden sayım tüm mağaza için yapılır.
- Fazla çıkan tekil ürünler otomatik düzeltilmez.
- El terminali veya toplu okutma cihazıyla deneme yapılmadı.
