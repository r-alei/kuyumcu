// Cariler (defter): müşteri/toptancı kartları, çok birimli bakiye, ekstre ve al/ver.
import { useState } from 'react';
import { D } from '../../shared/sayi';
import { BIRIMLER, BIRIM_KODLARI, FIS_TURLERI, PARA_BIRIMLERI, ZIYNET_BIRIMLERI, type UrunDurumlu, type BirimKod, type Cari, type CariTur, type FisTur } from '../../shared/tipler';
import { api } from '../api';
import { HesapSecimi } from '../HesapSecimi';
import { CariMutabakatPaneli } from '../CariMutabakatPaneli';
import { Alan, Baslik, Bos, miktarYaz, useBildirim, useDurum, useVeri, zamanYaz } from '../ortak';

type CariBakiyeli = Cari & { bakiye: Partial<Record<BirimKod, string>> };
interface Ekstre {
  cari: Cari;
  bakiye: Partial<Record<BirimKod, string>>;
  hareketler: { fisId: string; fisNo: number; fisTur: FisTur; zaman: string; birim: BirimKod; miktar: string; bakiye: string; aciklama: string; iptal: boolean }[];
}
const TURLER: Record<CariTur, string> = { musteri: 'Müşteri', toptanci: 'Toptancı', ikisi: 'Müşteri + toptancı' };

