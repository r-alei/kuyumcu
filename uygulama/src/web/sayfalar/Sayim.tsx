import { useEffect, useRef, useState } from 'react';
import type { Sayim as SayimT, SayimKarsilastirma } from '../../shared/sayim';
import type { UrunDurumlu } from '../../shared/tipler';
import { api } from '../api';
import { Alan, Baslik, Bos, Ekli, FormBolumu, gramYaz, useBildirim, useVeri, zamanYaz } from '../ortak';
import { Simge } from '../Simge';
import { TelefonBaglantisi } from '../TelefonBaglantisi';
import type { TelefonSonucu } from '../../shared/telefonOkuyucu';
import { KameraOkuyucuModal } from '../KameraOkuyucuModal';

const DURUM: Record<SayimT['durum'], { ad: string; sinif: string }> = {
  acik: { ad: 'Sürüyor', sinif: 'notr' },
  onaylandi: { ad: 'Onaylandı', sinif: 'alacak' },
  iptal: { ad: 'İptal', sinif: 'borc' },
};
const miktarYazi = (tur: string, v: string) => tur === 'adet' ? `${v} adet` : gramYaz(v, 3);
const farkYazi = (tur: string, v: string) => (Number(v) > 0 ? '+' : '') + miktarYazi(tur, v);

export function Sayim() {
  const liste = useVeri(() => api<SayimT[]>('/sayimlar'), []);
  const [secili, setSecili] = useState<string | null>(null);
  const acik = liste.veri?.find(s => s.durum === 'acik');
  const gosterilen = secili ?? acik?.id ?? null;
  if (gosterilen) return <SayimAyrinti key={gosterilen} id={gosterilen} onListe={() => { setSecili(null); liste.yenile(); }} onDegisti={liste.yenile} geriDonebilir={!!secili && secili !== acik?.id} />;
  return <>
    <Baslik baslik="Stok sayımı" />
    <YeniSayim onAcildi={liste.yenile} />
    <section className="panel">
      <h2>Geçmiş sayımlar</h2>
      {liste.hata && <p className="uyari">{liste.hata}</p>}
      {liste.veri && !liste.veri.length ? <Bos>Henüz sayım yapılmadı.</Bos> :
        <table className="tablo"><thead><tr><th>Sayım</th><th>Durum</th><th>Başlangıç</th><th className="sag">Kalem</th><th>Kapatan</th><th /></tr></thead><tbody>
          {(liste.veri ?? []).map(s => <tr key={s.id} className="tiklanir" onClick={() => setSecili(s.id)}>
            <td><strong>{s.ad}</strong>{s.aciklama && <small>{s.aciklama}</small>}</td>
            <td><span className={`rozet ${DURUM[s.durum].sinif}`}>{DURUM[s.durum].ad}</span></td>
            <td>{zamanYaz(s.acilis)}<small>{s.acanAd}</small></td>
            <td className="sag tutar">{s.kalemSayisi}</td>
            <td>{s.bitirenAd ?? '—'}{s.bitis && <small>{zamanYaz(s.bitis)}</small>}</td>
            <td className="sag"><button type="button" className="ikincil">Aç</button></td>
          </tr>)}
        </tbody></table>}
    </section>
  </>;
}

function YeniSayim({ onAcildi }: { onAcildi: () => void }) {
  const bildir = useBildirim();
  const [ad, setAd] = useState(() => `Sayım ${new Date().toLocaleDateString('tr-TR')}`);
  const [aciklama, setAciklama] = useState('');
  const [mesgul, setMesgul] = useState(false);
  async function ac(e: React.FormEvent) {
    e.preventDefault(); setMesgul(true);
    try { await api('/sayimlar', { govde: { ad, aciklama } }); bildir('Sayım başladı. Barkodları okutabilirsiniz.'); onAcildi(); }
    catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }
  return <form onSubmit={ac}>
    <FormBolumu no="+" baslik="Yeni sayım başlat" aciklama="Aynı anda tek sayım açık olabilir. Satış yapılabilir; okutulduktan sonra satılan ürün fark sayılmaz.">
      <div className="form-izgara uc">
        <Alan etiket="Sayım adı"><input required maxLength={100} value={ad} onChange={e => setAd(e.target.value)} /></Alan>
        <Alan etiket="Açıklama" istege><input maxLength={500} value={aciklama} onChange={e => setAciklama(e.target.value)} placeholder="Örn. Vitrin 1 ve kasa" /></Alan>
        <div className="alan" style={{ justifyContent: 'flex-end' }}><button className="birincil" disabled={mesgul} style={{ minHeight: 44 }}>Sayımı başlat</button></div>
      </div>
    </FormBolumu>
  </form>;
}

