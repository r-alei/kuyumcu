---
baslik: Guvenlik ve Veri Koruma Standartlari
kategori: Guvenlik
guncelleme: 2026-10-17
etiketler:
  - guvenlik
  - veritabani
  - sifreleme
---

# Güvenlik ve Veri Koruma Standartları

Merkez: [[00-Merkez-Harita]] | İlgili: [[01-Mimari-ve-Uc-Kutu-Kurali]], [[03-Uygulama-Donusum-Yol-Haritasi]]

Bu proje herkesin tarayıcıdan girebildiği açık bir web sitesi olarak değil, **sadece kurulu cihazlarda (Bilgisayar `.exe` ve Mobil Uygulama) çalışan kapalı devre bir ticari yazılım** olarak konumlandırılır.

---

## 1. Mevcut Veritabanı Korumaları (Şu An Aktif Olanlar)

1. **39 Değişmezlik Kilidi (Immutability Triggers — `sema.ts` & `postgresSema.ts`):**
   - Veritabanı motorunun kendi içinde tanımlı 39 kilit vardır.
   - Kesilmiş bir satış/alış fişi (`fis`), stok hareketi (`stok_hareket`), para hareketi (`para_hareket`) veya denetim izi (`denetim`) **veritabanı seviyesinde bile silinemez (`DELETE`) ve tutarı değiştirilemez (`UPDATE`)**.
   - Düzeltme yalnız muhasebe standardına uygun **ters fiş / iade** ile yapılır.
2. **Ya Hep Ya Hiç (ACID Transaction):**
   - Satış sırasında stok düşümü, ödeme kaydı, cari borç ve fiş oluşturma tek bir atomik pakettir. İşlem ortasında hata/kesinti olursa yarım kayıt kalmaz; tamamı geri alınır.
3. **Çift Tıklama ve Tekrar Koruması (`Idempotency`):**
   - Her işlem `SHA-256` gövde özeti ve tekil `Tekrar-Anahtari` ile imzalanır. İnternet gidip geldiğinde aynı satış iki kez kaydedilmez.
4. **Parola ve Oturum Güvenliği (`kimlik.ts`):**
   - Parolalar açık metin olarak tutulmaz; `scrypt` + rastgele tuz (`salt`) ile özetlenir.
   - Kasiyer, Muhasebe ve Yönetici rolleri sunucu kapısında denetlenir.
5. **Satır Düzeyi Güvenlik (PostgreSQL RLS):**
   - Bulut veritabanındaki 36 tablonun tamamında `ROW LEVEL SECURITY` etkindir; dışarıdan genel anahtarla tablo okuması `0 satır` döndürür.

---

## 2. Uygulama Mimarisi Güvenlik Standartları (Dönüşüm Hedefleri)

Detaylı uygulama adımları [[03-Uygulama-Donusum-Yol-Haritasi]] içindedir:

1. **Tarayıcıya Kapalı Sunucu (Headless API):**
   - Sunucu dış dünyaya web sayfası (`index.html`) sunmaz. Tarayıcıdan URL yazanlar reddedilir.
   - Sadece imzalı Masaüstü (`.exe`) ve Mobil (`.ipa`/`.apk`) uygulamalar **Uygulama & Lisans Anahtarı** ile veri kapısından geçebilir.
2. **Cihaz Üzerinde Veri Şifreleme (Encryption at Rest):**
   - Bilgisayardaki yerel veritabanı ve yedek paketleri şifrelenir; cihaz fiziksel olarak çalınsa bile diskteki dosya okunamaz.
3. **Müşteri (Mağaza) İzolasyonu:**
   - Abonelik satılan her kuyumcunun verisi kendi izole şemasında/kasasında tutulur; bir mağazanın verisi diğerine karışamaz.
