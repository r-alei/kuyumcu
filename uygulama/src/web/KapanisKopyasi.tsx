import type { Kapanis } from '../shared/kapanis';
import { BIRIMLER, type BirimKod } from '../shared/tipler';
import { miktarYaz, zamanYaz } from './ortak';
import { TabloKabi } from './kit';

/** Yalnız saklanan kopyayı gösterir; güncel ad/bakiyeyle geçmişi değiştirmez. */
export function KapanisKopyasi({ snapshot }: { snapshot: Kapanis['snapshot'] }) {
  const { defter } = snapshot;
  const hesapAdi = (hesap: string) => snapshot.mutabakat.find(s => s.hesap === hesap)?.hesapAd
    ?? (hesap === 'KASA' ? 'Ana kasa' : hesap === 'BANKA' ? 'Banka/POS' : hesap.startsWith('CARI:') ? `Cari · ${hesap.slice(5)}` : hesap);
  const bakiyeler = Object.entries(defter.hesapBakiyeleri).flatMap(([hesap, birimler]) =>
    (Object.entries(birimler) as [BirimKod, string][]).map(([birim, miktar]) => ({ hesap, birim, miktar })));
  return <div className="kapanis-kopyasi">
    <p className="aciklama">Defter tarihi: {defter.tarih} · Kopyanın alındığı zaman: {zamanYaz(defter.metaveriZamani)}. Para ve altın kendi biriminde gösterilir.</p>
    {bakiyeler.length ? <TabloKabi><table className="tablo">
      <caption>Saklanan hesap ve cari bakiyeleri</caption>
      <thead><tr><th scope="col">Hesap / cari</th><th scope="col">Birim</th><th scope="col" className="sag">Bakiye</th></tr></thead>
      <tbody>{bakiyeler.map(s => <tr key={`${s.hesap}:${s.birim}`}><td>{hesapAdi(s.hesap)}</td><td>{BIRIMLER[s.birim].ad}</td><td className="sag tutar">{miktarYaz(s.birim, s.miktar)}</td></tr>)}</tbody>
    </table></TabloKabi> : <p className="aciklama">Saklanan hesap bakiyesi yok.</p>}
    {defter.stokMiktarlari.length ? <TabloKabi><table className="tablo">
      <caption>Saklanan fiziksel stok</caption>
      <thead><tr><th scope="col">Ürün</th><th scope="col">Barkod</th><th scope="col" className="sag">Miktar</th></tr></thead>
      <tbody>{defter.stokMiktarlari.map(s => <tr key={s.urunId}><td>{s.ad}</td><td className="mono">{s.barkod}</td><td className="sag tutar">{s.miktar}</td></tr>)}</tbody>
    </table></TabloKabi> : <p className="aciklama">Saklanan stok yok.</p>}
  </div>;
}
