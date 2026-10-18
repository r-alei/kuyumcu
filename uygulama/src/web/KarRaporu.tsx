// Faaliyet sonucu: satış maliyeti, işletme giderleri ve gerçek POS komisyonu; eski hareketlerin sınıflanması.
import { useState } from 'react';
import type { KarRaporu as R, GiderKategori } from '../shared/gider';
import { trSayiMetni } from '../shared/sayi';
import { api } from './api';
import { tlYaz, useVeri, useBildirim } from './ortak';
import { RenkliSimge } from './Simge';
import { AracSeridi, Alan, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Secim, TabloKabi, Uyari, Yuzey } from './kit';

export function KarRaporu() {
  const [baslangic, setBaslangic] = useState(''), [bitis, setBitis] = useState(''), [tik, setTik] = useState(0);
  const [sinif, setSinif] = useState<{ fisId: string; tur: string; birim: string } | null>(null);
  const [f, setF] = useState({ kategoriId: '', tlKuru: '', belgeNo: '', belgeTarihi: new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }), aciklama: '' });
  const [mesgul, setMesgul] = useState(false);
  const bildir = useBildirim();
  const r = useVeri(() => api<R>('/kar-raporu?' + new URLSearchParams({ ...baslangic ? { baslangic } : {}, ...bitis ? { bitis } : {} })), [baslangic, bitis, tik]);
  const k = useVeri(() => api<GiderKategori[]>('/gider-kategorileri'), [tik]);

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (!sinif || mesgul) return;
    setMesgul(true);
    try {
      await api('/fis/' + sinif.fisId + '/sinifla', { govde: { kategoriId: f.kategoriId, ...f.tlKuru ? { tlKuru: trSayiMetni(f.tlKuru) } : {}, belgeNo: f.belgeNo, belgeTarihi: f.belgeTarihi, aciklama: f.aciklama } });
      setSinif(null); setTik(t => t + 1); bildir('Fiş sınıflandırıldı; yeni para hareketi oluşmadı.');
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  const v = r.veri;
  const satir = (ad: string, deger: string) => <div className="liste-satir"><span>{ad}</span><strong>{deger}</strong></div>;

  return (
    <Yuzey baslik={<span className="simgeli-baslik"><RenkliSimge ad="kurlar" ton="yesil" />Faaliyet sonucu</span>} sag={<Dugme onClick={r.yenile}>Yenile</Dugme>}>
      <p className="aciklama">Satış maliyeti, işletme giderleri ve gerçek POS komisyonundan hesaplanır. Kur/değerleme farkı, amortisman ve vergi kapanışı henüz dahil değildir.</p>
      <AracSeridi duz etiket="Faaliyet sonucu dönemi">
        <Alan etiket="Başlangıç"><Girdi type="date" value={baslangic} onChange={e => setBaslangic(e.target.value)} /></Alan>
        <Alan etiket="Bitiş"><Girdi type="date" value={bitis} onChange={e => setBitis(e.target.value)} /></Alan>
      </AracSeridi>
      {r.hata && <Uyari>{r.hata}</Uyari>}
      {v && <>
        {satir('Satış geliri · iade/iptal sonrası', tlYaz(v.satisGeliriTL))}
        {satir('Bilinen satış maliyeti', tlYaz(v.bilinenMaliyetTL))}
        {satir('Bilinen brüt fark', tlYaz(v.bilinenBrutFarkTL))}
        {satir('Diğer gelir', tlYaz(v.digerGelirTL))}
        {satir('İşletme gideri', `− ${tlYaz(v.giderTL)}`)}
        {satir('Gerçek POS komisyonu', `− ${tlYaz(v.posKomisyonTL)}`)}
        {satir('Faaliyet sonucu · kayıt kapsamı', v.tamFaaliyetSonucuTL === null ? 'Eksik veri' : tlYaz(v.tamFaaliyetSonucuTL))}
        {(v.eksikMaliyetSatir > 0 || v.siniflanmamisFis > 0) && (
          <Uyari tur="dikkat">
            {v.eksikMaliyetSatir} maliyeti bilinmeyen satış/iptal satırı, {v.siniflanmamisFis} sınıflandırılmamış gelir/gider fişi var. Bilinen bölüm sonucu {tlYaz(v.bilinenFaaliyetSonucuTL)}; eksiksiz sonuç değildir.
          </Uyari>
        )}
        <p className="aciklama">{v.politika}</p>
        <h3>Kategori dökümü</h3>
        <TabloKabi>
          <table className="tablo">
            <thead><tr><th>Kategori</th><th>Tür</th><th className="sag">Net TL</th></tr></thead>
            <tbody>{v.kategoriToplamlari.map(k => <tr key={k.kategoriId}><td>{k.ad}</td><td>{k.tur}</td><td className="sag">{tlYaz(k.tutarTL)}</td></tr>)}</tbody>
          </table>
        </TabloKabi>
        <details>
          <summary>Gelir/gider kayıtları ({v.satirlar.length})</summary>
          <TabloKabi>
            <table className="tablo">
              <thead><tr><th>Fiş / tarih</th><th>Kategori / belge</th><th>Tür</th><th className="sag">TL</th></tr></thead>
              <tbody>
                {v.satirlar.map(s => (
                  <tr key={s.fisId}>
                    <td>#{s.fisNo}<small>{s.tarih}{s.iptal ? ' · iptal' : ''}</small></td>
                    <td>{s.kategoriAd}<small>{s.belgeNo}</small></td>
                    <td>{s.tur}</td>
                    <td className="sag">{tlYaz(s.tutarTL)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TabloKabi>
        </details>
        {!!v.siniflanmamislar.length && <>
          <h3>Sınıflandırılmamış eski hareketler</h3>
          {v.siniflanmamislar.map(s => (
            <div className="liste-satir" key={s.fisId}>
              <span>#{s.fisNo} · {s.tarih} · {s.tur} · {s.miktar} {s.birim}</span>
              <Dugme onClick={() => { setSinif({ ...s, fisId: s.siniflamaFisId }); setF({ ...f, kategoriId: '', tlKuru: '', belgeNo: '', aciklama: '' }); }}>Sınıflandır</Dugme>
            </div>
          ))}
        </>}
        {sinif && (
          <form onSubmit={kaydet}>
            <p className="aciklama">
              Fiş #{v.siniflanmamislar.find(s => s.fisId === sinif.fisId)?.fisNo}. Para hareketi değişmez; sınıflama tek kez ve açık dönemde yapılır. İptal fişi yerine özgün fişi sınıflandırın.
            </p>
            <FormIzgarasi sutun={3}>
              <Alan etiket="Kategori">
                <Secim
                  required
                  bos="Seçin"
                  secenekler={(k.veri ?? []).filter(k => k.aktif && k.tur === sinif.tur).map(k => ({ deger: k.id, ad: k.ad }))}
                  value={f.kategoriId}
                  onChange={e => setF({ ...f, kategoriId: e.target.value })}
                />
              </Alan>
              {sinif.birim !== 'TRY' && (
                <Alan etiket="Eski belgenin TL kuru">
                  <Girdi sayisal="ondalik" required value={f.tlKuru} onChange={e => setF({ ...f, tlKuru: e.target.value })} />
                </Alan>
              )}
              <Alan etiket="Belge no"><Girdi maxLength={100} value={f.belgeNo} onChange={e => setF({ ...f, belgeNo: e.target.value })} /></Alan>
              <Alan etiket="Belge tarihi"><Girdi required type="date" value={f.belgeTarihi} onChange={e => setF({ ...f, belgeTarihi: e.target.value })} /></Alan>
              <Alan etiket="Dayanak / açıklama"><Girdi required maxLength={500} value={f.aciklama} onChange={e => setF({ ...f, aciklama: e.target.value })} /></Alan>
            </FormIzgarasi>
            <DugmeGrubu>
              <Dugme type="submit" tur="birincil" disabled={mesgul}>Sınıflamayı kesinleştir</Dugme>
              <Dugme onClick={() => setSinif(null)}>Vazgeç</Dugme>
            </DugmeGrubu>
          </form>
        )}
      </>}
    </Yuzey>
  );
}
