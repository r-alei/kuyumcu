// Satış anında saklanan alış maliyetiyle brüt fark raporu.
import { useState } from 'react';
import { api } from './api';
import { tlYaz, useVeri } from './ortak';
import { RenkliSimge } from './Simge';
import { AracSeridi, Alan, Dugme, Girdi, TabloKabi, Uyari, Yuzey } from './kit';

interface Rapor {
  bilinenGelirTL: string; bilinenMaliyetTL: string; bilinenBrutFarkTL: string; eksikGelirTL: string; eksikSatir: number; tamBrutFarkTL: string | null;
  satirlar: { fisId: string; fisNo: number; tarih: string; iptal: boolean; ad: string; gelirTL: string; maliyetTL: string | null; brutFarkTL: string | null }[];
}

export function MaliyetRaporu() {
  const [baslangic, setBaslangic] = useState(''); const [bitis, setBitis] = useState('');
  const veri = useVeri(() => api<Rapor>(`/maliyet-raporu?${new URLSearchParams({ ...(baslangic ? { baslangic } : {}), ...(bitis ? { bitis } : {}) })}`), [baslangic, bitis]);
  const r = veri.veri;
  const baz = r ? Math.max(1, Math.abs(Number(r.bilinenGelirTL)), Math.abs(Number(r.bilinenMaliyetTL)), Math.abs(Number(r.bilinenBrutFarkTL))) : 1;
  const oran = (deger: string) => {
    const n = Math.abs(Number(deger));
    return n <= 0 ? 6 : Math.min(100, Math.max(10, Math.round((n / baz) * 100)));
  };
  return (
    <Yuzey className="rapor-detay-karti" baslik={<span className="simgeli-baslik"><RenkliSimge ad="raporlar" ton="mavi" />Satış ve alış maliyeti</span>} sag={<Dugme onClick={veri.yenile}>Yenile</Dugme>}>
      <p className="aciklama">
        Satış anında saklanan alış maliyetiyle brüt fark. Alış masrafı maliyete dahildir; genel gider, POS komisyonu ve sonraki kur farkları düşülmediği için net kâr değildir.
      </p>
      <AracSeridi duz etiket="Maliyet raporu dönemi">
        <Alan etiket="Başlangıç"><Girdi type="date" value={baslangic} onChange={e => setBaslangic(e.target.value)} /></Alan>
        <Alan etiket="Bitiş"><Girdi type="date" value={bitis} onChange={e => setBitis(e.target.value)} /></Alan>
      </AracSeridi>
      {veri.hata && <Uyari>{veri.hata}</Uyari>}
      {r && <>
        <div className="rapor-metrik-seridi">
          <div className="rapor-metrik-kutu">
            <div className="liste-satir"><span>Maliyeti bilinen satışların net tutarı</span><strong>{tlYaz(r.bilinenGelirTL)}</strong></div>
            <div className="cubuk-iz"><span className="cubuk-dolgu yesil" style={{ width: `${oran(r.bilinenGelirTL)}%` }} /></div>
          </div>
          <div className="rapor-metrik-kutu">
            <div className="liste-satir"><span>Bu satışların alış maliyeti</span><strong>{tlYaz(r.bilinenMaliyetTL)}</strong></div>
            <div className="cubuk-iz"><span className="cubuk-dolgu mavi" style={{ width: `${oran(r.bilinenMaliyetTL)}%` }} /></div>
          </div>
          <div className="rapor-metrik-kutu vurgu">
            <div className="liste-satir"><span>Bilinen maliyetlerden brüt fark</span><strong>{tlYaz(r.bilinenBrutFarkTL)}</strong></div>
            <div className="cubuk-iz"><span className="cubuk-dolgu altin" style={{ width: `${oran(r.bilinenBrutFarkTL)}%` }} /></div>
          </div>
        </div>
        {r.eksikSatir > 0 && (
          <Uyari tur="dikkat">
            {r.eksikSatir} satış/iptal satırının maliyeti bilinmiyor (net satış tutarı: {tlYaz(r.eksikGelirTL)}). Bütün satışların toplam brüt farkı hesaplanamadı. Maliyeti girilmemiş eski stok tahmin edilmez.
          </Uyari>
        )}
        <p className="aciklama">İptaller iptal gününde eksi satış ve eksi maliyet olarak görünür. Borçlu satışlar tahsilat beklenmeden satış tarihinde hesaba katılır.</p>
        <TabloKabi etiket="Satış maliyeti satırları">
          <table className="tablo">
            <thead>
              <tr><th>Fiş / tarih</th><th>Ürün</th><th className="sag">Satış</th><th className="sag">Alış maliyeti</th><th className="sag">Brüt fark</th></tr>
            </thead>
            <tbody>
              {r.satirlar.map((k, i) => (
                <tr key={`${k.fisId}-${i}`}>
                  <td>#{k.fisNo}<small>{k.tarih}{k.iptal ? ' · iptal' : ''}</small></td>
                  <td>{k.ad}</td>
                  <td className="sag">{tlYaz(k.gelirTL)}</td>
                  <td className="sag">{k.maliyetTL === null ? 'Bilinmiyor' : tlYaz(k.maliyetTL)}</td>
                  <td className="sag">{k.brutFarkTL === null ? '—' : tlYaz(k.brutFarkTL)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TabloKabi>
        {!r.satirlar.length && <p className="aciklama">Bu dönemde satış veya satış iptali yok.</p>}
      </>}
    </Yuzey>
  );
}
