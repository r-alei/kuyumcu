import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import type { KaynakSatiri } from '../shared/kurCsv';
import { D } from '../shared/sayi';
import { KAPANIS_MAX_DAKIKA, elleKaynakMi, kapanisEtiketi } from '../shared/kur';
import type { KaynakDurumu } from './api';
import { useDurum } from './ortak';
import { Dugme, DugmeGrubu, TabloKabi, Uyari } from './kit';

export function piyasaFiyati(s: KaynakSatiri, yon: 'alis' | 'satis') {
  const v = s[yon];
  if (v === null) return '—';
  return Number(D(v).toFixed(s.hane ?? 2)).toLocaleString('tr-TR', { minimumFractionDigits: s.hane ?? 2, maximumFractionDigits: s.hane ?? 2 });
}
/** Piyasa kapalıyken 72 saate kadar olan fiyat "eski" değil kapanış fiyatıdır. */
function zamanDurumu(s: KaynakSatiri, simdi: string, max: number, piyasa?: KaynakDurumu['piyasa']) {
  const yas = (Date.parse(simdi) - Date.parse(s.zaman ?? '')) / 60_000;
  if (!Number.isFinite(yas)) return 'Fiyat zamanı yok';
  if (yas < -1) return 'Zaman hatası';
  if (yas <= max) return 'Güncel';
  return piyasa?.kapali && yas <= KAPANIS_MAX_DAKIKA ? 'Kapanış fiyatı' : 'Eski fiyat';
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
        const saglik = zamanDurumu(s, durum.sunucuZamani, sinir(s, durum.ayarlar.kurMaxDakika), durum.kaynak.piyasa);
        return <a className={`serit-kur ${saglik !== 'Güncel' ? 'eski' : ''}`} key={s.kod} href="#/kurlar" title={`${s.ad} · ${saglik}`}>
          <span className="kur-ad">{s.kod === 'GRAMALTIN' ? 'Gram Altın' : s.ad}</span>
          <span className="bingol-serit-cift"><span><small>Alış</small><CanliFiyat satir={s} yon="alis" para /></span><span><small>Satış</small><CanliFiyat satir={s} yon="satis" para /></span></span>
          {saglik !== 'Güncel' && <span className="kur-kaynak kur-eski">{saglik}</span>}
        </a>;
      })}
      {durum.kaynak.satirlar.filter(s => s.kod !== 'GRAMALTIN' && s.kod !== 'USD' && s.kod !== 'EUR').map(s => (
        <a className="serit-ek-kalem" key={s.id ?? s.ad} href="#/kurlar" title={s.ad}>
          <span className="serit-ek-ad">{s.ad}</span>
          <span className="serit-ek-fiyat">Alış {piyasaFiyati(s, 'alis')} · Satış <b>{piyasaFiyati(s, 'satis')}</b></span>
        </a>
      ))}
    </div>
  </div>;
}

