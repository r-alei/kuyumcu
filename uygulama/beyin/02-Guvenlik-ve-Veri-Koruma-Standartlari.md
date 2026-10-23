---
baslik: Guvenlik, Denetim ve Sorun Giderme Haritasi
kategori: Guvenlik
guncelleme: 2026-10-20
etiketler:
  - guvenlik
  - veritabani
  - denetim
  - sorun-giderme
---

# Güvenlik Katmanları ve "İleride Nereye Bakmalıyım?" Rehberi

Merkez: [[00-Merkez-Harita]] | İlgili: [[01-Mimari-ve-Uc-Kutu-Kurali]], [[03-Uygulama-Donusum-Yol-Haritasi]]

İleride güvenlik konusunda bir endişen olduğunda, bir müşterinin erişimini kesmek istediğinde veya bir saldırı/hata şüphesi yaşadığında **projenin tamamını aramak zorunda kalmaman için** bakman gereken tam noktalar aşağıdadır.

---

## 1. "Şu Sorunu Yaşarsam Nereye Bakmalıyım?" (Hızlı Başvuru Tablosu)

| Yaşayabileceğin Durum / Endişe | Bakacağın Dosya | Ne Yapar / Nasıl Müdahale Edilir? |
| :--- | :--- | :--- |
| **1. "Tarayıcıdan kimse sunucuma giremesin, sadece uygulama bağlansın"** | `uygulama/src/server/agGuvenligi.ts` & `app.ts` | `KUYUMCU_SADECE_API=1` şalteri buradadır. Açık olduğunda tarayıcıdan giren herkese `403` verir. Ayrıca `KUYUMCU_UYGULAMA_ANAHTARI` tanımlandığında, o gizli anahtarı göndermeyen hiçbir cihaz `/api/*` kapısından geçemez. |
| **2. "Bir müşterinin aboneliği bitti veya erişimini kesmek istiyorum"** | `uygulama/src/server/lisans.ts` & `UygulamaVeLisansPaneli.tsx` | Müşterinin lisans bitiş tarihi (`bitisTarihi`) geçtiği anda `yazmaIzniniDenetle()` fonksiyonu yeni satış/ürün/fiş kaydını otomatik durdurur. |
| **3. "Müşteri A'nın verisi Müşteri B'ye karışır mı?"** | `uygulama/src/server/postgresSema.ts` & `bulutVeritabani.ts` | `izoleSemaAdiUret` her müşteriye ayrı bir PostgreSQL şeması (`magaza_ankara`, `magaza_bingol` vb.) açar. Her mağaza yalnız kendi şemasına (`SET search_path TO "magaza_..."`) yazar ve okur. |
| **4. "Kasiyer maliyetleri, kasa bakiyesini veya ayarları görebilir mi?"** | `uygulama/src/server/kimlik.ts` (`yetkili`) & `app.ts` (`onSend`) | Kasiyerin hangi adreslere girebileceği `kimlik.ts` satır 64–81'de kilitlidir. Ayrıca `app.ts` satır 96–100'deki filtre, kasiyere giden yanıtlardan `maliyet`, `maliyetTL`, `bakiye`, `komisyon` alanlarını otomatik siler. |
| **5. "Birisi şifreyi deneme-yanılma (Brute-Force) ile kırmaya çalışırsa?"** | `uygulama/src/server/kimlik.ts` (`giris` metodu) | Aynı hesaba 5 yanlış denemede veya aynı IP'den 30 yanlış denemede giriş 15 dakika boyunca otomatik kilitlenir ve `denetim` tablosuna `"Başarısız giriş"` olarak kaydedilir. |
| **6. "Kim, ne zaman, hangi işlemi yaptı? (İç denetim / Şüpheli işlem)"** | `uygulama/src/server/kimlik.ts` (`denetim`) & `GET /api/denetim` | Sisteme yapılan her giriş, ayar değişimi, fiş ve kullanıcı işlemi `denetim` tablosuna kullanıcı adı, saat ve `SHA-256` veri özetiyle kaydedilir. Bu tablo **silinemez ve değiştirilemez**. |
| **7. "Yanlışlıkla veya kötü niyetle geçmiş bir satış fişi silinebilir mi?"** | `uygulama/src/server/sema.ts` & `gecis.ts` | Veritabanının içinde **39 adet `RAISE(ABORT)` tetikleyicisi (trigger)** vardır. Kodda hata olsa bile veritabanı `fis`, `hareket`, `stok_hareket` ve `denetim` tablolarından satır silinmesini reddeder. |
| **8. "İnternet kesildi veya aynı tuşa 2 kez basıldı; satış iki kere mi yazılır?"** | `uygulama/src/web/api.ts` & `src/server/magaza.ts` (`tekrarGuvenli`) | Her satış/kayıt isteği `Idempotency-Key` ve `SHA-256` gövde özetiyle gider. Sunucu aynı anahtarı ikinci kez görürse işlemi tekrar yapmaz, ilk işlemin sonucunu döndürür. |
| **9. "Bilgisayar bozulursa veya güncelleme sırasında hata olursa veriler ne olur?"** | `uygulama/src/server/yedek.ts` & `guncellemeYoneticisi.ts` | Sunucu her saat başı ve her güncelleme öncesinde otomatik SQLite yedeği (`VACUUM INTO`) alır ve kullanıcı klasöründeki `Kuyumcu Yedekleri` dizinine ikinci kopyayı çıkarır. |
| **10. "Telefon uygulaması (`.apk`) her internette güvenli oturum açıp güncelleniyor mu?"** | `uygulama/src/server/app.ts`, `api.ts` & `MobilGuncellemePlugin.java` | Capacitor mobil istemcileri (`https://localhost`) `X-Kuyumcu-Oturum` başlığıyla oturum korur; uygulama içi güncellemelerde indirilen her dosya `SHA-256` ile doğrulanmadan etkinleştirilmez. |
| **11. "Uygulamayı ilk kez indiren/yükleyen biri kendi kendine yönetici hesabı açabilir mi?"** | `uygulama/src/server/app.ts` (`/api/oturum/kurulum`) & `KimlikKapisi.tsx` | **Hayır.** Açık ilk kurulum (`POST /api/oturum/kurulum`) `403` ile kilitlidir ve arayüzde hesap açma formu yoktur. Yalnızca senin oluşturduğun tanımlı abonelik hesapları (`kullanici` tablosu) kullanıcı adı ve şifreyle giriş yapabilir. |

---

## 2. İleride Ekleyebileceğimiz İleri Seviye Güvenlik Katmanları (Gelecek Kontrol Listesi)

Müşteri sayın arttığında devreye alabileceğimiz 3 ek zırh:
1. **Merkezi Lisans İptal Listesi (Revocation List):** Müşterinin lisansı henüz bitmemiş olsa bile merkez sunucudan tek tıkla "Anında Dondur" komutu göndermek.
2. **Cihaz Parmak İzi Sınırı (`cihazSiniri`):** `LisansVerisi` içinde zaten hazır olan `cihazSiniri` (Standart: 3 cihaz, Profesyonel: 10 cihaz) alanını aktif cihaz oturum sayısıyla eşleştirip, lisansın başka dükkânlarla paylaşılmasını engellemek.
3. **Yerel Disk Şifreleme (SQLCipher):** Müşterinin dükkân bilgisayarı fiziksel olarak çalınırsa içindeki `.db` dosyasının başka bilgisayarda açılmasını önlemek.
