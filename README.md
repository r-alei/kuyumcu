# Kuyumcu Yönetim Projesi

Etkin uygulama **`uygulama/`** klasöründedir: TypeScript, React, Vite, Fastify ve SQLite ile ürün, barkod, stok, satış, cari ve ön muhasebe yönetimi. Durum: **7 Ekim 2026, yerel alfa**.

## Yeni sohbetin başlangıç noktası

Önce [AGENTS.md](AGENTS.md), ardından [proje haritası ve sohbet devri](belgeler/28-proje-haritasi-ve-sohbet-devri.md) okunmalıdır. Rehber 17 sayfayı, dosya sorumluluklarını, kullanıcı kararlarını, görselleri, doğrulama kanıtlarını ve açık işleri eşleştirir. [87 API yolunun kaynak envanteri](belgeler/api-yol-haritasi.json) ayrıca bulunur.

Güncel arayüz kompakt altın sarısı/gümüş gri tasarımdadır. Tezgâh menüde ilk sırada, ürün ve barkod ekranları yan yana menü sırasındadır; muhasebe ayrı çalışma alanıdır. Satışta tek ürün tablosu ve ayrı ödeme penceresi kullanılır. Son kod doğrulaması **31 test dosyasında 270 başarılı test ve başarılı üretim derlemesidir**. Fiziksel yazıcı/okuyucu, gerçek tarayıcı görsel kontrolü ve saha doğrulaması açıktır.

## Çalıştırma

Bu bilgisayarda doğrulanan Node sürümü **v24.18.1**. Yeni çalışma kopyasında:

```powershell
cd uygulama
npm ci
npm run dev
```

Geliştirme arayüzü: **http://localhost:5173**. API: **http://127.0.0.1:8787**.

Derlenmiş uygulama için `uygulama/` içinde `npm run build`, ardından `npm start` çalıştırılır; arayüz 8787 adresindedir. Ayrıntılar: [uygulama README](uygulama/README.md).

Mağaza verisi `uygulama/veri/` altında tutulur ve Git dışında kalır. Yeni sohbet için veriyi sıfırlamak, örnek veri eklemek veya yedek silmek gerekmez. Kurulu kullanıcılar ve veriler bir Git klonuna taşınmaz.

## Belgeler ve görseller

- [Güncel proje haritası / açık işler / yeni AI için başlangıç metni](belgeler/28-proje-haritasi-ve-sohbet-devri.md)
- [Son satış arayüzü ve ödeme penceresi](belgeler/27-tezgah-kullanilabilirligi.md)
- [Görsel üretim ve yerleşim planı](belgeler/26-gorsel-uretim-ve-yerlesim-plani.md)
- [Mühendislik denetimi](belgeler/25-muhendislik-denetimi-ve-kapanis-plani.md) — kendi tarihinin kaydı; sonraki değişiklikler 28 numaralı rehberdedir.
- [Görsel kaynakları ve üretim kayıtları](output/gorsel-uretim/)

`belgeler/01–23` önceki araştırma, hesap kuralları ve teslimat kayıtlarını korur. `prototip/` eski HTML/localStorage denemesidir; güncel uygulama değildir. Tarihsel kullanım açıklaması: [prototip README](prototip/README.md).
