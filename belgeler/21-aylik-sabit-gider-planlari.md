# Aylık sabit gider planları

5 Ekim 2026 — şema v12.

## Plan oluşturma

Yönetici Kasa → İşletme gelirleri ve giderleri → Aylık sabit gider planları bölümünde Plan ekle seçer. Ad, etkin gider kategorisi, TRY/USD/EUR birimi, beklenen aylık tutar, kasa/banka veya vadeli cari hesabı, başlangıç/bitiş ayı ve vade günü girilir. Gelir kategorileri bu planlarda kullanılamaz. Bitiş boşsa plan süresizdir. Plan hiçbir para hareketi/gider oluşturmaz.

Vade günü ayda yoksa ayın son günü kullanılır. Örneğin 31 için Şubat 28/29, Mart 31 olur. Banka takvimi, tatil kaydırması veya otomatik banka ödeme talimatı yoktur.

## Dönemi onaylama

Muhasebe veya yönetici ay seçip Dönemi kaydet ile belge tarih/no, gerçek tutar, gerekiyorsa dayanaklı TL kuru ve açıklamayı kontrol eder. Gerçek tutar plan beklentisinden farklı olabilir; iki tutar kayıt kopyasında korunur. Döviz kuru onay anında veya belgede belirtilen kuru kullanır, plan oluşturulduğunda sabitlenmez.

Gelecek ay onaylanamaz. Başlangıç/bitiş dışında veya devre dışı plan onaylanamaz. Seçilen ay finansal fişin etkin tarihi değildir: yeni gider bugünün tarihinde yazılır. Eski ay seçerek kapalı geçmiş deftere geri kayıt oluşturulmaz. Belge tarihi de yalnız referanstır.

Kasa/banka planı şimdi ödeme hareketi; vadeli cari planı borç ve cari vade kaydı oluşturur. Sonraki ödeme ikinci gider sayılmaz. Kategori/hesap kapalı veya bakiye yetersizse işlem bütün olarak reddedilir.

## Tekrarlama ve değişiklik

Aynı plan ve ayda bir aktif fiş olabilir. Ağ isteği tekrarlandığında ikinci fiş oluşmaz; ayrı istek anahtarlarıyla çift onay da engellenir. Plan adı aynı olsa bile ayrı planlar ayrı giderlerdir; aynı kira için gereksiz ikinci plan oluşturmayın.

Fişler'den gerekçeli iptal yapıldığında ay İptal durumuna döner; gerekçeyle yeni dönem kaydı yapılabilir. Kayıt geçmişinde önceki fişler korunur. İptal fişi yeniden iptal edilmez.

Plan düzenlenince sürüm artar. Eski formun beklenen sürümü uyuşmazsa işlem reddedilir; güncel planı açıp tutar ve hesabı yeniden kontrol edin. Önceki onaylı dönemin adı, birimi, beklentisi, gerçek tutarı ve vadesi eski kopyadan gösterilir. Tablodaki güncel plan tutarı yeni beklentidir; önceki dönemin gerçek tutarı Kayıt geçmişinde bulunur.

## İşletim sınırları

Plan silinmez, devre dışı bırakılır. Gün/dönem kilidi bugünkü fiş yazma noktasında uygulanır. Plan sürümleri ve dönem fiş/iptal bağlantıları doğrulanmış yedek/kurtarmada korunur. Gerçek mağazaya otomatik deneme planı veya gider yazılmaz.

Bu akış onaylı yerel gider kaydıdır; banka, otomatik ödeme servisi veya SMS'e komut göndermez. Kendiliğinden gider kesinleştiren zamanlayıcı yoktur. Belge dosyası eki, gider masraf dağılımı ve kur/değerleme farkı ayrıca geliştirilecektir.
