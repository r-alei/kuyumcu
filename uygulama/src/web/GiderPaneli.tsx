// İşletme gelir/gider sayfası: seçili ayın özeti ve kayıtları; kayıt formu, kategori yönetimi ve aylık sabit gider planları.
import { useId, useState } from 'react';
import type { GiderKategori, KarRaporu } from '../shared/gider';
import type { Cari } from '../shared/tipler';
import { D, trSayiMetni } from '../shared/sayi';
import { api } from './api';
import { Baslik, tlYaz, useBildirim, useVeri } from './ortak';
import { HesapSecimi } from './HesapSecimi';
import { useKimlik } from './KimlikKapisi';
import { SabitGiderPaneli } from './SabitGiderPaneli';
import { Alan, BosDurum, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Olcu, OlcuSeridi, Onay, Pencere, Secim, Sekmeler, TabloKabi, Uyari, Yuzey } from './kit';

const bugun = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const yeni = () => ({ kategoriId: 'KIRA', yontem: 'kasa', hesapId: undefined as string | undefined, cariId: '', birim: 'TRY', miktar: '', tlKuru: '', belgeNo: '', belgeTarihi: bugun(), aciklama: '' });
const BIRIM_SECENEKLERI = ['TRY', 'USD', 'EUR'].map(b => ({ deger: b, ad: b }));
/** Rapor bitişi: içinde bulunulan ayda bugün (ileri tarih kabul edilmez), geçmiş ayda ay sonu. */
const aySonu = (ay: string) => {
  if (ay === bugun().slice(0, 7)) return bugun();
  const [y, m] = ay.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
const gunYaz = (t: string) => new Date(t + 'T00:00:00Z').toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', timeZone: 'UTC' });

type Gorunum = 'kayitlar' | 'sabit' | 'kategoriler';

export function GiderPaneli({ surum, onDegisti }: { surum: number; onDegisti: () => void }) {
  const bildir = useBildirim(), k = useKimlik(), yonetici = !k || k.rol === 'yonetici', formId = useId();
  const buAy = bugun().slice(0, 7);
  const [ay, setAy] = useState(buAy), [gorunum, setGorunum] = useState<Gorunum>('kayitlar');
  const rapor = useVeri(() => api<KarRaporu>('/kar-raporu?' + new URLSearchParams({ baslangic: ay + '-01', bitis: aySonu(ay) })), [surum, ay]);
  const kategoriler = useVeri(() => api<GiderKategori[]>('/gider-kategorileri'), [surum]), cariler = useVeri(() => api<Cari[]>('/cariler'), []);
  const [f, setF] = useState(yeni), [formAcik, setFormAcik] = useState(false), [mesgul, setMesgul] = useState(false);
  const [kategori, setKategori] = useState<(GiderKategori & { yeni?: boolean }) | null>(null), [kategoriAcik, setKategoriAcik] = useState(false);

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (mesgul) return;
    setMesgul(true);
    try {
      await api('/fis/gelir-gider', {
        govde: {
          kategoriId: f.kategoriId,
          ...(f.yontem === 'cari' ? { cariId: f.cariId } : { hesapId: f.hesapId ?? (f.yontem === 'kasa' ? 'KASA' : 'BANKA') }),
          birim: f.birim,
          miktar: trSayiMetni(f.miktar),
          ...(f.tlKuru ? { tlKuru: trSayiMetni(f.tlKuru) } : {}),
          belgeNo: f.belgeNo, belgeTarihi: f.belgeTarihi, aciklama: f.aciklama,
        },
      });
      // Kayıt bugüne işlenir; yeni satırın görünmesi için içinde bulunulan aya dönülür.
      setF({ ...f, miktar: '', belgeNo: '', aciklama: '' }); setFormAcik(false); setAy(buAy); setGorunum('kayitlar'); onDegisti(); bildir('Gelir/gider kaydı kesinleşti.');
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  async function kategoriKaydet(e: React.FormEvent) {
    e.preventDefault();
    if (!kategori || mesgul) return;
    setMesgul(true);
    try {
      const { id, yeni, ...g } = kategori;
      await api('/gider-kategorileri' + (yeni ? '' : '/' + id), { method: yeni ? 'POST' : 'PUT', govde: g });
      setKategori(null); setKategoriAcik(false); onDegisti(); bildir('Kategori kaydedildi.');
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  const kategoriAc = (k?: GiderKategori) => {
    if (k) setKategori(k);
    else if (!kategori?.yeni) setKategori({ id: '', ad: '', tur: 'gider', aktif: true, yeni: true });
    setKategoriAcik(true);
  };
  const kategoriVazgec = () => { setKategoriAcik(false); setKategori(null); };

  const etkinKategoriler = (kategoriler.veri ?? []).filter(k => k.aktif).map(k => ({ deger: k.id, ad: `${k.tur === 'gider' ? 'Gider' : 'Gelir'} · ${k.ad}` }));
  const v = rapor.veri;
  const kayitVar = !!v && (v.satirlar.length > 0 || v.kategoriToplamlari.length > 0);
  const dagilim = v ? [...v.kategoriToplamlari].sort((a, b) => D(b.tutarTL).abs().cmp(D(a.tutarTL).abs())) : [];
  const enBuyuk = dagilim.length ? D(dagilim[0].tutarTL).abs() : D(0);
  const yeniKayit = <Dugme tur="birincil" simge="arti" onClick={() => setFormAcik(true)}>Yeni kayıt</Dugme>;

  return (
    <>
      <Baslik baslik="İşletme gelir / giderleri" sag={<>
        <Girdi type="month" className="gelirgider-ay" aria-label="Dönem (ay)" max={buAy} value={ay} required
          onChange={e => { const a = e.target.value; if (a) setAy(a > buAy ? buAy : a); }} />
        {yeniKayit}
      </>} />

      {rapor.hata && <Uyari eylem={<Dugme onClick={rapor.yenile}>Tekrar dene</Dugme>}>{rapor.hata}</Uyari>}
      {kayitVar && (
        <OlcuSeridi etiket="Dönem özeti">
          <Olcu etiket="Gelir" deger={tlYaz(v.digerGelirTL)} gorsel="ozet-gelir" ton="yesil" />
          <Olcu etiket="Gider" deger={tlYaz(v.giderTL)} gorsel="ozet-gider" ton="mor" />
          <Olcu etiket="Net" deger={tlYaz(D(v.digerGelirTL).minus(v.giderTL).toFixed(2))} ton="koyu" />
        </OlcuSeridi>
      )}
      {!!v?.siniflanmamisFis && (
        <Uyari tur="dikkat" eylem={<a href="#/raporlar">Raporlarda sınıflandır</a>}>
          {v.siniflanmamisFis} sınıflandırılmamış eski gelir/gider fişi bu özete dahil değil.
        </Uyari>
      )}

      <Sekmeler<Gorunum> etiket="Gelir / gider görünümü" deger={gorunum} onChange={setGorunum}
        secenekler={[{ deger: 'kayitlar', ad: 'Kayıtlar' }, { deger: 'sabit', ad: 'Aylık sabit giderler' }, ...(yonetici ? [{ deger: 'kategoriler' as const, ad: 'Kategoriler' }] : [])]} />

      {gorunum === 'kayitlar' && v && (kayitVar ? (
        <div className="gelirgider-izgara">
          <Yuzey className="gelirgider-kart" baslik="Gelir ve gider kayıtları">
            <TabloKabi kartli etiket="Gelir / gider kayıtları">
              <table className="tablo gelirgider-kayitlar">
                <thead><tr><th>Tarih</th><th>Kategori</th><th>Belge</th><th className="sag">Tutar</th></tr></thead>
                <tbody>
                  {[...v.satirlar].reverse().map(s => (
                    <tr key={s.fisId} className={s.iptal ? 'gelirgider-iptal' : undefined}>
                      <td data-etiket="Tarih">{gunYaz(s.tarih)}</td>
                      <td data-etiket="Kategori">{s.kategoriAd}{s.iptal && <small>İptal kaydı</small>}</td>
                      <td data-etiket="Belge">#{s.fisNo}{s.belgeNo && <small>{s.belgeNo}</small>}</td>
                      <td data-etiket="Tutar" className={`sag tutar${s.tur === 'gelir' ? ' gelirgider-gelir' : ''}`}>
                        {s.tur === 'gelir' && !s.iptal ? '+' : ''}{tlYaz(s.tutarTL)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TabloKabi>
          </Yuzey>
          <Yuzey className="gelirgider-kart" baslik="Kategori dağılımı">
            <TabloKabi kartli etiket="Kategori dağılımı tablosu">
              <table className="tablo gelirgider-dagilim-tablosu">
                <thead><tr><th>Kategori</th><th>Pay</th><th className="sag">Toplam</th></tr></thead>
                <tbody>
                  {dagilim.map(c => {
                    const oran = enBuyuk.gt(0) ? D(c.tutarTL).abs().div(enBuyuk).times(100).toDecimalPlaces(1).toNumber() : 0;
                    return (
                      <tr key={c.kategoriId}>
                        <td data-etiket="Kategori"><span className="gelirgider-dagilim-ad">{c.ad}</span></td>
                        <td data-etiket="Pay" className="gelirgider-oran-hucre">
                          <span className="gelirgider-cubuk" aria-hidden="true">
                            <span className={c.tur === 'gelir' ? 'gelir' : 'gider'} style={{ width: `${Math.max(oran, 4)}%` }} />
                          </span>
                        </td>
                        <td data-etiket="Toplam" className={`sag tutar${c.tur === 'gelir' ? ' gelirgider-gelir' : ''}`}>{tlYaz(c.tutarTL)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TabloKabi>
          </Yuzey>
        </div>
      ) : (
        <BosDurum ortala gorsel="durum-gelir-gider" baslik="Bu ay gelir veya gider kaydı yok" eylem={yeniKayit}>
          Kira, fatura, maaş gibi işletme giderlerini ve diğer gelirleri buradan kaydedin.
        </BosDurum>
      ))}

      {gorunum === 'sabit' && <SabitGiderPaneli surum={surum} donem={ay} onDegisti={onDegisti} />}

      {gorunum === 'kategoriler' && yonetici && (
        <section className="gelirgider-bolum" aria-label="Kategoriler">
          {kategoriler.hata && <Uyari eylem={<Dugme onClick={kategoriler.yenile}>Tekrar dene</Dugme>}>{kategoriler.hata}</Uyari>}
          <DugmeGrubu hiza="yay">
            <span className="aciklama">Kayıt formunda yalnız etkin kategoriler seçilebilir.</span>
            <Dugme onClick={() => kategoriAc()}>Yeni kategori</Dugme>
          </DugmeGrubu>
          {!!kategoriler.veri?.length && (
            <Yuzey className="gelirgider-kart">
              <TabloKabi kartli etiket="Gelir / gider kategorileri">
                <table className="tablo">
                  <thead><tr><th>Kategori</th><th>Tür</th><th>Durum</th><th /></tr></thead>
                  <tbody>
                    {kategoriler.veri.map(c => (
                      <tr key={c.id}>
                        <td data-etiket="Kategori"><strong>{c.ad}</strong></td>
                        <td data-etiket="Tür">{c.tur === 'gider' ? 'Gider' : 'Gelir'}</td>
                        <td data-etiket="Durum"><span className={`rozet ${c.aktif ? 'alacak' : 'notr'}`}>{c.aktif ? 'Etkin' : 'Kapalı'}</span></td>
                        <td><DugmeGrubu hiza="son"><Dugme tur="metin" onClick={() => kategoriAc(c)}>Düzenle</Dugme></DugmeGrubu></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TabloKabi>
            </Yuzey>
          )}
        </section>
      )}

      <Pencere acik={formAcik} baslik="Yeni gelir / gider kaydı" aciklama="Kayıt bugüne işlenir; mal alışı masrafı Mal alışı ekranından girilir."
        onKapat={() => setFormAcik(false)} kilitli={mesgul}
        alt={<><Dugme disabled={mesgul} onClick={() => setFormAcik(false)}>Vazgeç</Dugme><Dugme type="submit" form={formId} tur="birincil" yukleniyor={mesgul}>Kaydı kesinleştir</Dugme></>}>
        <form id={formId} onSubmit={kaydet}>
          {kategoriler.hata && <Uyari>{kategoriler.hata}</Uyari>}
          <FormIzgarasi sutun={2}>
            <Alan etiket="Kategori">
              <Secim
                required
                bos="Kategori seçin"
                secenekler={etkinKategoriler}
                value={kategoriler.veri?.some(k => k.aktif && k.id === f.kategoriId) ? f.kategoriId : ''}
                onChange={e => setF({ ...f, kategoriId: e.target.value })}
              />
            </Alan>
            <Alan etiket="Ödeme / tahakkuk">
              <Secim
                value={f.yontem}
                onChange={e => setF({ ...f, yontem: e.target.value, hesapId: undefined, cariId: '' })}
                secenekler={[{ deger: 'kasa', ad: 'Kasa · şimdi' }, { deger: 'banka', ad: 'Banka · şimdi' }, { deger: 'cari', ad: 'Vadeli cari · sonra' }]}
              />
            </Alan>
            <Alan etiket="Hesap / cari">
              {f.yontem === 'cari' ? (
                <Secim
                  required
                  bos="Cari seçin"
                  secenekler={(cariler.veri ?? []).map(c => ({ deger: c.id, ad: c.ad }))}
                  value={f.cariId}
                  onChange={e => setF({ ...f, cariId: e.target.value })}
                />
              ) : (
                <HesapSecimi tur={f.yontem === 'banka' ? 'banka' : 'kasa'} birim={f.birim} value={f.hesapId} onChange={hesapId => setF({ ...f, hesapId })} />
              )}
            </Alan>
            <Alan etiket="Birim">
              <Secim secenekler={BIRIM_SECENEKLERI} value={f.birim} onChange={e => setF({ ...f, birim: e.target.value, hesapId: undefined, tlKuru: '' })} />
            </Alan>
            <Alan etiket="Tutar">
              <Girdi sayisal="ondalik" required value={f.miktar} onChange={e => setF({ ...f, miktar: e.target.value })} />
            </Alan>
            {f.birim !== 'TRY' && (
              <Alan etiket="Belge TL kuru (boşsa güncel kur)">
                <Girdi sayisal="ondalik" value={f.tlKuru} onChange={e => setF({ ...f, tlKuru: e.target.value })} />
              </Alan>
            )}
            <Alan etiket="Belge tarihi">
              <Girdi required type="date" max={bugun()} value={f.belgeTarihi} onChange={e => setF({ ...f, belgeTarihi: e.target.value })} />
            </Alan>
            <Alan etiket="Belge no / referans">
              <Girdi maxLength={100} value={f.belgeNo} onChange={e => setF({ ...f, belgeNo: e.target.value })} />
            </Alan>
            <Alan etiket="Açıklama" genis>
              <Girdi required maxLength={500} value={f.aciklama} onChange={e => setF({ ...f, aciklama: e.target.value })} />
            </Alan>
          </FormIzgarasi>
          {f.yontem === 'cari' && (
            <p className="aciklama">Gider borcu / gelir alacağı bu cariye yazılır; sonraki Al/Ver ödemesi ikinci kez gider/gelir oluşturmaz.</p>
          )}
        </form>
      </Pencere>

      <Pencere acik={kategoriAcik && !!kategori} baslik={kategori?.yeni ? 'Yeni kategori' : 'Kategoriyi düzenle'} genislik="dar"
        onKapat={() => setKategoriAcik(false)} kilitli={mesgul}
        alt={<><Dugme disabled={mesgul} onClick={kategoriVazgec}>Vazgeç</Dugme><Dugme type="submit" form={formId + '-kategori'} tur="birincil" yukleniyor={mesgul}>Kaydet</Dugme></>}>
        {kategori && (
          <form id={formId + '-kategori'} onSubmit={kategoriKaydet}>
            <FormIzgarasi sutun={1}>
              <Alan etiket="Kategori adı">
                <Girdi required maxLength={100} value={kategori.ad} onChange={e => setKategori({ ...kategori, ad: e.target.value })} />
              </Alan>
              <Alan etiket="Kategori türü">
                <Secim
                  disabled={!kategori.yeni}
                  value={kategori.tur}
                  onChange={e => setKategori({ ...kategori, tur: e.target.value as 'gelir' | 'gider' })}
                  secenekler={[{ deger: 'gider', ad: 'Gider' }, { deger: 'gelir', ad: 'Gelir' }]}
                />
              </Alan>
            </FormIzgarasi>
            <Onay etiket="Etkin" checked={kategori.aktif} onChange={e => setKategori({ ...kategori, aktif: e.target.checked })} />
          </form>
        )}
      </Pencere>
    </>
  );
}
