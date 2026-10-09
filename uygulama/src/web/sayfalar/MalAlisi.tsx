import { RenkliSimge } from '../Simge';
import { useState } from 'react';
import { D, sayi } from '../../shared/sayi';
import { BIRIMLER, FIYAT_YONTEMLERI, type Cari, type Fis, type FiyatYontemi, type UrunDurumlu } from '../../shared/tipler';
import type { MalAlisGirdisi, MalAlisKalemi } from '../../shared/malAlisi';
import { api } from '../api';
import { HesapSecimi } from '../HesapSecimi';
import { Alan, Baslik, Ekli, FormBolumu, Secenekler, gramYaz, miktarYaz, tlYaz, useBildirim, useDurum, useVeri } from '../ortak';
import { Simge } from '../Simge';

type Satir = MalAlisKalemi & { anahtar: string };
const yeniSatir = (): Satir => ({ anahtar: crypto.randomUUID(), ad: '', barkod: '', grupId: 'bilezik', ayar: '22', gram: '', yontem: null, deger: null, bedel: '', iscilik: '0' });
const oku = (v: string | undefined | null) => { try { return sayi(v ?? '', 'Önizleme'); } catch { return D(0); } };
const BIRIM_SECENEKLERI = (['TRY', 'USD', 'EUR', 'HAS'] as const).map(b => ({ deger: b, ad: b === 'TRY' ? 'TL' : b === 'HAS' ? 'Has' : BIRIMLER[b].kisa }));

