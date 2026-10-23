// Cariler (defter): müşteri/toptancı kartları, çok birimli bakiye, ekstre ve al/ver.
// Görünüm: kit bileşenleri + cariler.css. Telefonda kişi seçilince liste gizlenir, "← Kişiler" ile dönülür.
import { useEffect, useId, useRef, useState } from 'react';
import { D, Decimal, hassasiyetKontrol, pozitif } from '../../shared/sayi';
import { cariTaslagi } from '../../shared/fis';
import type { CariMutabakat } from '../../shared/cariMutabakat';
import type { CariOdemeOzeti as CariOdemeOzetiVerisi } from '../../shared/cariOdemeOzeti';
import { BIRIMLER, BIRIM_KODLARI, PARA_BIRIMLERI, ZIYNET_BIRIMLERI, cariHesap, type UrunDurumlu, type BirimKod, type Cari, type CariTur } from '../../shared/tipler';
import { api, ApiHatasi } from '../api';
import { HesapSecimi } from '../HesapSecimi';
import { CariEkstrePaneli } from '../CariEkstrePaneli';
import type { CariEkstre } from '../../shared/cariEkstre';
import { CariMutabakatPaneli } from '../CariMutabakatPaneli';
import { Baslik, Bos, miktarYaz, tlYaz, useBildirim, useDurum, useVeri } from '../ortak';
import { AracSeridi, Alan, BosDurum, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, Pencere, Radyolar, Sayfa, Secim, Sekmeler, TabloKabi, Uyari, Yuzey } from '../kit';

type CariBakiyeli = Cari & { bakiye: Partial<Record<BirimKod, string>> };
const TURLER: Record<CariTur, string> = { musteri: 'Müşteri', toptanci: 'Toptancı', ikisi: 'Müşteri + toptancı' };
const TUR_SECENEKLERI = (Object.keys(TURLER) as CariTur[]).map(t => ({ deger: t, ad: TURLER[t] }));
const TUR_FILTRESI = [{ deger: 'tumu', ad: 'Tüm kişiler' }, { deger: 'musteri', ad: 'Müşteriler' }, { deger: 'toptanci', ad: 'Toptancılar' }];
const BAKIYE_FILTRESI = [{ deger: 'tumu', ad: 'Tüm bakiyeler' }, { deger: 'alacak', ad: 'Bize borçlu olanlar' }, { deger: 'borc', ad: 'Borçlu olduklarımız / avans' }];
const BOLUMLER = [{ deger: 'odeme', ad: 'Tahsilat / ödeme' }, { deger: 'ekstre', ad: 'Hesap ekstresi' }, { deger: 'mutabakat', ad: 'Açık borçlar ve vadeler' }, { deger: 'acilis', ad: 'Açılış bakiyesi' }] as const;
type Bolum = typeof BOLUMLER[number]['deger'];
/** Liste ile detayın yan yana sığmadığı genişlik; burada kişi seçilince liste gizlenir (cariler.css ile aynı kırılım). */
const DAR_EKRAN = '(max-width: 1280px)';

function BakiyeRozetleri({ bakiye }: { bakiye: Partial<Record<BirimKod, string>> }) {
  const g = Object.entries(bakiye) as [BirimKod, string][];
  if (!g.length) return <span className="rozet notr">Net bakiye yok</span>;
  return (
    <span className="rozetler">
      {g.map(([b, m]) => (
        <span key={b} className={`rozet ${D(m).gt(0) ? 'alacak' : 'borc'}`} title={D(m).gt(0) ? 'Bize borçlu' : 'Biz borçluyuz'}>
          {miktarYaz(b, D(m).abs().toString())} {D(m).gt(0) ? 'alacak' : 'borç'}
        </span>
      ))}
    </span>
  );
}

