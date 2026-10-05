import { useState } from 'react';
import { D, sayi } from '../../shared/sayi';
import { BIRIMLER, FIYAT_YONTEMLERI, type Cari, type Fis, type FiyatYontemi, type UrunDurumlu } from '../../shared/tipler';
import type { MalAlisGirdisi, MalAlisKalemi } from '../../shared/malAlisi';
import { api } from '../api';
import { HesapSecimi } from '../HesapSecimi';
import { Alan, Baslik, miktarYaz, tlYaz, useBildirim, useDurum, useVeri } from '../ortak';

const yeniSatir = (): MalAlisKalemi & { anahtar: string } => ({ anahtar: crypto.randomUUID(), ad: '', barkod: '', grupId: 'bilezik', ayar: '22', gram: '', yontem: null, deger: null, bedel: '', iscilik: '0' });
const oku = (v: string) => { try { return sayi(v, 'Önizleme'); } catch { return D(0); } };

export function MalAlisi() {
  const { durum } = useDurum(); const bildir = useBildirim();
  const cariler = useVeri(() => api<Cari[]>('/cariler'), []);
  const stoklar = useVeri(() => api<UrunDurumlu[]>('/urunler'), []);
  const [hurda, setHurda] = useState({ ayar: '22', milyem: '916' });
  const [partiMesgul, setPartiMesgul] = useState(false);
  const [cariId, setCariId] = useState(''); const [birim, setBirim] = useState<MalAlisGirdisi['birim']>('TRY');
  const [satirlar, setSatirlar] = useState([yeniSatir()]);
  const [odemeHesapId,setOdemeHesapId]=useState<string|undefined>();const [masrafHesapId,setMasrafHesapId]=useState<string|undefined>();
  const [odeme, setOdeme] = useState('0'); const [odemeYontemi, setOdemeYontemi] = useState<'nakit' | 'banka'>('nakit');
  const [masrafTL, setMasrafTL] = useState('0'); const [masrafHesap, setMasrafHesap] = useState<'KASA' | 'BANKA'>('KASA');
  const [belgeNo, setBelgeNo] = useState(''); const [aciklama, setAciklama] = useState('');
  const [mesgul, setMesgul] = useState(false); const [sonuc, setSonuc] = useState<Fis | null>(null);
  if (!durum) return null;
  const { ayarlar } = durum;
  const toplam = satirlar.reduce((a, k) => a.plus(oku(k.bedel)).plus(oku(k.iscilik)), D(0));
  const degistir = (anahtar: string, g: Partial<MalAlisKalemi>) => setSatirlar(eski => eski.map(k => k.anahtar === anahtar ? { ...k, ...g } : k));
  async function kaydet(e: React.FormEvent) {
    e.preventDefault(); setMesgul(true);
    try {
      const govde: MalAlisGirdisi = {odemeHesapId:birim==='HAS'?undefined:odemeHesapId,masrafHesapId, cariId, birim, odeme, odemeYontemi, masrafTL, masrafHesap, belgeNo, aciklama,
        kalemler: satirlar.map(({ anahtar: _anahtar, ...k }) => ({ ...k, barkod: k.barkod || undefined })) };
      const f = await api<Fis>('/fis/mal-alis', { govde });
      setSonuc(f); setSatirlar([yeniSatir()]); setOdeme('0'); setMasrafTL('0'); setBelgeNo(''); setAciklama('');
      bildir(`Mal alışı #${f.no} kaydedildi. Stok ve tedarikçi defteri güncellendi.`);
    } catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }
  return <>
    <Baslik ust="TEDARİK" baslik="Mal alışı" aciklama="Tekil ürün ve mevcut ziynet/has/hurda partilerini alın. Bedel ve işçilik satırın toplamıdır; ortak TL masrafı maliyete dağıtılır." />
    <details className="panel"><summary>Yeni hurda partisi tanımla</summary><p className="aciklama">Ayar ve gerçek milyemiyle boş bir stok partisi oluşturur. Miktar ve alış maliyeti aşağıdaki mal alışıyla kaydedilir.</p><form onSubmit={async e => { e.preventDefault(); setPartiMesgul(true); try { const u=await api<UrunDurumlu>('/stok-partileri/hurda',{govde:hurda}); stoklar.yenile(); bildir(`${u.ad} hazır; ürün satırından seçebilirsiniz.`); } catch(e) { bildir((e as Error).message,'hata'); } finally { setPartiMesgul(false); } }}><div className="izgara"><Alan etiket="Ayar"><select value={hurda.ayar} onChange={e=>setHurda({...hurda,ayar:e.target.value})}>{ayarlar.ayarlar.map(a=><option key={a.ayar} value={a.ayar}>{a.ayar} ayar</option>)}</select></Alan><Alan etiket="Gerçek milyem"><input required inputMode="decimal" value={hurda.milyem} onChange={e=>setHurda({...hurda,milyem:e.target.value})}/></Alan></div><button disabled={partiMesgul}>Partiyi tanımla</button></form></details>
    <form onSubmit={kaydet}><fieldset disabled={mesgul} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
      <section className="panel"><div className="izgara">
        <Alan etiket="Tedarikçi"><select required value={cariId} onChange={e => setCariId(e.target.value)}><option value="">Toptancı seçin</option>{(cariler.veri ?? []).filter(c => c.tur !== 'musteri').map(c => <option key={c.id} value={c.id}>{c.ad}</option>)}</select></Alan>
        <Alan etiket="Alış ve borç birimi"><select value={birim} onChange={e => { setOdemeHesapId(undefined);setBirim(e.target.value as typeof birim); setOdeme('0'); if (e.target.value === 'HAS') setOdemeYontemi('nakit'); }}>
          {(['TRY', 'USD', 'EUR', 'HAS'] as const).map(b => <option key={b} value={b}>{BIRIMLER[b].ad}</option>)}</select></Alan>
        <Alan etiket="Tedarikçi belge no"><input maxLength={500} value={belgeNo} onChange={e => setBelgeNo(e.target.value)} /></Alan>
        <Alan etiket="Açıklama"><input required maxLength={500} value={aciklama} onChange={e => setAciklama(e.target.value)} placeholder="Örn. Ekim vitrin alışı" /></Alan>
      </div><p className="aciklama">{birim === 'TRY' ? 'TL maliyeti doğrudan kaydedilir.' : 'Maliyet, alış anındaki geçerli satış kuruyla TL’ye çevrilir; borç seçilen birimde kalır.'}</p>
        <p className="aciklama">Partilerde FIFO uygulanır: en eski fiziksel giriş önce kullanılır. Maliyeti bilinmeyen eski stok da sırada kalır.</p>
        {cariler.hata && <p className="kirmizi-yazi">{cariler.hata}</p>}
        {!cariler.hata && cariler.veri && !cariler.veri.some(c => c.tur !== 'musteri') && <p className="aciklama">Önce <a href="#/cariler">Cariler</a> bölümünde toptancı kartı oluşturun.</p>}
      </section>
      <section className="panel"><h2>Alınan ürünler</h2><div className="tablo-kaydir"><table className="tablo"><thead><tr><th>Ürün / barkod</th><th>Grup / ayar</th><th className="sag">Gram</th><th className="sag">Bedel / işçilik ({BIRIMLER[birim].kisa})</th><th>Satış yöntemi</th><th /></tr></thead><tbody>
        {satirlar.map(k => <tr key={k.anahtar}><td><select aria-label="Alınan stok türü" value={k.stokUrunId ?? ''} onChange={e => {
          const u = stoklar.veri?.find(u => u.id === e.target.value);
          degistir(k.anahtar, u ? { stokUrunId: u.id, miktar: '1', ad: u.ad, barkod: u.barkod, ayar: u.ayar || '', gram: '0', grupId: null, yontem: null, deger: null } : { stokUrunId: undefined, miktar: undefined, ad: '', barkod: '', ayar: '22', gram: '', grupId: 'bilezik' });
        }}><option value="">Yeni tekil ürün</option>{(stoklar.veri ?? []).filter(u => u.tur !== 'tekil').map(u => <option key={u.id} value={u.id}>{u.ad}</option>)}</select>
          <input aria-label="Ürün adı" disabled={!!k.stokUrunId} required maxLength={100} value={k.ad} onChange={e => degistir(k.anahtar, { ad: e.target.value })} placeholder="Ürün adı" /><input aria-label="Barkod" disabled={!!k.stokUrunId} maxLength={32} value={k.barkod} onChange={e => degistir(k.anahtar, { barkod: e.target.value })} placeholder="Barkod: boşsa otomatik" /></td>
          <td><select disabled={!!k.stokUrunId} aria-label="Ürün grubu" value={k.grupId ?? ''} onChange={e => degistir(k.anahtar, { grupId: e.target.value || null })}><option value="">Grupsuz</option>{ayarlar.gruplar.map(g => <option key={g.id} value={g.id}>{g.ad}</option>)}</select>
          <select disabled={!!k.stokUrunId} aria-label="Ayar" value={k.ayar} onChange={e => degistir(k.anahtar, { ayar: e.target.value })}>{ayarlar.ayarlar.map(a => <option key={a.ayar} value={a.ayar}>{a.ayar} ayar</option>)}</select></td>
          <td>{k.stokUrunId ? <><input aria-label="Parti miktarı" required inputMode="decimal" className="sag" value={k.miktar ?? '1'} onChange={e => degistir(k.anahtar, { miktar: e.target.value })} /><small>{stoklar.veri?.find(u => u.id === k.stokUrunId)?.tur === 'adet' ? 'adet' : 'gram'}</small></> : <input aria-label="Gram" required inputMode="decimal" className="sag" value={k.gram} onChange={e => degistir(k.anahtar, { gram: e.target.value })} />}</td>
          <td><input aria-label="Alış bedeli" required inputMode="decimal" className="sag" value={k.bedel} onChange={e => degistir(k.anahtar, { bedel: e.target.value })} placeholder="Mal bedeli" /><input aria-label="Alış işçiliği" required inputMode="decimal" className="sag" value={k.iscilik} onChange={e => degistir(k.anahtar, { iscilik: e.target.value })} placeholder="İşçilik" /></td>
          <td><select disabled={!!k.stokUrunId} aria-label="Satış yöntemi" value={k.yontem ?? ''} onChange={e => degistir(k.anahtar, { yontem: e.target.value ? e.target.value as FiyatYontemi : null })}><option value="">Grup yöntemi</option>{Object.entries(FIYAT_YONTEMLERI).map(([y, ad]) => <option key={y} value={y}>{ad}</option>)}</select><input disabled={!!k.stokUrunId} aria-label="Satış fiyat değeri" required={k.yontem === 'sabit'} inputMode="decimal" value={k.deger ?? ''} onChange={e => degistir(k.anahtar, { deger: e.target.value || null })} placeholder="Satış değeri (isteğe bağlı)" /></td>
          <td><button type="button" aria-label="Satırı kaldır" disabled={satirlar.length === 1 || mesgul} onClick={() => setSatirlar(s => s.filter(x => x.anahtar !== k.anahtar))}>×</button></td></tr>)}
      </tbody></table></div><button type="button" disabled={mesgul || satirlar.length >= 200} onClick={() => setSatirlar(s => [...s, yeniSatir()])}>+ Ürün satırı</button></section>
      <section className="panel"><h2>Ödeme ve ortak masraf</h2><div className="izgara">
        <Alan etiket={`Şimdi ödenen (${BIRIMLER[birim].kisa})`} ipucu="Ödenmeyen kısım tedarikçi borcu olarak kalır."><input required inputMode="decimal" value={odeme} onChange={e => setOdeme(e.target.value)} /></Alan>
        <Alan etiket="Ödeme yöntemi"><select value={odemeYontemi} onChange={e => {setOdemeHesapId(undefined);setOdemeYontemi(e.target.value as typeof odemeYontemi);}}><option value="nakit">{birim === 'HAS' ? 'Fiziksel has stoku' : 'Kasa'}</option>{birim !== 'HAS' && <option value="banka">Banka</option>}</select></Alan>
        {birim!=='HAS'&&<Alan etiket="Ödeme hesabı"><HesapSecimi tur={odemeYontemi==='banka'?'banka':'kasa'} birim={birim} value={odemeHesapId} onChange={setOdemeHesapId}/></Alan>}
        <Alan etiket="Ortak alış masrafı (TL)" ipucu="Ürünlerin toplam bedeline oranla maliyete eklenir; ayrıca gider olarak sayılmaz."><input required inputMode="decimal" value={masrafTL} onChange={e => setMasrafTL(e.target.value)} /></Alan>
        <Alan etiket="Masrafın ödendiği hesap"><select value={masrafHesap} onChange={e => {setMasrafHesapId(undefined);setMasrafHesap(e.target.value as typeof masrafHesap);}}><option value="KASA">Kasa</option><option value="BANKA">Banka</option></select></Alan>
        <Alan etiket="Masraf hesabı"><HesapSecimi tur={masrafHesap==='BANKA'?'banka':'kasa'} birim="TRY" value={masrafHesapId} onChange={setMasrafHesapId}/></Alan>
      </div><div className="liste-satir"><span>Mal + işçilik</span><strong>{miktarYaz(birim, toplam.toString())}</strong></div><div className="liste-satir"><span>Kalan tedarikçi borcu</span><strong>{miktarYaz(birim, toplam.minus(oku(odeme)).toString())}</strong></div><div className="liste-satir"><span>Maliyete eklenecek ortak masraf</span><strong>{tlYaz(oku(masrafTL).toString())}</strong></div>
        <div className="dugmeler sag"><button className="birincil" disabled={mesgul}>{mesgul ? 'Kaydediliyor…' : 'Mal alışını kaydet'}</button></div>
      </section>
    </fieldset></form>
    {sonuc && <section className="panel" role="status"><h2>Mal alışı #{sonuc.no} kaydedildi</h2><p>TL alış maliyeti: <strong>{tlYaz(String(sonuc.ozet.toplamTL))}</strong>. <a href="#/urunler">Ürünleri ve etiketleri aç</a> · <a href="#/fisler">Fişleri aç</a></p><table className="tablo"><thead><tr><th>Barkod</th><th>Ürün</th><th className="sag">Alış maliyeti</th></tr></thead><tbody>{(sonuc.ozet.satirlar as { urunId: string; barkod: string; ad: string; toplamTL: string }[]).map(k => <tr key={k.urunId}><td>{k.barkod}</td><td>{k.ad}</td><td className="sag">{tlYaz(k.toplamTL)}</td></tr>)}</tbody></table></section>}
  </>;
}
