import { RenkliSimge } from '../Simge';
// Kasa: güncel bakiye, gelir/gider/açılış, gün sonu ve sayım karşılaştırması.
import { useEffect, useState } from 'react';
import { KASA_TURLERI, type KasaGirdisi } from '../../shared/fis';
import { D, hassasiyetKontrol, negatifOlmayan } from '../../shared/sayi';
import { BIRIMLER, PARA_BIRIMLERI, type BirimKod } from '../../shared/tipler';
import { api } from '../api';
import type { ParaHesabi } from '../../shared/paraHesabi';
import { Alan, Baslik, Bos, miktarYaz, tlYaz, useBildirim, useVeri } from '../ortak';

interface GunSonu {
  hesapAdlari:Record<string,string>;
  guncelAnaKasa:Partial<Record<BirimKod,string>>;
  tarih: string;
  hesaplar: Record<string, Partial<Record<BirimKod, { giris: string; cikis: string; net: string }>>>;
  satisAdedi: number;
  satisToplam: string;
  brutSatisToplam: string;
  iptalSatisToplam: string;
  iadeSatisToplam: string;
  iptalAdedi: number;
  fisAdedi: number;
  tarihSonuKasa:Partial<Record<BirimKod,string>>;
  tarihSonuBanka:Partial<Record<BirimKod,string>>;
  guncelKasa: Partial<Record<BirimKod, string>>;
  guncelBanka: Partial<Record<BirimKod, string>>;
}

const bugun = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});