export function BingolPiyasasi({ duzenle }: { duzenle?: () => void } = {}) {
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
    [...satirlar.filter(s => s.grup === 'Ürünler'), ...satirlar.filter(s => s.grup === 'Piyasa' || !s.grup)],
    satirlar.filter(s => s.grup === 'Sarrafiye' || s.grup === 'Reşat'),
    satirlar.filter(s => s.grup === 'Bilezik'),
  ] : Array.from({ length: sutun }, (_, i) => satirlar.slice(i * Math.ceil(satirlar.length / sutun), (i + 1) * Math.ceil(satirlar.length / sutun)));
  const adet = Math.max(0, ...bloklar.map(b => b.length));
  const grupAdlari = ['Altın ve piyasa', 'Sarrafiye ve Reşat', 'Bilezik'];
  // Aralıklar ayrı sütundur: üç bağımsız fiyat grubunu aynı yatay satıra karıştırma.
  const genislik = (oran: number) => `calc(${oran / sutun}% - ${24 * (sutun - 1) * oran / 100 / sutun}px)`;
  const kapali = durum.kaynak.piyasa?.kapali === true;
  // Tablo sitenin fiyatlarını gösterir; işlemde elle düzeltilmiş kur varsa bunu belirt.
  const elleDuzeltme = elleKaynakMi(durum.kurlar.HAS?.kaynak);
  return <div className="kurlar-sayfasi bingol-piyasasi" aria-label="Canlı kur listesi" ref={alan}>
    {(kapali || duzenle || elleDuzeltme) && <DugmeGrubu hiza="yay" className="bingol-araclar">
      <span className="bingol-durumlar">
        {kapali && <span className="kur-durum-etiketi" data-tur="kapanis" role="status">{kapanisEtiketi(durum.kaynak.piyasa?.kapanis)}</span>}
        {elleDuzeltme && <span className="kur-durum-etiketi" data-tur="elle">İşlemde elle düzeltilmiş kur geçerli</span>}
      </span>
      {duzenle && <Dugme className="kur-duzenle-gizli" onClick={duzenle}>Kurları düzenle</Dugme>}
    </DugmeGrubu>}
    {durum.kaynak.hata && <Uyari>{durum.kaynak.hata}</Uyari>}
    {!satirlar.length && <Uyari tur="bilgi">Canlı fiyatlar bekleniyor. Önceki kaynak fiyatları burada gösterilmez.</Uyari>}
    <TabloKabi className="bingol-tek-tablo"><table aria-label="Bingöl alış ve satış fiyatları" data-blok={sutun}>
      {bloklar.map((_, i) => <Fragment key={i}>{i > 0 && <colgroup><col style={{ width: '24px' }} /></colgroup>}<colgroup><col style={{ width: genislik(44) }} /><col style={{ width: genislik(28) }} /><col style={{ width: genislik(28) }} /></colgroup></Fragment>)}
      <thead>{sutun === 3 && <tr className="bingol-grup-basliklari">{bloklar.map((_, i) => <Fragment key={i}>{i > 0 && <th className="bingol-aralik" aria-hidden="true" />}<th colSpan={3} scope="colgroup">{grupAdlari[i]}</th></Fragment>)}</tr>}
        <tr className="bingol-sutun-basliklari">{bloklar.map((_, i) => <Fragment key={i}>{i > 0 && <th className="bingol-aralik" aria-hidden="true" />}<th scope="col" className="bingol-kalem">Kalem</th><th scope="col">Alış</th><th scope="col">Satış</th></Fragment>)}</tr></thead>
      <tbody>{Array.from({ length: adet }, (_, satir) => <tr key={satir}>{bloklar.map((blok, i) => {
        const s = blok[satir];
        if (!s) return <Fragment key={`bos-${i}`}>{i > 0 && <td className="bingol-aralik" aria-hidden="true" />}<td className="bingol-bos" /><td className="bingol-bos" /><td className="bingol-bos" /></Fragment>;
        const saglik = zamanDurumu(s, durum.sunucuZamani, sinir(s, durum.ayarlar.kurMaxDakika), durum.kaynak.piyasa);
        const kimlik = `piyasa-${s.id ?? s.ad}`;
        const grupBaslangici = satir > 0 && s.grup !== blok[satir - 1]?.grup ? ' bingol-yeni-grup' : '';
        return <Fragment key={s.id ?? s.ad}>{i > 0 && <td className="bingol-aralik" aria-hidden="true" />}<th id={kimlik} className={`bingol-kalem${grupBaslangici}`} data-kalem={s.id ?? s.ad}><span>{s.ad}</span>
          {(s.para === 'USD' || saglik !== 'Güncel') && <small>{s.para === 'USD' ? 'USD / ons' : ''}{saglik !== 'Güncel' ? ` ${saglik}` : ''}</small>}</th>
          <td headers={kimlik} className={grupBaslangici.trim() || undefined} title={s.zaman ? `Kaynak zamanı: ${s.zaman}` : 'Kaynak zamanı yok'}><CanliFiyat satir={s} yon="alis" /></td>
          <td headers={kimlik} className={`bingol-satis${grupBaslangici}`} title={s.zaman ? `Kaynak zamanı: ${s.zaman}` : 'Kaynak zamanı yok'}><CanliFiyat satir={s} yon="satis" /></td></Fragment>;
      })}</tr>)}</tbody>
    </table></TabloKabi>
    {durum.kaynak.duyuru && <details className="bingol-duyuru"><summary>Duyuru</summary><p>{durum.kaynak.duyuru}</p></details>}
  </div>;
}
