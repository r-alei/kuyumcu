---
baslik: Kur Sistemi ve Piyasa Kapalı Modu
kategori: Kur
durum: Kodda tamam, testli — gerçek Pazartesi açılışı doğrulanmadı
guncelleme: 2026-10-18
etiketler:
  - kur
  - sarrafiye
  - piyasa-kapali
  - elle-duzeltme
---

# Kur Sistemi ve Piyasa Kapalı Modu

Merkez: [[00-Merkez-Harita]] | İlgili: [[01-Mimari-ve-Uc-Kutu-Kurali]], [[02-Guvenlik-ve-Veri-Koruma-Standartlari]] | Plan: `belgeler/58-esnaf-odakli-sadelestirme-plani.md`

> [!info] 18 Ekim 2026 değişikliği
> Eski "Şehir/Bölge Bazlı Kur" mimarisi (`sehirKurMimarisi.ts`, `sehirKurMerkezi.ts`, `/api/kurlar/sehir-profili*`) **kaldırıldı**: web'den hiç çağrılmıyor, satışta kullanılmıyordu ve diğer şehirlerin oranları kaynaksızdı. Tek şube Bingöl için tek kaynak modeline geçildi.

Kullanıcı kararı (aynen): *"Hafta sonu Cumartesi son kapanış fiyatıyla satıyorum; fiyatı bingol.sarrafiye.net ekranından takip ediyorum. Gerekirse elle düzeltirim."*

## Akış

```mermaid
flowchart LR
  G["Google 'bingol' CSV\n(katsayılar, 5 dk)"] --> H["fiyatHesapla\n(shared/sarrafiyeHesap.ts)"]
  W["Harem WebSocket\nprice_changed (ALTIN, USD, EUR, ONS)"] --> H
  H --> M["+ dükkân makası"] --> K["magaza.kurKaydet\n(kaynak zamanıyla)"]
  E["Kurları düzenle\n(elleKurKaydet)"] --> K
  K --> S["SSE /api/kurlar"] --> UI["Kurlar · KurSeridi · Tezgâh"]
  K --> F["kurAl / urunFiyati\n(shared/fiyat.ts)"]
```

## Kurallar

| Durum | Davranış | Kod |
| --- | --- | --- |
| Canlı fiyat (hafta içi) | 60 dk'dan (`kurMaxDakika`) eskiyse reddedilir; canlı döviz 10 dk | `server/sarrafiyeCanli.ts`, `shared/kur.ts` `kurSureSiniri` |
| Piyasa kapalı | Bağlantı canlı + katsayılar taze + ALTIN kaynak zamanı canlı sınırdan eski + **İstanbul saatiyle Cumartesi/Pazar** (`kapanisGunuMu`) → reddedilmez, `Bingöl Sarrafiye · Kapanış` olarak **kaynak zamanıyla** kaydedilir | `sarrafiyeCanli.ts` başı yorum, `kapanisiIsaretle` |
| Kapanış geçerliliği | Satışta ek tıklama olmadan **72 saate** kadar (`KAPANIS_MAX_DAKIKA`); sonra "kur eski" + elle giriş | `shared/kur.ts` |
| Hafta içi donmuş yayın | Kapanış sayılmaz; 60 dk sonra reddedilir, elle düzeltilir | `kapanisGunuMu` |
| Elle düzeltme | Her modda açık; kendisinden **daha yeni kaynak zamanlı** canlı fiyat gelene kadar geçerli (Pazartesi ilk tik canlıya döndürür). Piyasa kapalıyken `Elle düzeltme · Piyasa kapalı`, 72 saat | `magaza.ts` `elleKurKaydet`, `app.ts` `PUT /api/kurlar` |
| Aynı kapanış tekrar | Yeni kayıt / sahte yön değişimi yok | `sarrafiyeCanli.ts` |
| Etiket | "Piyasa kapalı · son kapanış Cmt 13:39" — `kaynak.piyasa = { kapali, kapanis }` (`/api/durum`, `/api/kurlar`, SSE) | `shared/kur.ts` `kapanisEtiketi` |

**Ayarlar:** "Bingöl Sarrafiye (canlı)" / "Elle" + makas tablosu. Değişince adaptör hemen yeniden başlar (`kurAyariDegisti`; masaüstü motorunda da bağlı).

**Dondurulan (silinmedi, arayüzden seçilemez):** `shared/bingolder.ts`, `tur:'csv'`, `server/tcmb.ts`, `server/truncgil.ts`, `server/doviz.ts`. **Kaldırılan:** `server/sarrafiye.ts` (ölü erişim denemesi), şehir bazlı kur.

## Teşhis kanıtı (18 Ekim 2026)
- Pazar 06:32'de Harem socket yalnız Cumartesi 13:39 TR zamanlı tek görüntü verdi → eski kod reddediyor, satış kilitleniyordu.
- Bingöl `kur` değeri Harem ALTIN kapanışıyla birebir aynı; `ayarlar.bingolder.com` 403'ü kök neden değil (katsayılar herkese açık Google CSV'den).
- Render `plan: free` uyuyunca socket/zamanlayıcı durur (tahmin). Canlı akışın dükkân PC'sinde (masaüstü motoru) çalışması önerilir.

## Açık
- Gerçek Pazartesi açılışı ve gerçek Harem kapanış görüntüsüyle uçtan uca saha kontrolü.
- Bayram/resmî tatil kapanışı kapsam dışı (elle düzeltme yolu var).
- `kaynakDurumu` modül düzeyinde tek nesne; çok mağazalı bulutta paylaşılır (tek şube için sorun değil).

## Değişiklik yaptığında
- Kural değişirse: `tests/sarrafiye-kapanis.test.ts`, `sarrafiye-guvenilirlik.test.ts`, `sarrafiye-arayuz.test.ts`.
- Satış tarafı: `shared/fiyat.ts` `kurAl` ve `kurSureSiniri` tek kaynaktır; ayrı süre kuralı ekleme.
