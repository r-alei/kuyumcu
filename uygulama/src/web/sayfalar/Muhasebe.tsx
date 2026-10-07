import { useState } from 'react';
import { Baslik } from '../ortak';
import { Simge } from '../Simge';
import { SayfaGorseli } from '../SayfaGorseli';
import { GiderPaneli } from '../GiderPaneli';
import { PosPaneli } from '../PosPaneli';
import { ParaHesapPaneli } from '../ParaHesapPaneli';
import { KapanisPaneli } from '../KapanisPaneli';

import { MUHASEBE_MENU } from '../muhasebeMenu';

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