function SayimAyrinti({ id, onListe, onDegisti, geriDonebilir }: { id: string; onListe: () => void; onDegisti: () => void; geriDonebilir: boolean }) {
  const bildir = useBildirim();
  const [s, setS] = useState<SayimT | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const urunler = useVeri(() => api<UrunDurumlu[]>('/urunler'), []);
  useEffect(() => { api<SayimT>(`/sayimlar/${id}`).then(setS, e => setHata((e as Error).message)); }, [id]);
  if (hata) return <p className="uyari">{hata}</p>;
  if (!s) return null;
  const k = s.karsilastirma;
  const acik = s.durum === 'acik';
  return <>
    <Baslik baslik={s.ad}
      sag={<div className="dugmeler"><span className={`rozet ${DURUM[s.durum].sinif}`}>{DURUM[s.durum].ad}</span>{(geriDonebilir || !acik) && <button type="button" className="ikincil" onClick={onListe}>Sayım listesi</button>}</div>} />
    <div className="alis-duzen">
      <div>
        {acik && <Okutma s={s} onGuncel={y => { setS(y); onDegisti(); }} />}
        {acik && <PartiSayimi s={s} urunler={urunler.veri ?? []} onGuncel={setS} />}
        {k && <Farklar k={k} />}
        {s.sonuc && s.sonuc.duzeltmeFisleri.length > 0 && <FormBolumu baslik="Stoğa işlenen düzeltmeler" aciklama="Her fark ayrı stok düzeltme fişiyle yazıldı; gerekirse Fişler ekranından iptal edilebilir.">
          <table className="tablo"><thead><tr><th>Fiş</th><th>Ürün</th><th className="sag">Miktar</th></tr></thead><tbody>
            {s.sonuc.duzeltmeFisleri.map(f => <tr key={f.fisId}><td className="mono">#{f.no}</td><td>{f.ad}</td><td className="sag tutar">{f.miktar}</td></tr>)}
          </tbody></table>
        </FormBolumu>}
      </div>
      <Ozet s={s} onGuncel={y => { setS(y); onDegisti(); bildir(y.durum === 'onaylandi' ? 'Sayım onaylandı.' : 'Sayım iptal edildi.'); }} />
    </div>
  </>;
}

function Okutma({ s, onGuncel }: { s: SayimT; onGuncel: (s: SayimT) => void }) {
  const [barkod, setBarkod] = useState('');
  const [son, setSon] = useState<{ tur: 'tamam' | 'uyari' | 'hata'; metin: string } | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [kameraAcik, setKameraAcik] = useState(false);
  const girdi = useRef<HTMLInputElement>(null);
  const okutmaKilidi = useRef(false);
  useEffect(() => { girdi.current?.focus(); }, []);
  const tekiller = (s.kalemler ?? []).filter(x => x.tur === 'tekil');
  async function okut(e: React.FormEvent) {
    e.preventDefault(); if (!barkod.trim()) return;
    await barkoduSay(barkod.trim()); setBarkod(''); girdi.current?.focus();
  }
  async function barkoduSay(kod: string): Promise<TelefonSonucu> {
    if (okutmaKilidi.current) return { tamam: false, mesaj: 'Önceki sayım okutması bekleniyor.' };
    okutmaKilidi.current = true; setMesgul(true);
    try {
      const r = await api<{ urun: { ad: string; barkod: string }; stokta: boolean; sayim: SayimT }>(`/sayimlar/${s.id}/okut`, { govde: { barkod: kod } });
      setSon(r.stokta ? { tur: 'tamam', metin: `${r.urun.ad} sayıldı.` } : { tur: 'uyari', metin: `${r.urun.ad} sayıldı, ancak sistemde stokta görünmüyor.` });
      onGuncel(r.sayim);
      return { tamam: true, mesaj: r.stokta ? `${r.urun.ad} sayıldı.` : `${r.urun.ad} sayıldı; sistemde stokta görünmüyor.` };
    } catch (e) { setSon({ tur: 'hata', metin: (e as Error).message }); return { tamam: false, mesaj: (e as Error).message }; }
    finally { okutmaKilidi.current = false; setMesgul(false); }
  }
  async function sil(urunId: string) {
    try { onGuncel(await api<SayimT>(`/sayimlar/${s.id}/sil`, { govde: { urunId } })); } catch (e) { setSon({ tur: 'hata', metin: (e as Error).message }); }
  }
  return <FormBolumu no={1} baslik="Tekil ürünleri okutun" aciklama="Her parça bir kez sayılır. Okuyucu Enter gönderir; elle yazıp Enter’a da basabilirsiniz." sag={<span className="ipucu">{tekiller.length} okutuldu</span>}>
    <div className="dugmeler">
      <TelefonBaglantisi hedef={{ tur: 'sayim', sayimId: s.id }} hazir={!mesgul} okut={barkoduSay} />
      <button type="button" className="ikincil" disabled={mesgul} onClick={() => setKameraAcik(true)}>Kamerayla okut</button>
    </div>
    <KameraOkuyucuModal acik={kameraAcik} baslik="Stok sayımı için barkod / QR okut" onKapat={() => setKameraAcik(false)} onOkundu={kod => void barkoduSay(kod)} />
    <form className="barkod-formu" onSubmit={okut}>
      <Simge ad="barkod" />
      <input ref={girdi} value={barkod} onChange={e => setBarkod(e.target.value)} placeholder="Barkod okutun" aria-label="Sayım barkodu" autoComplete="off" disabled={mesgul} />
      <button className="birincil" disabled={mesgul || !barkod.trim()}>Say <Simge ad="ok" /></button>
    </form>
    {son && <p className={`okutma-sonuc ${son.tur}`} role="status"><Simge ad={son.tur === 'tamam' ? 'tik' : 'bilgi'} />{son.metin}</p>}
    {tekiller.length > 0 && <table className="tablo orta" style={{ marginTop: 18 }}><thead><tr><th>Barkod</th><th>Ürün</th><th>Saat</th><th /></tr></thead><tbody>
      {tekiller.slice(0, 60).map(x => <tr key={x.urunId}><td className="mono">{x.barkod}</td><td>{x.ad}</td><td>{new Date(x.zaman).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}<small>{x.kullaniciAd}</small></td>
        <td className="sag"><button type="button" className="simge-dugme" aria-label={`${x.ad} sayımdan çıkar`} title="Sayımdan çıkar" onClick={() => void sil(x.urunId)}><Simge ad="sil" /></button></td></tr>)}
    </tbody></table>}
    {tekiller.length > 60 && <p className="alan-ipucu">Son 60 okutma gösteriliyor; karşılaştırma tüm okutmaları kapsar.</p>}
  </FormBolumu>;
}

function PartiSayimi({ s, urunler, onGuncel }: { s: SayimT; urunler: UrunDurumlu[]; onGuncel: (s: SayimT) => void }) {
  const bildir = useBildirim();
  const [hepsi, setHepsi] = useState(false);
  const sayilan = new Map((s.kalemler ?? []).filter(x => x.tur !== 'tekil').map(x => [x.urunId, x]));
  const tumPartiler = urunler.filter(u => u.tur !== 'tekil');
  const partiler = hepsi ? tumPartiler : tumPartiler.filter(u => Number(u.miktar) !== 0 || sayilan.has(u.id));
  const farklar = new Map((s.karsilastirma?.partiler ?? []).map(p => [p.urunId, p]));
  const [taslak, setTaslak] = useState<Record<string, string>>({});
  async function kaydet(urunId: string) {
    const miktar = taslak[urunId];
    if (miktar === undefined || miktar.trim() === '') return;
    try { onGuncel(await api<SayimT>(`/sayimlar/${s.id}/miktar`, { govde: { urunId, miktar: miktar.trim() } })); setTaslak(t => { const { [urunId]: _x, ...kalan } = t; return kalan; }); }
    catch (e) { bildir((e as Error).message, 'hata'); }
  }
  return <FormBolumu no={2} baslik="Parti, has ve ziynet miktarları" aciklama="Tartılan gramı veya sayılan adedi girin. Fark, girdiğiniz andaki sistem stokuna göre hesaplanır."
    sag={<label><input type="checkbox" checked={hepsi} onChange={e => setHepsi(e.target.checked)} />Stoksuzları da göster</label>}>
    {!partiler.length ? <Bos>Stokta parti veya ziynet yok. Sıfır stoklu bir kalemi saymak için “Stoksuzları da göster”i açın.</Bos> :
      <table className="tablo orta"><thead><tr><th>Kalem</th><th className="sag">Sistemde</th><th style={{ width: 220 }}>Sayılan</th><th className="sag">Fark</th></tr></thead><tbody>
        {partiler.map(u => {
          const k = sayilan.get(u.id); const f = farklar.get(u.id);
          const deger = taslak[u.id] ?? (k ? k.miktar.replace('.', ',') : '');
          return <tr key={u.id}>
            <td><strong>{u.ad}</strong><small className="mono">{u.barkod}</small></td>
            <td className="sag tutar">{miktarYazi(u.tur, u.miktar)}</td>
            <td><form onSubmit={e => { e.preventDefault(); void kaydet(u.id); }} style={{ display: 'flex', gap: 8 }}>
              <Ekli ek={u.tur === 'adet' ? 'adet' : 'g'}><input inputMode="decimal" aria-label={`${u.ad} sayılan`} value={deger} placeholder="—" onChange={e => setTaslak(t => ({ ...t, [u.id]: e.target.value }))} onBlur={() => void kaydet(u.id)} /></Ekli>
            </form></td>
            <td className={`sag tutar ${f && Number(f.fark) < 0 ? 'kirmizi-yazi' : f && Number(f.fark) > 0 ? 'yesil-yazi' : ''}`}>{f ? (Number(f.fark) === 0 ? 'Tutuyor' : farkYazi(u.tur, f.fark)) : <span className="ipucu">sayılmadı</span>}</td>
          </tr>;
        })}
      </tbody></table>}
  </FormBolumu>;
}

function Farklar({ k }: { k: SayimKarsilastirma }) {
  const Liste = ({ baslik, aciklama, satirlar, sinif }: { baslik: string; aciklama: string; satirlar: { urunId: string; ad: string; barkod: string; not?: string }[]; sinif: string }) => satirlar.length ? <div className="fark-grubu">
    <h3 className={sinif}>{baslik} <span>{satirlar.length}</span></h3><p className="alan-ipucu">{aciklama}</p>
    <table className="tablo"><tbody>{satirlar.map(x => <tr key={x.urunId}><td className="mono" style={{ width: 130 }}>{x.barkod}</td><td>{x.ad}{x.not && <small>{x.not}</small>}</td></tr>)}</tbody></table>
  </div> : null;
  const bos = !k.tekil.eksik.length && !k.tekil.fazla.length && !k.tekil.sonradanGirdi.length && !k.sayilmayanPartiler.length && !k.partiler.some(p => Number(p.fark) !== 0);
  return <FormBolumu no={3} baslik="Karşılaştırma" aciklama={`Sistem kayıtlarıyla ${zamanYaz(k.zaman)} itibarıyla karşılaştırıldı.`}>
    {bos ? <p className="okutma-sonuc tamam"><Simge ad="tik" />Fark yok: okutulan ve sayılan her şey sistemle tutuyor.</p> : <>
      <Liste baslik="Bulunamayan" sinif="kirmizi-yazi" aciklama="Sistemde stokta ama okutulmadı. Onayda düzeltme seçilirse stoktan düşülür." satirlar={k.tekil.eksik} />
      <Liste baslik="Fazla okutulan" sinif="kirmizi-yazi" aciklama="Okutuldu ama sistemde stokta değil (satılmış veya hiç girilmemiş olabilir). Otomatik stoğa alınmaz; fişini kontrol edin." satirlar={k.tekil.fazla} />
      <Liste baslik="Sayım başladıktan sonra giren" sinif="" aciklama="Sayım açıldıktan sonra stoğa girdi ve okutulmadı. Düzeltme yapılmaz." satirlar={k.tekil.sonradanGirdi} />
      {k.partiler.some(p => Number(p.fark) !== 0) && <div className="fark-grubu"><h3 className="kirmizi-yazi">Parti farkları <span>{k.partiler.filter(p => Number(p.fark) !== 0).length}</span></h3>
        <table className="tablo"><thead><tr><th>Kalem</th><th className="sag">Beklenen</th><th className="sag">Sayılan</th><th className="sag">Fark</th></tr></thead><tbody>
          {k.partiler.filter(p => Number(p.fark) !== 0).map(p => <tr key={p.urunId}><td>{p.ad}</td><td className="sag tutar">{miktarYazi(p.tur, p.beklenen)}</td><td className="sag tutar">{miktarYazi(p.tur, p.sayilan)}</td><td className="sag tutar">{farkYazi(p.tur, p.fark)}</td></tr>)}
        </tbody></table></div>}
      {k.sayilmayanPartiler.length > 0 && <div className="fark-grubu"><h3>Sayılmayan partiler <span>{k.sayilmayanPartiler.length}</span></h3><p className="alan-ipucu">Stokta miktarı olan ama bu sayımda girilmeyen kalemler. Düzeltme yapılmaz.</p>
        <table className="tablo"><tbody>{k.sayilmayanPartiler.map(p => <tr key={p.urunId}><td>{p.ad}</td><td className="sag tutar">{miktarYazi(p.tur, p.miktar)}</td></tr>)}</tbody></table></div>}
    </>}
  </FormBolumu>;
}

function Ozet({ s, onGuncel }: { s: SayimT; onGuncel: (s: SayimT) => void }) {
  const bildir = useBildirim();
  const k = s.karsilastirma;
  const [aciklama, setAciklama] = useState('Sayım kontrol edildi');
  const [farkAciklama, setFarkAciklama] = useState('');
  const [duzelt, setDuzelt] = useState(true);
  const [iptalNeden, setIptalNeden] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const partiFark = k?.partiler.filter(p => Number(p.fark) !== 0).length ?? 0;
  const tekilSayisi = (s.kalemler ?? []).filter(x => x.tur === 'tekil').length;
  async function gonder(yol: 'onay' | 'iptal', govde: object) {
    setMesgul(true);
    try { onGuncel(await api<SayimT>(`/sayimlar/${s.id}/${yol}`, { govde })); }
    catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }
  return <aside className="alis-ozet" aria-label="Sayım özeti">
    <h2>Sayım özeti</h2>
    <p className="ozet-tedarikci">{s.ad}</p>
    <div className="ozet-satir"><span>Okutulan tekil</span><strong>{tekilSayisi}</strong></div>
    <div className="ozet-satir"><span>Eşleşen</span><strong>{k?.tekil.eslesen.length ?? 0}</strong></div>
    <div className="ozet-satir borc"><span>Bulunamayan</span><strong>{k?.tekil.eksik.length ?? 0}</strong></div>
    <div className="ozet-satir borc"><span>Fazla okutulan</span><strong>{k?.tekil.fazla.length ?? 0}</strong></div>
    <div className="ozet-satir"><span>Sayılan parti</span><strong>{k?.partiler.length ?? 0}</strong></div>
    <div className="ozet-satir borc"><span>Farklı parti</span><strong>{partiFark}</strong></div>
    {s.durum === 'acik' ? <form onSubmit={e => { e.preventDefault(); void gonder('onay', { aciklama, farkAciklama, duzelt }); }} className="ozet-form">
      {k?.farkVar && <Alan etiket="Farkın gerekçesi"><textarea required maxLength={500} value={farkAciklama} onChange={e => setFarkAciklama(e.target.value)} placeholder="Örn. B vitrinindeki yüzük kayıp; has tartı farkı" /></Alan>}
      <Alan etiket="Onay notu"><input required maxLength={500} value={aciklama} onChange={e => setAciklama(e.target.value)} /></Alan>
      {k?.farkVar && <label className="ozet-onay"><input type="checkbox" checked={duzelt} onChange={e => setDuzelt(e.target.checked)} />Farkları stoğa işle (stok düzeltme fişi)</label>}
      <button className="kaydet" disabled={mesgul || !(s.kalemler ?? []).length}><Simge ad="tik" />{mesgul ? 'Kaydediliyor…' : 'Sayımı onayla'}</button>
      <details className="ozet-iptal"><summary>Sayımı iptal et</summary>
        <input maxLength={500} value={iptalNeden} onChange={e => setIptalNeden(e.target.value)} placeholder="İptal gerekçesi" aria-label="İptal gerekçesi" />
        <button type="button" className="tehlike" disabled={mesgul || !iptalNeden.trim()} onClick={() => void gonder('iptal', { aciklama: iptalNeden })}>İptal et</button>
      </details>
      <ul className="ozet-notlar"><li>Onaydan sonra sayım ve sonuçları değiştirilemez.</li><li>Fazla okutulan tekil ürün otomatik stoğa alınmaz.</li></ul>
    </form> : s.sonuc && <div className="ozet-sonuc">
      <div className="ozet-satir"><span>Kapatan</span><strong>{s.bitirenAd}</strong></div>
      <div className="ozet-satir"><span>Zaman</span><strong>{zamanYaz(s.bitis)}</strong></div>
      <div className="ozet-satir"><span>Stoğa işlendi</span><strong>{s.sonuc.duzeltildi ? `${s.sonuc.duzeltmeFisleri.length} fiş` : 'Hayır'}</strong></div>
      <ul className="ozet-notlar"><li>{s.sonuc.aciklama}</li>{s.sonuc.farkAciklama && <li>Fark: {s.sonuc.farkAciklama}</li>}</ul>
    </div>}
  </aside>;
}
