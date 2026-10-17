---
baslik: Mimari ve 3 Kutu Kurali
kategori: Mimari
guncelleme: 2026-10-17
etiketler:
  - mimari
  - etki-analizi
  - test
---

# Mimari ve 3 Kutu Kuralı (Neyi Değiştirirsen Ne Etkilenir?)

Merkez: [[00-Merkez-Harita]] | İlgili: [[02-Guvenlik-ve-Veri-Koruma-Standartlari]], [[05-Ekranlar-ve-Moduller-Haritasi]]

Projede *"bir şeye dokunursam neresi bozulur?"* endişesini ortadan kaldırmak için sistem **birbirinden yalıtılmış 3 ana kutu** halinde tasarlanmıştır.

```mermaid
flowchart LR
  K1["1. VİTRİN (src/web)\nEkranlar, Renkler, Tablolar"] -->|Sadece İstek Gönderir| K3["3. KASA & VERİTABANI (src/server)\nYetki, Kayıt, 39 Demir Kilit"]
  K3 -->|Hesaplatır| K2["2. MATEMATİK MOTORU (src/shared)\nAltın Has, Milyem, Kur, Bakiye"]
  K1 -.->|Önizleme Hesabı| K2
```

---

## Kutu 1: Vitrin (`uygulama/src/web/`)
- **Ne yapar?** Kullanıcının gördüğü 17 ekranı, butonları, tabloları, renkleri ve kamera okuyucu penceresini çizer ([[05-Ekranlar-ve-Moduller-Haritasi]]).
- **Burada bir şey değiştirirsen ne olur?**
  - Sadece görüntü ve kullanım akışı değişir.
  - **Veritabanındaki kayıtlar, geçmiş fişler veya kasa bakiyeleri ASLA bozulmaz.** Çünkü Vitrin'in veritabanına doğrudan yazma yetkisi yoktur.

## Kutu 2: Matematik Motoru (`uygulama/src/shared/`)
- **Ne yapar?** Ondalık altın gramı (`Decimal.js`), milyemden has altın hesabı, kur çevrimi, FIFO maliyet ve cari bakiye kurallarını barındırır.
- **Burada bir şey değiştirirsen ne olur?**
  - Hem ekranlardaki önizleme fiyatları hem de sunucunun kesinleştirdiği hesaplar bu kuralları kullanır.
  - Buradaki her kural özel matematik testleriyle (`tests/fiyat.test.ts`, `tests/dogruluk.test.ts`) korunur.

## Kutu 3: Kasa ve Veritabanı (`uygulama/src/server/`)
- **Ne yapar?** Kullanıcı yetkisini kontrol eder (`kimlik.ts`), işlemleri **Ya Hep Ya Hiç (Transaction)** kuralıyla veritabanına (`magaza.ts`) yazar ve yerel/bulut senkronizasyonunu yönetir.
- **Burada bir şey değiştirirsen ne olur?**
  - Veri saklama veya API kuralları etkilenir.
  - Yanlışlıkla geçmiş veriyi bozacak bir kod yazılsa bile veritabanının içindeki **39 Değişmezlik Kilidi (`sema.ts`)** devreye girer ve işlemi durdurur (bkz. [[02-Guvenlik-ve-Veri-Koruma-Standartlari]]).

---

## Değişiklik Yaptığımızda Bizi Koruyan Emniyet Kemeri: `npm test`

Projede **68 test dosyasında 464 otomatik kontrol senaryosu** vardır.
Yeni bir özellik veya hata düzeltmesi (bugfix) yaptığımızda:
1. `npm test` çalıştırılır.
2. Bu 464 robot, geçici bir bellek veritabanında saniyeler içinde ürün ekler, satış yapar, döviz/hurda alır, iade keser, gün sonu alır ve yetkisiz girişleri dener.
3. Yaptığımız değişiklik başka bir özelliği etkilediyse, müşteriye gitmeden önce **tam olarak hangi satırın etkilendiğini** raporlar.