export function Kasa() {
  const bildir = useBildirim();
  const [tarih, setTarih] = useState(bugun());
  const gs = useVeri(() => api<GunSonu>(`/gunsonu?tarih=${tarih}`), [tarih]);
  const [f, setF] = useState<KasaGirdisi>({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '', aciklama: '' });
  const [surum,setSurum]=useState(0);
  const hesaplar=useVeri(()=>api<ParaHesabi[]>('/para-hesaplari'),[surum]);
  const [sayilan, setSayilan] = useState('');
  const [sayimAciklama, setSayimAciklama] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const [hareketAcik, setHareketAcik] = useState(false);
  useEffect(() => { setSayilan(''); setSayimAciklama(''); }, [tarih]);

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (mesgul) return;
    setMesgul(true);
    try {
      const fis = await api('/fis/kasa', { govde: f });
      bildir(`Fiş #${fis.no} kaydedildi.`);
      setF({ ...f, miktar: '', aciklama: '' });
      gs.yenile();setSurum(s=>s+1);
    } catch (err) {
      bildir((err as Error).message, 'hata');
    } finally { setMesgul(false); }
  }

  const g = gs.veri?.tarih === tarih && !gs.hata ? gs.veri : null;
  const beklenenTl = D(g?.guncelAnaKasa.TRY ?? '0');
  const sayimKontrol = (() => {
    if (!sayilan) return { miktar: null, hata: null };
    try { return { miktar: hassasiyetKontrol(negatifOlmayan(sayilan, 'Sayılan tutar'), 2, 'Sayılan tutar'), hata: null }; }
    catch (err) { return { miktar: null, hata: (err as Error).message }; }
  })();
  const fark = sayimKontrol.miktar?.minus(beklenenTl) ?? null;

  async function farkiIsle() {
    if(tarih!==bugun()){bildir('Sayım farkı bugüne yazılır; önce bugünü seçin.','hata');return;}
    if (mesgul || !g || !fark || fark.isZero()) return;
    if (!sayimAciklama.trim()) { bildir('Sayım farkı için gerekçe yazın.', 'hata'); return; }
    setMesgul(true);
    try {
      await api('/fis/kasa', { govde: { tur: 'duzeltme', hesap: 'KASA', birim: 'TRY', miktar: fark.toFixed(2), beklenenBakiye: beklenenTl.toFixed(2), aciklama: `Kasa sayımı (${tarih}) · ${sayimAciklama.trim()}` } });
      bildir('Sayım farkı kasaya işlendi.');
      setSayilan('');
      setSayimAciklama('');
      gs.yenile();setSurum(s=>s+1);
    } catch (err) {
      bildir((err as Error).message, 'hata');
      gs.yenile();
    } finally { setMesgul(false); }
  }

  return (
    <div className="muhasebe-sayfasi kasa-sayfasi">
      <Baslik baslik="Kasa ve gün sonu" sag={<button className="birincil" aria-expanded={hareketAcik} onClick={() => setHareketAcik(x => !x)}>{hareketAcik ? 'Hareket formunu kapat' : '+ Kasa hareketi'}</button>} />
      <div className="muhasebe-arac-cubugu" role="group" aria-label="Gün sonu araçları"><label>Rapor tarihi<input aria-label="Gün sonu tarihi" type="date" value={tarih} disabled={mesgul} onChange={(e) => setTarih(e.target.value)} /></label><button type="button" disabled={mesgul || tarih === bugun()} onClick={() => setTarih(bugun())}>Bugün</button><button type="button" disabled={mesgul} onClick={gs.yenile}>Yenile</button><span>{tarih === bugun() ? 'Bugünün hareketleri' : 'Seçilen tarihteki defter bakiyesi'}</span><div className="arac-kisa-yollar"><a className="muhasebe-kisa-yol" href="#/fisler">Fiş geçmişi</a><a className="muhasebe-kisa-yol" href="#/kapanis">Dönem kapanışı</a></div></div>
      {gs.hata && <div className="uyari" role="alert">{gs.hata}<button onClick={gs.yenile}>Tekrar dene</button></div>}
      {!g && !gs.hata && <p className="muhasebe-yuzey" role="status">Gün sonu raporu yükleniyor…</p>}

      {g && (
        <div className="muhasebe-ozet-grid">
          <section className="muhasebe-ozet-karti altin"><RenkliSimge ad="kasa" /><span>Kasa bakiyesi · {tarih}</span><strong>{tlYaz(g.tarihSonuKasa.TRY ?? '0')}</strong><div className="muhasebe-doviz">{PARA_BIRIMLERI.filter(b => b !== 'TRY').map(b => <span key={b}>{miktarYaz(b, g.tarihSonuKasa[b] ?? '0')}</span>)}</div></section>
          <section className="muhasebe-ozet-karti"><RenkliSimge ad="banka" ton="mavi" /><span>Banka bakiyesi · {tarih}</span><strong>{tlYaz(g.tarihSonuBanka.TRY ?? '0')}</strong><div className="muhasebe-doviz">{PARA_BIRIMLERI.filter(b => b !== 'TRY').map(b => <span key={b}>{miktarYaz(b, g.tarihSonuBanka[b] ?? '0')}</span>)}</div></section>
          <section className="muhasebe-ozet-karti"><RenkliSimge ad="kurlar" ton="yesil" /><span>Net satış · {g.satisAdedi} satış</span><strong>{tlYaz(g.satisToplam)}</strong><small>Brüt {tlYaz(g.brutSatisToplam)} · İptal {tlYaz(g.iptalSatisToplam)} · İade {tlYaz(g.iadeSatisToplam)}</small></section>
          <section className="muhasebe-ozet-karti"><RenkliSimge ad="fisler" ton="mor" /><span>Kaydedilen işlemler</span><strong>{g.fisAdedi} fiş</strong><a href="#/fisler">İşlem geçmişine git →</a></section>
        </div>
      )}

      <div className={`kasa-calisma${hareketAcik ? ' hareket-acik' : ''}`}>
        <div>
        {g && <section className="panel muhasebe-yuzey">
          <div className="bolum-baslik"><h2 className="simgeli-baslik"><RenkliSimge ad="transfer" ton="mavi" />Hesap hareketleri</h2><span className="rozet notr">{tarih}</span></div>
          {!Object.keys(g.hesaplar).length ? (
            <Bos>Bu tarihte kasa/banka hareketi yok.</Bos>
          ) : (
            <div className="tablo-kaydir"><table className="tablo">
              <thead>
                <tr>
                  <th>Hesap</th>
                  <th className="sag">Giriş</th>
                  <th className="sag">Çıkış</th>
                  <th className="sag">Net</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(g.hesaplar).flatMap(([hesap, birimler]) =>
                  (Object.entries(birimler) as [BirimKod, { giris: string; cikis: string; net: string }][]).map(([b, x]) => (
                    <tr key={hesap + b}>
                      <td>
                        {g.hesapAdlari[hesap]??hesap} <small>{BIRIMLER[b].ad}</small>
                      </td>
                      <td className="sag">{miktarYaz(b, x.giris)}</td>
                      <td className="sag">{miktarYaz(b, x.cikis)}</td>
                      <td className="sag tutar">{miktarYaz(b, x.net)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table></div>
          )}
        </section>}
        {g && <section className="panel muhasebe-yuzey kasa-sayim"><div className="bolum-baslik"><h2 className="simgeli-baslik"><RenkliSimge ad="sayim" />Ana kasa sayımı</h2><span className="rozet notr">Bugün · TL</span></div>
          {tarih !== bugun() ? <p className="aciklama">Geçmiş gün raporu açık. Güncel ana kasayı saymak için <button type="button" onClick={() => setTarih(bugun())}>Bugünü seç</button></p> : <>
            <div className="kasa-sayim-ozet"><span>Defterdeki nakit<strong>{tlYaz(beklenenTl.toFixed(2))}</strong></span><span>Sayım farkı<strong className={fark?.isZero() ? 'yesil-yazi' : 'kirmizi-yazi'}>{fark ? tlYaz(fark.toFixed(2)) : '—'}</strong></span></div>
            <form onSubmit={e => { e.preventDefault(); void farkiIsle(); }}><fieldset disabled={mesgul}><div className="izgara"><Alan etiket="Sayılan nakit (TL)"><input inputMode="decimal" required value={sayilan} onChange={e => setSayilan(e.target.value)} placeholder="Kasadaki gerçek tutar" /></Alan><Alan etiket="Farkın gerekçesi"><input required maxLength={400} value={sayimAciklama} onChange={e => setSayimAciklama(e.target.value)} placeholder="Farkı deftere yazacaksanız belirtin" /></Alan></div>
              {sayimKontrol.hata && <p className="uyari" role="alert">{sayimKontrol.hata}</p>}
              <div className="muhasebe-form-alt"><span>Farkı işlemek gerekçeli düzeltme fişi oluşturur.</span><button disabled={!fark || fark.isZero() || !sayimAciklama.trim()} className="birincil">{mesgul ? 'Kaydediliyor…' : 'Sayım farkını işle'}</button></div></fieldset></form>
          </>}
        </section>}
        </div>
        {hareketAcik && <form className="panel muhasebe-yuzey kasa-hareket-formu" onSubmit={kaydet}>
          <div className="bolum-baslik"><h2>Kasa hareketi</h2><span className="rozet notr">Bugün · {bugun()}</span></div><p className="aciklama">Açılış ve gerekçeli düzeltme kaydedin. İşletme gelir ve giderleri <a href="#/giderler">Gelir ve giderler</a> ekranındadır.</p>
          <fieldset disabled={mesgul || !hesaplar.veri || !!hesaplar.hata}>
          <div className="izgara">
            <Alan etiket="Tür">
              <select value={f.tur} onChange={(e) => setF({ ...f, tur: e.target.value as KasaGirdisi['tur'] })}>
                {(Object.keys(KASA_TURLERI).filter(t=>t==='acilis'||t==='duzeltme') as (keyof typeof KASA_TURLERI)[]).map((t) => (
                  <option key={t} value={t}>
                    {KASA_TURLERI[t]}
                  </option>
                ))}
              </select>
            </Alan>
            <Alan etiket="Hesap">
              <select required value={f.hesap} onChange={e=>{const h=hesaplar.veri?.find(h=>h.id===e.target.value);setF({...f,hesap:e.target.value,birim:h?.birimler.includes(f.birim as any)?f.birim:h?.birimler[0]??'TRY',miktar:''});}}>
                <option value="">Hesap seçin</option>
                {(hesaplar.veri??[]).filter(h=>h.aktif).map(h=><option key={h.id} value={h.id}>{h.ad}</option>)}
              </select>
            </Alan>
            <Alan etiket="Birim">
              <select value={f.birim} onChange={(e) => setF({ ...f, birim: e.target.value as BirimKod })}>
                {(hesaplar.veri?.find(h=>h.id===f.hesap)?.birimler??PARA_BIRIMLERI).map((b) => (
                  <option key={b} value={b}>
                    {BIRIMLER[b].ad}
                  </option>
                ))}
              </select>
            </Alan>
            <Alan etiket="Miktar" ipucu={f.tur === 'duzeltme' ? 'Eksiltmek için başına − yazın' : undefined}>
              <input value={f.miktar} onChange={(e) => setF({ ...f, miktar: e.target.value })} required inputMode="decimal" />
            </Alan>
            <Alan etiket="Açıklama">
              <input maxLength={500} value={f.aciklama} onChange={(e) => setF({ ...f, aciklama: e.target.value })} required placeholder="Örn. ilk açılış, sayım farkı gerekçesi" />
            </Alan>
          </div>
          <div className="muhasebe-form-alt"><span>Yeni hareket bugünün defterine yazılır.</span><button className="birincil">{mesgul ? 'Kaydediliyor…' : 'Hareketi kaydet'}</button></div>
          </fieldset>{hesaplar.hata && <div className="uyari" role="alert">{hesaplar.hata}<button type="button" onClick={hesaplar.yenile}>Hesapları tekrar yükle</button></div>}
        </form>}
      </div>
    </div>
  );
}
