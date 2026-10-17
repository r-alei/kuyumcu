// Ayarlar: milyem tablosu, ürün grupları, ziynet has karşılıkları, kur kaynağı, etiket ölçüsü.
import { useEffect, useState } from 'react';
import { BIRIMLER, FIYAT_YONTEMLERI, KUR_KODLARI, ZIYNET_BIRIMLERI, type Ayarlar as AyarlarT, type FiyatYontemi } from '../../shared/tipler';
import { api } from '../api';
import { SARRAFIYE_URL } from '../../shared/sarrafiye';
import { Alan, Baslik, useBildirim, useDurum } from '../ortak';
import { YedekPaneli } from '../YedekPaneli';
import { KullaniciPaneli } from '../KullaniciPaneli';
import { BulutPaneli } from '../BulutPaneli';
import { UygulamaVeLisansPaneli } from '../UygulamaVeLisansPaneli';

export function Ayarlar() {
  const { durum, yenile } = useDurum();
  const bildir = useBildirim();
  const [a, setA] = useState<AyarlarT | null>(null);

  useEffect(() => {
    if (durum && !a) setA(structuredClone(durum.ayarlar));
  }, [durum, a]);
  if (!a) return null;

  const guncelle = (fn: (x: AyarlarT) => void) =>
    setA((eski) => {
      const y = structuredClone(eski!);
      fn(y);
      return y;
    });

  async function kaydet() {
    try {
      const yeni = await api<AyarlarT>('/ayarlar', { method: 'PUT', govde: a });
      setA(yeni);
      await yenile();
      bildir('Ayarlar kaydedildi.');
    } catch (e) {
      bildir((e as Error).message, 'hata');
    }
  }

  const k = a.kurKaynagi;

  return (
    <>
      <Baslik
        baslik="Ayarlar"
        sag={
          <button className="birincil" onClick={kaydet}>
            Ayarları kaydet
          </button>
        }
      />

      <KullaniciPaneli />
      <YedekPaneli />
      <UygulamaVeLisansPaneli />
      <BulutPaneli />
      <section className="panel">
        <h2>Genel</h2>
        <div className="izgara">
          <Alan etiket="Dükkân adı">
            <input value={a.dukkanAdi} onChange={(e) => guncelle((x) => (x.dukkanAdi = e.target.value))} />
          </Alan>
          <Alan etiket="Kur geçerlilik süresi (dk)" ipucu="Bundan eski kurla satış yapılmaz">
            <input type="number" min={1} value={a.kurMaxDakika} onChange={(e) => guncelle((x) => (x.kurMaxDakika = Number(e.target.value)))} />
          </Alan>
          <Alan etiket="Etiket genişliği (mm)">
            <input type="number" min={10} value={a.etiket.genislikMm} onChange={(e) => guncelle((x) => (x.etiket.genislikMm = Number(e.target.value)))} />
          </Alan>
          <Alan etiket="Etiket yüksekliği (mm)">
            <input type="number" min={10} value={a.etiket.yukseklikMm} onChange={(e) => guncelle((x) => (x.etiket.yukseklikMm = Number(e.target.value)))} />
          </Alan>
          <Alan etiket="Etiket yazıcı çözünürlüğü" ipucu="Yazıcının dpi değeriyle eşleştirin; fiziksel baskı provası gerekir."><select value={a.etiket.dpi??203} onChange={e=>guncelle(x=>(x.etiket.dpi=Number(e.target.value)))}>{[203,300,600].map(d=><option key={d} value={d}>{d} dpi</option>)}</select></Alan>
        </div>
      </section>

      <section className="panel">
        <h2>Ayar ve milyem tablosu</h2>
        <p className="aciklama">
          <strong>Milyem:</strong> saf altın oranı. <strong>Satış milyemi:</strong> işçilik dahil satış (ör. 22 ayar bilezik 950’den). <strong>Hurda milyemi:</strong> müşteriden eski altın alırken.
        </p>
        <table className="tablo">
          <thead>
            <tr>
              <th>Ayar</th>
              <th>Milyem</th>
              <th>Satış milyemi</th>
              <th>Hurda alış milyemi</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {a.ayarlar.map((s, i) => (
              <tr key={i}>
                <td>
                  <input value={s.ayar} onChange={(e) => guncelle((x) => (x.ayarlar[i].ayar = e.target.value))} />
                </td>
                {(['milyem', 'satisMilyem', 'hurdaMilyem'] as const).map((alan) => (
                  <td key={alan}>
                    <input type="number" value={s[alan]} onChange={(e) => guncelle((x) => (x.ayarlar[i][alan] = Number(e.target.value)))} />
                  </td>
                ))}
                <td>
                  <button className="sil" onClick={() => guncelle((x) => x.ayarlar.splice(i, 1))}>×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={() => guncelle((x) => x.ayarlar.push({ ayar: '', milyem: 0, satisMilyem: 0, hurdaMilyem: 0 }))}>+ Ayar ekle</button>
      </section>

      <section className="panel">
        <h2>Ürün grupları ve varsayılan fiyat yöntemi</h2>
        <table className="tablo">
          <thead>
            <tr>
              <th>Grup</th>
              <th>Fiyat yöntemi</th>
              <th>Değer</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {a.gruplar.map((g, i) => (
              <tr key={g.id}>
                <td>
                  <input value={g.ad} onChange={(e) => guncelle((x) => (x.gruplar[i].ad = e.target.value))} />
                </td>
                <td>
                  <select value={g.yontem} onChange={(e) => guncelle((x) => (x.gruplar[i].yontem = e.target.value as FiyatYontemi))}>
                    {(Object.keys(FIYAT_YONTEMLERI) as FiyatYontemi[]).map((y) => (
                      <option key={y} value={y}>
                        {FIYAT_YONTEMLERI[y]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    value={g.deger}
                    placeholder={g.yontem === 'milyem' ? 'Boş: ayar tablosu' : g.yontem === 'gramTl' ? 'TL / gram' : 'Ürün başına girilir'}
                    disabled={g.yontem === 'sabit'}
                    onChange={(e) => guncelle((x) => (x.gruplar[i].deger = e.target.value))}
                  />
                </td>
                <td>
                  <button className="sil" onClick={() => guncelle((x) => x.gruplar.splice(i, 1))}>×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={() => guncelle((x) => x.gruplar.push({ id: 'g' + Date.now().toString(36), ad: 'Yeni grup', yontem: 'milyem', deger: '' }))}>+ Grup ekle</button>
      </section>

      <section className="panel">
        <h2>Ziynet has karşılıkları</h2>
        <p className="aciklama">Bir adet ziynetin içerdiği saf altın (gram). Has raporu ve pozisyon hesabında kullanılır.</p>
        <div className="izgara">
          {ZIYNET_BIRIMLERI.map((b) => (
            <Alan key={b} etiket={BIRIMLER[b].ad}>
              <input value={a.ziynetHas[b]} onChange={(e) => guncelle((x) => (x.ziynetHas[b] = e.target.value))} inputMode="decimal" />
            </Alan>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Kur kaynağı</h2>
        <p><a href={SARRAFIYE_URL} target="_blank" rel="noreferrer">Bingöl Sarrafiye</a> · Canlı altın, döviz, ons ve bilezik fiyatları</p>
        {k.tur !== 'sarrafiye' || k.doviz !== 'elle' ? <button type="button" onClick={() => guncelle(x => {
          x.kurKaynagi = { ...x.kurKaynagi, tur: 'sarrafiye', doviz: 'elle', url: SARRAFIYE_URL, yenilemeDakika: 5 };
        })}>Bingöl canlı kaynağını seç</button> : <span className="kur-durum-etiketi guncel">Canlı kaynak seçili</span>}
        <p className="aciklama">Fiyatları ve bağlantı durumunu <a href="#/kurlar">Kurlar</a> ekranından takip edebilirsiniz.</p>

        <h3>Dükkân makası</h3>
        <p className="aciklama">İşlem fiyatına eklenecek fark (TL). Boş = fark yok. Üst şerit ve piyasa ekranı sitenin fiyatlarını gösterir; bu fark yalnız mağaza işlemlerine uygulanır.</p>
        <table className="tablo">
          <thead>
            <tr>
              <th>Kalem</th>
              <th>Alış farkı (₺)</th>
              <th>Satış farkı (₺)</th>
            </tr>
          </thead>
          <tbody>
            {KUR_KODLARI.filter(kod => (k.doviz !== 'tcmb' && k.doviz !== 'truncgil') || (kod !== 'USD' && kod !== 'EUR')).map((kod) => (
              <tr key={kod}>
                <td>{BIRIMLER[kod].ad}</td>
                {(['alis', 'satis'] as const).map((yon) => (
                  <td key={yon}>
                    <input
                      inputMode="decimal"
                      value={k.makas[kod]?.[yon] ?? ''}
                      onChange={(e) =>
                        guncelle((x) => {
                          const m = (x.kurKaynagi.makas[kod] ??= { alis: '', satis: '' });
                          m[yon] = e.target.value;
                        })
                      }
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="dugmeler sag">
        <button className="birincil" onClick={kaydet}>
          Ayarları kaydet
        </button>
      </div>
    </>
  );
}
