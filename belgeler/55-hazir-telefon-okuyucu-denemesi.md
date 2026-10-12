# Hazır telefon okuyucu denemesi

Tarih: **12 Ekim 2026**. Kullanıcı iPhone uygulaması + Windows yardımcı programıyla barkod aktarımını denemeyi istedi. Bu, telefondan bütün mağazayı yönetme ihtiyacının yerine geçmez.

- Barcode to PC resmî indirme/klavye emülasyonu/Enter belgeleri incelendi. Üreticinin fiyat sayfası bir ay / 300 tarama ücretsiz deneme bildiriyor; kurulan sürümdeki lisans ekranı henüz görülmedi.
- `https://barcodetopc.com/download/windows` indirildi. Dosya Git dışında Windows geçici dizininde: `kuyumcu-barcode-to-pc-deneme/Barcode-to-PC-Setup.exe`.
- Dosyanın Authenticode durumu **Valid**; imzalayan **FILIPPO TORTOMASI**, ürün **Barcode to PC server**, dosya sürümü **4.9.0**. Kurulum programı açıldı; kurulum tamamlandı, eşleşti veya çalışıyor denmez.
- İncelenen güncel gizlilik politikası v5 içindir; indirilen 4.9.0 için aynı politika otomatik garanti sayılmaz. Barkodların LAN içinde kaldığı üretici beyanıdır; dış ağ davranışı ölçülmedi. İsteğe bağlı analitik ve lisans bağlantıları nedeniyle tamamen dış bağlantısız kullanım doğrulanmış değildir.
- iPhone kurulumu ve eşleştirme kullanıcı tarafında bekliyor. İlk deneme Tezgâh → **USB okuyucuyu dene** alanında yapılmalı; bu form klavye aktarımını da kontrol eder ve API/stok/fiş komutu çalıştırmaz. Çıktı yalnız barkod + Enter olmalı; Code 128 seçilmeli.
- Gerçek barkod/kamera/aktarım henüz doğrulanmadı. Ağ, güvenlik duvarı, sertifika, mağaza verisi, parola veya yedek değiştirilmedi. Kod değişmediğinden test/build tekrarlanmadı.

Kaynaklar: [indirme](https://barcodetopc.com/download/), [iPhone uygulaması](https://apps.apple.com/app/id1180168368), [klavye emülasyonu](https://docs.barcodetopc.com/keyboard-emulation/), [Enter](https://docs.barcodetopc.com/output-template/components/enter/), [deneme koşulları](https://barcodetopc.com/pricing-mix/), [v5 gizlilik politikası](https://static.barcodetopc.com/privacy-policy-in-app-v5.html).