export function Cariler() {
  const bildir = useBildirim();
  const liste = useVeri(() => api<CariBakiyeli[]>('/cariler'), []);
  const [arama, setArama] = useState('');
  const [tur, setTur] = useState('tumu');
  const [bakiyeFiltre, setBakiyeFiltre] = useState('tumu');
  const [secili, setSecili] = useState<string | null>(null);
  // Taslak pencere kapanınca (× / Escape) korunur; yalnız "Vazgeç" veya kayıt siler.
  const [yeni, setYeni] = useState<Partial<Cari> | null>(null);
  const [formAcik, setFormAcik] = useState(false);
  const [kayitta, setKayitta] = useState(false);
  const formId = useId();
  const listeRef = useRef<HTMLDivElement>(null);
  const detayRef = useRef<HTMLElement>(null);
  const donulecek = useRef<string | null>(null);

  useEffect(() => {
    if (secili) {
      if (window.matchMedia?.(DAR_EKRAN).matches) detayRef.current?.scrollIntoView?.({ block: 'start' });
    } else if (donulecek.current) {
      const id = donulecek.current;
      donulecek.current = null;
      [...(listeRef.current?.querySelectorAll<HTMLButtonElement>('button[data-cari]') ?? [])].find(b => b.dataset.cari === id)?.focus();
    }
  }, [secili]);

  function listeyeDon() { donulecek.current = secili; setSecili(null); }
  function yeniAc() { if (!yeni || yeni.id) setYeni({ ad: '', telefon: '', tur: 'musteri', notlar: '' }); setFormAcik(true); }
  function duzenle(c: Cari) { setYeni(c); setFormAcik(true); }
  function vazgec() { setYeni(null); setFormAcik(false); }

  async function cariKaydet(e: React.FormEvent) {
    e.preventDefault();
    if (!yeni || kayitta) return;
    setKayitta(true);
    try {
      const c = yeni.id ? await api<Cari>(`/cariler/${yeni.id}`, { method: 'PUT', govde: yeni }) : await api<Cari>('/cariler', { govde: yeni });
      bildir(`${c.ad} kaydedildi.`);
      setYeni(null);
      setFormAcik(false);
      setSecili(c.id);
      liste.yenile();
    } catch (err) {
      bildir((err as Error).message, 'hata');
    } finally {
      setKayitta(false);
    }
  }

  const q = arama.toLocaleLowerCase('tr-TR');
  const gorunen = (liste.veri ?? []).filter(c =>
    (!q || c.ad.toLocaleLowerCase('tr-TR').includes(q) || c.telefon.includes(q)) &&
    (tur === 'tumu' || c.tur === tur || c.tur === 'ikisi') &&
    (bakiyeFiltre === 'tumu' || Object.values(c.bakiye).some(m => bakiyeFiltre === 'alacak' ? D(m!).gt(0) : D(m!).lt(0)))
  );

  return (
    <Sayfa className={`cari-sayfasi${secili ? ' kisi-secili' : ''}`}>
      <Baslik baslik="Cariler" sag={<Dugme tur="birincil" simge="arti" onClick={yeniAc}>Yeni cari</Dugme>} />
      <Pencere acik={formAcik && !!yeni} baslik={yeni?.id ? 'Cariyi düzenle' : 'Yeni cari'} onKapat={() => setFormAcik(false)} kilitli={kayitta} genislik="dar"
        alt={<><Dugme onClick={vazgec} disabled={kayitta}>Vazgeç</Dugme><Dugme tur="birincil" type="submit" form={formId} yukleniyor={kayitta}>Kaydet</Dugme></>}>
        {yeni && <form id={formId} className="cari-kart-formu" onSubmit={cariKaydet}>
          <FormIzgarasi sutun={1}>
            <Alan etiket="Ad soyad / firma"><Girdi value={yeni.ad} onChange={e => setYeni({ ...yeni, ad: e.target.value })} required autoFocus /></Alan>
            <Alan etiket="Telefon"><Girdi type="tel" value={yeni.telefon} onChange={e => setYeni({ ...yeni, telefon: e.target.value })} inputMode="tel" /></Alan>
            <Alan etiket="Tür"><Secim secenekler={TUR_SECENEKLERI} value={yeni.tur} onChange={e => setYeni({ ...yeni, tur: e.target.value as CariTur })} /></Alan>
            <Alan etiket="Not" istege><Girdi value={yeni.notlar} onChange={e => setYeni({ ...yeni, notlar: e.target.value })} /></Alan>
          </FormIzgarasi>
        </form>}
      </Pencere>

      <AracSeridi etiket="Cari filtreleri">
        <Alan etiket="Ad veya telefon"><Girdi type="search" placeholder="Kişi veya firma arayın…" value={arama} onChange={e => setArama(e.target.value)} /></Alan>
        <Alan etiket="Kişi türü"><Secim secenekler={TUR_FILTRESI} value={tur} onChange={e => setTur(e.target.value)} /></Alan>
        <Alan etiket="Bakiye yönü"><Secim secenekler={BAKIYE_FILTRESI} value={bakiyeFiltre} onChange={e => setBakiyeFiltre(e.target.value)} /></Alan>
      </AracSeridi>

      <div className="cari-calisma">
        <Yuzey className="cari-dizin" etiket="Kişi listesi">
          {liste.hata ? (
            <Uyari eylem={<Dugme onClick={liste.yenile}>Tekrar dene</Dugme>}>{liste.hata}</Uyari>
          ) : liste.veri === null ? (
            <p className="aciklama">Cariler yükleniyor…</p>
          ) : !gorunen.length ? (
            (arama || tur !== 'tumu' || bakiyeFiltre !== 'tumu')
              ? <BosDurum gorsel="durum-arama" baslik="Bu filtrede cari yok" eylem={<Dugme onClick={() => { setArama(''); setTur('tumu'); setBakiyeFiltre('tumu'); }}>Filtreleri temizle</Dugme>} />
              : <BosDurum ortala gorsel="sayfa-cariler" baslik="Henüz cari kartı yok" eylem={<Dugme tur="birincil" onClick={yeniAc}>Yeni cari</Dugme>} />
          ) : (
            <div ref={listeRef}><TabloKabi kartli><table className="tablo cari-listesi"><thead><tr><th>Kişi / firma</th><th>Tür / telefon</th><th>Bakiyeler</th></tr></thead><tbody>
              {gorunen.map(c => <tr key={c.id} className={c.id === secili ? 'urun-secili' : ''}>
                <td><button type="button" data-cari={c.id} aria-pressed={c.id === secili} onClick={() => setSecili(c.id)}><span className="cari-avatar" aria-hidden="true">{c.ad.replace(/^\s*\[[^\]]*\]\s*/, '').trim().split(/\s+/).map(k => k.match(/\p{L}/u)?.[0] ?? '').filter(Boolean).slice(0, 2).join('').toLocaleUpperCase('tr-TR') || '?'}</span><strong>{c.ad}</strong></button></td>
                <td>{TURLER[c.tur]}<small>{c.telefon || 'Telefon eklenmemiş'}</small></td>
                <td><BakiyeRozetleri bakiye={c.bakiye} /></td>
              </tr>)}
            </tbody></table></TabloKabi></div>
          )}
        </Yuzey>
        <section ref={detayRef} className="cari-detay" hidden={!secili} aria-label="Seçili kişi">
          {secili && <>
            <Dugme className="cari-geri" onClick={listeyeDon}><span aria-hidden="true">←</span> Kişiler</Dugme>
            <CariDetay id={secili} key={secili} onDegisti={liste.yenile} onDuzenle={duzenle} />
          </>}
        </section>
      </div>
    </Sayfa>
  );
}

