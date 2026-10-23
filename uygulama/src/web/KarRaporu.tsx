// Faaliyet sonucu: dönem seçimi, özet ölçüler ve ayrı kartlarda görsel oran çubukları ile kategori/kayıt tabloları.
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
  const oran = (deger: string, baz: number) => {
    const n = Math.abs(Number(deger));
    if (n <= 0 || baz <= 0) return 6;
    return Math.min(100, Math.max(10, Math.round((n / baz) * 100)));
  };
  const bazTutar = v ? Math.max(1, Math.abs(Number(v.satisGeliriTL)), Math.abs(Number(v.bilinenMaliyetTL)), Math.abs(Number(v.giderTL))) : 1;
  const satir = (ad: string, deger: string, renk: 'yesil' | 'altin' | 'mavi' | 'kirmizi' | 'zumrut', hamDeger: string) => (
    <div className="rapor-oran-satir">
      <div className="liste-satir">
        <span>{ad}</span>
        <strong>{deger}</strong>
      </div>
      <div className="cubuk-iz"><span className={`cubuk-dolgu ${renk}`} style={{ width: `${oran(hamDeger, bazTutar)}%` }} /></div>
    </div>
  );

  return (
    <div className="rapor-bolum-kapsayici">
      <AracSeridi duz etiket="Faaliyet sonucu dönemi" sag={(baslangic || bitis) ? <Dugme tur="metin" onClick={() => { setBaslangic(''); setBitis(''); }}>Dönemi temizle</Dugme> : undefined}>
        <Alan etiket="Başlangıç"><Girdi type="date" value={baslangic} onChange={e => setBaslangic(e.target.value)} /></Alan>
        <Alan etiket="Bitiş"><Girdi type="date" value={bitis} onChange={e => setBitis(e.target.value)} /></Alan>
      </AracSeridi>
      {r.hata && <Uyari eylem={<Dugme onClick={r.yenile}>Tekrar dene</Dugme>}>{r.hata}</Uyari>}

      {v && <>
        <OlcuSeridi etiket="Faaliyet özeti">
          <Olcu etiket="Net satış geliri" deger={tlYaz(v.satisGeliriTL)} alt="İade / iptal sonrası" gorsel="ozet-satis" ton="yesil" />
          <Olcu etiket="Bilinen brüt fark" deger={tlYaz(v.bilinenBrutFarkTL)} alt={`Maliyet ${tlYaz(v.bilinenMaliyetTL)}`} gorsel="ozet-gelir" ton="altin" />
          <Olcu
            etiket="Net faaliyet sonucu"
            deger={v.tamFaaliyetSonucuTL === null ? tlYaz(v.bilinenFaaliyetSonucuTL) : tlYaz(v.tamFaaliyetSonucuTL)}
            alt={v.tamFaaliyetSonucuTL === null ? 'Eksik maliyet veya sınıflama var' : 'Tam kapsam'}
            gorsel="ozet-gider"
            ton="koyu"
          />
        </OlcuSeridi>

        {(v.eksikMaliyetSatir > 0 || v.siniflanmamisFis > 0) && (
          <Uyari tur="dikkat">
            {v.eksikMaliyetSatir} maliyeti bilinmeyen satış/iptal satırı, {v.siniflanmamisFis} sınıflandırılmamış gelir/gider fişi var. Bilinen bölüm sonucu {tlYaz(v.bilinenFaaliyetSonucuTL)}; eksiksiz sonuç değildir.
          </Uyari>
        )}

        <div className="rapor-ust-izgara">
          {/* Sol Kart: Görsel Oran Çubuklarıyla Faaliyet Kalemleri */}
          <Yuzey className="rapor-kart" baslik="Faaliyet kalemleri karşılaştırması">
            <div className="rapor-oran-izgara">
              {satir('Satış geliri · iade/iptal sonrası', tlYaz(v.satisGeliriTL), 'yesil', v.satisGeliriTL)}
              {satir('Bilinen satış maliyeti', tlYaz(v.bilinenMaliyetTL), 'mavi', v.bilinenMaliyetTL)}
              {satir('Bilinen brüt fark', tlYaz(v.bilinenBrutFarkTL), 'altin', v.bilinenBrutFarkTL)}
              {satir('Diğer gelir', tlYaz(v.digerGelirTL), 'yesil', v.digerGelirTL)}
              {satir('İşletme gideri', `− ${tlYaz(v.giderTL)}`, 'kirmizi', v.giderTL)}
              {satir('Gerçek POS komisyonu', `− ${tlYaz(v.posKomisyonTL)}`, 'kirmizi', v.posKomisyonTL)}
              {satir('Faaliyet sonucu · kayıt kapsamı', v.tamFaaliyetSonucuTL === null ? 'Eksik veri' : tlYaz(v.tamFaaliyetSonucuTL), 'zumrut', v.tamFaaliyetSonucuTL ?? v.bilinenFaaliyetSonucuTL)}
            </div>
            <p className="aciklama">Kapsam: {v.politika}</p>
          </Yuzey>

          {/* Sağ Kart: Ayrı Kartta Kategori Dökümü ve Kayıtlar Tablosu */}
          <Yuzey className="rapor-kart" baslik="Kategori dökümü">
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

            {!!v.siniflanmamislar.length && <>
              <h3>Sınıflandırılmamış eski hareketler</h3>
              {v.siniflanmamislar.map(s => (
                <div className="liste-satir" key={s.fisId}>
                  <span>#{s.fisNo} · {s.tarih} · {s.tur} · {s.miktar} {s.birim}</span>
                  <Dugme onClick={() => { setSinif({ ...s, fisId: s.siniflamaFisId }); setF({ ...f, kategoriId: '', tlKuru: '', belgeNo: '', aciklama: '' }); }}>Sınıflandır</Dugme>
                </div>
              ))}
            </>}
          </Yuzey>
        </div>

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
    </div>
  );
}
