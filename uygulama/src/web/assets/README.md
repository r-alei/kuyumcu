# Görsel varlıklar

- `kuyumcu-atolyesi.png`: Önceki tasarım için üretilmiş dekoratif kuyumcu fotoğrafı. Gerçek stoktaki ürünün fotoğrafı değildir. Başlık sadeleştirmesinden sonra arayüzde kullanılmaz ve üretim paketine dahil edilmez.
- `mizan-isaret.svg`: Projeye özgü, elle çizilmiş Mizan monogramı.
- `../Simge.tsx`: Menü ve barkod alanında kullanılan tutarlı SVG çizgi ikonları.
- `gorseller/`: Yerleşik image_gen aracıyla üretilen 27 alfa kanallı görselin WebP sürümleri. Yedi kategori, 16 işlem/ayar sayfası, giriş ve üç tamamlayıcı durum görseli. Toplam 639.412 bayt; yalnız kullanılan dosyalar yerel sunucudan yüklenir.
- `../UrunGorseli.tsx`: Kompakt listede kategoriye göre üretilmiş raster görsel seçer. Bunlar temsili kategori görselleridir; gerçek stok parçasının modeli/fotoğrafı değildir.
- `../SayfaGorseli.tsx`: Sayfa kimliği, muhasebe bölüm bağlantıları, giriş ve boş durumlar için ortak görsel bileşenleri.
- Inter Variable: `@fontsource-variable/inter` paketinden, font dosyaları uygulama ile yerel sunulur. Lisans paket içindeki `LICENSE` dosyasında; görüntüleme sırasında haricî font isteği gerektirmez.

Fotoğraf üretim istemi: "Refined jewelry workshop still life, two 22 karat yellow gold bangles and a plain gold ring on warm ivory textured paper beside dark forest-green velvet. Premium editorial macro product photography, soft side daylight, wide composition, jewelry on the right, quiet negative space on the left. No people, text, logos, UI or watermarks."

Yeni üretim setinin kaynak PNG'leri proje kökündeki `output/gorsel-uretim/kaynaklar/` klasöründedir; üretim paketine girmez. Her görselin tam istemi ve kaynak/kullanım yolu `output/gorsel-uretim/manifest.json` dosyasındadır. `gorsel-panosi.jpg` karşılaştırma panosu, `dosya-olculeri.json` dosya ölçüm raporudur. Küçük kullanım sürümleri `uygulama/scripts/gorselleri-hazirla.py` ile hazırlanır; betik görsel üretmez, kaynak alfa kanalını korur ve Pillow gerektirir.