interface AlVerForm {
  hesapId?: string;
  yon: 'al' | 'ver';
  tur: 'para' | 'altin' | 'hurda';
  birim: BirimKod;
  miktar: string;
  yontem: 'nakit' | 'banka';
  ayar: string;
  milyem: string;
  aciklama: string;
  stokUrunId?: string;
}

const NE_SECENEKLERI = [{ deger: 'para', ad: 'Para (TL / döviz)' }, { deger: 'altin', ad: 'Altın (has / ziynet)' }, { deger: 'hurda', ad: 'Hurda (gram + ayar → has)' }];
const YONTEM_SECENEKLERI = [{ deger: 'nakit', ad: 'Nakit (kasa)' }, { deger: 'banka', ad: 'Havale / banka' }];

function CariDetay({ id, onDegisti, onDuzenle }: { id: string; onDegisti: () => void; onDuzenle: (c: Cari) => void }) {
  const { durum } = useDurum();
  const bildir = useBildirim();
  const ekstre = useVeri(() => api<CariEkstre>(`/cariler/${id}`), [id]);
  const mutabakat = useVeri(() => api<CariMutabakat>(`/cariler/${id}/mutabakat`), [id, ekstre.veri?.ozetKimligi]);
  const odemeOzeti = useVeri(() => api<CariOdemeOzetiVerisi>(`/cariler/${id}/odeme-ozeti`), [id, ekstre.veri?.ozetKimligi]);
  const stok = useVeri(() => api<UrunDurumlu[]>('/urunler'), [id]);
  const [f, setF] = useState<AlVerForm>({ yon: 'al', tur: 'para', birim: 'TRY', miktar: '', yontem: 'nakit', ayar: '22', milyem: '', aciklama: '' });
  const [gonder, setGonder] = useState(false);
  const [bolum, setBolum] = useState<Bolum>('odeme');
  const [tahsisler, setTahsisler] = useState<Record<string, string>>({});
  useEffect(() => { setTahsisler({}); }, [f.yon, f.tur, f.birim, f.ayar, f.stokUrunId]);

  const degisti = () => { ekstre.yenile(); mutabakat.yenile(); odemeOzeti.yenile(); onDegisti(); };

  if (!ekstre.veri) return <Yuzey>{ekstre.hata ? <Uyari eylem={<Dugme onClick={ekstre.yenile}>Hesabı tekrar yükle</Dugme>}>{ekstre.hata}</Uyari> : <p className="aciklama">Yükleniyor…</p>}</Yuzey>;
  const { cari, bakiye, hareketler } = ekstre.veri;
  const ayarSatiri = durum?.ayarlar.ayarlar.find((a) => a.ayar === f.ayar);
  const varsayilanMilyem = f.yon === 'al' ? ayarSatiri?.hurdaMilyem : ayarSatiri?.milyem;
  const birimler: readonly BirimKod[] = f.tur === 'para' ? PARA_BIRIMLERI : ['HAS', ...ZIYNET_BIRIMLERI];
  const tahsisBirim = f.tur === 'hurda' ? 'HAS' : f.birim;
  const adaylar = (mutabakat.veri?.kalemler ?? []).filter(a => a.birim === tahsisBirim && (f.yon === 'al' ? D(a.kalan).gt(0) : D(a.kalan).lt(0)));
  const onizleme = (() => {
    if (!f.miktar) return { miktar: null, tahsis: D(0), kalan: null, hata: null };
    try {
      if (!durum) throw new Error('İşlem kuralları yükleniyor.');
      const cikisPartisi = f.yon === 'ver' && f.tur === 'hurda' ? stok.veri?.find(u => u.id === f.stokUrunId) : undefined;
      if (f.yon === 'ver' && f.tur === 'hurda' && !cikisPartisi) throw new Error('Hurda çıkışı için stok partisini seçin.');
      const taslak = cariTaslagi({ ...f, cariId: id, birim: f.tur === 'hurda' ? undefined : f.birim, milyem: cikisPartisi ? String(cikisPartisi.milyem) : f.milyem || undefined }, durum.ayarlar);
      const miktar = D(taslak.hareketler.find(h => h.hesap === cariHesap(id))!.miktar).abs();
      let tahsis = D(0);
      for (const [fisId, ham] of Object.entries(tahsisler)) {
        const a = adaylar.find(a => a.fisId === fisId);
        if (!a) throw new Error('Seçilen borç artık uygun değil; açık kalemleri yenileyin.');
        const m = hassasiyetKontrol(pozitif(ham, `#${a.no} kapatılacak miktar`), BIRIMLER[tahsisBirim].ondalik, 'Tahsis miktarı');
        if (m.gt(D(a.kalan).abs())) throw new Error(`#${a.no} için tahsis açık borcu aşıyor.`);
        tahsis = tahsis.plus(m);
      }
      if (tahsis.gt(miktar)) throw new Error('Borçlara dağıtılan toplam, işlem miktarını aşıyor.');
      return { miktar, tahsis, kalan: miktar.minus(tahsis), hata: null };
    } catch (err) { return { miktar: null, tahsis: D(0), kalan: null, hata: (err as Error).message }; }
  })();

  function tahsisSec(fisId: string, sec: boolean) {
    if (!sec) { const yeni = { ...tahsisler }; delete yeni[fisId]; setTahsisler(yeni); return; }
    const a = adaylar.find(a => a.fisId === fisId)!;
    const uygun = onizleme.kalan?.gt(0) ? Decimal.min(D(a.kalan).abs(), onizleme.kalan).toString() : '';
    setTahsisler({ ...tahsisler, [fisId]: uygun });
  }

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (gonder) return;
    if (ekstre.hata) { bildir('Cari bakiye yenilenemedi; önce hesabı tekrar yükleyin.', 'hata'); return; }
    if (onizleme.hata || !onizleme.miktar) { bildir(onizleme.hata ?? 'Geçerli bir işlem miktarı girin.', 'hata'); return; }
    if (mutabakat.hata || !mutabakat.veri) { bildir('Açık kalemler yüklenemedi; önce tekrar yükleyin.', 'hata'); return; }
    setGonder(true);
    try {
      const fis = await api('/fis/cari', {
        govde: { hesapId: f.tur === 'para' ? f.hesapId : undefined, cariId: id, yon: f.yon, tur: f.tur, birim: f.tur === 'hurda' ? undefined : f.birim, miktar: f.miktar, yontem: f.yontem, ayar: f.ayar, stokUrunId: f.stokUrunId || undefined, milyem: f.yon === 'ver' && f.tur === 'hurda' ? undefined : f.milyem || undefined, aciklama: f.aciklama, tahsisler: Object.entries(tahsisler).map(([fisId, miktar]) => ({ fisId, miktar: pozitif(miktar, 'Tahsis miktarı').toString() })) },
      });
      bildir(`Fiş #${fis.no} kaydedildi.`);
      setF({ ...f, miktar: '', aciklama: '', milyem: '' });
      setTahsisler({});
      degisti();
      stok.yenile();
    } catch (err) {
      bildir((err as Error).message, 'hata');
      if (err instanceof ApiHatasi && err.status === 400) degisti();
    } finally {
      setGonder(false);
    }
  }

  return (
    <>
      <Yuzey className="cari-ozet" baslik={cari.ad} sag={<Dugme simge="duzenle" onClick={() => onDuzenle(cari)}>Düzenle</Dugme>}>
        <p className="cari-kunye">{TURLER[cari.tur]}{cari.telefon && ` · ${cari.telefon}`}{cari.notlar && ` · ${cari.notlar}`}</p>
        {ekstre.hata && <Uyari eylem={<Dugme onClick={ekstre.yenile}>Hesabı tekrar yükle</Dugme>}>Cari bakiye güncellenemedi: {ekstre.hata}</Uyari>}
        <div className="bakiye-kartlari">
          {!ekstre.hata && (Object.entries(bakiye) as [BirimKod, string][]).map(([b, m]) => (
            <div key={b} className={`bakiye-karti ${D(m).gt(0) ? 'alacak' : 'borc'}`} data-simge={b === 'TRY' ? '₺' : b === 'USD' ? '$' : b === 'EUR' ? '€' : 'Au'}>
              <span>{BIRIMLER[b].ad}</span>
              <strong>{miktarYaz(b, D(m).abs().toString())}</strong>
              <small>{D(m).gt(0) ? 'Bize borçlu' : 'Biz borçluyuz'}</small>
            </div>
          ))}
          {!ekstre.hata && !Object.keys(bakiye).length && <span className="rozet notr">Net bakiye yok</span>}
        </div>
      </Yuzey>
      <Sekmeler etiket="Cari işlemleri" panelId="cari-islem-paneli" secenekler={BOLUMLER} deger={bolum} onChange={setBolum} />
      <div id="cari-islem-paneli" role="tabpanel" aria-labelledby={`cari-islem-paneli-sekme-${bolum}`}>
        {bolum === 'mutabakat' && <CariMutabakatPaneli id={id} surum={hareketler.length} onDegisti={degisti} />}
        {bolum === 'acilis' && <CariAcilisForm id={id} onDegisti={degisti} />}
        {bolum === 'odeme' && <Yuzey className="cari-odeme-formu" etiket="Tahsilat / ödeme" onSubmit={kaydet} sag={<a href="#/fisler">Fiş geçmişi</a>}>
          <Kume pasif={gonder}>
            <Radyolar
              etiket="İşlem yönü"
              ad="cari-yon"
              buyuk
              className="cari-yon"
              deger={f.yon}
              onChange={yon => setF({ ...f, yon })}
              secenekler={[
                { deger: 'al', ad: 'Tahsilat / teslim al', aciklama: 'Kişiden aldığımız para veya altın' },
                { deger: 'ver', ad: 'Ödeme / teslim et', aciklama: 'Kişiye verdiğimiz para veya altın' },
              ]}
            />
            <FormIzgarasi sutun={3}>
              <Alan etiket="Ne?">
                <Secim secenekler={NE_SECENEKLERI} value={f.tur} onChange={(e) => setF({ ...f, hesapId: undefined, tur: e.target.value as AlVerForm['tur'], birim: e.target.value === 'para' ? 'TRY' : 'HAS' })} />
              </Alan>
              {f.tur !== 'hurda' ? (
                <Alan etiket="Birim">
                  <Secim secenekler={birimler.map(b => ({ deger: b, ad: BIRIMLER[b].ad }))} value={f.birim} onChange={(e) => setF({ ...f, birim: e.target.value as BirimKod })} />
                </Alan>
              ) : (
                <>
                  <Alan etiket="Ayar">
                    <Secim secenekler={(durum?.ayarlar.ayarlar ?? []).map(a => ({ deger: a.ayar, ad: `${a.ayar} ayar` }))} value={f.ayar} onChange={(e) => setF({ ...f, ayar: e.target.value, stokUrunId: undefined, milyem: '' })} />
                  </Alan>
                  {f.yon === 'ver' ? <Alan etiket="Stok partisi" ipucu="Çıkış, seçilen partinin gerçek milyemiyle hesaplanır.">
                    <Secim required bos="Parti seçin" value={f.stokUrunId || ''} onChange={e => setF({ ...f, stokUrunId: e.target.value })}
                      secenekler={(stok.veri ?? []).filter(u => u.barkod.startsWith('HURDA-') && u.ayar === f.ayar && D(u.miktar).gt(0)).map(u => ({ deger: u.id, ad: `${u.ad} · ${u.milyem} milyem · ${u.miktar} g` }))} />
                  </Alan> : <Alan etiket="Milyem" ipucu="Varsayılan: hurda alış milyemi">
                    <Girdi sayisal="tam" value={f.milyem} onChange={(e) => setF({ ...f, milyem: e.target.value })} placeholder={String(varsayilanMilyem ?? '')} />
                  </Alan>}
                </>
              )}
              <Alan etiket={f.tur === 'hurda' ? 'Gram' : 'Miktar'}>
                <Girdi sayisal="ondalik" value={f.miktar} onChange={(e) => setF({ ...f, miktar: e.target.value })} required />
              </Alan>
              {f.tur === 'para' && (
                <Alan etiket="Nasıl?">
                  <Secim secenekler={YONTEM_SECENEKLERI} value={f.yontem} onChange={(e) => setF({ ...f, hesapId: undefined, yontem: e.target.value as AlVerForm['yontem'] })} />
                </Alan>
              )}
              {f.tur === 'para' && <Alan etiket="Para hesabı"><HesapSecimi tur={f.yontem === 'banka' ? 'banka' : 'kasa'} birim={f.birim} value={f.hesapId} onChange={hesapId => setF({ ...f, hesapId })} /></Alan>}
              <Alan etiket="Açıklama" istege>
                <Girdi maxLength={500} value={f.aciklama} onChange={(e) => setF({ ...f, aciklama: e.target.value })} placeholder="Örn. havale açıklaması, borç ödemesi" />
              </Alan>
            </FormIzgarasi>
            <DugmeGrubu hiza="yay" className="cari-form-alt">
              <span>Ödeme ve seçilen borç tahsisleri tek fişle kaydedilir.</span>
              <Dugme tur="birincil" type="submit" yukleniyor={gonder} disabled={!!ekstre.hata || !!onizleme.hata || !onizleme.miktar || !!mutabakat.hata || !mutabakat.veri}>
                {gonder ? 'Kaydediliyor…' : f.yon === 'al' ? 'Tahsilatı kaydet' : 'Ödemeyi kaydet'}
              </Dugme>
            </DugmeGrubu>
            <section className="cari-tahsis" aria-label="Borç tahsisi">
              <div className="cari-tahsis-baslik">
                <h3>{f.yon === 'al' ? 'Hangi alacak kapanacak?' : 'Hangi borcumuz kapanacak?'} <span className="rozet notr">{BIRIMLER[tahsisBirim].ad}</span></h3>
                <DugmeGrubu>
                  {!!Object.keys(tahsisler).length && <Dugme tur="metin" onClick={() => setTahsisler({})}>Seçimi temizle</Dugme>}
                  <Dugme tur="metin" onClick={() => { mutabakat.yenile(); ekstre.yenile(); }}>Borçları yenile</Dugme>
                </DugmeGrubu>
              </div>
              {mutabakat.hata ? <Uyari eylem={<Dugme onClick={mutabakat.yenile}>Açık kalemleri yeniden yükle</Dugme>}>{mutabakat.hata}</Uyari>
                : !mutabakat.veri ? <p className="aciklama">Açık kalemler yükleniyor…</p>
                : !adaylar.length ? <p className="cari-tahsis-bos">Bu yönde ve birimde kapatılacak açık borç yok.</p>
                : <TabloKabi kartli><table className="tablo cari-tahsis-tablosu"><thead><tr><th>Borç / fiş</th><th className="sag">Açık miktar</th><th className="sag">Kapatılacak</th></tr></thead><tbody>
                  {adaylar.map(a => <tr key={a.fisId}>
                    <td><label className="cari-tahsis-secim"><input type="checkbox" aria-label={`Fiş #${a.no} seç`} checked={Object.hasOwn(tahsisler, a.fisId)} onChange={e => tahsisSec(a.fisId, e.target.checked)} /><span>#{a.no} · {a.aciklama || 'Cari hareket'}<small>{a.tarih}{a.vade && ` · Vade ${a.vade}`}{a.gecikmis && ' · Gecikmiş'}</small></span></label></td>
                    <td className="sag tutar" data-etiket="Açık">{miktarYaz(a.birim, D(a.kalan).abs().toString())}</td>
                    <td data-etiket="Kapatılacak"><Girdi sayisal="ondalik" aria-label={`Fiş #${a.no} kapatılacak miktar`} disabled={!Object.hasOwn(tahsisler, a.fisId)} value={tahsisler[a.fisId] ?? ''} onChange={e => setTahsisler({ ...tahsisler, [a.fisId]: e.target.value })} /></td>
                  </tr>)}
                </tbody></table></TabloKabi>}
              {onizleme.hata && <Uyari>{onizleme.hata}</Uyari>}
              {onizleme.miktar && <div className="cari-odeme-onizleme" aria-label="Ödeme önizlemesi"><span>İşlem miktarı<strong>{miktarYaz(tahsisBirim, onizleme.miktar.toString())}</strong></span><span>Borçlara dağıtılan<strong>{miktarYaz(tahsisBirim, onizleme.tahsis.toString())}</strong></span><span>Eşleşmemiş ödeme / avans<strong>{miktarYaz(tahsisBirim, onizleme.kalan!.toString())}</strong></span></div>}
            </section>
          </Kume>
        </Yuzey>}
        {bolum === 'ekstre' && <CariEkstrePaneli id={id} surum={ekstre.veri.ozetKimligi} />}
      </div>
      <details className="cari-detayli-ozet">
        <summary>Peşin satış, sonradan yapılan ödemeler ve kalan borç dökümü</summary>
        <CariOdemeOzeti veri={mutabakat.veri} odeme={odemeOzeti.veri} hata={mutabakat.hata} odemeHata={odemeOzeti.hata} yenile={() => { mutabakat.yenile(); odemeOzeti.yenile(); }} />
      </details>
    </>
  );
}

