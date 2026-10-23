// Faaliyet sonucu: satış maliyeti, işletme giderleri ve gerçek POS komisyonu; eski hareketlerin sınıflanması.
import { useId, useState } from 'react';
import type { KarRaporu as R, GiderKategori } from '../shared/gider';
import { trSayiMetni } from '../shared/sayi';
import { api } from './api';
import { tlYaz, useVeri, useBildirim } from './ortak';
import { AracSeridi, Alan, Dugme, FormIzgarasi, Girdi, Olcu, OlcuSeridi, Pencere, Secim, TabloKabi, Uyari, Yuzey } from './kit';

export function KarRaporu() {
  const [baslangic, setBaslangic] = useState(''), [bitis, setBitis] = useState(''), [tik, setTik] = useState(0);
  const [sinif, setSinif] = useState<{ fisId: string; tur: string; birim: string } | null>(null);
  const [f, setF] = useState({ kategoriId: '', tlKuru: '', belgeNo: '', belgeTarihi: new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }), aciklama: '' });
  const [mesgul, setMesgul] = useState(false);
  const formId = useId();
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

  return (
    <Yuzey className="rapor-kart" baslik="Faaliyet sonucu">
      <AracSeridi duz etiket="Faaliyet sonucu dönemi" sag={(baslangic || bitis) ? <Dugme tur="metin" onClick={() => { setBaslangic(''); setBitis(''); }}>Dönemi temizle</Dugme> : undefined}>
        <Alan etiket="Başlangıç"><Girdi type="date" value={baslangic} onChange={e => setBaslangic(e.target.value)} /></Alan>
        <Alan etiket="Bitiş"><Girdi type="date" value={bitis} onChange={e => setBitis(e.target.value)} /></Alan>
      </AracSeridi>
      {r.hata && <Uyari eylem={<Dugme onClick={r.yenile}>Tekrar dene</Dugme>}>{r.hata}</Uyari>}
      {v && <>
        <OlcuSeridi etiket="Faaliyet özeti">
          <Olcu etiket="Net satış geliri" deger={tlYaz(v.satisGeliriTL)} alt={`Maliyet ${tlYaz(v.bilinenMaliyetTL)}`} ton="yesil" />
          <Olcu etiket="Bilinen brüt fark" deger={tlYaz(v.bilinenBrutFarkTL)} alt={`Gider ${tlYaz(v.giderTL)} · POS ${tlYaz(v.posKomisyonTL)}`} ton="altin" />
          <Olcu
            etiket="Net faaliyet sonucu"
            deger={v.tamFaaliyetSonucuTL === null ? tlYaz(v.bilinenFaaliyetSonucuTL) : tlYaz(v.tamFaaliyetSonucuTL)}
            alt={v.tamFaaliyetSonucuTL === null ? 'Eksik maliyet veya sınıflama var' : `Diğer gelir ${tlYaz(v.digerGelirTL)}`}
            ton="koyu"
          />
        </OlcuSeridi>

        {(v.eksikMaliyetSatir > 0 || v.siniflanmamisFis > 0) && (
          <Uyari tur="dikkat">
            {v.eksikMaliyetSatir} maliyeti bilinmeyen satış/iptal satırı, {v.siniflanmamisFis} sınıflandırılmamış gelir/gider fişi var. Bilinen bölüm sonucu {tlYaz(v.bilinenFaaliyetSonucuTL)}; eksiksiz sonuç değildir.
          </Uyari>
        )}

        <h3>Kategori dökümü</h3>
        <TabloKabi>
          <table className="tablo">
            <thead><tr><th>Kategori</th><th>Tür</th><th className="sag">Net TL</th></tr></thead>
            <tbody>
              {v.kategoriToplamlari.map(kat => (
                <tr key={kat.kategoriId}>
                  <td>{kat.ad}</td>
                  <td>{kat.tur}</td>
                  <td className="sag tutar">{tlYaz(kat.tutarTL)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TabloKabi>

        {!!v.satirlar.length && (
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
                      <td className="sag tutar">{tlYaz(s.tutarTL)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TabloKabi>
          </details>
        )}

        <p className="aciklama">Kapsam: {v.politika}</p>

        {!!v.siniflanmamislar.length && <>
          <h3>Sınıflandırılmamış eski hareketler</h3>
          {v.siniflanmamislar.map(s => (
            <div className="liste-satir" key={s.fisId}>
              <span>#{s.fisNo} · {s.tarih} · {s.tur} · {s.miktar} {s.birim}</span>
              <Dugme onClick={() => { setSinif({ ...s, fisId: s.siniflamaFisId }); setF({ ...f, kategoriId: '', tlKuru: '', belgeNo: '', aciklama: '' }); }}>Sınıflandır</Dugme>
            </div>
          ))}
        </>}

        <Pencere acik={!!sinif} baslik={sinif ? `Fiş #${v.siniflanmamislar.find(s => s.fisId === sinif.fisId)?.fisNo ?? ''} sınıflandır` : 'Fişi sınıflandır'}
          aciklama="Para hareketi değişmez; sınıflama tek kez ve açık dönemde yapılır."
          onKapat={() => setSinif(null)} kilitli={mesgul}
          alt={<><Dugme disabled={mesgul} onClick={() => setSinif(null)}>Vazgeç</Dugme><Dugme type="submit" form={formId} tur="birincil" yukleniyor={mesgul}>Sınıflamayı kesinleştir</Dugme></>}>
          {sinif && (
            <form id={formId} onSubmit={kaydet}>
              <FormIzgarasi sutun={2}>
                <Alan etiket="Kategori">
                  <Secim
                    required
                    bos="Seçin"
                    secenekler={(k.veri ?? []).filter(kat => kat.aktif && kat.tur === sinif.tur).map(kat => ({ deger: kat.id, ad: kat.ad }))}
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
                <Alan etiket="Dayanak / açıklama" genis><Girdi required maxLength={500} value={f.aciklama} onChange={e => setF({ ...f, aciklama: e.target.value })} /></Alan>
              </FormIzgarasi>
            </form>
          )}
        </Pencere>
      </>}
    </Yuzey>
  );
}
