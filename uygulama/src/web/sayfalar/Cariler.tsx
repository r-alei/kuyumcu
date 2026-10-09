import { RenkliSimge } from '../Simge';
// Cariler (defter): müşteri/toptancı kartları, çok birimli bakiye, ekstre ve al/ver.
import { useEffect, useState } from 'react';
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
import { Alan, Baslik, Bos, miktarYaz, tlYaz, useBildirim, useDurum, useVeri } from '../ortak';

type CariBakiyeli = Cari & { bakiye: Partial<Record<BirimKod, string>> };
const TURLER: Record<CariTur, string> = { musteri: 'Müşteri', toptanci: 'Toptancı', ikisi: 'Müşteri + toptancı' };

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
  const [yeni, setYeni] = useState<Partial<Cari> | null>(null);

  async function cariKaydet(e: React.FormEvent) {
    e.preventDefault();
    if (!yeni) return;
    try {
      const c = yeni.id ? await api<Cari>(`/cariler/${yeni.id}`, { method: 'PUT', govde: yeni }) : await api<Cari>('/cariler', { govde: yeni });
      bildir(`${c.ad} kaydedildi.`);
      setYeni(null);
      setSecili(c.id);
      liste.yenile();
    } catch (err) {
      bildir((err as Error).message, 'hata');
    }
  }

  const q = arama.toLocaleLowerCase('tr-TR');
  const gorunen = (liste.veri ?? []).filter(c =>
    (!q || c.ad.toLocaleLowerCase('tr-TR').includes(q) || c.telefon.includes(q)) &&
    (tur === 'tumu' || c.tur === tur || c.tur === 'ikisi') &&
    (bakiyeFiltre === 'tumu' || Object.values(c.bakiye).some(m => bakiyeFiltre === 'alacak' ? D(m!).gt(0) : D(m!).lt(0)))
  );

  return (
    <div className="muhasebe-sayfasi cari-sayfasi">
      <Baslik
        baslik="Cariler"
        sag={
          <button className="birincil" onClick={() => setYeni({ ad: '', telefon: '', tur: 'musteri', notlar: '' })}>
            + Yeni cari
          </button>
        }
      />

      {yeni && (
        <form className="panel muhasebe-yuzey" onSubmit={cariKaydet}>
          <h2>{yeni.id ? 'Cariyi düzenle' : 'Yeni cari'}</h2>
          <div className="izgara">
            <Alan etiket="Ad soyad / firma">
              <input value={yeni.ad} onChange={(e) => setYeni({ ...yeni, ad: e.target.value })} required autoFocus />
            </Alan>
            <Alan etiket="Telefon">
              <input value={yeni.telefon} onChange={(e) => setYeni({ ...yeni, telefon: e.target.value })} inputMode="tel" />
            </Alan>
            <Alan etiket="Tür">
              <select value={yeni.tur} onChange={(e) => setYeni({ ...yeni, tur: e.target.value as CariTur })}>
                {(Object.keys(TURLER) as CariTur[]).map((t) => (
                  <option key={t} value={t}>
                    {TURLER[t]}
                  </option>
                ))}
              </select>
            </Alan>
            <Alan etiket="Not">
              <input value={yeni.notlar} onChange={(e) => setYeni({ ...yeni, notlar: e.target.value })} />
            </Alan>
          </div>
          <div className="dugmeler sag">
            <button type="button" onClick={() => setYeni(null)}>
              Vazgeç
            </button>
            <button className="birincil">Kaydet</button>
          </div>
        </form>
      )}

      <div className="cari-dizin-araclari liste-arac-cubugu" role="group" aria-label="Cari filtreleri">
        <label>Ad veya telefon<input aria-label="Cari ara" placeholder="Kişi veya firma arayın…" value={arama} onChange={e => setArama(e.target.value)} /></label>
        <label>Kişi türü<select aria-label="Cari türü" value={tur} onChange={e => setTur(e.target.value)}><option value="tumu">Tüm kişiler</option><option value="musteri">Müşteriler</option><option value="toptanci">Toptancılar</option></select></label>
        <label>Bakiye yönü<select aria-label="Cari bakiye yönü" value={bakiyeFiltre} onChange={e => setBakiyeFiltre(e.target.value)}><option value="tumu">Tüm bakiyeler</option><option value="alacak">Bize borçlu olanlar</option><option value="borc">Borçlu olduklarımız / avans</option></select></label>
        <div className="arac-kisa-yollar">{secili && <button onClick={() => setSecili(null)}>Kişi listesine dön</button>}<button onClick={liste.yenile}>Yenile</button></div>
      </div>
      <div className={`cari-calisma${secili ? ' kisi-secili' : ' dizin-gorunumu'}`}>
        <section className="muhasebe-yuzey cari-secim">
          <div className="bolum-baslik"><h2 className="simgeli-baslik"><RenkliSimge ad="cariler" ton="mavi" />Müşteri ve tedarikçiler</h2><span className="rozet notr">{liste.veri && !liste.hata ? `${gorunen.length} kişi` : '—'}</span></div>
          {liste.hata ? (
            <div className="uyari" role="alert"><p>{liste.hata}</p><button onClick={liste.yenile}>Tekrar dene</button></div>
          ) : liste.veri === null ? (
            <p>Cariler yükleniyor…</p>
          ) : !gorunen.length ? (
            <Bos>Cari yok.</Bos>
          ) : (
            <div className="tablo-kaydir"><table className="tablo cari-listesi"><thead><tr><th>Kişi / firma</th><th>Tür / telefon</th><th>Bakiyeler</th></tr></thead><tbody>
              {gorunen.map(c => <tr key={c.id} className={c.id === secili ? 'urun-secili' : ''}><td><button type="button" aria-pressed={c.id === secili} onClick={() => setSecili(c.id)}><span className="cari-avatar" aria-hidden="true">{c.ad.trim().slice(0,1).toLocaleUpperCase('tr-TR')}</span><strong>{c.ad}</strong></button></td><td>{TURLER[c.tur]}<small>{c.telefon || 'Telefon eklenmemiş'}</small></td><td><BakiyeRozetleri bakiye={c.bakiye} /></td></tr>)}
            </tbody></table></div>
          )}
        </section>
        <section className="cari-detay" hidden={!secili}>{secili ? <CariDetay id={secili} key={secili} onDegisti={liste.yenile} onDuzenle={(c) => setYeni(c)} /> : <div className="muhasebe-yuzey"><Bos>Tahsilat, ödeme ve kalan borcu görmek için bir kişi seçin.</Bos></div>}</section>
      </div>
    </div>
  );
}

