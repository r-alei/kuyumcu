// Has raporu ve altın pozisyonu.
import { BIRIMLER, type BirimKod } from '../../shared/tipler';
import type { GenelRapor } from '../../shared/rapor';
import { api } from '../api';
import { Baslik, Kart, hasYaz, miktarYaz, useVeri } from '../ortak';
import { RenkliSimge } from '../Simge';
import { KarRaporu } from '../KarRaporu';
import { MaliyetRaporu } from '../MaliyetRaporu';
import { Dugme, TabloKabi, Uyari, Yuzey } from '../kit';

const liste = (x: Partial<Record<BirimKod, string>>) =>
  (Object.entries(x) as [BirimKod, string][]).map(([b, m]) => (
    <div key={b} className="liste-satir">
      <span>{BIRIMLER[b].ad}</span>
      <strong>{miktarYaz(b, m)}</strong>
    </div>
  ));

export function Raporlar() {
  const r = useVeri(() => api<GenelRapor>('/rapor'), []);
  if (!r.veri) {
    return (
      <div className="muhasebe-sayfasi">
        <Baslik baslik="Varlık ve satış raporları" />
        {r.hata
          ? <Uyari eylem={<Dugme onClick={r.yenile}>Tekrar dene</Dugme>}>{r.hata}</Uyari>
          : <Yuzey><p className="aciklama" role="status">Rapor yükleniyor…</p></Yuzey>}
      </div>
    );
  }
  const v = r.veri;
  const pozisyon = Number(v.altinPozisyonu);

  return (
    <div className="muhasebe-sayfasi raporlar-sayfasi">
      <Baslik baslik="Varlık ve satış raporları" sag={<div className="dugmeler"><a className="muhasebe-kisa-yol" href="#/muhasebe">Muhasebe özeti</a><Dugme onClick={r.yenile}>Yenile</Dugme></div>} />

      <div className="kartlar">
        <Kart
          simge={<RenkliSimge ad="raporlar" ton="mavi" />}
          etiket="Has raporu (toplam değer)"
          deger={v.hasRaporu ? hasYaz(v.hasRaporu) : '—'}
          alt={v.eksikKur ? 'Bazı kurlar eksik veya eski; para kalemleri has’a çevrilemedi.' : 'Para kalemleri güncel kurla has’a çevrildi'}
          vurgu
        />
        <Kart
          simge={<RenkliSimge ad="kurlar" ton="yesil" />}
          etiket="Altın pozisyonu"
          deger={<span className={pozisyon < 0 ? 'kirmizi-yazi' : ''}>{hasYaz(v.altinPozisyonu)}</span>}
          alt={pozisyon < 0 ? 'Açık pozisyon: altın fiyatı yükselirse zarar edersiniz.' : 'Elinizdeki altın, altın borçlarınızı karşılıyor.'}
        />
        <Kart simge={<RenkliSimge ad="urunler" ton="altin" />} etiket="Stoktaki altın" deger={hasYaz(v.stok.toplamHas)} alt={`${v.stok.tekilAdet} tekil parça`} />
      </div>

      <div className="iki-kolon">
        <Yuzey baslik={<span className="simgeli-baslik"><RenkliSimge ad="raporlar" />Has raporu dökümü</span>}>
          <TabloKabi>
            <table className="tablo">
              <tbody>
                {v.hasKalemleri.map(k => (
                  <tr key={k.ad}>
                    <td>
                      {k.ad}
                      <small>{k.detay}</small>
                    </td>
                    <td className={`sag tutar ${Number(k.has) < 0 ? 'kirmizi-yazi' : ''}`}>{hasYaz(k.has)}</td>
                  </tr>
                ))}
                <tr className="toplam-satir">
                  <td>Toplam</td>
                  <td className="sag tutar">{v.hasRaporu ? hasYaz(v.hasRaporu) : '—'}</td>
                </tr>
              </tbody>
            </table>
          </TabloKabi>
          <p className="aciklama">
            Pozisyon yalnız altın birimlerini sayar (kur gerektirmez). Has raporu buna kasa, banka ve para alacak/borçlarını da güncel kurla has’a çevirerek ekler.
          </p>
        </Yuzey>

        <Yuzey baslik={<span className="simgeli-baslik"><RenkliSimge ad="urunler" ton="mor" />Stok</span>}>
          <div className="liste-satir">
            <span>Tekil ürünler ({v.stok.tekilAdet} parça)</span>
            <strong>{hasYaz(v.stok.tekilHas)}</strong>
          </div>
          {v.stok.ziynet.map(z => (
            <div className="liste-satir" key={z.ad}>
              <span>{z.ad} · {z.adet} adet</span>
              <strong>{hasYaz(z.has)}</strong>
            </div>
          ))}
          {v.stok.partiler.map(p => (
            <div className="liste-satir" key={p.ad}>
              <span>{p.ad} · {Number(p.gram).toLocaleString('tr-TR')} g</span>
              <strong>{hasYaz(p.has)}</strong>
            </div>
          ))}

          <h3>Carilerden alacaklarımız</h3>
          {Object.keys(v.cariAlacak).length ? liste(v.cariAlacak) : <p className="aciklama">Yok</p>}
          <h3>Carilere borçlarımız</h3>
          {Object.keys(v.cariBorc).length ? liste(v.cariBorc) : <p className="aciklama">Yok</p>}
          <h3>Kasa</h3>
          {Object.keys(v.kasa).length ? liste(v.kasa) : <p className="aciklama">Boş</p>}
          <h3>Banka / POS</h3>
          {Object.keys(v.banka).length ? liste(v.banka) : <p className="aciklama">Boş</p>}
        </Yuzey>
      </div>
      <KarRaporu />
      <MaliyetRaporu />
    </div>
  );
}
