import { useState } from 'react';
import type { CariEkstre } from '../shared/cariEkstre';
import { BIRIM_KODLARI, FIS_TURLERI } from '../shared/tipler';
import { api } from './api';
import { useKimlik } from './KimlikKapisi';
import { Alan, Bos, miktarYaz, useBildirim, useVeri, zamanYaz } from './ortak';

export function CariEkstrePaneli({ id, surum }: { id: string; surum: string }) {
  const [baslangic, setBaslangic] = useState(''), [bitis, setBitis] = useState('');
  const q = new URLSearchParams();
  if (baslangic) q.set('baslangic', baslangic);
  if (bitis) q.set('bitis', bitis);
  return <section className="panel"><h2>Ekstre</h2><div className="izgara">
    <Alan etiket="Ekstre başlangıcı"><input type="date" value={baslangic} onChange={e => setBaslangic(e.target.value)} /></Alan>
    <Alan etiket="Ekstre bitişi"><input type="date" value={bitis} onChange={e => setBitis(e.target.value)} /></Alan>
    <button onClick={() => { setBaslangic(''); setBitis(''); }}>Tüm tarihler</button>
  </div><EkstreSonucu key={id + ':' + q.toString() + ':' + surum} id={id} sorgu={q.toString()} /></section>;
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
  if (veri.hata) return <div className="uyari" role="alert">{veri.hata}<button onClick={veri.yenile}>Yenile</button></div>;
  if (!veri.veri) return <p>Ekstre yükleniyor…</p>;
  const e = veri.veri;
  const birimler = BIRIM_KODLARI.filter(b => e.acilis[b] || e.donemHareketi[b] || e.kapanis[b] || e.hareketler.some(h => h.birim === b));
  return <>
    <div className="dugmeler"><button onClick={veri.yenile}>Yenile</button>{k?.rol !== 'kasiyer' && <><button disabled={indiriliyor} onClick={() => void indir('xlsx')}>Excel indir</button><button disabled={indiriliyor} onClick={() => void indir('csv')}>CSV indir</button></>}</div>
    <p className="aciklama">Pozitif: bize borçlu · Negatif: biz borçluyuz. Üst kart güncel bakiyeyi gösterir.</p>
    {!!birimler.length && <table className="tablo"><thead><tr><th>Birim</th><th>Devir</th><th>Dönem net hareketi</th><th>Dönem sonu</th></tr></thead><tbody>{birimler.map(b => <tr key={b}><td>{b}</td><td>{miktarYaz(b,e.acilis[b] ?? '0')}</td><td>{miktarYaz(b,e.donemHareketi[b] ?? '0')}</td><td>{miktarYaz(b,e.kapanis[b] ?? '0')}</td></tr>)}</tbody></table>}
    {!e.hareketler.length ? <Bos>Bu dönemde hareket yok.</Bos> : <table className="tablo"><thead><tr><th>Fiş</th><th>Açıklama</th><th>Hareket</th><th>Bakiye</th></tr></thead><tbody>{[...e.hareketler].reverse().map((h,i) => <tr key={i} className={h.iptal ? 'soluk' : ''}><td>#{h.fisNo}<small>{zamanYaz(h.zaman)}</small></td><td>{h.aciklama}<small>{FIS_TURLERI[h.fisTur]}{h.iptal ? ' · iptal / ters fiş' : ''}</small></td><td>{miktarYaz(h.birim,h.miktar)}</td><td>{miktarYaz(h.birim,h.bakiye)}</td></tr>)}</tbody></table>}
  </>;
}