function CariAcilisForm({ id, onDegisti }: { id: string; onDegisti: () => void }) {
  const bildir = useBildirim();
  const [f, setF] = useState({ birim: 'TRY', yon: 'alacak', miktar: '', aciklama: '' });
  const [mesgul, setMesgul] = useState(false);
  async function kaydet(e: React.FormEvent) {
    e.preventDefault(); setMesgul(true);
    try {
      const fis = await api('/fis/cari-acilis', { govde: { ...f, cariId: id } });
      bildir(`Açılış fişi #${fis.no} kaydedildi.`); setF({ ...f, miktar: '', aciklama: '' }); onDegisti();
    } catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }
  return <Yuzey baslik="Önceki dönemden cari açılış bakiyesi" etiket="Cari açılış bakiyesi" onSubmit={kaydet}>
    <FormIzgarasi sutun={2}>
      <Alan etiket="Yön"><Secim value={f.yon} onChange={e => setF({ ...f, yon: e.target.value })} secenekler={[{ deger: 'alacak', ad: 'Bize borçlu (alacak)' }, { deger: 'borc', ad: 'Biz borçluyuz (borç)' }]} /></Alan>
      <Alan etiket="Birim"><Secim value={f.birim} onChange={e => setF({ ...f, birim: e.target.value })} secenekler={BIRIM_KODLARI.map(b => ({ deger: b, ad: BIRIMLER[b].ad }))} /></Alan>
      <Alan etiket="Miktar"><Girdi sayisal="ondalik" required value={f.miktar} onChange={e => setF({ ...f, miktar: e.target.value })} /></Alan>
      <Alan etiket="Devir açıklaması"><Girdi required maxLength={500} value={f.aciklama} onChange={e => setF({ ...f, aciklama: e.target.value })} /></Alan>
    </FormIzgarasi>
    <DugmeGrubu hiza="yay">
      <span className="aciklama">Önceki dönem bakiyesini devreder; kasa, banka ve stoku değiştirmez.</span>
      <Dugme tur="birincil" type="submit" yukleniyor={mesgul}>Açılışı kaydet</Dugme>
    </DugmeGrubu>
  </Yuzey>;
}