function BakiyeRozetleri({ bakiye }: { bakiye: Partial<Record<BirimKod, string>> }) {
  const g = Object.entries(bakiye) as [BirimKod, string][];
  if (!g.length) return <span className="rozet notr">Hesap kapalı</span>;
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
  const gorunen = (liste.veri ?? []).filter((c) => !q || c.ad.toLocaleLowerCase('tr-TR').includes(q) || c.telefon.includes(q));

  return (
    <>
      <Baslik
        baslik="Cariler"
        sag={
          <button className="birincil" onClick={() => setYeni({ ad: '', telefon: '', tur: 'musteri', notlar: '' })}>
            + Yeni cari
          </button>
        }
      />

      {yeni && (
        <form className="panel" onSubmit={cariKaydet}>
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

      <div className="iki-kolon genis-sag">
        <section className="panel">
          <input className="arama tam" placeholder="Ad veya telefon ara…" value={arama} onChange={(e) => setArama(e.target.value)} />
          {liste.hata ? (
            <div className="uyari" role="alert"><p>{liste.hata}</p><button onClick={liste.yenile}>Tekrar dene</button></div>
          ) : liste.veri === null ? (
            <p>Cariler yükleniyor…</p>
          ) : !gorunen.length ? (
            <Bos>Cari yok.</Bos>
          ) : (
            <ul className="cari-listesi">
              {gorunen.map((c) => (
                <li key={c.id} className={c.id === secili ? 'aktif' : ''} onClick={() => setSecili(c.id)}>
                  <div>
                    <strong>{c.ad}</strong>
                    <small>
                      {TURLER[c.tur]}
                      {c.telefon && ` · ${c.telefon}`}
                    </small>
                  </div>
                  <BakiyeRozetleri bakiye={c.bakiye} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>{secili ? <CariDetay id={secili} key={secili} onDegisti={liste.yenile} onDuzenle={(c) => setYeni(c)} /> : <div className="panel"><Bos>Soldan bir cari seçin.</Bos></div>}</section>
      </div>
    </>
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
  const ekstre = useVeri(() => api<Ekstre>(`/cariler/${id}`), [id]);
  const stok = useVeri(() => api<UrunDurumlu[]>('/urunler'), [id]);
  const [f, setF] = useState<AlVerForm>({ yon: 'al', tur: 'para', birim: 'TRY', miktar: '', yontem: 'nakit', ayar: '22', milyem: '', aciklama: '' });
  const [gonder, setGonder] = useState(false);

  if (!ekstre.veri) return <div className="panel">{ekstre.hata ?? 'Yükleniyor…'}</div>;
  const { cari, bakiye, hareketler } = ekstre.veri;
  const ayarSatiri = durum?.ayarlar.ayarlar.find((a) => a.ayar === f.ayar);
  const varsayilanMilyem = f.yon === 'al' ? ayarSatiri?.hurdaMilyem : ayarSatiri?.milyem;
  const birimler: readonly BirimKod[] = f.tur === 'para' ? PARA_BIRIMLERI : ['HAS', ...ZIYNET_BIRIMLERI];

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    setGonder(true);
    try {
      const fis = await api('/fis/cari', {
        govde: { hesapId:f.tur==='para'?f.hesapId:undefined,cariId: id, yon: f.yon, tur: f.tur, birim: f.tur === 'hurda' ? undefined : f.birim, miktar: f.miktar, yontem: f.yontem, ayar: f.ayar, stokUrunId: f.stokUrunId || undefined, milyem: f.yon === 'ver' && f.tur === 'hurda' ? undefined : f.milyem || undefined, aciklama: f.aciklama },
      });
      bildir(`Fiş #${fis.no} kaydedildi.`);
      setF({ ...f, miktar: '', aciklama: '', milyem: '' });
      ekstre.yenile();
      stok.yenile();
      onDegisti();
    } catch (err) {
      bildir((err as Error).message, 'hata');
    } finally {
      setGonder(false);
    }
  }

  return (
    <>
      <div className="panel">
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
        <div className="bakiye-kartlari">
          {(Object.entries(bakiye) as [BirimKod, string][]).map(([b, m]) => (
            <div key={b} className={`bakiye-karti ${D(m).gt(0) ? 'alacak' : 'borc'}`}>
              <span>{BIRIMLER[b].ad}</span>
              <strong>{miktarYaz(b, D(m).abs().toString())}</strong>
              <small>{D(m).gt(0) ? 'Bize borçlu' : 'Biz borçluyuz'}</small>
            </div>
          ))}
          {!Object.keys(bakiye).length && <Bos>Bakiye yok, hesap kapalı.</Bos>}
        </div>
      </div>

      <CariMutabakatPaneli id={id} surum={hareketler.length} onDegisti={() => { ekstre.yenile(); onDegisti(); }} />
      <CariAcilisForm id={id} onDegisti={() => { ekstre.yenile(); onDegisti(); }} />
      <form className="panel" onSubmit={kaydet}>
        <h2>Al / ver</h2>
        <div className="secenekler buyuk-secenek">
          <label className={f.yon === 'al' ? 'secili' : ''}>
            <input type="radio" checked={f.yon === 'al'} onChange={() => setF({ ...f, yon: 'al' })} /> AL <small>Cariden aldık: tahsilat, emanet, mal</small>
          </label>
          <label className={f.yon === 'ver' ? 'secili' : ''}>
            <input type="radio" checked={f.yon === 'ver'} onChange={() => setF({ ...f, yon: 'ver' })} /> VER <small>Cariye verdik: ödeme, emanet iadesi</small>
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
                <option value="banka">Banka / kart / havale</option>
              </select>
            </Alan>
          )}
          {f.tur==='para'&&<Alan etiket="Para hesabı"><HesapSecimi tur={f.yontem==='banka'?'banka':'kasa'} birim={f.birim} value={f.hesapId} onChange={hesapId=>setF({...f,hesapId})}/></Alan>}
          <Alan etiket="Açıklama">
            <input value={f.aciklama} onChange={(e) => setF({ ...f, aciklama: e.target.value })} placeholder="Örn. emanet, borç ödemesi" />
          </Alan>
        </div>
        <div className="dugmeler sag">
          <button className="birincil" disabled={gonder}>
            {f.yon === 'al' ? 'Aldım' : 'Verdim'} · kaydet
          </button>
        </div>
      </form>

      <div className="panel">
        <h2>Ekstre</h2>
        {!hareketler.length ? (
          <Bos>Hareket yok.</Bos>
        ) : (
          <table className="tablo">
            <thead>
              <tr>
                <th>Fiş</th>
                <th>Açıklama</th>
                <th className="sag">Hareket</th>
                <th className="sag">Bakiye</th>
              </tr>
            </thead>
            <tbody>
              {[...hareketler].reverse().map((h, i) => (
                <tr key={i} className={h.iptal ? 'soluk' : ''}>
                  <td>
                    #{h.fisNo}
                    <small>{zamanYaz(h.zaman)}</small>
                  </td>
                  <td>
                    {h.aciklama}
                    <small>{FIS_TURLERI[h.fisTur]}{h.iptal ? ' · iptal edildi' : ''}</small>
                  </td>
                  <td className={`sag ${D(h.miktar).gt(0) ? '' : 'yesil-yazi'}`}>{miktarYaz(h.birim, h.miktar)}</td>
                  <td className="sag">{miktarYaz(h.birim, h.bakiye)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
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
  return <details className="panel"><summary>Önceki dönemden cari açılış bakiyesi</summary>
    <p className="aciklama">Önceden var olan alacak veya borcu devreder. Kasa, banka ve fiziksel stok bakiyesini değiştirmez. Düzeltme, fişi iptal ederek yapılır.</p>
    <form onSubmit={kaydet}><div className="izgara">
      <Alan etiket="Yön"><select value={f.yon} onChange={e => setF({ ...f, yon: e.target.value })}><option value="alacak">Bize borçlu (alacak)</option><option value="borc">Biz borçluyuz (borç)</option></select></Alan>
      <Alan etiket="Birim"><select value={f.birim} onChange={e => setF({ ...f, birim: e.target.value })}>{BIRIM_KODLARI.map(b => <option key={b} value={b}>{BIRIMLER[b].ad}</option>)}</select></Alan>
      <Alan etiket="Miktar"><input required inputMode="decimal" value={f.miktar} onChange={e => setF({ ...f, miktar: e.target.value })} /></Alan>
      <Alan etiket="Devir açıklaması"><input required maxLength={500} value={f.aciklama} onChange={e => setF({ ...f, aciklama: e.target.value })} /></Alan>
    </div><div className="dugmeler sag"><button disabled={mesgul} className="birincil">Açılışı kaydet</button></div></form>
  </details>;
}
