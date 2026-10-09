import { useState } from 'react';
import { Baslik, miktarYaz, tlYaz, useVeri } from '../ortak';
import { api } from '../api';
import { D } from '../../shared/sayi';
import type { BirimKod, Cari } from '../../shared/tipler';
import { RenkliSimge, Simge } from '../Simge';
import { SayfaGorseli } from '../SayfaGorseli';
import { GiderPaneli } from '../GiderPaneli';
import { PosPaneli } from '../PosPaneli';
import { ParaHesapPaneli } from '../ParaHesapPaneli';
import { KapanisPaneli } from '../KapanisPaneli';

import { MUHASEBE_MENU } from '../muhasebeMenu';

export function Muhasebe() {
  const tarih = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
  const cariler = useVeri(() => api<(Cari & { bakiye: Partial<Record<BirimKod, string>> })[]>('/cariler'), []);
  const gun = useVeri(() => api<{ tarih: string; satisToplam: string; fisAdedi: number; tarihSonuKasa: Partial<Record<BirimKod, string>>; tarihSonuBanka: Partial<Record<BirimKod, string>> }>(`/gunsonu?tarih=${tarih}`), [tarih]);
  const gunOzeti = gun.veri?.tarih === tarih && gun.veri.tarihSonuKasa && gun.veri.tarihSonuBanka && !gun.hata ? gun.veri : null;
  const alacak = (cariler.veri ?? []).reduce((t, c) => { const m = D(c.bakiye.TRY ?? '0'); return m.gt(0) ? t.plus(m) : t; }, D(0));
  const borc = (cariler.veri ?? []).reduce((t, c) => { const m = D(c.bakiye.TRY ?? '0'); return m.lt(0) ? t.plus(m.abs()) : t; }, D(0));
  const digerBirimler = (cariler.veri ?? []).filter(c => Object.entries(c.bakiye).some(([b, m]) => b !== 'TRY' && !D(m!).isZero())).length;
  const oncelik = ['kasa', 'cariler', 'fisler'];
  return <div className="muhasebe-sayfasi muhasebe-giris">
    <Baslik baslik="Muhasebe" sag={<span className="rozet notr">Bugün · {tarih}</span>} />
    {(cariler.hata || gun.hata) && <div className="uyari" role="alert">{cariler.hata || gun.hata}<button type="button" onClick={() => { cariler.yenile(); gun.yenile(); }}>Özetleri tekrar yükle</button></div>}
    <div className="muhasebe-ozet-grid">
      <a href="#/cariler" className="muhasebe-ozet-karti altin"><RenkliSimge ad="cariler" /><span>TL alacaklarımız</span><strong>{cariler.veri && !cariler.hata ? miktarYaz('TRY', alacak.toString()) : '—'}</strong><small>{digerBirimler ? `${digerBirimler} kişide ayrıca altın / döviz bakiyesi` : 'Kişiye göre tahsilat ve kalan borç'}</small></a>
      <a href="#/cariler" className="muhasebe-ozet-karti"><RenkliSimge ad="cariler" ton="mavi" /><span>TL borcumuz / alınan avans</span><strong>{cariler.veri && !cariler.hata ? miktarYaz('TRY', borc.toString()) : '—'}</strong><small>TL dışındaki bakiyeler kendi biriminde izlenir</small></a>
      <a href="#/kasa" className="muhasebe-ozet-karti"><RenkliSimge ad="kasa" ton="yesil" /><span>Bugünün nakit bakiyesi</span><strong>{gunOzeti ? tlYaz(gunOzeti.tarihSonuKasa.TRY ?? '0') : '—'}</strong><small>Banka {gunOzeti ? tlYaz(gunOzeti.tarihSonuBanka.TRY ?? '0') : '—'}</small></a>
      <a href="#/fisler" className="muhasebe-ozet-karti"><RenkliSimge ad="fisler" ton="mor" /><span>Bugünün net satışı</span><strong>{gunOzeti ? tlYaz(gunOzeti.satisToplam) : '—'}</strong><small>{gunOzeti ? `${gunOzeti.fisAdedi} işlem fişi` : 'Özet yükleniyor…'}</small></a>
    </div>
    <div className="muhasebe-hizli-islemler">{oncelik.map(id => { const s = MUHASEBE_MENU.find(s => s.id === id)!; return <a key={s.id} href={`#/${s.id}`}><SayfaGorseli sayfa={s.id} className="muhasebe-bolum-gorseli" /><div><strong>{s.ad}</strong><p>{s.id === 'cariler' ? 'Kişiyi seçin, tahsilatı borcuna dağıtın ve kalanını görün.' : s.id === 'kasa' ? 'Hesap hareketlerini inceleyin, ana kasayı sayın.' : 'Kaydedilmiş satışları ve diğer işlemleri bulun.'}</p></div><Simge ad="ok" /></a>; })}</div>
    <div className="muhasebe-liste muhasebe-moduller">{MUHASEBE_MENU.filter(s => !oncelik.includes(s.id)).map(s => <a key={s.id} href={`#/${s.id}`}>
      <SayfaGorseli sayfa={s.id} className="muhasebe-bolum-gorseli" /><div><strong>{s.ad}</strong><p>{s.aciklama}</p></div><Simge ad="ok" />
    </a>)}</div>
  </div>;
}

