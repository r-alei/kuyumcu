// Aylık sabit gider planları: plan taslaktır; dönem kaydı onaylanınca bugünün gideri olur.
import { useId, useState } from 'react';
import type { SabitGider, SabitGiderDonemi } from '../shared/sabitGider';
import type { GiderKategori } from '../shared/gider';
import type { Cari } from '../shared/tipler';
import { trSayiMetni } from '../shared/sayi';
import { api } from './api';
import { miktarYaz, useVeri, useBildirim } from './ortak';
import { HesapSecimi } from './HesapSecimi';
import { useKimlik } from './KimlikKapisi';
import { Alan, BosDurum, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Onay, Pencere, Secim, TabloKabi, Uyari, Yuzey } from './kit';

const bugun = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const bos = (): SabitGider => ({ id: '', surum: 1, ad: '', kategoriId: 'KIRA', hesapId: 'KASA', birim: 'TRY', miktar: '', baslangic: bugun().slice(0, 7), bitis: null, gun: 1, aktif: true });
const BIRIM_SECENEKLERI = ['TRY', 'USD', 'EUR'].map(b => ({ deger: b, ad: b }));
const DURUM_ADI = (d: SabitGiderDonemi) =>
  d.durum === 'kayitli' ? 'Kayıtlı #' + d.fisNo : d.durum === 'taslak' ? 'Taslak' : d.durum === 'iptal' ? 'İptal · yeniden kaydedilebilir' : 'Kapsam dışında';

