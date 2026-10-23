import { useState } from 'react';
import { Baslik, hasYaz, miktarYaz, tlYaz, useVeri, zamanYaz } from '../ortak';
import { api } from '../api';
import { D } from '../../shared/sayi';
import { FIS_TURLERI, type BirimKod, type Cari, type FisTur } from '../../shared/tipler';
import type { KarRaporu } from '../../shared/gider';
import type { OlcuDuzeltmesi } from '../../shared/urunOlcu';
import { Simge } from '../Simge';
import { GiderPaneli } from '../GiderPaneli';
import { PosPaneli } from '../PosPaneli';
import { ParaHesapPaneli } from '../ParaHesapPaneli';
import { KapanisPaneli } from '../KapanisPaneli';
import { BosDurum, Dugme, Olcu, OlcuSeridi, Sayfa, TabloKabi, Uyari, Yuzey } from '../kit';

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
  const sonFisler = useVeri(() => api<{ kayitlar: SonFisOzeti[]; toplam: number }>('/fisler?limit=5&sayfa=1'), []);
  // Bekleyen işler: Raporlar'daki kâr raporuyla aynı kapsam (tarih verilmez) ve POS sayfasının bekleyen brütü.
  const kar = useVeri(() => api<Pick<KarRaporu, 'eksikMaliyetSatir' | 'siniflanmamisFis'>>('/kar-raporu'), []);
  const pos = useVeri(() => api<{ bekleyenBrutTL: string }>('/pos/rapor'), []);
  const gunOzeti = gun.veri?.tarih === tarih && gun.veri.tarihSonuKasa && gun.veri.tarihSonuBanka && !gun.hata ? gun.veri : null;
  const sonKayitlar = Array.isArray(sonFisler.veri?.kayitlar) ? sonFisler.veri.kayitlar : [];
  const cariListesi = cariler.veri && !cariler.hata ? cariler.veri : null;
  const alacak = (cariListesi ?? []).reduce((t, c) => { const m = D(c.bakiye.TRY ?? '0'); return m.gt(0) ? t.plus(m) : t; }, D(0));
  const borc = (cariListesi ?? []).reduce((t, c) => { const m = D(c.bakiye.TRY ?? '0'); return m.lt(0) ? t.plus(m.abs()) : t; }, D(0));
  const digerBirimler = (cariListesi ?? []).filter(c => Object.entries(c.bakiye).some(([b, m]) => b !== 'TRY' && !D(m!).isZero())).length;
  const alacakliCari = (cariListesi ?? []).filter(c => D(c.bakiye.TRY ?? '0').gt(0)).length;
  const posBekleyen = pos.veri?.bekleyenBrutTL && !pos.hata ? D(pos.veri.bekleyenBrutTL) : null;
  const karVerisi = kar.veri && !kar.hata ? kar.veri : null;
  const bekleyenler = [
    karVerisi && karVerisi.siniflanmamisFis > 0 && { id: 'sinif', href: '#/raporlar', ad: 'Sınıflandırılmamış gelir/gider fişi', deger: `${karVerisi.siniflanmamisFis} fiş` },
    karVerisi && karVerisi.eksikMaliyetSatir > 0 && { id: 'maliyet', href: '#/raporlar', ad: 'Maliyeti bilinmeyen satış satırı', deger: `${karVerisi.eksikMaliyetSatir} satır` },
    posBekleyen?.gt(0) && { id: 'pos', href: '#/pos', ad: 'Bankaya geçmemiş kart tahsilatı', deger: tlYaz(posBekleyen.toFixed(2)) },
    alacakliCari > 0 && { id: 'cari', href: '#/cariler', ad: 'TL alacağı açık cari', deger: `${alacakliCari} kişi` },
  ].filter((b): b is { id: string; href: string; ad: string; deger: string } => !!b);
  // Cari hatası sayfanın üstünde zaten gösterilir; burada yalnız bu panele özgü uçların hatası çıkar.
  const bekleyenHatasi = kar.hata || pos.hata;
  const bekleyenYukleniyor = !bekleyenHatasi && !cariler.hata && (!kar.veri || !pos.veri || !cariler.veri);
  return <Sayfa className="muhasebe-sayfasi">
    <Baslik baslik="Muhasebe" />
    {(cariler.hata || gun.hata) && (
      <Uyari eylem={<Dugme onClick={() => { cariler.yenile(); gun.yenile(); sonFisler.yenile(); }}>Özetleri tekrar yükle</Dugme>}>{cariler.hata || gun.hata}</Uyari>
    )}
    <OlcuSeridi etiket="Muhasebe özeti">
      <Olcu href="#/cariler" gorsel="ozet-alacak" ton="mavi" etiket="Alacaklarımız (TL)" deger={cariListesi ? miktarYaz('TRY', alacak.toString()) : '—'} alt={digerBirimler ? `${digerBirimler} kişide altın / döviz bakiyesi de var` : undefined} />
      <Olcu href="#/cariler" gorsel="ozet-borc" ton="mor" etiket="Borcumuz / avans (TL)" deger={cariListesi ? miktarYaz('TRY', borc.toString()) : '—'} />
      <Olcu href="#/kasa" gorsel="ozet-nakit" ton="yesil" etiket="Kasa (nakit)" deger={gunOzeti ? tlYaz(gunOzeti.tarihSonuKasa.TRY ?? '0') : '—'} alt={gunOzeti ? `Banka ${tlYaz(gunOzeti.tarihSonuBanka.TRY ?? '0')}` : undefined} />
      <Olcu href="#/fisler" gorsel="ozet-satis" ton="altin" etiket="Bugünkü satış" deger={gunOzeti ? tlYaz(gunOzeti.satisToplam) : '—'} alt={gunOzeti ? `${gunOzeti.fisAdedi} işlem fişi` : undefined} />
    </OlcuSeridi>
    <div className="muhasebe-genel-izgara">
      <Yuzey baslik="Son hareketler" sag={<a className="muhasebe-kisa-yol" href="#/fisler">Tüm fişler →</a>}>
        {sonFisler.hata ? (
          <Uyari eylem={<Dugme onClick={sonFisler.yenile}>Tekrar dene</Dugme>}>{sonFisler.hata}</Uyari>
        ) : !sonFisler.veri ? (
          <p className="aciklama" role="status">Hareketler yükleniyor…</p>
        ) : !sonKayitlar.length ? (
          <BosDurum gorsel="durum-fis" baslik="Henüz fiş hareketi yok" />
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
      <Yuzey baslik="Günlük özet ve bekleyen işler">
        {bekleyenHatasi && (
          <Uyari eylem={<Dugme onClick={() => { kar.yenile(); pos.yenile(); }}>Tekrar dene</Dugme>}>{bekleyenHatasi}</Uyari>
        )}
        {bekleyenler.length ? (
          <div className="muhasebe-bekleyen-listesi">
            {bekleyenler.map(b => (
              <a key={b.id} href={b.href} className="muhasebe-bekleyen-satiri">
                <span>{b.ad}</span>
                <strong>{b.deger}</strong>
                <Simge ad="ok" />
              </a>
            ))}
          </div>
        ) : bekleyenYukleniyor ? (
          <p className="aciklama" role="status">Bekleyen işler yükleniyor…</p>
        ) : !bekleyenHatasi && !cariler.hata ? (
          <BosDurum gorsel="durum-tamam" baslik="Bekleyen iş yok" />
        ) : null}
        <TabloKabi etiket="Günlük bakiye özeti">
          <table className="tablo">
            <thead><tr><th>Kalem</th><th className="sag">Tutar / durum</th></tr></thead>
            <tbody>
              <tr><td>Ana kasa (TL)</td><td className="sag tutar">{gunOzeti ? tlYaz(gunOzeti.tarihSonuKasa.TRY ?? '0') : '—'}</td></tr>
              <tr><td>Banka hesapları (TL)</td><td className="sag tutar">{gunOzeti ? tlYaz(gunOzeti.tarihSonuBanka.TRY ?? '0') : '—'}</td></tr>
              <tr><td>Bugünkü net satış</td><td className="sag tutar">{gunOzeti ? `${tlYaz(gunOzeti.satisToplam)} (${gunOzeti.fisAdedi} fiş)` : '—'}</td></tr>
              <tr><td>Açık cari alacak / borç (TL)</td><td className="sag tutar">{cariListesi ? `${tlYaz(alacak.toFixed(2))} / ${tlYaz(borc.toFixed(2))}` : '—'}</td></tr>
            </tbody>
          </table>
        </TabloKabi>
      </Yuzey>
    </div>
  </Sayfa>;
}

/** Para bölümleri ortak sürüm sayacını paylaşır; her panel kendi <Baslik>'ını ve birincil işlemini çizer. */
function ParaBolumu({ bolum }: { bolum: 'gider' | 'pos' | 'hesaplar' | 'kapanis' }) {
  const [surum, setSurum] = useState(0);
  const degisti = () => setSurum(s => s + 1);
  return <Sayfa className={`muhasebe-sayfasi muhasebe-bolum bolum-${bolum}`}>
    {bolum === 'gider' && <GiderPaneli surum={surum} onDegisti={degisti} />}
    {bolum === 'pos' && <PosPaneli surum={surum} onDegisti={degisti} />}
    {bolum === 'hesaplar' && <ParaHesapPaneli surum={surum} onDegisti={degisti} />}
    {bolum === 'kapanis' && <KapanisPaneli surum={surum} onDegisti={degisti} />}
  </Sayfa>;
}

export const Giderler = () => <ParaBolumu bolum="gider" />;
export const PosIslemleri = () => <ParaBolumu bolum="pos" />;
export const ParaHesaplari = () => <ParaBolumu bolum="hesaplar" />;
export const DonemKapanisi = () => <ParaBolumu bolum="kapanis" />;
