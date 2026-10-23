// Varlık ve satış raporları: has varlığı, altın pozisyonu, stok dağılımı, faaliyet sonucu ve satış/alış maliyeti.
import { D, type Decimal } from '../../shared/sayi';
import { BIRIMLER, type BirimKod } from '../../shared/tipler';
import type { GenelRapor } from '../../shared/rapor';
import { api } from '../api';
import { Baslik, hasYaz, miktarYaz, tlYaz, useVeri } from '../ortak';
import { KarRaporu } from '../KarRaporu';
import { MaliyetRaporu } from '../MaliyetRaporu';
import { Dugme, Olcu, OlcuSeridi, Sayfa, TabloKabi, Uyari, Yuzey } from '../kit';

const birimSatirlari = (x: Partial<Record<BirimKod, string>>) =>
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
      <Sayfa className="muhasebe-sayfasi">
        <Baslik baslik="Varlık ve satış raporları" />
        {r.hata
          ? <Uyari eylem={<Dugme onClick={r.yenile}>Tekrar dene</Dugme>}>{r.hata}</Uyari>
          : <Yuzey><p className="aciklama" role="status">Rapor yükleniyor…</p></Yuzey>}
      </Sayfa>
    );
  }
  const v = r.veri;
  const pozisyon = Number(v.altinPozisyonu);
  const nakitBankaTL = D(v.kasa.TRY ?? '0').plus(v.banka.TRY ?? '0').toFixed(2);

  const toplamStokHasD = D(v.stok.toplamHas);
  const tekilHasD = D(v.stok.tekilHas);
  const ziynetHasD = v.stok.ziynet.reduce((a, x) => a.plus(x.has), D(0));
  const partiHasD = v.stok.partiler.reduce((a, x) => a.plus(x.has), D(0));
  const oranHesapla = (kalem: Decimal) =>
    toplamStokHasD.gt(0) ? Math.min(100, Math.max(0, Number(kalem.div(toplamStokHasD).times(100).toFixed(1)))) : 0;
  const tekilOran = oranHesapla(tekilHasD);
  const ziynetOran = oranHesapla(ziynetHasD);
  const partiOran = oranHesapla(partiHasD);

  const enBuyukHas = Math.max(1, ...v.hasKalemleri.map(k => Math.abs(Number(k.has ?? 0))));
  const halkaYay = (rYaricap: number, yuzde: number) => {
    const cevre = 2 * Math.PI * rYaricap;
    const dolu = (cevre * Math.min(100, Math.max(0, yuzde))) / 100;
    return { strokeDasharray: `${dolu.toFixed(1)} ${cevre.toFixed(1)}` };
  };

  return (
    <Sayfa className="muhasebe-sayfasi raporlar-sayfasi">
      <Baslik baslik="Varlık ve satış raporları" />

      <OlcuSeridi etiket="Varlık özeti">
        <Olcu
          etiket="Has raporu (toplam değer)"
          deger={v.hasRaporu ? hasYaz(v.hasRaporu) : '—'}
          alt={v.eksikKur ? 'Bazı kurlar eksik veya eski' : 'Kasa, banka ve cariler dahil net değer'}
          gorsel="ozet-has"
          ton="koyu"
        />
        <Olcu
          etiket="Altın pozisyonu"
          deger={hasYaz(v.altinPozisyonu)}
          alt={pozisyon < 0 ? 'Altın borcu stoktan fazla' : 'Stok altın borçlarını karşılıyor'}
          gorsel="ozet-has"
          ton="yesil"
        />
        <Olcu
          etiket="Stoktaki altın"
          deger={hasYaz(v.stok.toplamHas)}
          alt={`${v.stok.tekilAdet} tekil parça`}
          gorsel="kategori-genel"
          ton="altin"
        />
        <Olcu
          etiket="Kasa ve banka (TL)"
          deger={tlYaz(nakitBankaTL)}
          alt={`Alacak ${tlYaz(v.cariAlacak.TRY ?? '0')} · Borç ${tlYaz(v.cariBorc.TRY ?? '0')}`}
          gorsel="ozet-banka"
          ton="mavi"
        />
      </OlcuSeridi>

      <div className="rapor-ust-izgara">
        <Yuzey className="rapor-kart" baslik="Has varlığı ve pozisyon dökümü">
          <TabloKabi etiket="Has varlığı dökümü">
            <table className="tablo rapor-has-tablosu">
              <thead>
                <tr>
                  <th>Kalem</th>
                  <th className="sag">Saf altın (has)</th>
                </tr>
              </thead>
              <tbody>
                {v.hasKalemleri.map(k => {
                  const sayisal = Number(k.has ?? 0);
                  const oran = k.has === null || sayisal === 0 ? 0 : Math.max(4, Math.round((Math.abs(sayisal) / enBuyukHas) * 100));
                  return (
                    <tr key={k.ad}>
                      <td>
                        <div className="rapor-has-kalem">
                          <span>{k.ad}</span>
                          {k.detay && <small>{k.detay}</small>}
                          {oran > 0 && (
                            <span className="rapor-has-cubuk" aria-hidden="true">
                              <span className={sayisal < 0 ? 'eksi' : 'arti'} style={{ width: `${oran}%` }} />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={`sag tutar ${sayisal < 0 ? 'kirmizi-yazi' : ''}`}>{hasYaz(k.has)}</td>
                    </tr>
                  );
                })}
                <tr className="toplam-satir">
                  <td>Toplam net has değeri</td>
                  <td className="sag tutar">{v.hasRaporu ? hasYaz(v.hasRaporu) : '—'}</td>
                </tr>
              </tbody>
            </table>
          </TabloKabi>
          <p className="aciklama">
            Kapsam: Pozisyon yalnız altın birimlerini sayar; has raporu kasa, banka ve para alacak/borçlarını güncel kurla has’a çevirerek ekler.
          </p>
        </Yuzey>

        <div className="rapor-sag-sutun">
          <Yuzey className="rapor-kart" baslik="Stok dağılımı">
            <div className="rapor-halka-govde">
              <svg className="rapor-halka-svg" viewBox="0 0 160 160" aria-hidden="true">
                <circle className="halka-iz" cx="80" cy="80" r="64" />
                <circle className="halka-iz" cx="80" cy="80" r="48" />
                <circle className="halka-iz" cx="80" cy="80" r="32" />
                <circle className="halka-deger halka-dis" cx="80" cy="80" r="64" style={halkaYay(64, tekilOran)} />
                <circle className="halka-deger halka-orta" cx="80" cy="80" r="48" style={halkaYay(48, ziynetOran)} />
                <circle className="halka-deger halka-ic" cx="80" cy="80" r="32" style={halkaYay(32, partiOran)} />
              </svg>
              <div className="rapor-kategori-listesi">
                <div className="rapor-kategori-satir">
                  <span className="rapor-kategori-sol"><i className="kategori-nokta dis" />Tekil ürünler ({v.stok.tekilAdet})</span>
                  <strong>{hasYaz(v.stok.tekilHas)}</strong>
                  <small>%{tekilOran.toLocaleString('tr-TR')}</small>
                </div>
                <div className="rapor-kategori-satir">
                  <span className="rapor-kategori-sol"><i className="kategori-nokta orta" />Ziynet ({v.stok.ziynet.length})</span>
                  <strong>{hasYaz(ziynetHasD.toFixed(3))}</strong>
                  <small>%{ziynetOran.toLocaleString('tr-TR')}</small>
                </div>
                <div className="rapor-kategori-satir">
                  <span className="rapor-kategori-sol"><i className="kategori-nokta ic" />Hurda / has ({v.stok.partiler.length})</span>
                  <strong>{hasYaz(partiHasD.toFixed(3))}</strong>
                  <small>%{partiOran.toLocaleString('tr-TR')}</small>
                </div>
              </div>
            </div>
            {(v.stok.ziynet.length > 0 || v.stok.partiler.length > 0) && (
              <div className="rapor-stok-alt-liste">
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
              </div>
            )}
          </Yuzey>

          <Yuzey className="rapor-kart" baslik="Kasa, banka ve cari bakiye">
            <div className="rapor-birim-izgara">
              <div className="rapor-birim-kutu">
                <h3>Carilerden alacaklarımız</h3>
                {Object.keys(v.cariAlacak).length ? birimSatirlari(v.cariAlacak) : <p className="aciklama">Yok</p>}
              </div>
              <div className="rapor-birim-kutu">
                <h3>Carilere borçlarımız</h3>
                {Object.keys(v.cariBorc).length ? birimSatirlari(v.cariBorc) : <p className="aciklama">Yok</p>}
              </div>
              <div className="rapor-birim-kutu">
                <h3>Kasa</h3>
                {Object.keys(v.kasa).length ? birimSatirlari(v.kasa) : <p className="aciklama">Boş</p>}
              </div>
              <div className="rapor-birim-kutu">
                <h3>Banka / POS</h3>
                {Object.keys(v.banka).length ? birimSatirlari(v.banka) : <p className="aciklama">Boş</p>}
              </div>
            </div>
          </Yuzey>
        </div>
      </div>

      <div className="rapor-alt-bolum">
        <KarRaporu />
        <MaliyetRaporu />
      </div>
    </Sayfa>
  );
}
