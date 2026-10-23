// Satış anında saklanan alış maliyetiyle brüt fark raporu.
import { useState } from 'react';
import { api } from './api';
import { tlYaz, useVeri } from './ortak';
import { AracSeridi, Alan, BosDurum, Dugme, Girdi, TabloKabi, Uyari, Yuzey } from './kit';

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
    <div className="rapor-bolum-kapsayici">
      <AracSeridi duz etiket="Maliyet raporu dönemi" sag={(baslangic || bitis) ? <Dugme tur="metin" onClick={() => { setBaslangic(''); setBitis(''); }}>Dönemi temizle</Dugme> : undefined}>
        <Alan etiket="Başlangıç"><Girdi type="date" value={baslangic} onChange={e => setBaslangic(e.target.value)} /></Alan>
        <Alan etiket="Bitiş"><Girdi type="date" value={bitis} onChange={e => setBitis(e.target.value)} /></Alan>
      </AracSeridi>
      {veri.hata && <Uyari eylem={<Dugme onClick={veri.yenile}>Tekrar dene</Dugme>}>{veri.hata}</Uyari>}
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
            {r.eksikSatir} satış/iptal satırının maliyeti bilinmiyor (net satış tutarı: {tlYaz(r.eksikGelirTL)}). Bütün satışların toplam brüt farkı hesaplanamadı; maliyeti girilmemiş eski stok tahmin edilmez.
          </Uyari>
        )}
        <Yuzey className="rapor-kart" baslik="Satış ve alış maliyeti dökümü">
          {!r.satirlar.length ? (
            <BosDurum gorsel="durum-fis" baslik="Bu dönemde satış veya satış iptali yok" />
          ) : (
            <TabloKabi kartli etiket="Satış maliyeti satırları">
              <table className="tablo">
                <thead>
                  <tr><th>Fiş / tarih</th><th>Ürün</th><th className="sag">Satış</th><th className="sag">Alış maliyeti</th><th className="sag">Brüt fark</th></tr>
                </thead>
                <tbody>
                  {r.satirlar.map((k, i) => (
                    <tr key={`${k.fisId}-${i}`}>
                      <td data-etiket="Fiş / tarih">#{k.fisNo}<small>{k.tarih}{k.iptal ? ' · iptal' : ''}</small></td>
                      <td data-etiket="Ürün">{k.ad}</td>
                      <td data-etiket="Satış" className="sag tutar">{tlYaz(k.gelirTL)}</td>
                      <td data-etiket="Alış maliyeti" className="sag">{k.maliyetTL === null ? 'Bilinmiyor' : tlYaz(k.maliyetTL)}</td>
                      <td data-etiket="Brüt fark" className="sag tutar">{k.brutFarkTL === null ? '—' : tlYaz(k.brutFarkTL)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TabloKabi>
          )}
          <p className="aciklama">Kapsam: Alış masrafı maliyete dahildir; genel gider, POS komisyonu ve kur farkları düşülmediği için net kâr değildir.</p>
        </Yuzey>
      </>}
    </div>
  );
}