/** Peşin satış karşılığı ve sonraki gerçek tahsilat, aynı toplamda kurla birleştirilmez. */
function CariOdemeOzeti({ veri, odeme, hata, odemeHata, yenile }: { veri: CariMutabakat | null; odeme: CariOdemeOzetiVerisi | null; hata: string | null; odemeHata: string | null; yenile: () => void }) {
  const birimler = BIRIM_KODLARI.filter(b => veri?.kalemler.some(a => a.birim === b));
  const toplam = (b: BirimKod, sec: (a: CariMutabakat['kalemler'][number]) => boolean, alan: 'kalan' | 'eslesen') => (veri?.kalemler ?? []).filter(a => a.birim === b && sec(a)).reduce((t, a) => t.plus(D(a[alan]).abs()), D(0));
  return <div className="cari-odeme-ozeti">
    {(hata || odemeHata) && <Uyari eylem={<Dugme onClick={yenile}>Ödeme özetini tekrar yükle</Dugme>}>{hata || odemeHata}</Uyari>}
    {!odeme && !odemeHata && <p className="aciklama">Ödeme özeti yükleniyor…</p>}
    {odeme && !odemeHata && <>
      <div className="cari-pesin-ozet"><span>Satış sırasında alınan karşılık<strong>{tlYaz(odeme.satisAnindaAlinanTL)}</strong><small>{odeme.satisAdedi} özgün satış fişi · TL karşılığı</small></span>{D(odeme.paraUstuTL).gt(0) && <span>Satışta verilen para üstü<strong>{tlYaz(odeme.paraUstuTL)}</strong></span>}{D(odeme.degisimIadeKarsiligiTL ?? '0').gt(0) && <span>Değişimde kullanılan iade karşılığı<strong>{tlYaz(odeme.degisimIadeKarsiligiTL)}</strong></span>}</div>
      <p className="aciklama">Satış karşılığı nakit, kart, havale, döviz ve hurdanın fişteki TL değerini içerir. Sonraki tahsilatlar ve iadeler bu tutara eklenmez.</p>
      {!!odeme.sonrakiParaHareketleri.length && <TabloKabi kartli><table className="tablo cari-kart-tablo cari-sonraki-para"><caption>Sonradan yapılan para ödemeleri</caption><thead><tr><th>Birim</th><th className="sag">Kişiden tahsil edilen</th><th className="sag">Kişiye ödenen</th></tr></thead><tbody>{odeme.sonrakiParaHareketleri.map(p => <tr key={p.birim}><td>{BIRIMLER[p.birim].ad}</td><td className="sag tutar" data-etiket="Kişiden tahsil edilen">{miktarYaz(p.birim, p.tahsilat)}</td><td className="sag" data-etiket="Kişiye ödenen">{miktarYaz(p.birim, p.odeme)}</td></tr>)}</tbody></table></TabloKabi>}
      {!!odeme.sonrakiAltinTeslimleri.length && <TabloKabi kartli><table className="tablo cari-kart-tablo cari-sonraki-altin"><caption>Altın teslimleri · HAS karşılığı / ziynet adedi</caption><thead><tr><th>Birim</th><th className="sag">Kişiden alınan</th><th className="sag">Kişiye verilen</th></tr></thead><tbody>{odeme.sonrakiAltinTeslimleri.map(p => <tr key={p.birim}><td>{BIRIMLER[p.birim].ad}</td><td className="sag" data-etiket="Kişiden alınan">{miktarYaz(p.birim, p.alinan)}</td><td className="sag" data-etiket="Kişiye verilen">{miktarYaz(p.birim, p.verilen)}</td></tr>)}</tbody></table></TabloKabi>}
    </>}
    {!veri && !hata ? <p className="aciklama">Açık borç özeti yükleniyor…</p> : veri && !hata && (birimler.length ? <TabloKabi kartli><table className="tablo cari-kart-tablo cari-kalan-borclar"><caption>Kalan borç ve eşleştirme</caption><thead><tr><th>Birim</th><th className="sag">Bize kalan borç</th><th className="sag">Bizim açık borcumuz / avans</th><th className="sag">Eşleşen alacak</th></tr></thead><tbody>
      {birimler.map(b => <tr key={b}><td>{BIRIMLER[b].ad}</td><td className="sag tutar" data-etiket="Bize kalan borç">{miktarYaz(b, toplam(b, a => D(a.kalan).gt(0), 'kalan').toString())}</td><td className="sag" data-etiket="Bizim açık borcumuz / avans">{miktarYaz(b, toplam(b, a => D(a.kalan).lt(0), 'kalan').toString())}</td><td className="sag" data-etiket="Eşleşen alacak">{miktarYaz(b, toplam(b, a => D(a.miktar).gt(0), 'eslesen').toString())}</td></tr>)}
    </tbody></table></TabloKabi> : <p className="aciklama">Bu kişiye ait açık cari hareket yok.</p>)}
    <p className="aciklama">Birimler ayrı izlenir. Net bakiye sıfır olsa da eşleşmemiş borç ve avans bulunabilir. Mahsup, tahsilatın hangi borcu kapattığını belirler.</p>
  </div>;
}