function ParaBolumu({ bolum }: { bolum: 'gider' | 'pos' | 'hesaplar' | 'kapanis' }) {
  const [surum, setSurum] = useState(0);
  const [tarih, setTarih] = useState(() => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }));
  const degisti = () => setSurum(s => s + 1);
  const baslik = { gider: 'İşletme gelir / giderleri', pos: 'Kart tahsilatları (POS)', hesaplar: 'Kasa ve banka hesapları', kapanis: 'Dönem kapanışı' }[bolum];
  return <div className={`muhasebe-sayfasi muhasebe-bolum bolum-${bolum}`}>
    <Baslik baslik={baslik} sag={<a className="muhasebe-kisa-yol" href="#/muhasebe">Muhasebe özeti</a>} />
    {bolum === 'pos' && <div className="bolum-rehberi"><RenkliSimge ad="kart" ton="mor" /><div><strong>Kartla alınan ödeme ne zaman bankaya geçiyor?</strong><p>POS, kart çektiğiniz ödeme cihazıdır. Burada kart tahsilatını, bankanın kestiği komisyonu ve hesabınıza geçen tutarı izlersiniz. Taksit, müşterinin kart ödemesinin aylara bölünmesidir.</p></div></div>}
    {bolum === 'gider' && <div className="bolum-rehberi"><RenkliSimge ad="giderler" ton="yesil" /><div><strong>Dükkânın satış dışındaki gelir ve masrafları</strong><p>Kira, elektrik, personel ve benzeri işletme giderlerini burada kaydedin; düzenli masrafları aylık planlayın. Ürün satışı Tezgâh'tan, stok için ürün alımı Mal alışı'ndan kaydedilir.</p></div></div>}
    {bolum === 'kapanis' && <div className="liste-arac-cubugu" role="group" aria-label="Kapanış araçları"><label>Kapanış tarihi<input aria-label="Kapanış tarihi" type="date" value={tarih} onChange={e => setTarih(e.target.value)} /></label><div className="arac-kisa-yollar"><a className="muhasebe-kisa-yol" href="#/kasa">Kasa ve gün sonu</a></div></div>}
    {bolum === 'gider' && <GiderPaneli surum={surum} onDegisti={degisti} />}
    {bolum === 'pos' && <PosPaneli surum={surum} onDegisti={degisti} />}
    {bolum === 'hesaplar' && <ParaHesapPaneli surum={surum} onDegisti={degisti} />}
    {bolum === 'kapanis' && <KapanisPaneli tarih={tarih} surum={surum} onDegisti={degisti} />}
  </div>;
}

export const Giderler = () => <ParaBolumu bolum="gider" />;
export const PosIslemleri = () => <ParaBolumu bolum="pos" />;
export const ParaHesaplari = () => <ParaBolumu bolum="hesaplar" />;
export const DonemKapanisi = () => <ParaBolumu bolum="kapanis" />;