export function MalAlisi() {
  const { durum } = useDurum(); const bildir = useBildirim();
  const cariler = useVeri(() => api<Cari[]>('/cariler'), []);
  const stoklar = useVeri(() => api<UrunDurumlu[]>('/urunler'), []);
  const [hurda, setHurda] = useState({ ayar: '22', milyem: '916' });
  const [partiMesgul, setPartiMesgul] = useState(false);
  const [cariId, setCariId] = useState(''); const [birim, setBirim] = useState<MalAlisGirdisi['birim']>('TRY');
  const [satirlar, setSatirlar] = useState([yeniSatir()]);
  const [odemeHesapId, setOdemeHesapId] = useState<string | undefined>(); const [masrafHesapId, setMasrafHesapId] = useState<string | undefined>();
  const [odeme, setOdeme] = useState('0'); const [odemeYontemi, setOdemeYontemi] = useState<'nakit' | 'banka'>('nakit');
  const [masrafTL, setMasrafTL] = useState('0'); const [masrafHesap, setMasrafHesap] = useState<'KASA' | 'BANKA'>('KASA');
  const [belgeNo, setBelgeNo] = useState(''); const [aciklama, setAciklama] = useState('');
  const [mesgul, setMesgul] = useState(false); const [sonuc, setSonuc] = useState<Fis | null>(null);
  if (!durum) return null;
  const { ayarlar } = durum;

  const tedarikciler = (cariler.veri ?? []).filter(c => c.tur !== 'musteri');
  const partiler = (stoklar.veri ?? []).filter(u => u.tur !== 'tekil');
  const partiBul = (id?: string) => partiler.find(u => u.id === id);
  const kisa = BIRIMLER[birim].kisa;
  const ek = birim === 'TRY' ? '₺' : kisa;

  const malToplam = satirlar.reduce((a, k) => a.plus(oku(k.bedel)), D(0));
  const iscilikToplam = satirlar.reduce((a, k) => a.plus(oku(k.iscilik)), D(0));
  const toplam = malToplam.plus(iscilikToplam);
  const toplamGram = satirlar.reduce((a, k) => {
    if (!k.stokUrunId) return a.plus(oku(k.gram));
    return partiBul(k.stokUrunId)?.tur === 'adet' ? a : a.plus(oku(k.miktar));
  }, D(0));
  const kalanBorc = toplam.minus(oku(odeme));
  const tedarikci = tedarikciler.find(c => c.id === cariId);
  const eksikler = [
    !aciklama.trim() && 'Açıklama yazılmadı',
    satirlar.some(k => !k.stokUrunId && !k.ad.trim()) && 'Adı boş ürün var',
    satirlar.some(k => !k.bedel.trim()) && 'Bedeli boş ürün var',
  ].filter(Boolean) as string[];

  const degistir = (anahtar: string, g: Partial<MalAlisKalemi>) => setSatirlar(eski => eski.map(k => k.anahtar === anahtar ? { ...k, ...g } : k));
  const kaynakDegistir = (k: Satir, tur: 'yeni' | 'parti') => {
    if (tur === 'yeni') degistir(k.anahtar, { stokUrunId: undefined, miktar: undefined, ad: '', barkod: '', ayar: '22', gram: '', grupId: 'bilezik' });
    else degistir(k.anahtar, { stokUrunId: '', miktar: '1', ad: '', barkod: '', gram: '0', grupId: null, yontem: null, deger: null });
  };
  const partiSec = (k: Satir, id: string) => {
    const u = partiBul(id);
    degistir(k.anahtar, u ? { stokUrunId: u.id, miktar: k.miktar || '1', ad: u.ad, barkod: u.barkod, ayar: u.ayar || '', gram: '0', grupId: null, yontem: null, deger: null } : { stokUrunId: '', ad: '', barkod: '' });
  };

  async function kaydet(e: React.FormEvent) {
    e.preventDefault(); setMesgul(true);
    try {
      const govde: MalAlisGirdisi = { odemeHesapId: birim === 'HAS' ? undefined : odemeHesapId, masrafHesapId, cariId, birim, odeme, odemeYontemi, masrafTL, masrafHesap, belgeNo, aciklama,
        kalemler: satirlar.map(({ anahtar: _anahtar, ...k }) => ({ ...k, barkod: k.barkod || undefined })) };
      const f = await api<Fis>('/fis/mal-alis', { govde });
      setSonuc(f); setSatirlar([yeniSatir()]); setOdeme('0'); setMasrafTL('0'); setBelgeNo(''); setAciklama('');
      bildir(`Mal alışı #${f.no} kaydedildi. Stok ve tedarikçi defteri güncellendi.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }

  async function partiTanimla(e: React.SyntheticEvent) {
    e.preventDefault(); setPartiMesgul(true);
    try { const u = await api<UrunDurumlu>('/stok-partileri/hurda', { govde: hurda }); stoklar.yenile(); bildir(`${u.ad} hazır; ürün satırında “Stoktaki parti” seçerek kullanabilirsiniz.`); }
    catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setPartiMesgul(false); }
  }

  return <div className="muhasebe-sayfasi malalisi-sayfasi">
    <Baslik baslik="Mal alışı" />

    {sonuc && <section className="form-bolumu basari-panel" role="status">
      <div className="alis-sonuc"><Simge ad="tik" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ margin: '2px 0 6px' }}>Mal alışı #{sonuc.no} kaydedildi</h2>
          <p className="aciklama" style={{ marginBottom: 12 }}>TL alış maliyeti <strong>{tlYaz(String(sonuc.ozet.toplamTL))}</strong> · <a href="#/urunler">Ürünleri ve etiketleri aç</a> · <a href="#/fisler">Fişleri aç</a></p>
          <table className="tablo"><thead><tr><th>Barkod</th><th>Ürün</th><th className="sag">Alış maliyeti</th></tr></thead><tbody>
            {(sonuc.ozet.satirlar as { urunId: string; barkod: string; ad: string; toplamTL: string }[]).map(k => <tr key={k.urunId}><td className="mono">{k.barkod}</td><td>{k.ad}</td><td className="sag tutar">{tlYaz(k.toplamTL)}</td></tr>)}
          </tbody></table>
        </div>
        <button type="button" className="simge-dugme" aria-label="Kapat" onClick={() => setSonuc(null)}>×</button>
      </div>
    </section>}

    <form onSubmit={kaydet}><fieldset disabled={mesgul} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
      <div className="alis-duzen">
        <div>
          <FormBolumu simge={<RenkliSimge ad="cariler" ton="mavi" />} no={1} baslik="Tedarikçi ve belge" aciklama="Borç, seçtiğiniz birimde tedarikçinin defterine yazılır.">
            <div className="form-izgara">
              <Alan etiket="Tedarikçi" genis ipucu={!cariler.hata && cariler.veri && !tedarikciler.length ? <>Önce <a href="#/cariler">Cariler</a> bölümünde toptancı kartı oluşturun.</> : undefined}>
                <select required value={cariId} onChange={e => setCariId(e.target.value)}>
                  <option value="">Toptancı seçin…</option>
                  {tedarikciler.map(c => <option key={c.id} value={c.id}>{c.ad}</option>)}
                </select>
              </Alan>
              <Alan etiket="Alış ve borç birimi" genis etiketsiz>
                <Secenekler etiket="Alış ve borç birimi" deger={birim} secenekler={BIRIM_SECENEKLERI} onChange={b => { setOdemeHesapId(undefined); setBirim(b); setOdeme('0'); if (b === 'HAS') setOdemeYontemi('nakit'); }} />
              </Alan>
              <Alan etiket="Açıklama" genis>
                <input required maxLength={500} value={aciklama} onChange={e => setAciklama(e.target.value)} placeholder="Örn. Ekim vitrin alışı" />
              </Alan>
              <Alan etiket="Tedarikçi belge no" istege genis>
                <input maxLength={500} value={belgeNo} onChange={e => setBelgeNo(e.target.value)} placeholder="İrsaliye veya fatura no" />
              </Alan>
            </div>
            {cariler.hata && <p className="uyari">{cariler.hata}</p>}
            {birim !== 'TRY' && <p className="form-not"><Simge ad="bilgi" />Maliyet, alış anındaki geçerli satış kuruyla TL’ye çevrilir; borç {BIRIMLER[birim].ad.toLocaleLowerCase('tr')} olarak kalır.</p>}
          </FormBolumu>

          <FormBolumu simge={<RenkliSimge ad="urunler" />} no={2} baslik="Alınan ürünler" aciklama="Bedel ve işçilik satırın toplamıdır. Barkod boş bırakılırsa otomatik verilir."
            sag={<span className="ipucu">{satirlar.length} kalem</span>}>
            {satirlar.map((k, i) => {
              const partiMi = k.stokUrunId !== undefined;
              const parti = partiBul(k.stokUrunId);
              const satirToplam = oku(k.bedel).plus(oku(k.iscilik));
              return <div className="kalem" key={k.anahtar}>
                <span className="kalem-no">{i + 1}</span>
                <div>
                  <div className="kalem-ust">
                    <Secenekler kucuk etiket={`${i + 1}. kalem türü`} deger={partiMi ? 'parti' : 'yeni'} onChange={t => kaynakDegistir(k, t)}
                      secenekler={[{ deger: 'yeni', ad: 'Yeni tekil ürün' }, { deger: 'parti', ad: 'Stoktaki parti', pasif: !partiler.length }]} />
                    <div className="kalem-tutar">Satır toplamı<strong>{miktarYaz(birim, satirToplam.toString())}</strong></div>
                    <button type="button" className="simge-dugme" aria-label={`${i + 1}. kalemi kaldır`} title="Kalemi kaldır" disabled={satirlar.length === 1 || mesgul} onClick={() => setSatirlar(s => s.filter(x => x.anahtar !== k.anahtar))}><Simge ad="sil" /></button>
                  </div>
                  <div className="kalem-alanlar">
                    {partiMi ? <>
                      <div className="k6"><Alan etiket="Stok partisi">
                        <select required value={k.stokUrunId ?? ''} onChange={e => partiSec(k, e.target.value)}>
                          <option value="">Parti seçin…</option>
                          {partiler.map(u => <option key={u.id} value={u.id}>{u.ad}</option>)}
                        </select>
                      </Alan></div>
                      <div className="k6"><Alan etiket={parti?.tur === 'adet' ? 'Miktar (adet)' : 'Miktar (gram)'}>
                        <Ekli ek={parti?.tur === 'adet' ? 'adet' : 'g'}><input required inputMode="decimal" value={k.miktar ?? '1'} onChange={e => degistir(k.anahtar, { miktar: e.target.value })} /></Ekli>
                      </Alan></div>
                    </> : <>
                      <div className="k6"><Alan etiket="Ürün adı">
                        <input required maxLength={100} value={k.ad} onChange={e => degistir(k.anahtar, { ad: e.target.value })} placeholder="Örn. 22 ayar burma bilezik" />
                      </Alan></div>
                      <div className="k3"><Alan etiket="Barkod" istege>
                        <input className="mono" maxLength={32} value={k.barkod} onChange={e => degistir(k.anahtar, { barkod: e.target.value })} placeholder="Otomatik" />
                      </Alan></div>
                      <div className="k3"><Alan etiket="Ürün grubu">
                        <select value={k.grupId ?? ''} onChange={e => degistir(k.anahtar, { grupId: e.target.value || null })}>
                          <option value="">Grupsuz</option>
                          {ayarlar.gruplar.map(g => <option key={g.id} value={g.id}>{g.ad}</option>)}
                        </select>
                      </Alan></div>
                      <div className="k3"><Alan etiket="Ayar">
                        <select value={k.ayar} onChange={e => degistir(k.anahtar, { ayar: e.target.value })}>
                          {ayarlar.ayarlar.map(a => <option key={a.ayar} value={a.ayar}>{a.ayar} ayar</option>)}
                        </select>
                      </Alan></div>
                      <div className="k3"><Alan etiket="Gram">
                        <Ekli ek="g"><input required inputMode="decimal" value={k.gram} onChange={e => degistir(k.anahtar, { gram: e.target.value })} placeholder="0,00" /></Ekli>
                      </Alan></div>
                    </>}
                    <div className={partiMi ? 'k6' : 'k3'}><Alan etiket="Mal bedeli">
                      <Ekli ek={ek}><input required inputMode="decimal" value={k.bedel} onChange={e => degistir(k.anahtar, { bedel: e.target.value })} placeholder="0,00" /></Ekli>
                    </Alan></div>
                    <div className={partiMi ? 'k6' : 'k3'}><Alan etiket="İşçilik">
                      <Ekli ek={ek}><input required inputMode="decimal" value={k.iscilik} onChange={e => degistir(k.anahtar, { iscilik: e.target.value })} placeholder="0,00" /></Ekli>
                    </Alan></div>
                    {!partiMi && <details className="kalem-fiyat" open={!!k.yontem || !!k.deger}>
                      <summary>Satış fiyatını bu ürüne özel belirle</summary>
                      <div className="kalem-alanlar">
                        <div className="k6"><Alan etiket="Satış yöntemi">
                          <select value={k.yontem ?? ''} onChange={e => degistir(k.anahtar, { yontem: e.target.value ? e.target.value as FiyatYontemi : null })}>
                            <option value="">Grubun yöntemini kullan</option>
                            {Object.entries(FIYAT_YONTEMLERI).map(([y, ad]) => <option key={y} value={y}>{ad}</option>)}
                          </select>
                        </Alan></div>
                        <div className="k6"><Alan etiket="Satış değeri" istege={k.yontem !== 'sabit'}>
                          <input required={k.yontem === 'sabit'} inputMode="decimal" value={k.deger ?? ''} onChange={e => degistir(k.anahtar, { deger: e.target.value || null })} placeholder="Yönteme göre milyem, oran veya tutar" />
                        </Alan></div>
                      </div>
                    </details>}
                  </div>
                </div>
              </div>;
            })}
            <button type="button" className="ekle-dugmesi" disabled={mesgul || satirlar.length >= 200} onClick={() => setSatirlar(s => [...s, yeniSatir()])}><Simge ad="arti" />Ürün ekle</button>

            <details className="ek-islem">
              <summary>Hurda partisi listede yok mu? Yeni parti tanımlayın</summary>
              <div className="form-izgara">
                <Alan etiket="Ayar">
                  <select value={hurda.ayar} onChange={e => setHurda({ ...hurda, ayar: e.target.value })}>
                    {ayarlar.ayarlar.map(a => <option key={a.ayar} value={a.ayar}>{a.ayar} ayar</option>)}
                  </select>
                </Alan>
                <Alan etiket="Gerçek milyem"><input inputMode="decimal" value={hurda.milyem} onChange={e => setHurda({ ...hurda, milyem: e.target.value })} /></Alan>
                <div className="alan"><button type="button" className="ikincil" disabled={partiMesgul || !hurda.milyem.trim()} onClick={partiTanimla}><Simge ad="arti" />Partiyi tanımla</button></div>
              </div>
              <p className="alan-ipucu" style={{ marginTop: 10 }}>Boş bir stok partisi oluşturur; miktar ve maliyet bu alışla kaydedilir. Partilerde FIFO uygulanır: en eski giriş önce kullanılır.</p>
            </details>
          </FormBolumu>

          <FormBolumu simge={<RenkliSimge ad="kasa" ton="yesil" />} no={3} baslik="Ödeme ve ortak masraf" aciklama="Ödenmeyen kısım tedarikçi borcu olarak kalır. Ortak masraf ürünlerin bedeline oranla maliyete dağıtılır, ayrıca gider sayılmaz.">
            <div className="form-izgara">
              <Alan etiket={`Şimdi ödenen`} ipucu={<button type="button" className="metin" onClick={() => setOdeme(toplam.toString())}>Tamamını öde ({miktarYaz(birim, toplam.toString())})</button>}>
                <Ekli ek={ek}><input required inputMode="decimal" value={odeme} onChange={e => setOdeme(e.target.value)} /></Ekli>
              </Alan>
              <Alan etiket="Ödeme kaynağı" etiketsiz>
                {birim === 'HAS'
                  ? <Secenekler etiket="Ödeme kaynağı" deger="nakit" onChange={() => {}} secenekler={[{ deger: 'nakit', ad: 'Fiziksel has stoku' }]} />
                  : <Secenekler etiket="Ödeme kaynağı" deger={odemeYontemi} onChange={v => { setOdemeHesapId(undefined); setOdemeYontemi(v); }} secenekler={[{ deger: 'nakit', ad: 'Kasa' }, { deger: 'banka', ad: 'Banka' }]} />}
              </Alan>
              {birim !== 'HAS' && <Alan etiket="Ödeme hesabı" genis>
                <HesapSecimi tur={odemeYontemi === 'banka' ? 'banka' : 'kasa'} birim={birim} value={odemeHesapId} onChange={setOdemeHesapId} />
              </Alan>}
              <div className="form-ara-baslik">Ortak alış masrafı</div>
              <Alan etiket="Masraf tutarı" ipucu="Kargo, sigorta gibi giderler.">
                <Ekli ek="₺"><input required inputMode="decimal" value={masrafTL} onChange={e => setMasrafTL(e.target.value)} /></Ekli>
              </Alan>
              <Alan etiket="Ödendiği yer" etiketsiz>
                <Secenekler etiket="Masrafın ödendiği yer" deger={masrafHesap} onChange={v => { setMasrafHesapId(undefined); setMasrafHesap(v); }} secenekler={[{ deger: 'KASA', ad: 'Kasa' }, { deger: 'BANKA', ad: 'Banka' }]} />
              </Alan>
              <Alan etiket="Masraf hesabı" genis>
                <HesapSecimi tur={masrafHesap === 'BANKA' ? 'banka' : 'kasa'} birim="TRY" value={masrafHesapId} onChange={setMasrafHesapId} />
              </Alan>
            </div>
          </FormBolumu>
        </div>

        <aside className="alis-ozet" aria-label="Alış özeti">
          <h2 className="simgeli-baslik"><RenkliSimge ad="malalisi" />Alış özeti</h2>
          <p className={`ozet-tedarikci${tedarikci ? '' : ' bos-deger'}`}>{tedarikci?.ad ?? 'Tedarikçi seçilmedi'}</p>
          <div className="ozet-satir"><span>Kalem</span><strong>{satirlar.length}</strong></div>
          <div className="ozet-satir"><span>Toplam gram</span><strong>{gramYaz(toplamGram.toString())}</strong></div>
          <div className="ozet-satir"><span>Mal bedeli</span><strong>{miktarYaz(birim, malToplam.toString())}</strong></div>
          <div className="ozet-satir"><span>İşçilik</span><strong>{miktarYaz(birim, iscilikToplam.toString())}</strong></div>
          <div className="ozet-toplam"><span>Alış toplamı</span><strong>{miktarYaz(birim, toplam.toString())}</strong></div>
          <div className="ozet-satir"><span>Şimdi ödenen</span><strong>{miktarYaz(birim, oku(odeme).toString())}</strong></div>
          <div className="ozet-satir borc"><span>Tedarikçiye kalan borç</span><strong>{miktarYaz(birim, kalanBorc.toString())}</strong></div>
          <div className="ozet-satir"><span>Maliyete eklenecek masraf</span><strong>{tlYaz(oku(masrafTL).toString())}</strong></div>
          {eksikler.length > 0 && <div className="eksikler">{eksikler.join(' · ')}</div>}
          <button className="kaydet" disabled={mesgul}><Simge ad="tik" />{mesgul ? 'Kaydediliyor…' : 'Mal alışını kaydet'}</button>
          <ul className="ozet-notlar">
            <li>{birim === 'TRY' ? 'TL maliyeti doğrudan kaydedilir.' : 'Maliyet alış anındaki kurla TL’ye çevrilir.'}</li>
            <li>Kayıt sonrası fiş değiştirilemez; düzeltme iptal ve yeni kayıtla yapılır.</li>
          </ul>
        </aside>
      </div>
    </fieldset></form>
  </div>;
}
