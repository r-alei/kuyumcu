import { useState } from 'react';
import type { CariEkstre } from '../shared/cariEkstre';
import { BIRIM_KODLARI, FIS_TURLERI } from '../shared/tipler';
import { api } from './api';
import { useKimlik } from './KimlikKapisi';
import { Bos, miktarYaz, useBildirim, useVeri, zamanYaz } from './ortak';
import { Alan, Dugme, DugmeGrubu, Girdi, TabloKabi, Uyari, Yuzey } from './kit';

export function CariEkstrePaneli({ id, surum }: { id: string; surum: string }) {
  const [baslangic, setBaslangic] = useState(''), [bitis, setBitis] = useState('');
  const q = new URLSearchParams();
  if (baslangic) q.set('baslangic', baslangic);
  if (bitis) q.set('bitis', bitis);
  return <Yuzey baslik="Ekstre" etiket="Hesap ekstresi" className="cari-ekstre">
    <div className="cari-ekstre-araclari" role="group" aria-label="Ekstre tarih aralığı">
      <Alan etiket="Ekstre başlangıcı"><Girdi type="date" value={baslangic} onChange={e => setBaslangic(e.target.value)} /></Alan>
      <Alan etiket="Ekstre bitişi"><Girdi type="date" value={bitis} onChange={e => setBitis(e.target.value)} /></Alan>
      <Dugme onClick={() => { setBaslangic(''); setBitis(''); }}>Tüm tarihler</Dugme>
    </div>
    <EkstreSonucu key={id + ':' + q.toString() + ':' + surum} id={id} sorgu={q.toString()} />
  </Yuzey>;
}

function EkstreSonucu({ id, sorgu }: { id: string; sorgu: string }) {
  const veri = useVeri(() => api<CariEkstre>(`/cariler/${id}?${sorgu}`), []);
  const k = useKimlik(), bildir = useBildirim(), [indiriliyor, setIndiriliyor] = useState(false);
  async function indir(bicim: 'csv' | 'xlsx') {
    if (!veri.veri) return;
    setIndiriliyor(true);
    try {
      const q = new URLSearchParams(sorgu); q.set('bicim', bicim); q.set('beklenenOzet', veri.veri.ozetKimligi);
      const r = await fetch(`/api/cariler/${id}/ekstre/indir?${q}`);
      if (!r.ok) {
        if (r.status === 401) window.dispatchEvent(new Event('kuyumcu-oturum-bitti'));
        throw new Error((await r.json()).hata ?? 'Ekstre indirilemedi.');
      }
      const url = URL.createObjectURL(await r.blob()), a = document.createElement('a');
      try { a.href = url; a.download = `cari-ekstre.${bicim}`; a.click(); }
      finally { URL.revokeObjectURL(url); }
    } catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setIndiriliyor(false); }
  }
  if (veri.hata) return <Uyari eylem={<Dugme onClick={veri.yenile}>Yenile</Dugme>}>{veri.hata}</Uyari>;
  if (!veri.veri) return <p className="aciklama">Ekstre yükleniyor…</p>;
  const e = veri.veri;
  const birimler = BIRIM_KODLARI.filter(b => e.acilis[b] || e.donemHareketi[b] || e.kapanis[b] || e.hareketler.some(h => h.birim === b));
  return <>
    <DugmeGrubu className="cari-ekstre-ciktisi">
      <Dugme onClick={veri.yenile}>Yenile</Dugme>
      {k?.rol !== 'kasiyer' && <><Dugme disabled={indiriliyor} onClick={() => void indir('xlsx')}>Excel indir</Dugme><Dugme disabled={indiriliyor} onClick={() => void indir('csv')}>CSV indir</Dugme></>}
    </DugmeGrubu>
    <p className="aciklama">Pozitif: bize borçlu · Negatif: biz borçluyuz. Üst kart güncel bakiyeyi gösterir.</p>
    {!!birimler.length && <TabloKabi kartli><table className="tablo cari-kart-tablo cari-ekstre-ozeti"><thead><tr><th>Birim</th><th className="sag">Devir</th><th className="sag">Dönem net hareketi</th><th className="sag">Dönem sonu</th></tr></thead><tbody>{birimler.map(b => <tr key={b}><td>{b}</td><td className="sag" data-etiket="Devir">{miktarYaz(b, e.acilis[b] ?? '0')}</td><td className="sag" data-etiket="Dönem net hareketi">{miktarYaz(b, e.donemHareketi[b] ?? '0')}</td><td className="sag tutar" data-etiket="Dönem sonu">{miktarYaz(b, e.kapanis[b] ?? '0')}</td></tr>)}</tbody></table></TabloKabi>}
    {!e.hareketler.length ? <Bos>Bu dönemde hareket yok.</Bos> : <TabloKabi kartli><table className="tablo cari-kart-tablo cari-ekstre-hareketleri"><thead><tr><th>Fiş</th><th>Açıklama</th><th className="sag">Hareket</th><th className="sag">Bakiye</th></tr></thead><tbody>{[...e.hareketler].reverse().map((h, i) => <tr key={i} className={h.iptal ? 'soluk' : ''}><td>#{h.fisNo}<small>{zamanYaz(h.zaman)}</small></td><td className="cari-kart-genis">{h.aciklama}<small>{FIS_TURLERI[h.fisTur]}{h.iptal ? ' · iptal / ters fiş' : ''}</small></td><td className="sag" data-etiket="Hareket">{miktarYaz(h.birim, h.miktar)}</td><td className="sag tutar" data-etiket="Bakiye">{miktarYaz(h.birim, h.bakiye)}</td></tr>)}</tbody></table></TabloKabi>}
  </>;
}
