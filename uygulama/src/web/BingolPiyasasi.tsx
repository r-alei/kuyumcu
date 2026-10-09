import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import type { KaynakSatiri } from '../shared/kurCsv';
import { D } from '../shared/sayi';
import { useDurum } from './ortak';

export function piyasaFiyati(s: KaynakSatiri, yon: 'alis' | 'satis') {
  const v = s[yon];
  if (v === null) return '—';
  return Number(D(v).toFixed(s.hane ?? 2)).toLocaleString('tr-TR', { minimumFractionDigits: s.hane ?? 2, maximumFractionDigits: s.hane ?? 2 });
}
function zamanDurumu(s: KaynakSatiri, simdi: string, max: number) {
  const yas = (Date.parse(simdi) - Date.parse(s.zaman ?? '')) / 60_000;
  return !Number.isFinite(yas) ? 'Fiyat zamanı yok' : yas < -1 ? 'Zaman hatası' : yas > max ? 'Eski fiyat' : 'Güncel';
}
/** Aynı fiyatın yeniden okunması hareket değildir. Görünen hassasiyette karşılaştır. */
function CanliFiyat({ satir, yon, para = false }: { satir: KaynakSatiri; yon: 'alis' | 'satis'; para?: boolean }) {
  const deger = satir[yon] === null ? null : D(satir[yon]!).toFixed(satir.hane ?? 2);
  const [son, setSon] = useState({ deger, hareket: '', sira: 0 });
  if (deger !== son.deger) {
    const hareket = deger === null || son.deger === null ? '' : D(deger).gt(son.deger) ? 'artis' : 'azalis';
    // Koşullu render ayarı eski fiyatla bir kare çizilmesini önler; yalnız bu fiyatı etkiler.
    setSon({ deger, hareket, sira: son.sira + 1 });
  }
  return <strong key={son.sira} data-degisim={son.sira} className={`canli-fiyat${son.hareket ? ` fiyat-${son.hareket}` : ''}`}
    aria-label={`${satir.ad} ${yon === 'alis' ? 'alış' : 'satış'}${son.hareket === 'artis' ? ' yükseldi' : son.hareket === 'azalis' ? ' düştü' : ''}`}>
    {piyasaFiyati(satir, yon)}{para ? ' ₺' : ''}
  </strong>;
}

function sinir(s: KaynakSatiri, max: number) { return s.grup === 'Piyasa' && s.id !== 'taban' ? Math.min(10, max) : max; }

