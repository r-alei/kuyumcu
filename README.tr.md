# Kuyumcu Yönetim

Has (saf altın) tabanlı kuyumcu mağaza ve ön muhasebe yönetim uygulaması: tezgâh satışı, ürün/barkod/etiket, canlı ve piyasa kapalı modlu kurlar, çok birimli cari defter, kasa, POS, mal alışı, stok sayımı ve finansal raporlar.

## Klasör Yapısı

- `uygulama/` — Etkin uygulama (TypeScript, React, Vite, Fastify, Node `node:sqlite`, Electron, Capacitor Android/iOS).
- `uygulama/beyin/` — Obsidian mimari, güvenlik, kur ve kurulum bilgi kasası (`00-Merkez-Harita.md`).
- `belgeler/` — Güncel proje haritası (`28-proje-haritasi-ve-sohbet-devri.md`), sadeleştirme planı (`58-esnaf-odakli-sadelestirme-plani.md`) ve API envanteri (`api-yol-haritasi.json`).
- `Kuyumcu-Masaustu.cmd` — Bilgisayarda yerel masaüstü uygulama penceresi başlatıcısı.

## Geliştirme ve Paketleme Komutları (`uygulama/` içinde)

| Komut | Açıklama |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu (`127.0.0.1:8787`) ve Vite arayüzü (`localhost:5173`) |
| `npm run build` | TypeScript kontrolü ve üretim web/sunucu derlemesi |
| `npm test` | Vitest birim ve entegrasyon testleri (bellek içi / geçici veri) |
| `npm run masaustu:paket` | Windows masaüstü uygulaması (`.exe`) üretimi (`teslimler/` altına) |
| `npm run mobil:apk` | Android kurulum paketi (`.apk`) üretimi (`teslimler/` altına) |

Yaşayan mağaza verisi `uygulama/veri/` altında yerel tutulur ve Git dışındadır.