export function SabitGiderPaneli({ surum, donem, onDegisti }: { surum: number; donem: string; onDegisti: () => void }) {
  const k = useKimlik(), yonetici = !k || k.rol === 'yonetici', bildir = useBildirim(), formId = useId();
  const [f, setF] = useState<SabitGider | null>(null), [yontem, setYontem] = useState<'kasa' | 'banka' | 'cari'>('kasa');
  const [mesgul, setMesgul] = useState(false), [secim, setSecim] = useState<SabitGiderDonemi | null>(null);
  const [onay, setOnay] = useState({ miktar: '', tlKuru: '', belgeNo: '', belgeTarihi: bugun(), aciklama: '' });
  const hesaplar = useVeri(() => api<{ id: string; ad: string; tur: 'kasa' | 'banka' }[]>('/para-hesaplari'), [surum]);
  const veri = useVeri(() => api<SabitGiderDonemi[]>('/sabit-giderler?donem=' + donem), [surum, donem]);
  const kategori = useVeri(() => api<GiderKategori[]>('/gider-kategorileri'), [surum]), cari = useVeri(() => api<Cari[]>('/cariler'), []);

  function ac(p?: SabitGider) { setF(p ?? bos()); setYontem(p?.cariId ? 'cari' : hesaplar.veri?.find(h => h.id === p?.hesapId)?.tur ?? 'kasa'); }

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (!f || mesgul) return;
    setMesgul(true);
    try {
      const { id, surum, ...p } = f;
      await api('/sabit-giderler' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', govde: { ...p, miktar: trSayiMetni(p.miktar), ...(id ? { beklenenSurum: surum } : {}) } });
      setF(null); onDegisti(); bildir('Plan kaydedildi; henüz gider veya para hareketi oluşmadı.');
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  async function isle(e: React.FormEvent) {
    e.preventDefault();
    if (!secim || mesgul) return;
    setMesgul(true);
    try {
      await api('/fis/sabit-gider', {
        govde: {
          planId: secim.plan.id, donem: secim.donem, beklenenSurum: secim.plan.surum,
          miktar: trSayiMetni(onay.miktar),
          ...(onay.tlKuru ? { tlKuru: trSayiMetni(onay.tlKuru) } : {}),
          belgeNo: onay.belgeNo, belgeTarihi: onay.belgeTarihi, aciklama: onay.aciklama,
        },
      });
      setSecim(null); onDegisti(); bildir('Dönem gideri kaydedildi.');
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  const planEkleDugmesi = yonetici ? <Dugme disabled={!hesaplar.veri} onClick={() => ac()}>Plan ekle</Dugme> : undefined;

  return (
    <section className="gelirgider-bolum" aria-label="Aylık sabit gider planları">
      {veri.hata && <Uyari eylem={<Dugme onClick={veri.yenile}>Tekrar dene</Dugme>}>{veri.hata}</Uyari>}

      {!veri.veri?.length ? (
        <BosDurum ortala gorsel="durum-gelir-gider" baslik="Aylık sabit gider planı yok" eylem={planEkleDugmesi}>
          Plan taslaktır; dönem kaydı onaylanınca bugünün gideri olarak işlenir.
        </BosDurum>
      ) : (
        <>
          <DugmeGrubu hiza="yay">
            <span className="aciklama">Plan taslaktır; dönem kaydı onaylanınca bugünün gideri olur.</span>
            {planEkleDugmesi}
          </DugmeGrubu>
          <Yuzey className="gelirgider-kart">
            <TabloKabi kartli etiket="Sabit gider planları">
              <table className="tablo">
                <thead>
                  <tr>
                    <th>Plan</th>
                    <th>Vade</th>
                    <th className="sag">Plan tutarı</th>
                    <th>Durum</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {veri.veri.map(d => (
                    <tr key={d.plan.id}>
                      <td data-etiket="Plan">
                        <strong>{d.plan.ad}</strong>
                        <small>
                          {d.plan.cariId
                            ? cari.veri?.find(c => c.id === d.plan.cariId)?.ad ?? 'Vadeli cari'
                            : hesaplar.veri?.find(h => h.id === d.plan.hesapId)?.ad ?? 'Para hesabı'}
                        </small>
                        {!!d.gecmis.length && (
                          <details>
                            <summary>Kayıt geçmişi ({d.gecmis.length})</summary>
                            {d.gecmis.map(h => <p key={h.fisId}>#{h.fisNo}{h.iptal ? ' · iptal' : ''} · {String(h.snapshot.gercekTutar)} {String(h.snapshot.birim)}</p>)}
                          </details>
                        )}
                      </td>
                      <td data-etiket="Vade">{d.vade}</td>
                      <td data-etiket="Plan tutarı" className="sag tutar">{miktarYaz(d.plan.birim, d.plan.miktar)}</td>
                      <td data-etiket="Durum"><span className={`rozet ${d.durum === 'kayitli' ? 'alacak' : d.durum === 'iptal' ? 'borc' : 'notr'}`}>{DURUM_ADI(d)}</span></td>
                      <td>
                        <DugmeGrubu hiza="son">
                          {yonetici && <Dugme tur="metin" disabled={!hesaplar.veri} onClick={() => ac(d.plan)}>Düzenle</Dugme>}
                          {(d.durum === 'taslak' || d.durum === 'iptal') && (
                            <Dugme
                              tur="birincil"
                              disabled={donem > bugun().slice(0, 7)}
                              onClick={() => { setSecim(d); setOnay({ miktar: d.plan.miktar, tlKuru: '', belgeNo: '', belgeTarihi: bugun(), aciklama: d.plan.ad + ' — ' + d.donem }); }}
                            >
                              Dönemi kaydet
                            </Dugme>
                          )}
                        </DugmeGrubu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TabloKabi>
          </Yuzey>
        </>
      )}

      <Pencere acik={!!f} baslik={f?.id ? 'Planı düzenle' : 'Yeni sabit gider planı'} aciklama="Ayda vade günü yoksa ayın son günü kullanılır; önceki kayıtlar kendi tutar kopyasını korur."
        onKapat={() => setF(null)} kilitli={mesgul}
        alt={<><Dugme disabled={mesgul} onClick={() => setF(null)}>Vazgeç</Dugme><Dugme type="submit" form={formId + '-plan'} tur="birincil" yukleniyor={mesgul}>Planı kaydet</Dugme></>}>
        {f && (
          <form id={formId + '-plan'} onSubmit={kaydet}>
            <FormIzgarasi sutun={2}>
              <Alan etiket="Plan adı">
                <Girdi required maxLength={100} value={f.ad} onChange={e => setF({ ...f, ad: e.target.value })} />
              </Alan>
              <Alan etiket="Gider kategorisi">
                <Secim
                  required
                  bos="Kategori seçin"
                  secenekler={(kategori.veri ?? [])
                    .filter(k => k.tur === 'gider' && (k.aktif || k.id === f.kategoriId))
                    .map(k => ({ deger: k.id, ad: k.ad + (!k.aktif ? ' · kapalı' : '') }))}
                  value={kategori.veri?.some(k => k.id === f.kategoriId) ? f.kategoriId : ''}
                  onChange={e => setF({ ...f, kategoriId: e.target.value })}
                />
              </Alan>
              <Alan etiket="Ödeme / tahakkuk">
                <Secim
                  value={yontem}
                  onChange={e => {
                    const y = e.target.value as typeof yontem;
                    setYontem(y);
                    setF({ ...f, hesapId: y === 'cari' ? undefined : y === 'kasa' ? 'KASA' : 'BANKA', cariId: undefined });
                  }}
                  secenekler={[{ deger: 'kasa', ad: 'Kasa' }, { deger: 'banka', ad: 'Banka' }, { deger: 'cari', ad: 'Vadeli cari' }]}
                />
              </Alan>
              <Alan etiket="Birim">
                <Secim
                  secenekler={BIRIM_SECENEKLERI}
                  value={f.birim}
                  onChange={e => setF({ ...f, birim: e.target.value as SabitGider['birim'], hesapId: yontem === 'cari' ? undefined : yontem === 'kasa' ? 'KASA' : 'BANKA' })}
                />
              </Alan>
              <Alan etiket="Hesap / cari">
                {yontem === 'cari' ? (
                  <Secim
                    required
                    bos="Cari seçin"
                    secenekler={(cari.veri ?? []).map(c => ({ deger: c.id, ad: c.ad }))}
                    value={f.cariId ?? ''}
                    onChange={e => setF({ ...f, cariId: e.target.value })}
                  />
                ) : (
                  <HesapSecimi tur={yontem} birim={f.birim} value={f.hesapId} onChange={hesapId => setF({ ...f, hesapId })} />
                )}
              </Alan>
              <Alan etiket="Aylık beklenen tutar">
                <Girdi sayisal="ondalik" required value={f.miktar} onChange={e => setF({ ...f, miktar: e.target.value })} />
              </Alan>
              <Alan etiket="Başlangıç ayı">
                <Girdi required type="month" value={f.baslangic} onChange={e => setF({ ...f, baslangic: e.target.value })} />
              </Alan>
              <Alan etiket="Bitiş ayı" istege>
                <Girdi type="month" value={f.bitis ?? ''} onChange={e => setF({ ...f, bitis: e.target.value || null })} />
              </Alan>
              <Alan etiket="Aylık vade günü">
                <Girdi sayisal="tam" type="number" required min={1} max={31} value={f.gun} onChange={e => setF({ ...f, gun: Number(e.target.value) })} />
              </Alan>
            </FormIzgarasi>
            <Onay etiket="Etkin plan" checked={f.aktif} onChange={e => setF({ ...f, aktif: e.target.checked })} />
          </form>
        )}
      </Pencere>

      <Pencere acik={!!secim} baslik={secim ? `${secim.plan.ad} · ${secim.donem}` : 'Dönemi kaydet'}
        aciklama={secim ? `Vade ${secim.vade}. ${secim.durum === 'iptal' ? 'Önceki kayıt iptal edilmiş; gerekçeyle yeni kayıt oluşturulur. ' : ''}Yeni gider bugünün etkin tarihiyle yazılır.` : undefined}
        onKapat={() => setSecim(null)} kilitli={mesgul}
        alt={<><Dugme disabled={mesgul} onClick={() => setSecim(null)}>Vazgeç</Dugme><Dugme type="submit" form={formId + '-onay'} tur="birincil" yukleniyor={mesgul}>Gideri kesinleştir</Dugme></>}>
        {secim && (
          <form id={formId + '-onay'} onSubmit={isle}>
            <FormIzgarasi sutun={2}>
              <Alan etiket={'Gerçek tutar · ' + secim.plan.birim}>
                <Girdi sayisal="ondalik" required value={onay.miktar} onChange={e => setOnay({ ...onay, miktar: e.target.value })} />
              </Alan>
              {secim.plan.birim !== 'TRY' && (
                <Alan etiket="Belge TL kuru · boşsa güncel">
                  <Girdi sayisal="ondalik" value={onay.tlKuru} onChange={e => setOnay({ ...onay, tlKuru: e.target.value })} />
                </Alan>
              )}
              <Alan etiket="Belge no">
                <Girdi maxLength={100} value={onay.belgeNo} onChange={e => setOnay({ ...onay, belgeNo: e.target.value })} />
              </Alan>
              <Alan etiket="Belge tarihi">
                <Girdi required type="date" max={bugun()} value={onay.belgeTarihi} onChange={e => setOnay({ ...onay, belgeTarihi: e.target.value })} />
              </Alan>
              <Alan etiket="Açıklama / yeniden kayıt nedeni" genis>
                <Girdi required maxLength={500} value={onay.aciklama} onChange={e => setOnay({ ...onay, aciklama: e.target.value })} />
              </Alan>
            </FormIzgarasi>
          </form>
        )}
      </Pencere>
    </section>
  );
}
