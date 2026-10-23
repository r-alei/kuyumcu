// Varlık ve satış raporları: sekmelerle ayrılmış Varlık & Pozisyon, Faaliyet Sonucu ve Satış & Alış Maliyeti.
import { useState } from 'react';
import { D, type Decimal } from '../../shared/sayi';
import { BIRIMLER, type BirimKod } from '../../shared/tipler';
import type { GenelRapor } from '../../shared/rapor';
import { api } from '../api';
import { Baslik, hasYaz, miktarYaz, tlYaz, useVeri } from '../ortak';
import { Simge } from '../Simge';
import { KarRaporu } from '../KarRaporu';
import { MaliyetRaporu } from '../MaliyetRaporu';
import { Dugme, Olcu, OlcuSeridi, Sayfa, Sekmeler, TabloKabi, Uyari, Yuzey } from '../kit';

type RaporSekmesi = 'varlik' | 'faaliyet' | 'maliyet';
const RAPOR_SEKMELERI: { deger: RaporSekmesi; ad: string }[] = [
  { deger: 'varlik', ad: 'Varlık ve pozisyon' },
  { deger: 'faaliyet', ad: 'Faaliyet sonucu (kâr / gider)' },
  { deger: 'maliyet', ad: 'Satış ve alış maliyeti' },
];

const birimSatirlari = (x: Partial<Record<BirimKod, string>>) =>
  (Object.entries(x) as [BirimKod, string][]).map(([b, m]) => (
    <div key={b} className="liste-satir">
      <span>{BIRIMLER[b].ad}</span>
      <strong>{miktarYaz(b, m)}</strong>
    </div>
  ));

const kisaKalemAdi = (ad: string) => {
  if (ad.startsWith('Stoktaki')) return 'Stok';
  if (ad.startsWith('Carilerdeki')) return 'Cari altın';
  if (ad.startsWith('Kasa')) return 'Kasa';
  if (ad.startsWith('Banka')) return 'Banka';
  if (ad.startsWith('Bekleyen POS')) return 'POS';
  if (ad.startsWith('Müşterilerden')) return 'Alacak';
  if (ad.startsWith('Para borç')) return 'Borç';
  return ad.slice(0, 10);
};

