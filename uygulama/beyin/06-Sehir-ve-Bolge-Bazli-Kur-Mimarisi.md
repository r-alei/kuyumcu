---
baslik: Sehir ve Bolge Bazli Kur Mimarisi
kategori: Mimari
durum: Aktif — 7 Şehir/Bölge Profili
guncelleme: 2026-10-17
etiketler:
  - kurlar
  - sehir-profili
  - abonelik
---

# Şehir ve Bölge Bazlı Kur Mimarisi (Farklı Şehirdeki Aboneye Farklı Kur)

Merkez: [[00-Merkez-Harita]] | İlgili: [[03-Uygulama-Donusum-Yol-Haritasi]], [[01-Mimari-ve-Uc-Kutu-Kurali]]

Türkiye'de her şehrin kuyumcular odası / sarrafiye piyasası birbirinden farklı makas ve çarpanlarla çalışır (örneğin Bingöl Sarrafiye, İstanbul Kapalıçarşı, Ankara, İzmir, Diyarbakır, Gaziantep). Yarın farklı şehirlerdeki kuyumculara abonelik verdiğinde **her aboneye kendi şehrinin kurunu ve makasını yansıtmak** için `src/shared/sehirKurMimarisi.ts` ve `src/server/sehirKurMerkezi.ts` mimarisi kurulmuştur.

```mermaid
flowchart TB
  subgraph Kaynaklar["1. Ham Veri Kaynakları"]
    Sarrafiye["Sarrafiye / Dernek Canlı Akışı"]
    Spot["Kapalıçarşı / Trunçgil Spot"]
    TCMB["TCMB Resmi Döviz"]
  end

  subgraph Merkez["2. Şehir Kur Merkezi (sehirKurMerkezi.ts)"]
    Hub["Şehir / Bölge Profil Motoru\n(Birincil Kaynak + Otomatik Yedek Kaynak)"]
  end

  subgraph Aboneler["3. Farklı Şehirlerdeki Abone Mağazalar"]
    M1["📍 Bingöl Abonesi\n(bingol profili + yerel makas)"]
    M2["📍 Ankara Abonesi\n(ankara profili + İç Anadolu makası)"]
    M3["📍 Diyarbakır Abonesi\n(diyarbakir profili + 22 Ayar makası)"]
    M4["📍 İstanbul Abonesi\n(istanbul_kapalicarsi spot)"]
  end

  Kaynaklar --> Hub
  Hub --> M1 & M2 & M3 & M4
```

---

## 1. Şu An Neden Kurlar Bazen Güncellenmiyor ve Bu Mimari Bunu Nasıl Çözer?

Kurların güncellenmemesi genellikle **2 dış nedenden** kaynaklanır:
1. **Piyasa Kapanışı / Hafta Sonu:** Yerel dernek/sarrafiye siteleri pazar günleri veya mesai dışında yeni fiyat basmaz; sistemimiz güvenlik gereği bayat/bozuk veriyi reddedip son geçerli fiyatı korur.
2. **Bulut IP Engeli:** Bazı yerel sarrafiye siteleri yurt dışı bulut veri merkezlerinden (Render vb.) gelen otomatik istekleri sınırlar (`403` / zaman aşımı).

**Mimari Çözüm (`SehirKurMerkezi`):**
- Her şehir profilinin bir **`birincilKaynak`** (örn. `sarrafiye`) ve bir **`yedekKaynak`** (`truncgil` / `tcmb`) tanımı vardır.
- Ayrıca her mağaza için:
  1. **Şehir Profili (`sehirKodu`):** `bingol`, `istanbul_kapalicarsi`, `ankara`, `izmir`, `diyarbakir`, `gaziantep`, `genel_turkiye`.
  2. **Mağazaya Özel Ek Makas (`ekAlisMakasOran` / `ekSatisMakasOran`):** Aynı şehirdeki iki kuyumcudan biri *"Benim satış kurumu piyasanın %0.2 üstünde göster"* dediğinde tek ayarla sadece o mağazanın ekranına o fark yansıtılır.

---

## 2. Kodda Nerededir ve Nasıl Kontrol Edilir?

| Dosya / Uç | Görevi |
| :--- | :--- |
| `uygulama/src/shared/sehirKurMimarisi.ts` | 7 şehir/bölge profili (`SEHIR_KUR_PROFILLERI`) ve `sehirKurlariniHesapla` matematik motoru. |
| `uygulama/src/server/sehirKurMerkezi.ts` | Mağazanın seçili şehir profilini ve ek makasını veritabanında (`sehir_kur_profili`) saklayan servis. |
| `GET /api/kurlar/sehir-profilleri` | Mevcut tüm şehir profillerini ve seçili şehre göre hesaplanan önizleme kurlarını döndürür. |
| `PUT /api/kurlar/sehir-profili` | Mağazanın şehir kodunu (`ankara`, `bingol`, `istanbul_kapalicarsi` vb.) ve ek makas oranını değiştirir. |
| `uygulama/tests/sehir-kur-mimarisi.test.ts` | Farklı şehirlerdeki mağazalara farklı kur yansıtıldığını doğrulayan otomatik testler. |
