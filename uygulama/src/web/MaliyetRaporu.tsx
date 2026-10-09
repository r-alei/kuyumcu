import { RenkliSimge } from './Simge';
import { useState } from 'react';
import { api } from './api';
import { Alan, tlYaz, useVeri } from './ortak';

interface Rapor {
  bilinenGelirTL: string; bilinenMaliyetTL: string; bilinenBrutFarkTL: string; eksikGelirTL: string; eksikSatir: number; tamBrutFarkTL: string | null;
  satirlar: { fisId: string; fisNo: number; tarih: string; iptal: boolean; ad: string; gelirTL: string; maliyetTL: string | null; brutFarkTL: string | null }[];
}
export function MaliyetRaporu() {
  const [baslangic, setBaslangic] = useState(''); const [bitis, setBitis] = useState('');
  const veri = useVeri(() => api<Rapor>(`/maliyet-raporu?${new URLSearchParams({ ...(baslangic ? { baslangic } : {}), ...(bitis ? { bitis } : {}) })}`), [baslangic, bitis]);
  const r = veri.veri;
  return <section className="panel">
    <div className="bolum-baslik"><div><h2 className="simgeli-baslik"><RenkliSimge ad="raporlar" ton="mavi" />Satış ve alış maliyeti</h2><p className="aciklama">Satış anında saklanan alış maliyetiyle brüt fark. Alış masrafı maliyete dahildir; genel gider, POS komisyonu ve sonraki kur farkları düşülmediği için net kâr değildir.</p></div><button onClick={veri.yenile}>Yenile</button></div>
    <div className="izgara"><Alan etiket="Başlangıç"><input type="date" value={baslangic} onChange={e => setBaslangic(e.target.value)} /></Alan><Alan etiket="Bitiş"><input type="date" value={bitis} onChange={e => setBitis(e.target.value)} /></Alan></div>
    {veri.hata && <p className="kirmizi-yazi">{veri.hata}</p>}
    {r && <>
      <div className="liste-satir"><span>Maliyeti bilinen satışların net tutarı</span><strong>{tlYaz(r.bilinenGelirTL)}</strong></div>
      <div className="liste-satir"><span>Bu satışların alış maliyeti</span><strong>{tlYaz(r.bilinenMaliyetTL)}</strong></div>
      <div className="liste-satir"><span>Bilinen maliyetlerden brüt fark</span><strong>{tlYaz(r.bilinenBrutFarkTL)}</strong></div>
      {r.eksikSatir > 0 && <p className="kirmizi-yazi">{r.eksikSatir} satış/iptal satırının maliyeti bilinmiyor (net satış tutarı: {tlYaz(r.eksikGelirTL)}). Bütün satışların toplam brüt farkı hesaplanamadı. Maliyeti girilmemiş eski stok tahmin edilmez.</p>}
      <p className="aciklama">İptaller iptal gününde eksi satış ve eksi maliyet olarak görünür. Borçlu satışlar tahsilat beklenmeden satış tarihinde hesaba katılır.</p>
      <div className="tablo-kaydir"><table className="tablo"><thead><tr><th>Fiş / tarih</th><th>Ürün</th><th className="sag">Satış</th><th className="sag">Alış maliyeti</th><th className="sag">Brüt fark</th></tr></thead><tbody>
        {r.satirlar.map((k, i) => <tr key={`${k.fisId}-${i}`}><td>#{k.fisNo}<small>{k.tarih}{k.iptal ? ' · iptal' : ''}</small></td><td>{k.ad}</td><td className="sag">{tlYaz(k.gelirTL)}</td><td className="sag">{k.maliyetTL === null ? 'Bilinmiyor' : tlYaz(k.maliyetTL)}</td><td className="sag">{k.brutFarkTL === null ? '—' : tlYaz(k.brutFarkTL)}</td></tr>)}
      </tbody></table></div>
      {!r.satirlar.length && <p className="aciklama">Bu dönemde satış veya satış iptali yok.</p>}
    </>}
  </section>;
}
