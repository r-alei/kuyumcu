import { useState } from 'react';
import { Baslik, Bos, hasYaz, miktarYaz, tlYaz, useVeri, zamanYaz } from '../ortak';
import { api } from '../api';
import { D } from '../../shared/sayi';
import { FIS_TURLERI, type BirimKod, type Cari, type FisTur } from '../../shared/tipler';
import type { OlcuDuzeltmesi } from '../../shared/urunOlcu';
import { RenkliSimge, Simge } from '../Simge';
import { SayfaGorseli } from '../SayfaGorseli';
import { GiderPaneli } from '../GiderPaneli';
import { PosPaneli } from '../PosPaneli';
import { ParaHesapPaneli } from '../ParaHesapPaneli';
import { KapanisPaneli } from '../KapanisPaneli';

import { MUHASEBE_MENU } from '../muhasebeMenu';
import { AracSeridi, Alan, Dugme, Girdi, Uyari, Yuzey } from '../kit';

interface SonFisOzeti {
  id: string;
  no: number;
  tur: FisTur;
  cariAd: string | null;
  zaman: string;
  aciklama: string;
  ozet: {
    toplam?: string;
    birim?: BirimKod;
    miktar?: string;
    has?: string;
    musteri?: { ad?: string };
    olcuDuzeltme?: OlcuDuzeltmesi;
  };
  tersFisId: string | null;
}

const fisTutari = (f: SonFisOzeti) => {
  if (f.tur === 'satis') return tlYaz(f.ozet?.toplam);
  if (f.ozet?.olcuDuzeltme) return `${hasYaz(f.ozet.olcuDuzeltme.hasFark)} fark`;
  if (f.tur === 'gelirGider' && f.ozet?.birim) return miktarYaz(f.ozet.birim, f.ozet.miktar);
  if (f.tur === 'malAlis' && f.ozet?.birim) return miktarYaz(f.ozet.birim, f.ozet.toplam);
  if (f.ozet?.birim && f.ozet?.miktar) return miktarYaz(f.ozet.birim, f.ozet.miktar);
  if (f.ozet?.has) return `${f.ozet.has} has`;
  return '—';
};

