import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BIRIMLER, type BirimKod, type Fis } from '../shared/tipler';
import { D } from '../shared/sayi';
import { miktarYaz, tlYaz, zamanYaz } from './ortak';
import { fisYazdir } from './fisYazdir';
import './fis.css';

type SatisSatiri = { ad: string; barkod: string; miktar: string; birimFiyat: string; tutar: string };
type Odeme = { yontem: 'nakit' | 'banka' | 'pos'; birim: BirimKod; miktar: string; tutar: string; hesapId?: string | null; taksit?: number };
type Hurda = { ayar: string; gram: string; milyem: string; tutar: string };
type Musteri = { ad: string; telefon?: string };

export function satisFisOdemeBilgisi(fis: Pick<Fis, 'ozet' | 'degisimId'>) {
  const iadeKarsiligi = D(String(fis.degisimId ? fis.ozet.degisimIadeKarsiligiTL ?? '0' : '0'));
  const odemeler = (fis.ozet.odemeler ?? []) as Odeme[];
  const son = odemeler.at(-1);
  const bagliIadeSatiri = iadeKarsiligi.gt(0) && son?.yontem === 'nakit' && son.birim === 'TRY'
    && D(son.miktar).eq(iadeKarsiligi) && D(son.tutar).eq(iadeKarsiligi);
  return {
    iadeKarsiligiTL: iadeKarsiligi.toFixed(2),
    yeniOdemeTL: D(String(fis.ozet.odenen)).minus(iadeKarsiligi).toFixed(2),
    odemeler: bagliIadeSatiri ? odemeler.slice(0, -1) : odemeler,
  };
}

function satisOzet(fis: Fis) {
  return {
    ...satisFisOdemeBilgisi(fis),
    satirlar: (fis.ozet.satirlar ?? []) as SatisSatiri[],
    hurdalar: (fis.ozet.hurdalar ?? []) as Hurda[],
    musteri: fis.ozet.musteri as Musteri | null | undefined,
    hesapAdlari: (fis.ozet.hesapAdlari ?? {}) as Record<string, string>,
    kalanYazilan: fis.ozet.kalanYazilan as { birim: BirimKod; miktar: string } | null,
  };
}

function kalanBilgisi(kalan: { birim: BirimKod; miktar: string } | null) {
  const alacak = !!kalan && D(kalan.miktar).lt(0);
  return {
    alacak,
    etiket: alacak ? 'Müşteri alacağı · satış anı' : 'Kalan borç · satış anı',
    tutar: kalan ? miktarYaz(kalan.birim, D(kalan.miktar).abs().toString()) : tlYaz('0'),
  };
}

function OdemeKalemleri({ fis }: { fis: Fis }) {
  const o = satisOzet(fis);
  return <>
    {o.odemeler.map((p, i) => <div className="fis-odeme-satiri" key={'odeme-' + i}>
      <span>{p.yontem === 'pos' ? 'Kredi kartı' : p.yontem === 'banka' ? 'Havale / EFT' : 'Nakit'}
        {p.yontem === 'pos' && (p.taksit ?? 1) > 1 ? ` · ${p.taksit} taksit` : ''}
        {p.hesapId && o.hesapAdlari[p.hesapId] ? ` · ${o.hesapAdlari[p.hesapId]}` : ''}
        {p.birim !== 'TRY' ? ` · ${miktarYaz(p.birim, p.miktar)}` : ''}</span>
      <strong>{tlYaz(p.tutar)}</strong>
    </div>)}
    {o.hurdalar.map((h, i) => <div className="fis-odeme-satiri" key={'hurda-' + i}>
      <span>Hurda · {h.ayar} ayar · {h.gram} g · {h.milyem} milyem</span><strong>{tlYaz(h.tutar)}</strong>
    </div>)}
    {D(o.iadeKarsiligiTL).gt(0) && <div className="fis-odeme-satiri"><span>Değişimde kullanılan iade karşılığı</span><strong>{tlYaz(o.iadeKarsiligiTL)}</strong></div>}
    {!o.odemeler.length && !o.hurdalar.length && <p className="fis-bilgi">Satış sırasında yeni ödeme alınmadı.</p>}
  </>;
}

/** Fiş geçmişinde, satışın özgün ödeme bilgileri; sonraki tahsilatları yeniden hesaplamaz. */
export function SatisFisDetayi({ fis }: { fis: Fis }) {
  if (fis.tur !== 'satis') return null;
  const o = satisOzet(fis);
  const kalan = kalanBilgisi(o.kalanYazilan);
  return <section className="fis-satis-detayi" aria-label="Satış ödeme özeti">
    <div className="fis-ozet-kartlari">
      <div><span>Satış toplamı</span><strong>{tlYaz(String(fis.ozet.toplam))}</strong></div>
      <div><span>Alınan ödeme</span><strong>{tlYaz(o.yeniOdemeTL)}</strong></div>
      <div><span>{kalan.etiket}</span><strong>{kalan.tutar}</strong></div>
    </div>
    <OdemeKalemleri fis={fis} />
    {D(String(fis.ozet.paraUstu ?? '0')).gt(0) && <p>Verilen para üstü: <strong>{tlYaz(String(fis.ozet.paraUstu))}</strong></p>}
    {o.kalanYazilan && <p className="fis-bilgi">Sonraki işlemler ve güncel bakiye, müşterinin cari hesabında izlenir.</p>}
  </section>;
}