export function BingolSeridi({ baglanti }: { baglanti: boolean }) {
  const { durum } = useDurum();
  if (!durum) return null;
  const satirlar: KaynakSatiri[] = (['GRAMALTIN', 'USD', 'EUR'] as const).map(kod => durum.kaynak.satirlar.find(s => s.kod === kod) ?? {
    id: kod, ad: kod === 'GRAMALTIN' ? 'Gram Altın' : kod === 'USD' ? 'Dolar' : 'Euro', kod,
    alis: null, satis: null, zaman: null,
  });
  const saat = durum.kaynak.satirlar.map(s => s.zaman).filter((z): z is string => !!z && Number.isFinite(Date.parse(z))).sort().at(-1);
  const saglik = !baglanti ? 'Mağaza bağlantısı kesildi' : durum.kaynak.hata ?? (durum.kaynak.baglanti === 'bagli' ? 'Canlı yayın bağlı' : 'Canlı yayın bağlanıyor');
  return <div className="kur-seridi piyasa-seridi bingol-seridi" aria-label="Bingöl canlı fiyatları">
    <div className="piyasa-meta" aria-label={saglik} title={saglik}>
      <i className={`nokta ${baglanti && durum.kaynak.baglanti === 'bagli' && !durum.kaynak.hata ? 'yesil' : 'kirmizi'}`} />
      {saat && <time dateTime={saat} title="Son fiyatın kaynak saati · Türkiye">{new Date(saat).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>}
    </div>
    <div className="piyasa-fiyatlar">
      {durum.kaynak.satirlar.length === 0 && <span className="bingol-serit-bekliyor">Canlı fiyatlar bekleniyor…</span>}
      {satirlar.map(s => {
        const saglik = zamanDurumu(s, durum.sunucuZamani, sinir(s, durum.ayarlar.kurMaxDakika));
        return <a className={`serit-kur ${saglik !== 'Güncel' ? 'eski' : ''}`} key={s.kod} href="#/kurlar" title={`${s.ad} · ${saglik}`}>
          <span className="kur-ad">{s.kod === 'GRAMALTIN' ? 'Gram Altın' : s.ad}</span>
          <span className="bingol-serit-cift"><span><small>Alış</small><CanliFiyat satir={s} yon="alis" para /></span><span><small>Satış</small><CanliFiyat satir={s} yon="satis" para /></span></span>
          {saglik !== 'Güncel' && <span className="kur-kaynak kur-eski">{saglik}</span>}
        </a>;
      })}
    </div>
  </div>;
}

export function BingolPiyasasi() {
  const { durum } = useDurum();
  const alan = useRef<HTMLDivElement>(null);
  const [sutun, setSutun] = useState(3);
  useLayoutEffect(() => {
    const hedef = alan.current;
    if (!hedef) return;
    const olc = (genislik: number) => { if (genislik > 0) setSutun(genislik >= 930 ? 3 : genislik >= 620 ? 2 : 1); };
    olc(hedef.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') return;
    const gozlemci = new ResizeObserver(([entry]) => { if (entry) olc(entry.contentRect.width); });
    gozlemci.observe(hedef);
    return () => gozlemci.disconnect();
  }, [!!durum]);
  if (!durum) return null;
  const satirlar = durum.kaynak.satirlar;
  const bloklar = sutun === 3 ? [
    satirlar.filter(s => s.grup === 'Ürünler' || s.grup === 'Piyasa' || !s.grup),
    satirlar.filter(s => s.grup === 'Sarrafiye' || s.grup === 'Reşat'),
    satirlar.filter(s => s.grup === 'Bilezik'),
  ] : Array.from({ length: sutun }, (_, i) => satirlar.slice(i * Math.ceil(satirlar.length / sutun), (i + 1) * Math.ceil(satirlar.length / sutun)));
  const adet = Math.max(0, ...bloklar.map(b => b.length));
  return <div className="kurlar-sayfasi bingol-piyasasi" aria-label="Canlı kur listesi" ref={alan}>
    {durum.kaynak.hata && <p role="alert" className="kirmizi-yazi">{durum.kaynak.hata}</p>}
    {!satirlar.length && <p role="status">Canlı fiyatlar bekleniyor. Önceki kaynak fiyatları burada gösterilmez.</p>}
    <div className="bingol-tek-tablo"><table aria-label="Bingöl alış ve satış fiyatları" data-blok={sutun}>
      <colgroup>{bloklar.map((_, i) => <Fragment key={i}><col style={{ width: `${46 / sutun}%` }} /><col style={{ width: `${27 / sutun}%` }} /><col style={{ width: `${27 / sutun}%` }} /></Fragment>)}</colgroup>
      <thead><tr>{bloklar.map((_, i) => <Fragment key={i}><th scope="col" className="bingol-kalem">Kalem</th><th scope="col">Alış</th><th scope="col">Satış</th></Fragment>)}</tr></thead>
      <tbody>{Array.from({ length: adet }, (_, satir) => <tr key={satir}>{bloklar.map((blok, i) => {
        const s = blok[satir];
        if (!s) return <Fragment key={`bos-${i}`}><td className="bingol-bos" /><td className="bingol-bos" /><td className="bingol-bos" /></Fragment>;
        const saglik = zamanDurumu(s, durum.sunucuZamani, sinir(s, durum.ayarlar.kurMaxDakika));
        const kimlik = `piyasa-${s.id ?? s.ad}`;
        return <Fragment key={s.id ?? s.ad}><th id={kimlik} className="bingol-kalem" data-kalem={s.id ?? s.ad}><span>{s.ad}</span>
          {(s.para === 'USD' || saglik !== 'Güncel') && <small>{s.para === 'USD' ? 'USD / ons' : ''}{saglik !== 'Güncel' ? ` ${saglik}` : ''}</small>}</th>
          <td headers={kimlik} title={s.zaman ? `Kaynak zamanı: ${s.zaman}` : 'Kaynak zamanı yok'}><CanliFiyat satir={s} yon="alis" /></td>
          <td headers={kimlik} className="bingol-satis" title={s.zaman ? `Kaynak zamanı: ${s.zaman}` : 'Kaynak zamanı yok'}><CanliFiyat satir={s} yon="satis" /></td></Fragment>;
      })}</tr>)}</tbody>
    </table></div>
    {durum.kaynak.duyuru && <details className="bingol-duyuru"><summary>Duyuru</summary><p>{durum.kaynak.duyuru}</p></details>}
  </div>;
}
