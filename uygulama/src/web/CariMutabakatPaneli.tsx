import { useState } from 'react';
import { D } from '../shared/sayi';
import type { CariMutabakat } from '../shared/cariMutabakat';
import { api } from './api';
import { Alan, miktarYaz, useBildirim, useVeri } from './ortak';

export function CariMutabakatPaneli({ id, surum, onDegisti }: { id: string; surum: number; onDegisti: () => void }) {
  const veri = useVeri(() => api<CariMutabakat>(`/cariler/${id}/mutabakat`), [id,surum]); const bildir = useBildirim();
  const [p,setP] = useState(''); const [n,setN] = useState(''); const [miktar,setMiktar] = useState('');
  const [aciklama,setAciklama] = useState(''); const [mesgul,setMesgul] = useState(false);
  const [v,setV] = useState(''); const [tarih,setTarih] = useState(''); const [vadeNot,setVadeNot] = useState('');
  const acik = (veri.veri?.kalemler ?? []).filter(a => !D(a.kalan).isZero());
  const pozitif = acik.filter(a => D(a.kalan).gt(0)); const secili = pozitif.find(a => a.fisId+':'+a.birim===p);
  async function yaz(yol: string, govde: unknown) {
    setMesgul(true); try { await api(yol,{govde}); veri.yenile(); onDegisti(); bildir('Cari mutabakatı güncellendi.'); return true; }
    catch(e) { bildir((e as Error).message,'hata'); return false; } finally { setMesgul(false); }
  }
  return <section className="panel"><h2>Açık kalemler ve vadeler</h2>
    <p className="aciklama">Alacak ve borç kalemlerini aynı birimde eşleştirin. Eşleşmemiş tahsilat veya ödeme avans olarak kalır. Mahsup kasa, stok ve toplam cari bakiyesini değiştirmez.</p>
    {veri.hata && <p className="kirmizi-yazi">{veri.hata}</p>}
    {acik.length ? <div className="tablo-kaydir"><table className="tablo"><thead><tr><th>Fiş / açıklama</th><th className="sag">Açık miktar</th><th>Vade</th></tr></thead><tbody>
      {acik.map(a => <tr key={a.fisId+a.birim}><td>#{a.no} · {a.aciklama}<small>{a.tarih}</small></td><td className="sag">{miktarYaz(a.birim,D(a.kalan).abs().toString())}<small>{D(a.kalan).gt(0) ? 'Alacak' : 'Borç / tahsilat avansı'}</small></td><td className={a.gecikmis ? 'kirmizi-yazi' : ''}>{a.vade ?? 'Belirlenmedi'}{a.gecikmis && <small>Vadesi geçti</small>}</td></tr>)}
    </tbody></table></div> : <p className="aciklama">Açık kalem yok.</p>}
    <details><summary>Ödeme / avans mahsuplaştır</summary><form onSubmit={async e => { e.preventDefault(); if (secili && await yaz('/fis/mahsup',{ pozitifFisId: secili.fisId, negatifFisId: n, birim: secili.birim, miktar, aciklama })) { setMiktar(''); setAciklama(''); setP(''); setN(''); } }}>
      <fieldset disabled={mesgul} style={{ border: 0, padding: 0 }}><div className="izgara">
        <Alan etiket="Alacak kalemi"><select required value={p} onChange={e => { setP(e.target.value); setN(''); }}><option value="">Seçin</option>{pozitif.map(a => <option key={a.fisId+a.birim} value={a.fisId+':'+a.birim}>#{a.no} · {miktarYaz(a.birim,a.kalan)} · {a.aciklama}</option>)}</select></Alan>
        <Alan etiket="Borç / tahsilat kalemi"><select required value={n} onChange={e => setN(e.target.value)}><option value="">Seçin</option>{acik.filter(a => a.birim===secili?.birim && D(a.kalan).lt(0)).map(a => <option key={a.fisId} value={a.fisId}>#{a.no} · {miktarYaz(a.birim,D(a.kalan).abs().toString())} · {a.aciklama}</option>)}</select></Alan>
        <Alan etiket="Eşleşen miktar"><input required inputMode="decimal" value={miktar} onChange={e => setMiktar(e.target.value)} /></Alan><Alan etiket="Açıklama"><input required maxLength={500} value={aciklama} onChange={e => setAciklama(e.target.value)} /></Alan>
      </div><button className="birincil">Mahsubu kaydet</button></fieldset></form></details>
    <details><summary>Vade belirle / değiştir</summary><form onSubmit={async e => { e.preventDefault(); const a=acik.find(a => a.fisId+':'+a.birim===v); if (a && await yaz('/fis/vade',{fisId:a.fisId,birim:a.birim,tarih,aciklama:vadeNot})) { setVadeNot(''); setV(''); } }}>
      <fieldset disabled={mesgul} style={{ border: 0, padding: 0 }}><div className="izgara"><Alan etiket="Açık kalem"><select required value={v} onChange={e => setV(e.target.value)}><option value="">Seçin</option>{acik.map(a => <option key={a.fisId+a.birim} value={a.fisId+':'+a.birim}>#{a.no} · {miktarYaz(a.birim,a.kalan)} · {a.aciklama}</option>)}</select></Alan><Alan etiket="Vade"><input required type="date" min={acik.find(a => a.fisId+':'+a.birim===v)?.tarih} value={tarih} onChange={e => setTarih(e.target.value)} /></Alan><Alan etiket="Değişiklik nedeni"><input required maxLength={500} value={vadeNot} onChange={e => setVadeNot(e.target.value)} /></Alan></div><button>Vadeyi kaydet</button></fieldset>
    </form></details>
    {!!veri.veri?.tahsisler.length && <details><summary>Mahsup geçmişi ({veri.veri.tahsisler.length})</summary>{[...veri.veri.tahsisler].reverse().map(t => <div className="liste-satir" key={t.id}><span>#{t.pozitifNo} ↔ #{t.negatifNo}<small>{t.aciklama} · {t.aktif ? 'Aktif' : t.iptalNedeni}</small></span><strong>{miktarYaz(t.birim,t.miktar)}</strong>{t.aktif && <button disabled={mesgul} onClick={() => { const neden=prompt('Mahsup iptal nedeni:'); if(neden!==null) void yaz(`/fis/mahsup/${t.id}/iptal`,{aciklama:neden}); }}>Eşleştirmeyi iptal et</button>}</div>)}</details>}
    {!!veri.veri?.vadeler.length && <details><summary>Vade geçmişi</summary>{[...veri.veri.vadeler].reverse().map((a,i) => <div className="liste-satir" key={i}><span>{veri.veri!.kalemler.find(k => k.fisId===a.fisId)?.no ? '#'+veri.veri!.kalemler.find(k => k.fisId===a.fisId)!.no : a.fisId} · {a.birim}<small>{a.aciklama} · {a.zaman}</small></span><strong>{a.tarih}</strong></div>)}</details>}
  </section>;
}
