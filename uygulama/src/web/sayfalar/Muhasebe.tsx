import { useState } from 'react';
import { Baslik } from '../ortak';
import { Simge } from '../Simge';
import { SayfaGorseli } from '../SayfaGorseli';
import { GiderPaneli } from '../GiderPaneli';
import { PosPaneli } from '../PosPaneli';
import { ParaHesapPaneli } from '../ParaHesapPaneli';
import { KapanisPaneli } from '../KapanisPaneli';

export const MUHASEBE_MENU = [
  { id: 'cariler', ad: 'Cari defter', simge: 'cariler', aciklama: 'Müşteri ve tedarikçi bakiyeleri, tahsilat, ödeme ve vade.' },
  { id: 'kasa', ad: 'Kasa ve gün sonu', simge: 'kasa', aciklama: 'Günün para hareketleri, açılış bakiyesi ve kasa sayımı.' },
  { id: 'hesaplar', ad: 'Kasa ve banka hesapları', simge: 'kasa', aciklama: 'Para hesapları ve hesaplar arası transferler.' },
  { id: 'pos', ad: 'POS ve taksitler', simge: 'kasa', aciklama: 'Kart tahsilatları, komisyonlar ve bankaya yatışlar.' },
  { id: 'giderler', ad: 'Gelir ve giderler', simge: 'fisler', aciklama: 'İşletme giderleri, diğer gelirler ve aylık gider planları.' },
  { id: 'malalisi', ad: 'Mal alışı', simge: 'malalisi', aciklama: 'Tedarikçi borçları, alış bedelleri ve ürün maliyetleri.' },
  { id: 'raporlar', ad: 'Raporlar', simge: 'raporlar', aciklama: 'Has varlığı, altın pozisyonu, maliyet ve kâr dökümü.' },
  { id: 'kapanis', ad: 'Dönem kapanışı', simge: 'sayim', aciklama: 'Tarihli defter ve dönem kayıtlarını kapatma.' },
  { id: 'fisler', ad: 'Fişler, iade ve değişim', simge: 'fisler', aciklama: 'İşlem geçmişi, belge ekleri, iade, değişim ve iptal.' },
] as const;

export function Muhasebe() {
  return <>
    <Baslik baslik="Hesaplar ve kayıtlar" />
    <div className="muhasebe-liste">{MUHASEBE_MENU.map(s => <a key={s.id} href={`#/${s.id}`}>
      <SayfaGorseli sayfa={s.id} className="muhasebe-bolum-gorseli" /><div><strong>{s.ad}</strong><p>{s.aciklama}</p></div><Simge ad="ok" />
    </a>)}</div>
  </>;
}

function ParaBolumu({ bolum }: { bolum: 'gider' | 'pos' | 'hesaplar' | 'kapanis' }) {
  const [surum, setSurum] = useState(0);
  const [tarih, setTarih] = useState(() => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }));
  const degisti = () => setSurum(s => s + 1);
  const baslik = { gider: 'Gelir ve giderler', pos: 'POS ve taksitler', hesaplar: 'Kasa ve banka hesapları', kapanis: 'Dönem kapanışı' }[bolum];
  return <>
    <Baslik baslik={baslik} sag={bolum === 'kapanis' ? <input aria-label="Kapanış tarihi" type="date" value={tarih} onChange={e => setTarih(e.target.value)} /> : undefined} />
    {bolum === 'gider' && <GiderPaneli surum={surum} onDegisti={degisti} />}
    {bolum === 'pos' && <PosPaneli surum={surum} onDegisti={degisti} />}
    {bolum === 'hesaplar' && <ParaHesapPaneli surum={surum} onDegisti={degisti} />}
    {bolum === 'kapanis' && <KapanisPaneli tarih={tarih} surum={surum} onDegisti={degisti} />}
  </>;
}

export const Giderler = () => <ParaBolumu bolum="gider" />;
export const PosIslemleri = () => <ParaBolumu bolum="pos" />;
export const ParaHesaplari = () => <ParaBolumu bolum="hesaplar" />;
export const DonemKapanisi = () => <ParaBolumu bolum="kapanis" />;