export function Muhasebe() {
  const tarih = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
  const cariler = useVeri(() => api<(Cari & { bakiye: Partial<Record<BirimKod, string>> })[]>('/cariler'), []);
  const gun = useVeri(() => api<{ tarih: string; satisToplam: string; fisAdedi: number; tarihSonuKasa: Partial<Record<BirimKod, string>>; tarihSonuBanka: Partial<Record<BirimKod, string>> }>(`/gunsonu?tarih=${tarih}`), [tarih]);
  const sonFisler = useVeri(() => api<{ kayitlar: SonFisOzeti[]; toplam: number }>('/fisler?limit=6&sayfa=1'), []);
  const gunOzeti = gun.veri?.tarih === tarih && gun.veri.tarihSonuKasa && gun.veri.tarihSonuBanka && !gun.hata ? gun.veri : null;
  const sonKayitlar = Array.isArray(sonFisler.veri?.kayitlar) ? sonFisler.veri.kayitlar : [];
  const alacak = (cariler.veri ?? []).reduce((t, c) => { const m = D(c.bakiye.TRY ?? '0'); return m.gt(0) ? t.plus(m) : t; }, D(0));
  const borc = (cariler.veri ?? []).reduce((t, c) => { const m = D(c.bakiye.TRY ?? '0'); return m.lt(0) ? t.plus(m.abs()) : t; }, D(0));
  const digerBirimler = (cariler.veri ?? []).filter(c => Object.entries(c.bakiye).some(([b, m]) => b !== 'TRY' && !D(m!).isZero())).length;
  const oncelik = ['kasa', 'cariler', 'fisler'];
  return <div className="muhasebe-sayfasi muhasebe-giris">
    <Baslik baslik="Muhasebe" sag={<span className="rozet notr">Bugün · {tarih}</span>} />
    {(cariler.hata || gun.hata) && (
      <Uyari eylem={<Dugme onClick={() => { cariler.yenile(); gun.yenile(); sonFisler.yenile(); }}>Özetleri tekrar yükle</Dugme>}>{cariler.hata || gun.hata}</Uyari>
    )}
    <div className="muhasebe-ozet-grid">
      <a href="#/cariler" className="muhasebe-ozet-karti"><RenkliSimge ad="cariler" ton="mavi" /><span>TL alacaklarımız</span><strong>{cariler.veri && !cariler.hata ? miktarYaz('TRY', alacak.toString()) : '—'}</strong><small>{digerBirimler ? `${digerBirimler} kişide ayrıca altın / döviz bakiyesi` : 'Kişiye göre tahsilat ve kalan borç'}</small></a>
      <a href="#/cariler" className="muhasebe-ozet-karti"><RenkliSimge ad="cariler" ton="mor" /><span>TL borcumuz / alınan avans</span><strong>{cariler.veri && !cariler.hata ? miktarYaz('TRY', borc.toString()) : '—'}</strong><small>TL dışındaki bakiyeler kendi biriminde izlenir</small></a>
      <a href="#/kasa" className="muhasebe-ozet-karti"><RenkliSimge ad="kasa" ton="yesil" /><span>Bugünün nakit bakiyesi</span><strong>{gunOzeti ? tlYaz(gunOzeti.tarihSonuKasa.TRY ?? '0') : '—'}</strong><small>Banka {gunOzeti ? tlYaz(gunOzeti.tarihSonuBanka.TRY ?? '0') : '—'}</small></a>
      <a href="#/fisler" className="muhasebe-ozet-karti altin"><RenkliSimge ad="fisler" ton="altin" /><span>Bugünün net satışı</span><strong>{gunOzeti ? tlYaz(gunOzeti.satisToplam) : '—'}</strong><small>{gunOzeti ? `${gunOzeti.fisAdedi} işlem fişi` : 'Özet yükleniyor…'}</small></a>
    </div>
    <div className="muhasebe-modul-grubu">
      <div className="muhasebe-hizli-islemler">{oncelik.map((id, i) => { const s = MUHASEBE_MENU.find(s => s.id === id)!; return <a key={s.id} href={`#/${s.id}`} className={i === 0 ? 'koyu-vurgu-kart' : undefined}><SayfaGorseli sayfa={s.id} className="muhasebe-bolum-gorseli" /><div><strong>{s.ad}</strong><p>{s.id === 'cariler' ? 'Kişiyi seçin, tahsilatı borcuna dağıtın ve kalanını görün.' : s.id === 'kasa' ? 'Hesap hareketlerini inceleyin, ana kasayı sayın.' : 'Kaydedilmiş satışları ve diğer işlemleri bulun.'}</p></div><Simge ad="ok" /></a>; })}</div>
      <div className="muhasebe-alt-izgara">
        <Yuzey className="muhasebe-moduller-paneli muhasebe-moduller-kutu" baslik={<span className="simgeli-baslik"><RenkliSimge ad="ayarlar" />Muhasebe seçenekleri</span>}>
          <div className="muhasebe-liste muhasebe-moduller">{MUHASEBE_MENU.filter(s => !oncelik.includes(s.id)).flatMap(s => {
            const oge = <a key={s.id} href={`#/${s.id}`}>
              <SayfaGorseli sayfa={s.id} className="muhasebe-bolum-gorseli" /><div><strong>{s.ad}</strong><p>{s.aciklama}</p></div><Simge ad="ok" />
            </a>;
            if (s.id === 'raporlar') {
              return [oge, <a key="sayim" href="#/sayim"><SayfaGorseli sayfa="sayim" className="muhasebe-bolum-gorseli" /><div><strong>Stok sayımı</strong><p>Fiziksel altın ve ürün sayımını stok defteriyle karşılaştırın.</p></div><Simge ad="ok" /></a>];
            }
            return [oge];
          })}
          </div>
        </Yuzey>
        <Yuzey className="muhasebe-son-hareketler" baslik={<span className="simgeli-baslik"><RenkliSimge ad="fisler" ton="mavi" />Son hareketler</span>} sag={<a className="muhasebe-kisa-yol" href="#/fisler">Tüm fişler →</a>}>
          {!sonKayitlar.length ? (
            <Bos>Henüz kaydedilmiş fiş hareketi yok.</Bos>
          ) : (
            <div className="muhasebe-hareket-listesi">
              {sonKayitlar.map(f => (
                <a key={f.id} href="#/fisler" className={`muhasebe-hareket-satiri${f.tersFisId ? ' soluk' : ''}`}>
                  <span className="muhasebe-hareket-no">#{f.no}</span>
                  <span className={`fis-tur fis-tur-${f.tur}`}>{FIS_TURLERI[f.tur as FisTur] ?? f.tur}</span>
                  <div className="muhasebe-hareket-bilgi">
                    <strong>{f.ozet?.musteri?.ad ?? f.cariAd ?? (f.tur === 'satis' ? 'Perakende satış' : f.aciklama || FIS_TURLERI[f.tur as FisTur])}</strong>
                    <small>{zamanYaz(f.zaman)}{f.aciklama && (f.ozet?.musteri?.ad || f.cariAd || f.tur === 'satis') ? ` · ${f.aciklama}` : ''}</small>
                  </div>
                  <strong className="tutar muhasebe-hareket-tutar">{fisTutari(f)}</strong>
                </a>
              ))}
            </div>
          )}
        </Yuzey>
      </div>
    </div>
  </div>;
}

function ParaBolumu({ bolum }: { bolum: 'gider' | 'pos' | 'hesaplar' | 'kapanis' }) {
  const [surum, setSurum] = useState(0);
  const [tarih, setTarih] = useState(() => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }));
  const degisti = () => setSurum(s => s + 1);
  const baslik = { gider: 'İşletme gelir / giderleri', pos: 'Kart tahsilatları (POS)', hesaplar: 'Kasa ve banka hesapları', kapanis: 'Dönem kapanışı' }[bolum];
  return <div className={`muhasebe-sayfasi muhasebe-bolum bolum-${bolum}`}>
    <Baslik
      baslik={baslik}
      sag={
        <div className="dugmeler">
          {bolum === 'kapanis' && <a className="muhasebe-kisa-yol" href="#/kasa">Kasa ve gün sonu</a>}
          <a className="muhasebe-kisa-yol" href="#/muhasebe">Muhasebe özeti</a>
        </div>
      }
    />
    {bolum === 'kapanis' && (
      <AracSeridi duz etiket="Kapanış araçları">
        <Alan etiket="Kapanış tarihi"><Girdi type="date" value={tarih} onChange={e => setTarih(e.target.value)} /></Alan>
      </AracSeridi>
    )}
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
