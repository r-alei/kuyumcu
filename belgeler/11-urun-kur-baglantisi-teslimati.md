# Ürün–mağaza kuru bağlantısı

3 Ekim 2026 · A paketinin ilk işlev teslimatı

## Çalışan akış

1. Kur panosunda ürün türünün alış/satış fiyatını gir.
2. Ürün eklerken veya fiyat kuralını değiştirirken **Mağaza satış kuruna bağla** seç.
3. Kur türünü ve işçilik yöntemini belirle. Gram/adet birimi kur türünden gelir.
4. Kaydet ve barkod etiketini hazırla.
5. Aynı barkodu okut. Mağaza kuruyla o an hesaplanan satış fiyatını gör.
6. Kur değişince yeniden okut; yeni fiyat gelir. Kesinleşmiş satış ve ürünün ilk kayıt fiyatı korunur.

Mevcut sabit/gram fiyatı ve XAUS has gösterge yöntemleri korunur. Eski kayıtlar kendiliğinden mağaza kuruna geçirilmez. Şema ek alanlarla geriye uyumlu genişletildi; veri sıfırlanmadı. Önceki altın kayıtlarında metal türü `gold` kabul edilir; yeni kayıtta altın/gümüş açık seçilir.

## Hesaplar

| Kur / yöntem | Hesap |
| --- | --- |
| Ayarlı gram satış fiyatı | Metal gramı × mağaza TL/g; saflık bir daha uygulanmaz |
| Has altın/gümüş gramı | Metal gramı × milyem / 1000 × ilgili has TL/g |
| Adetli ziynet | Bu tek fiziksel ürün için 1 × TL/adet |
| İşçilik dahil / ek yok | Ek işçilik 0 |
| Metal gramı başına TL | Metal gramı × seçilen TL/g işçilik |
| Ürün başına ek TL | İsteğe bağlı sabit ek tutar |

Örnek: 10 g × 5.400 TL/g + 10 g × 120 TL/g = 55.200 TL. Kur 5.600 olduğunda 57.200 TL. Bu örnek hesap matematiğidir; bütün kuyumcuların ticari yönteminin aynı olduğu iddiası değildir.

Has/milyem üzerinden işçilik henüz uygulanmadı; katsayı ve gram temeli gerçek örnekle netleşecek. Metal gramı işçiliği açıkça seçilir; brüt veya has gramına sessizce uygulanmaz. Son toplam kuruşa yuvarlanır; genel ondalık hassasiyet/yuvarlama altyapısı sonraki geliştirmede merkezileştirilecek.

## Kontroller

- Ürün metal türü ve kur uyumlu olmalı; altın göstergesi gümüşe uygulanmaz.
- 14/18/22/24 ayar satırlarında beyan edilen milyem seçilmiş referansla eşleşir. Başka milyemde uygun has kuru kullanılabilir. 916 prototip referansıdır.
- Bilezik satırı Bilezik, adetli altın satırları Ziynet kategorisine bağlanır. 1 gram 995 türü ayrıca 1 metal gramı/995 milyem kontrolü yapar.
- Adetli fiyat **tek ürün** içindir; parti/miktarlı stok teslim edilmedi. Ürünün doğru ziynet/varyant olarak sınıflandırılması kullanıcıya aittir; varyant halen kur notundadır.
- Döviz satırları ürün fiyatı bağlantısı listesinde yoktur.
- Eksik veya yanlış birimli mağaza kuru hesap ve satış oluşturmaz.
- Kur tutarı, alış yönü, zaman veya not sepetteki anlık görüntüden değişirse yeniden okutma gerekir; sepet fiyatı sessizce yenilenmez.
- Fiyat kuralı veya işçilik değişikliği eski sepeti geçersiz kılar.
- Satış satırı kullanılan kur, gram/adet ve işçilik girdilerini saklar.
- Mağaza fiyatı elle kaydedilir; zaman görünür, canlı/güncel olduğu garanti edilmez. Otomatik geçerlilik süresi henüz kararlaştırılmadı.

## Teknik değişiklik ve doğrulama

`pricing.js` mağaza fiyatı hesaplarını arayüzden ayrı tutar. `engine.js` kayıt ve satış doğrulamalarını, `inventory.js` form/okutma bağlantısını, `app.js` sepet kontrolünü uygular. Yeni modül tarayıcı ve Node testleri tarafından yüklenir.

17 motor/hesap testi ve 11 DOM testi; toplam **28 test geçti**. Yeni testler mağaza kurunun değişmesini, ayarlı kuru yeniden saflıkla çarpmamayı, has/adet ayrımını, yanlış metal/ayar/birimi, not değişimini, işçilik değişimini, satış geçmişini ve formdan satışa kadar akışı doğrular. Gerçek tarayıcı görsel kontrolü ve cihaz denemesi bu testlerin kapsamında değildir.

Sonraki bağımsız iş: müşteri/tedarikçi kartlarının oluşturulması ve tekil/adet/gram stok kayıtlarının ortak modele genişletilmesi. Has işçilik için örnek hesabın netleştirilmesi açık karar olarak kalır.
