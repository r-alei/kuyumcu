import { useState } from 'react';
import { D } from '../shared/sayi';
import type { CariMutabakat } from '../shared/cariMutabakat';
import { api } from './api';
import { miktarYaz, useBildirim, useVeri } from './ortak';
import { Alan, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, Secim, TabloKabi, Uyari, Yuzey } from './kit';

export function CariMutabakatPaneli({ id, surum, onDegisti }: { id: string; surum: number; onDegisti: () => void }) {
  const veri = useVeri(() => api<CariMutabakat>(`/cariler/${id}/mutabakat`), [id, surum]); const bildir = useBildirim();
  const [p, setP] = useState(''); const [n, setN] = useState(''); const [miktar, setMiktar] = useState('');
  const [aciklama, setAciklama] = useState(''); const [mesgul, setMesgul] = useState(false);
  const [v, setV] = useState(''); const [tarih, setTarih] = useState(''); const [vadeNot, setVadeNot] = useState('');
  const acik = (veri.veri?.kalemler ?? []).filter(a => !D(a.kalan).isZero());
  const pozitif = acik.filter(a => D(a.kalan).gt(0)); const secili = pozitif.find(a => a.fisId + ':' + a.birim === p);
  async function yaz(yol: string, govde: unknown) {
    setMesgul(true); try { await api(yol, { govde }); veri.yenile(); onDegisti(); bildir('Cari mutabakatı güncellendi.'); return true; }
    catch (e) { bildir((e as Error).message, 'hata'); return false; } finally { setMesgul(false); }
  }
  const kalemAdi = (a: CariMutabakat['kalemler'][number], tutar: string) => `#${a.no} · ${miktarYaz(a.birim, tutar)} · ${a.aciklama}`;
  return <Yuzey baslik="Açık kalemler ve vadeler" etiket="Açık kalemler ve vadeler" className="cari-mutabakat">
    <p className="aciklama">Alacak ve borç kalemlerini aynı birimde eşleştirin. Eşleşmemiş tahsilat veya ödeme avans olarak kalır. Mahsup kasa, stok ve toplam cari bakiyesini değiştirmez.</p>
    {veri.hata && <Uyari eylem={<Dugme onClick={veri.yenile}>Tekrar yükle</Dugme>}>{veri.hata}</Uyari>}
    {acik.length ? <TabloKabi kartli><table className="tablo cari-kart-tablo"><thead><tr><th>Fiş / açıklama</th><th className="sag">Açık miktar</th><th>Vade</th></tr></thead><tbody>
      {acik.map(a => <tr key={a.fisId + a.birim}><td>#{a.no} · {a.aciklama}<small>{a.tarih}</small></td><td className="sag" data-etiket="Açık miktar">{miktarYaz(a.birim, D(a.kalan).abs().toString())}<small>{D(a.kalan).gt(0) ? 'Alacak' : 'Borç / tahsilat avansı'}</small></td><td className={a.gecikmis ? 'kirmizi-yazi' : ''} data-etiket="Vade">{a.vade ?? 'Belirlenmedi'}{a.gecikmis && <small>Vadesi geçti</small>}</td></tr>)}
    </tbody></table></TabloKabi> : <p className="aciklama">Açık kalem yok.</p>}
    <details><summary>Ödeme / avans mahsuplaştır</summary><form onSubmit={async e => { e.preventDefault(); if (secili && await yaz('/fis/mahsup', { pozitifFisId: secili.fisId, negatifFisId: n, birim: secili.birim, miktar, aciklama })) { setMiktar(''); setAciklama(''); setP(''); setN(''); } }}>
      <Kume pasif={mesgul}>
        <FormIzgarasi sutun={2}>
          <Alan etiket="Alacak kalemi"><Secim required bos="Seçin" value={p} onChange={e => { setP(e.target.value); setN(''); }} secenekler={pozitif.map(a => ({ deger: a.fisId + ':' + a.birim, ad: kalemAdi(a, a.kalan) }))} /></Alan>
          <Alan etiket="Borç / tahsilat kalemi"><Secim required bos="Seçin" value={n} onChange={e => setN(e.target.value)} secenekler={acik.filter(a => a.birim === secili?.birim && D(a.kalan).lt(0)).map(a => ({ deger: a.fisId, ad: kalemAdi(a, D(a.kalan).abs().toString()) }))} /></Alan>
          <Alan etiket="Eşleşen miktar"><Girdi sayisal="ondalik" required value={miktar} onChange={e => setMiktar(e.target.value)} /></Alan>
          <Alan etiket="Açıklama"><Girdi required maxLength={500} value={aciklama} onChange={e => setAciklama(e.target.value)} /></Alan>
        </FormIzgarasi>
        <DugmeGrubu hiza="son"><Dugme tur="birincil" type="submit" yukleniyor={mesgul}>Mahsubu kaydet</Dugme></DugmeGrubu>
      </Kume>
    </form></details>
    <details><summary>Vade belirle / değiştir</summary><form onSubmit={async e => { e.preventDefault(); const a = acik.find(a => a.fisId + ':' + a.birim === v); if (a && await yaz('/fis/vade', { fisId: a.fisId, birim: a.birim, tarih, aciklama: vadeNot })) { setVadeNot(''); setV(''); } }}>
      <Kume pasif={mesgul}>
        <FormIzgarasi sutun={3}>
          <Alan etiket="Açık kalem"><Secim required bos="Seçin" value={v} onChange={e => setV(e.target.value)} secenekler={acik.map(a => ({ deger: a.fisId + ':' + a.birim, ad: kalemAdi(a, a.kalan) }))} /></Alan>
          <Alan etiket="Vade"><Girdi required type="date" min={acik.find(a => a.fisId + ':' + a.birim === v)?.tarih} value={tarih} onChange={e => setTarih(e.target.value)} /></Alan>
          <Alan etiket="Değişiklik nedeni"><Girdi required maxLength={500} value={vadeNot} onChange={e => setVadeNot(e.target.value)} /></Alan>
        </FormIzgarasi>
        <DugmeGrubu hiza="son"><Dugme type="submit" yukleniyor={mesgul}>Vadeyi kaydet</Dugme></DugmeGrubu>
      </Kume>
    </form></details>
    {!!veri.veri?.tahsisler.length && <details><summary>Mahsup geçmişi ({veri.veri.tahsisler.length})</summary>{[...veri.veri.tahsisler].reverse().map(t => <div className="liste-satir cari-gecmis-satiri" key={t.id}><span>#{t.pozitifNo} ↔ #{t.negatifNo}<small>{t.aciklama} · {t.aktif ? 'Aktif' : t.iptalNedeni}</small></span><strong>{miktarYaz(t.birim, t.miktar)}</strong>{t.aktif && <Dugme tur="tehlike" disabled={mesgul} onClick={() => { const neden = prompt('Mahsup iptal nedeni:'); if (neden !== null) void yaz(`/fis/mahsup/${t.id}/iptal`, { aciklama: neden }); }}>Eşleştirmeyi iptal et</Dugme>}</div>)}</details>}
    {!!veri.veri?.vadeler.length && <details><summary>Vade geçmişi</summary>{[...veri.veri.vadeler].reverse().map((a, i) => <div className="liste-satir cari-gecmis-satiri" key={i}><span>{veri.veri!.kalemler.find(k => k.fisId === a.fisId)?.no ? '#' + veri.veri!.kalemler.find(k => k.fisId === a.fisId)!.no : a.fisId} · {a.birim}<small>{a.aciklama} · {a.zaman}</small></span><strong>{a.tarih}</strong></div>)}</details>}
  </Yuzey>;
}
