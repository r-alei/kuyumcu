# Yalnız test için TLS fixture'ları

`yalniz-test-sertifika.pem` ve `yalniz-test-anahtar.pem` herkese açık, kendi imzalı test verisidir. Gerçek kullanıcı/parola/veritabanı ile ilişkili değildir. Üretim sunucusunda veya gerçek mağaza yapılandırmasında kullanılmaz. HTTPS testi sertifika güvenini yalnız bu yerel test isteğinde kapatır; ürün kodu güven denetimini kapatmaz.