const kisaTlYaz = (v: string | number | null | undefined) => {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n) || n === 0) return '0 ₺';
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}M ₺`;
  return `${Math.round(n).toLocaleString('tr-TR')} ₺`;
};

export function Raporlar() {
  const [sekme, setSekme] = useState<RaporSekmesi>('varlik');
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
  const kasaTL = D(v.kasa.TRY ?? '0');
  const bankaTL = D(v.banka.TRY ?? '0');
  const alacakTL = D(v.cariAlacak.TRY ?? '0');
  const borcTL = D(v.cariBorc.TRY ?? '0');
  const nakitBankaTL = kasaTL.plus(bankaTL).toFixed(2);

  // Stok dağılımı ve konsantrik halka oranları
  const toplamStokHasD = D(v.stok.toplamHas);
  const tekilHasD = D(v.stok.tekilHas);
  const ziynetHasD = v.stok.ziynet.reduce((a, x) => a.plus(x.has), D(0));
  const partiHasD = v.stok.partiler.reduce((a, x) => a.plus(x.has), D(0));
  const oranHesapla = (kalem: Decimal) =>
    toplamStokHasD.gt(0) ? Math.min(100, Math.max(0, Number(kalem.div(toplamStokHasD).times(100).toFixed(1)))) : 0;
  const tekilOran = oranHesapla(tekilHasD);
  const ziynetOran = oranHesapla(ziynetHasD);
  const partiOran = oranHesapla(partiHasD);

  // Has kalemleri sütun grafiği ölçeği
  const enBuyukHas = Math.max(1, ...v.hasKalemleri.map(k => Math.abs(Number(k.has ?? 0))));

  // Kasa, banka ve cari bakiye çubuk grafiği ölçeği
  const enBuyukPara = Math.max(1, kasaTL.toNumber(), bankaTL.toNumber(), alacakTL.toNumber(), borcTL.toNumber());
  const paraOran = (d: Decimal, n: number) =>
    d.gt(0) ? Math.max(12, Math.round((d.toNumber() / enBuyukPara) * 100)) : n > 0 ? 18 : 6;

  const halkaYay = (rYaricap: number, yuzde: number, varsayilan: number) => {
    const cevre = 2 * Math.PI * rYaricap;
    const aktifYuzde = toplamStokHasD.gt(0) ? yuzde : varsayilan;
    const dolu = (cevre * Math.min(100, Math.max(0, aktifYuzde))) / 100;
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

      <Sekmeler<RaporSekmesi> etiket="Rapor veri setleri" panelId="rapor-sekme-paneli" secenekler={RAPOR_SEKMELERI} deger={sekme} onChange={setSekme} />

      {/* 1. Sekme: Varlık ve pozisyon (Grafikler ve tablolar ayrı kartlarda) */}
      <div hidden={sekme !== 'varlik'} className="rapor-bolum-kapsayici">
        <div className="rapor-ust-izgara">
          {/* Sol Üst: Has Varlığı Karşılaştırma Sütun Grafiği (Kendi Bağımsız Kartında) */}
          <Yuzey className="rapor-kart" baslik="Has varlığı dağılım grafiği">
            <div className="rapor-grafik-ust-bar">
              <div className="rapor-grafik-lejant">
                <span><i className="nokta arti" />Varlık kalemleri</span>
                <span><i className="nokta eksi" />Borç / eksi bakiye</span>
              </div>
              <div className="rapor-grafik-ipucu">
                <div><i className="nokta altin" /><strong>{v.hasRaporu ? hasYaz(v.hasRaporu) : 'Kur eksik'}</strong><span>Toplam</span></div>
                <div><i className="nokta arti" /><strong>{hasYaz(v.altinPozisyonu)}</strong><span>Pozisyon</span></div>
              </div>
            </div>

            <div className="rapor-sutun-grafik" role="img" aria-label="Has kalemleri karşılaştırma grafiği">
              <div className="rapor-sutun-izgara-cizgileri" aria-hidden="true">
                <span>%100</span>
                <span>%75</span>
                <span>%50</span>
                <span>%25</span>
                <span>0</span>
              </div>
              <div className="rapor-sutun-cubuklar">
                {v.hasKalemleri.map((k, idx) => {
                  const sayisal = Number(k.has ?? 0);
                  const eksi = sayisal < 0;
                  const sifir = k.has === null || sayisal === 0;
                  const boy = sifir ? 14 : Math.max(18, Math.round((Math.abs(sayisal) / enBuyukHas) * 100));
                  return (
                    <div className="rapor-sutun-oge" key={k.ad} title={`${k.ad}: ${k.has !== null ? hasYaz(k.has) : 'Kur eksik'}`}>
                      <div className="rapor-sutun-deger">{k.has !== null ? `${Number(k.has).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}` : '—'}</div>
                      <div className="rapor-sutun-yuva">
                        <div className="rapor-sutun-ikincil" style={{ height: `${Math.max(12, Math.round(boy * 0.68))}%` }} />
                        <div className={`rapor-sutun-cubuk ${eksi ? 'eksi' : sifir ? 'pasif' : idx === 0 ? 'altin' : 'arti'}`} style={{ height: `${boy}%` }} />
                      </div>
                      <span className="rapor-sutun-etiket">{kisaKalemAdi(k.ad)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Yuzey>

          {/* Sağ Üst: Konsantrik Halka Stok Dağılımı Kartı */}
          <Yuzey className="rapor-kart" baslik="Stok dağılımı">
            <div className="rapor-halka-govde">
              <div className="rapor-halka-sarmal">
                <svg className="rapor-halka-svg" viewBox="0 0 180 180" aria-hidden="true">
                  <circle className="halka-iz" cx="90" cy="90" r="72" />
                  <circle className="halka-iz" cx="90" cy="90" r="54" />
                  <circle className="halka-iz" cx="90" cy="90" r="36" />
                  <circle className="halka-deger halka-dis" cx="90" cy="90" r="72" style={halkaYay(72, tekilOran, 62)} />
                  <circle className="halka-deger halka-orta" cx="90" cy="90" r="54" style={halkaYay(54, ziynetOran, 44)} />
                  <circle className="halka-deger halka-ic" cx="90" cy="90" r="36" style={halkaYay(36, partiOran, 28)} />
                </svg>
              </div>
              <div className="rapor-halka-ozet">
                <strong className="rapor-halka-toplam">{hasYaz(v.stok.toplamHas)}</strong>
                <span className="rapor-halka-etiket">Stoktaki saf altın</span>
                <span className="rapor-hap yesil">{v.stok.tekilAdet} parça</span>
              </div>
            </div>

            <div className="rapor-kategori-listesi">
              <div className="rapor-kategori-satir">
                <span className="rapor-kategori-sol"><i className="kategori-nokta dis" /><span>Tekil ürünler ({v.stok.tekilAdet} parça)</span></span>
                <strong>{hasYaz(v.stok.tekilHas)}</strong>
                <span className="rapor-hap yesil">%{tekilOran.toLocaleString('tr-TR')}</span>
              </div>
              <div className="rapor-kategori-satir">
                <span className="rapor-kategori-sol"><i className="kategori-nokta orta" /><span>Ziynet kalemleri ({v.stok.ziynet.length} kalem)</span></span>
                <strong>{hasYaz(ziynetHasD.toFixed(3))}</strong>
                <span className="rapor-hap altin">%{ziynetOran.toLocaleString('tr-TR')}</span>
              </div>
              <div className="rapor-kategori-satir">
                <span className="rapor-kategori-sol"><i className="kategori-nokta ic" /><span>Hurda / has partileri ({v.stok.partiler.length} parti)</span></span>
                <strong>{hasYaz(partiHasD.toFixed(3))}</strong>
                <span className="rapor-hap mavi">%{partiOran.toLocaleString('tr-TR')}</span>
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
        </div>

        {/* Alt Sıra: Ayrılmış Veri Setleri (Sol: Has Döküm Tablosu, Sağ: Nakit/Cari Balon Grafiği + Ayrı Birim Kartı) */}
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
                  {v.hasKalemleri.map(k => (
                    <tr key={k.ad}>
                      <td>
                        <div className="rapor-has-kalem">
                          <span>{k.ad}</span>
                          {k.detay && <small>{k.detay}</small>}
                        </div>
                      </td>
                      <td className={`sag tutar ${Number(k.has) < 0 ? 'kirmizi-yazi' : ''}`}>{hasYaz(k.has)}</td>
                    </tr>
                  ))}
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
            <Yuzey className="rapor-kart" baslik="Nakit ve cari denge grafiği">
              <div className="rapor-dagilim-govde">
                <div className="rapor-balon-kumesi" aria-hidden="true">
                  <div className="rapor-balon balon-kasa">
                    <strong>{kisaTlYaz(v.kasa.TRY ?? '0')}</strong>
                    <span>Kasa</span>
                  </div>
                  <div className="rapor-balon balon-alacak">
                    <strong>{kisaTlYaz(v.cariAlacak.TRY ?? '0')}</strong>
                    <span>Alacak</span>
                  </div>
                  <div className="rapor-balon balon-banka">
                    <strong>{kisaTlYaz(v.banka.TRY ?? '0')}</strong>
                    <span>Banka</span>
                  </div>
                  <div className="rapor-balon balon-borc">
                    <strong>{kisaTlYaz(v.cariBorc.TRY ?? '0')}</strong>
                    <span>Borç</span>
                  </div>
                </div>

                <div className="rapor-cubuk-listesi">
                  <div className="rapor-cubuk-satir">
                    <span className="cubuk-simge yesil"><Simge ad="cariler" /></span>
                    <div className="cubuk-icerik">
                      <div className="cubuk-ust">
                        <span>Carilerden alacaklarımız</span>
                        <strong>{tlYaz(v.cariAlacak.TRY ?? '0')}</strong>
                      </div>
                      <div className="cubuk-iz"><span className="cubuk-dolgu yesil" style={{ width: `${paraOran(alacakTL, Object.keys(v.cariAlacak).length)}%` }} /></div>
                    </div>
                  </div>
                  <div className="rapor-cubuk-satir">
                    <span className="cubuk-simge kirmizi"><Simge ad="giderler" /></span>
                    <div className="cubuk-icerik">
                      <div className="cubuk-ust">
                        <span>Carilere borçlarımız</span>
                        <strong>{tlYaz(v.cariBorc.TRY ?? '0')}</strong>
                      </div>
                      <div className="cubuk-iz"><span className="cubuk-dolgu kirmizi" style={{ width: `${paraOran(borcTL, Object.keys(v.cariBorc).length)}%` }} /></div>
                    </div>
                  </div>
                  <div className="rapor-cubuk-satir">
                    <span className="cubuk-simge altin"><Simge ad="kasa" /></span>
                    <div className="cubuk-icerik">
                      <div className="cubuk-ust">
                        <span>Kasa</span>
                        <strong>{tlYaz(v.kasa.TRY ?? '0')}</strong>
                      </div>
                      <div className="cubuk-iz"><span className="cubuk-dolgu altin" style={{ width: `${paraOran(kasaTL, Object.keys(v.kasa).length)}%` }} /></div>
                    </div>
                  </div>
                  <div className="rapor-cubuk-satir">
                    <span className="cubuk-simge mavi"><Simge ad="banka" /></span>
                    <div className="cubuk-icerik">
                      <div className="cubuk-ust">
                        <span>Banka / POS</span>
                        <strong>{tlYaz(v.banka.TRY ?? '0')}</strong>
                      </div>
                      <div className="cubuk-iz"><span className="cubuk-dolgu mavi" style={{ width: `${paraOran(bankaTL, Object.keys(v.banka).length)}%` }} /></div>
                    </div>
                  </div>
                </div>
              </div>
            </Yuzey>

            <Yuzey className="rapor-kart" baslik="Kasa, banka ve cari bakiye (birim dökümü)">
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
      </div>

      {/* 2. Sekme: Faaliyet sonucu (Kâr / Gider) */}
      <div hidden={sekme !== 'faaliyet'} className="rapor-bolum-kapsayici">
        <KarRaporu />
      </div>

      {/* 3. Sekme: Satış ve alış maliyeti */}
      <div hidden={sekme !== 'maliyet'} className="rapor-bolum-kapsayici">
        <MaliyetRaporu />
      </div>
    </Sayfa>
  );
}