export function FisCiktisi({ fis, onKapat }: { fis: Fis; onKapat: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), icerik = useRef<HTMLElement>(null);
  const [hata, setHata] = useState('');
  useEffect(() => {
    const p = dialog.current;
    if (!p) return;
    const oncekiOdak = document.activeElement as HTMLElement | null;
    const oncekiKaydirma = document.body.style.overflow;
    p.showModal();
    document.body.style.overflow = 'hidden';
    return () => { if (p.open) p.close(); document.body.style.overflow = oncekiKaydirma; oncekiOdak?.focus(); };
  }, []);
  if (fis.tur !== 'satis') return null;
  const o = satisOzet(fis);
  const kalan = kalanBilgisi(o.kalanYazilan);
  return createPortal(<dialog ref={dialog} className="fis-cikti-penceresi" aria-labelledby="fis-cikti-basligi" onCancel={e => { e.preventDefault(); onKapat(); }}>
    <header className="fis-cikti-baslik"><h2 id="fis-cikti-basligi">İşlem fişi #{fis.no}</h2><button onClick={onKapat} aria-label="Fiş önizlemesini kapat">Kapat</button></header>
    <div className="fis-cikti-govde">
      <article ref={icerik} className="fis-kagit">
        <header className="fis-kunye"><div><h2>{String(fis.ozet.dukkanAdi ?? 'Kuyumcu')}</h2><p>Mağaza işlem fişi</p></div><div className="fis-kunye-no"><strong>Fiş #{fis.no}</strong><span>{zamanYaz(fis.zaman)}</span></div></header>
        {fis.tersFisId && <p className="fis-iptal">İPTAL EDİLDİ</p>}
        <p><strong>Müşteri:</strong> {o.musteri?.ad ?? (fis.cariId ? `Cari ${fis.cariId}` : 'Perakende müşteri')}{o.musteri?.telefon ? ` · ${o.musteri.telefon}` : ''}</p>
        <table className="fis-kalemler"><thead><tr><th>Ürün</th><th className="sag">Adet</th><th className="sag">Birim fiyat</th><th className="sag">Tutar</th></tr></thead><tbody>{o.satirlar.map((s, i) => <tr key={i}><td>{s.ad}<small>{s.barkod}</small></td><td className="sag">{s.miktar}</td><td className="sag">{tlYaz(s.birimFiyat)}</td><td className="sag">{tlYaz(s.tutar)}</td></tr>)}</tbody></table>
        <h3>{D(o.iadeKarsiligiTL).gt(0) ? 'Ödeme / değişim karşılığı' : 'Alınan ödemeler'}</h3><OdemeKalemleri fis={fis} />
        <div className="fis-toplamlar">
          <div className="fis-toplam-satiri"><span>Satış toplamı</span><strong>{tlYaz(String(fis.ozet.toplam))}</strong></div>
          <div className="fis-toplam-satiri"><span>Alınan ödeme</span><strong>{tlYaz(o.yeniOdemeTL)}</strong></div>
          {D(String(fis.ozet.paraUstu ?? '0')).gt(0) && <div className="fis-toplam-satiri"><span>Verilen para üstü</span><strong>{tlYaz(String(fis.ozet.paraUstu))}</strong></div>}
          <div className="fis-toplam-satiri"><span>{kalan.etiket}</span><strong>{kalan.tutar}</strong></div>
        </div>
        {o.kalanYazilan && <p className="fis-bilgi">{BIRIMLER[o.kalanYazilan.birim].ad} {kalan.alacak ? 'müşteri alacağı' : 'borcu'} cari hesabına kaydedildi. Sonraki işlemler bu fişin satış anındaki tutarlarını değiştirmez.</p>}
        {!!fis.aciklama && <><h3>İşlem notu</h3><p className="fis-not">{fis.aciklama}</p></>}
        <p className="fis-belge-aciklamasi">Bu belge mağaza içi işlem kaydıdır; fatura veya mali yazar kasa fişi yerine geçmez.</p>
      </article>
    </div>
    <footer className="fis-cikti-alt">{hata && <p role="alert" className="uyari">{hata}</p>}<button className="birincil" onClick={() => { try { fisYazdir(icerik.current!, `İşlem fişi #${fis.no}`); setHata(''); } catch { setHata('Baskı penceresi açılamadı. Fiş kaydedildi; tekrar deneyebilirsiniz.'); } }}>Yazdır / PDF kaydet</button></footer>
  </dialog>, document.body);
}