interface AlVerForm {
  hesapId?:string;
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

function CariDetay({ id, onDegisti, onDuzenle }: { id: string; onDegisti: () => void; onDuzenle: (c: Cari) => void }) {
  const { durum } = useDurum();
  const bildir = useBildirim();
  const ekstre = useVeri(() => api<CariEkstre>(`/cariler/${id}`), [id]);
  const mutabakat = useVeri(() => api<CariMutabakat>(`/cariler/${id}/mutabakat`), [id, ekstre.veri?.ozetKimligi]);
  const odemeOzeti = useVeri(() => api<CariOdemeOzetiVerisi>(`/cariler/${id}/odeme-ozeti`), [id, ekstre.veri?.ozetKimligi]);
  const stok = useVeri(() => api<UrunDurumlu[]>('/urunler'), [id]);
  const [f, setF] = useState<AlVerForm>({ yon: 'al', tur: 'para', birim: 'TRY', miktar: '', yontem: 'nakit', ayar: '22', milyem: '', aciklama: '' });
  const [gonder, setGonder] = useState(false);
  const [bolum, setBolum] = useState<'odeme' | 'ekstre' | 'mutabakat' | 'acilis'>('odeme');
  const [tahsisler, setTahsisler] = useState<Record<string, string>>({});
  useEffect(() => { setTahsisler({}); }, [f.yon, f.tur, f.birim, f.ayar, f.stokUrunId]);

  const degisti = () => { ekstre.yenile(); mutabakat.yenile(); odemeOzeti.yenile(); onDegisti(); };

  if (!ekstre.veri) return <div className="panel">{ekstre.hata ? <div className="uyari" role="alert">{ekstre.hata}<button type="button" onClick={ekstre.yenile}>Hesabı tekrar yükle</button></div> : 'Yükleniyor…'}</div>;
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
        govde: { hesapId:f.tur==='para'?f.hesapId:undefined,cariId: id, yon: f.yon, tur: f.tur, birim: f.tur === 'hurda' ? undefined : f.birim, miktar: f.miktar, yontem: f.yontem, ayar: f.ayar, stokUrunId: f.stokUrunId || undefined, milyem: f.yon === 'ver' && f.tur === 'hurda' ? undefined : f.milyem || undefined, aciklama: f.aciklama, tahsisler: Object.entries(tahsisler).map(([fisId, miktar]) => ({ fisId, miktar: pozitif(miktar, 'Tahsis miktarı').toString() })) },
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
      <div className="muhasebe-yuzey cari-ozet">
        <div className="bolum-baslik">
          <div>
            <h2>{cari.ad}</h2>
            <small>
              {TURLER[cari.tur]}
              {cari.telefon && ` · ${cari.telefon}`}
              {cari.notlar && ` · ${cari.notlar}`}
            </small>
          </div>
          <button onClick={() => onDuzenle(cari)}>Düzenle</button>
        </div>
        {ekstre.hata && <div className="uyari" role="alert">Cari bakiye güncellenemedi: {ekstre.hata}<button type="button" onClick={ekstre.yenile}>Hesabı tekrar yükle</button></div>}
        <div className="bakiye-kartlari">
          {!ekstre.hata && (Object.entries(bakiye) as [BirimKod, string][]).map(([b, m]) => (
            <div key={b} className={`bakiye-karti ${D(m).gt(0) ? 'alacak' : 'borc'}`}>
              <span>{BIRIMLER[b].ad}</span>
              <strong>{miktarYaz(b, D(m).abs().toString())}</strong>
              <small>{D(m).gt(0) ? 'Bize borçlu' : 'Biz borçluyuz'}</small>
            </div>
          ))}
          {!ekstre.hata && !Object.keys(bakiye).length && <span className="rozet notr">Net bakiye yok</span>}
        </div>
        <CariOdemeOzeti veri={mutabakat.veri} odeme={odemeOzeti.veri} hata={mutabakat.hata} odemeHata={odemeOzeti.hata} yenile={() => { mutabakat.yenile(); odemeOzeti.yenile(); }} />
      </div>
      <div className="cari-bolumler" role="tablist" aria-label="Cari işlemleri">
        {([{ id: 'odeme', ad: 'Tahsilat / ödeme' }, { id: 'ekstre', ad: 'Hesap ekstresi' }, { id: 'mutabakat', ad: 'Açık borçlar ve vadeler' }, { id: 'acilis', ad: 'Açılış bakiyesi' }] as const).map(s => <button type="button" key={s.id} id={`cari-sekme-${s.id}`} role="tab" aria-selected={bolum === s.id} aria-controls={`cari-panel-${s.id}`} onClick={() => setBolum(s.id)}>{s.ad}</button>)}
      </div>
      <div role="tabpanel" id={`cari-panel-${bolum}`} aria-labelledby={`cari-sekme-${bolum}`}>
      {bolum === 'mutabakat' && <CariMutabakatPaneli id={id} surum={hareketler.length} onDegisti={degisti} />}
      {bolum === 'acilis' && <CariAcilisForm id={id} onDegisti={degisti} />}
      {bolum === 'odeme' && <form className="panel muhasebe-yuzey cari-odeme-formu" onSubmit={kaydet}>
        <div className="bolum-baslik"><h2>Tahsilat / ödeme</h2><a href="#/fisler">Fiş geçmişi</a></div>
        <fieldset disabled={gonder}>
        <div className="secenekler buyuk-secenek">
          <label className={f.yon === 'al' ? 'secili' : ''}>
            <input type="radio" name="cari-yon" checked={f.yon === 'al'} onChange={() => setF({ ...f, yon: 'al' })} /> Tahsilat / teslim al <small>Kişiden aldığımız para veya altın</small>
          </label>
          <label className={f.yon === 'ver' ? 'secili' : ''}>
            <input type="radio" name="cari-yon" checked={f.yon === 'ver'} onChange={() => setF({ ...f, yon: 'ver' })} /> Ödeme / teslim et <small>Kişiye verdiğimiz para veya altın</small>
          </label>
        </div>
        <div className="izgara">
          <Alan etiket="Ne?">
            <select value={f.tur} onChange={(e) => setF({ ...f, hesapId:undefined,tur: e.target.value as AlVerForm['tur'], birim: e.target.value === 'para' ? 'TRY' : 'HAS' })}>
              <option value="para">Para (TL / döviz)</option>
              <option value="altin">Altın (has / ziynet)</option>
              <option value="hurda">Hurda (gram + ayar → has)</option>
            </select>
          </Alan>
          {f.tur !== 'hurda' ? (
            <Alan etiket="Birim">
              <select value={f.birim} onChange={(e) => setF({ ...f, birim: e.target.value as BirimKod })}>
                {birimler.map((b) => (
                  <option key={b} value={b}>
                    {BIRIMLER[b].ad}
                  </option>
                ))}
              </select>
            </Alan>
          ) : (
            <>
              <Alan etiket="Ayar">
                <select value={f.ayar} onChange={(e) => setF({ ...f, ayar: e.target.value, stokUrunId: undefined, milyem: '' })}>
                  {durum?.ayarlar.ayarlar.map((a) => (
                    <option key={a.ayar} value={a.ayar}>
                      {a.ayar} ayar
                    </option>
                  ))}
                </select>
              </Alan>
              {f.yon === 'ver' ? <Alan etiket="Stok partisi" ipucu="Çıkış, seçilen partinin gerçek milyemiyle hesaplanır.">
                <select required value={f.stokUrunId || ''} onChange={e => setF({ ...f, stokUrunId: e.target.value })}>
                  <option value="">Parti seçin</option>
                  {(stok.veri ?? []).filter(u => u.barkod.startsWith('HURDA-') && u.ayar === f.ayar && D(u.miktar).gt(0)).map(u => <option key={u.id} value={u.id}>{u.ad} · {u.milyem} milyem · {u.miktar} g</option>)}
                </select>
              </Alan> : <Alan etiket="Milyem" ipucu="Varsayılan: hurda alış milyemi">
                <input value={f.milyem} onChange={(e) => setF({ ...f, milyem: e.target.value })} placeholder={String(varsayilanMilyem ?? '')} inputMode="numeric" />
              </Alan>}
            </>
          )}
          <Alan etiket={f.tur === 'hurda' ? 'Gram' : 'Miktar'}>
            <input value={f.miktar} onChange={(e) => setF({ ...f, miktar: e.target.value })} required inputMode="decimal" />
          </Alan>
          {f.tur === 'para' && (
            <Alan etiket="Nasıl?">
              <select value={f.yontem} onChange={(e) => setF({ ...f, hesapId:undefined,yontem: e.target.value as AlVerForm['yontem'] })}>
                <option value="nakit">Nakit (kasa)</option>
                <option value="banka">Havale / banka</option>
              </select>
            </Alan>
          )}
          {f.tur==='para'&&<Alan etiket="Para hesabı"><HesapSecimi tur={f.yontem==='banka'?'banka':'kasa'} birim={f.birim} value={f.hesapId} onChange={hesapId=>setF({...f,hesapId})}/></Alan>}
          <Alan etiket="Açıklama">
              <input maxLength={500} value={f.aciklama} onChange={(e) => setF({ ...f, aciklama: e.target.value })} placeholder="Örn. havale açıklaması, borç ödemesi" />
          </Alan>
        </div>
        <section className="cari-tahsis"><div className="bolum-baslik"><h3>{f.yon === 'al' ? 'Hangi alacak kapanacak?' : 'Hangi borcumuz kapanacak?'}</h3><div className="muhasebe-araclar"><span className="rozet notr">{BIRIMLER[tahsisBirim].ad}</span>{!!Object.keys(tahsisler).length && <button type="button" onClick={() => setTahsisler({})}>Seçimi temizle</button>}<button type="button" onClick={() => { mutabakat.yenile(); ekstre.yenile(); }}>Borçları yenile</button></div></div>
          <p className="aciklama">Borç seçimi isteğe bağlıdır. Seçmediğiniz miktar eşleşmemiş ödeme / avans olarak kalır. Birimler birbirine otomatik çevrilmez.</p>
          {mutabakat.hata ? <div className="uyari" role="alert">{mutabakat.hata}<button type="button" onClick={mutabakat.yenile}>Açık kalemleri yeniden yükle</button></div> : !mutabakat.veri ? <p className="aciklama">Açık kalemler yükleniyor…</p> : !adaylar.length ? <p className="cari-tahsis-bos">Bu yönde ve birimde kapatılacak açık borç yok.</p> : <div className="tablo-kaydir"><table className="tablo cari-tahsis-tablosu"><thead><tr><th>Borç / fiş</th><th className="sag">Açık miktar</th><th className="sag">Kapatılacak</th></tr></thead><tbody>
            {adaylar.map(a => <tr key={a.fisId}><td><label className="cari-tahsis-secim"><input type="checkbox" aria-label={`Fiş #${a.no} seç`} checked={Object.hasOwn(tahsisler, a.fisId)} onChange={e => tahsisSec(a.fisId, e.target.checked)} /><span>#{a.no} · {a.aciklama || 'Cari hareket'}<small>{a.tarih}{a.vade && ` · Vade ${a.vade}`}{a.gecikmis && ' · Gecikmiş'}</small></span></label></td><td className="sag tutar">{miktarYaz(a.birim, D(a.kalan).abs().toString())}</td><td><input aria-label={`Fiş #${a.no} kapatılacak miktar`} disabled={!Object.hasOwn(tahsisler, a.fisId)} inputMode="decimal" value={tahsisler[a.fisId] ?? ''} onChange={e => setTahsisler({ ...tahsisler, [a.fisId]: e.target.value })} /></td></tr>)}
          </tbody></table></div>}
          {onizleme.hata && <p className="uyari" role="alert">{onizleme.hata}</p>}
          {onizleme.miktar && <div className="cari-odeme-onizleme" aria-label="Ödeme önizlemesi"><span>İşlem miktarı<strong>{miktarYaz(tahsisBirim, onizleme.miktar.toString())}</strong></span><span>Borçlara dağıtılan<strong>{miktarYaz(tahsisBirim, onizleme.tahsis.toString())}</strong></span><span>Eşleşmemiş ödeme / avans<strong>{miktarYaz(tahsisBirim, onizleme.kalan!.toString())}</strong></span></div>}
        </section>
        <div className="muhasebe-form-alt"><span>Ödeme ve seçilen borç tahsisleri tek fişle kaydedilir.</span>
          <button className="birincil" disabled={gonder || !!ekstre.hata || !!onizleme.hata || !onizleme.miktar || !!mutabakat.hata || !mutabakat.veri}>
            {gonder ? 'Kaydediliyor…' : f.yon === 'al' ? 'Tahsilatı kaydet' : 'Ödemeyi kaydet'}
          </button>
        </div>
        </fieldset>
      </form>}
      {bolum === 'ekstre' && <CariEkstrePaneli id={id} surum={ekstre.veri.ozetKimligi} />}
      </div>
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
  return <section className="panel muhasebe-yuzey"><h2>Önceki dönemden cari açılış bakiyesi</h2>
    <p className="aciklama">Önceden var olan alacak veya borcu devreder. Kasa, banka ve fiziksel stok bakiyesini değiştirmez. Düzeltme, fişi iptal ederek yapılır.</p>
    <form onSubmit={kaydet}><div className="izgara">
      <Alan etiket="Yön"><select value={f.yon} onChange={e => setF({ ...f, yon: e.target.value })}><option value="alacak">Bize borçlu (alacak)</option><option value="borc">Biz borçluyuz (borç)</option></select></Alan>
      <Alan etiket="Birim"><select value={f.birim} onChange={e => setF({ ...f, birim: e.target.value })}>{BIRIM_KODLARI.map(b => <option key={b} value={b}>{BIRIMLER[b].ad}</option>)}</select></Alan>
      <Alan etiket="Miktar"><input required inputMode="decimal" value={f.miktar} onChange={e => setF({ ...f, miktar: e.target.value })} /></Alan>
      <Alan etiket="Devir açıklaması"><input required maxLength={500} value={f.aciklama} onChange={e => setF({ ...f, aciklama: e.target.value })} /></Alan>
    </div><div className="dugmeler sag"><button disabled={mesgul} className="birincil">Açılışı kaydet</button></div></form>
  </section>;
}

/** Peşin satış karşılığı ve sonraki gerçek tahsilat, aynı toplamda kurla birleştirilmez. */
function CariOdemeOzeti({ veri, odeme, hata, odemeHata, yenile }: { veri: CariMutabakat | null; odeme: CariOdemeOzetiVerisi | null; hata: string | null; odemeHata: string | null; yenile: () => void }) {
  const birimler = BIRIM_KODLARI.filter(b => veri?.kalemler.some(a => a.birim === b));
  const toplam = (b: BirimKod, sec: (a: CariMutabakat['kalemler'][number]) => boolean, alan: 'kalan' | 'eslesen') => (veri?.kalemler ?? []).filter(a => a.birim === b && sec(a)).reduce((t, a) => t.plus(D(a[alan]).abs()), D(0));
  return <div className="cari-odeme-ozeti">
    {(hata || odemeHata) && <div className="uyari" role="alert">{hata || odemeHata}<button type="button" onClick={yenile}>Ödeme özetini tekrar yükle</button></div>}
    {!odeme && !odemeHata && <p className="aciklama">Ödeme özeti yükleniyor…</p>}
    {odeme && !odemeHata && <>
      <div className="cari-pesin-ozet"><span>Satış sırasında alınan karşılık<strong>{tlYaz(odeme.satisAnindaAlinanTL)}</strong><small>{odeme.satisAdedi} özgün satış fişi · TL karşılığı</small></span>{D(odeme.paraUstuTL).gt(0) && <span>Satışta verilen para üstü<strong>{tlYaz(odeme.paraUstuTL)}</strong></span>}{D(odeme.degisimIadeKarsiligiTL ?? '0').gt(0) && <span>Değişimde kullanılan iade karşılığı<strong>{tlYaz(odeme.degisimIadeKarsiligiTL)}</strong></span>}</div>
      <p className="aciklama">Satış karşılığı nakit, kart, havale, döviz ve hurdanın fişteki TL değerini içerir. Sonraki tahsilatlar ve iadeler bu tutara eklenmez.</p>
      {!!odeme.sonrakiParaHareketleri.length && <div className="tablo-kaydir"><table className="tablo cari-sonraki-para"><caption>Sonradan yapılan para ödemeleri</caption><thead><tr><th>Birim</th><th className="sag">Kişiden tahsil edilen</th><th className="sag">Kişiye ödenen</th></tr></thead><tbody>{odeme.sonrakiParaHareketleri.map(p => <tr key={p.birim}><td>{BIRIMLER[p.birim].ad}</td><td className="sag tutar">{miktarYaz(p.birim, p.tahsilat)}</td><td className="sag">{miktarYaz(p.birim, p.odeme)}</td></tr>)}</tbody></table></div>}
      {!!odeme.sonrakiAltinTeslimleri.length && <div className="tablo-kaydir"><table className="tablo cari-sonraki-altin"><caption>Altın teslimleri · HAS karşılığı / ziynet adedi</caption><thead><tr><th>Birim</th><th className="sag">Kişiden alınan</th><th className="sag">Kişiye verilen</th></tr></thead><tbody>{odeme.sonrakiAltinTeslimleri.map(p => <tr key={p.birim}><td>{BIRIMLER[p.birim].ad}</td><td className="sag">{miktarYaz(p.birim, p.alinan)}</td><td className="sag">{miktarYaz(p.birim, p.verilen)}</td></tr>)}</tbody></table></div>}
    </>}
    {!veri && !hata ? <p className="aciklama">Açık borç özeti yükleniyor…</p> : veri && !hata && (birimler.length ? <div className="tablo-kaydir"><table className="tablo cari-kalan-borclar"><caption>Kalan borç ve eşleştirme</caption><thead><tr><th>Birim</th><th className="sag">Bize kalan borç</th><th className="sag">Bizim açık borcumuz / avans</th><th className="sag">Eşleşen alacak</th></tr></thead><tbody>
      {birimler.map(b => <tr key={b}><td>{BIRIMLER[b].ad}</td><td className="sag tutar">{miktarYaz(b, toplam(b, a => D(a.kalan).gt(0), 'kalan').toString())}</td><td className="sag">{miktarYaz(b, toplam(b, a => D(a.kalan).lt(0), 'kalan').toString())}</td><td className="sag">{miktarYaz(b, toplam(b, a => D(a.miktar).gt(0), 'eslesen').toString())}</td></tr>)}
    </tbody></table></div> : <p className="aciklama">Bu kişiye ait açık cari hareket yok.</p>)}
    <p className="aciklama">Birimler ayrı izlenir. Net bakiye sıfır olsa da eşleşmemiş borç ve avans bulunabilir. Mahsup, tahsilatın hangi borcu kapattığını belirler.</p>
  </div>;
}
