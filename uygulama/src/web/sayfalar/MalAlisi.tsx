import { useState, type ReactNode } from 'react';
import { D, sayi } from '../../shared/sayi';
import { BIRIMLER, FIYAT_YONTEMLERI, type Cari, type Fis, type FiyatYontemi, type UrunDurumlu } from '../../shared/tipler';
import type { MalAlisGirdisi, MalAlisKalemi } from '../../shared/malAlisi';
import { api } from '../api';
import { HesapSecimi } from '../HesapSecimi';
import { Baslik, gramYaz, miktarYaz, tlYaz, useBildirim, useDurum, useVeri } from '../ortak';
import { Alan, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, Onay, Secim, TabloKabi, Uyari, Yuzey } from '../kit';
import { Simge } from '../Simge';

type Satir = MalAlisKalemi & { anahtar: string };
const yeniSatir = (): Satir => ({ anahtar: crypto.randomUUID(), ad: '', barkod: '', grupId: 'bilezik', ayar: '22', gram: '', yontem: null, deger: null, bedel: '', iscilik: '0' });
const oku = (v: string | undefined | null) => { try { return sayi(v ?? '', 'Önizleme'); } catch { return D(0); } };
const BIRIM_SECENEKLERI = (['TRY', 'USD', 'EUR', 'HAS'] as const).map(b => ({ deger: b, ad: b === 'TRY' ? 'TL' : b === 'HAS' ? 'Has' : BIRIMLER[b].kisa }));
const YONTEM_SECENEKLERI = Object.entries(FIYAT_YONTEMLERI).map(([deger, ad]) => ({ deger, ad }));

/** Kısa seçimler (birim, kasa/banka, kalem türü) parmakla seçilebilen radyo sırası olarak. */
function Radyolar<T extends string>({ etiket, ad, deger, secenekler, onChange }: {
  etiket: string; ad: string; deger: T; secenekler: readonly { deger: T; ad: ReactNode; pasif?: boolean }[]; onChange: (v: T) => void;
}) {
  return <div className="alis-radyolar" role="radiogroup" aria-label={etiket}>
    {secenekler.map(s => <Onay key={s.deger} radyo name={ad} etiket={s.ad} value={s.deger} checked={deger === s.deger} disabled={s.pasif} onChange={() => onChange(s.deger)} />)}
  </div>;
}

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
  const ayarSecenekleri = ayarlar.ayarlar.map(a => ({ deger: a.ayar, ad: `${a.ayar} ayar` }));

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

  const kaydetMetni = mesgul ? 'Kaydediliyor…' : 'Mal alışını kaydet';

  return <div className="malalisi-sayfasi">
    <Baslik baslik="Mal alışı" />

    {sonuc && <div role="status">
      <Yuzey className="basari-panel alis-sonuc" baslik={`Mal alışı #${sonuc.no} kaydedildi`}
        sag={<Dugme tur="simge" simge="kapat" etiket="Kayıt sonucunu kapat" onClick={() => setSonuc(null)} />}>
        <p className="alis-sonuc-ozet">TL alış maliyeti <strong>{tlYaz(String(sonuc.ozet.toplamTL))}</strong> · <a href="#/urunler">Ürünleri ve etiketleri aç</a> · <a href="#/fisler">Fişleri aç</a></p>
        <TabloKabi etiket="Kaydedilen ürünler">
          <table className="tablo"><thead><tr><th>Barkod</th><th>Ürün</th><th className="sag">Alış maliyeti</th></tr></thead><tbody>
            {(sonuc.ozet.satirlar as { urunId: string; barkod: string; ad: string; toplamTL: string }[]).map(k => <tr key={k.urunId}><td className="mono">{k.barkod}</td><td>{k.ad}</td><td className="sag tutar">{tlYaz(k.toplamTL)}</td></tr>)}
          </tbody></table>
        </TabloKabi>
      </Yuzey>
    </div>}

    <form onSubmit={kaydet}><Kume pasif={mesgul}>
      <div className="alis-duzen">
        <div className="alis-form">
          <Yuzey baslik="Tedarikçi ve belge">
            <FormIzgarasi sutun={2}>
              <Alan etiket="Tedarikçi" ipucu={!cariler.hata && cariler.veri && !tedarikciler.length ? <>Önce <a href="#/cariler">Cariler</a> bölümünde toptancı kartı oluşturun.</> : undefined}>
                <Secim required value={cariId} onChange={e => setCariId(e.target.value)} bos="Toptancı seçin…" secenekler={tedarikciler.map(c => ({ deger: c.id, ad: c.ad }))} />
              </Alan>
              <Alan etiket="Alış ve borç birimi" etiketsiz>
                <Radyolar etiket="Alış ve borç birimi" ad="alis-birim" deger={birim} secenekler={BIRIM_SECENEKLERI} onChange={b => { setOdemeHesapId(undefined); setBirim(b); setOdeme('0'); if (b === 'HAS') setOdemeYontemi('nakit'); }} />
              </Alan>
              <Alan etiket="Açıklama">
                <Girdi required maxLength={500} value={aciklama} onChange={e => setAciklama(e.target.value)} placeholder="Örn. Ekim vitrin alışı" />
              </Alan>
              <Alan etiket="Tedarikçi belge no" istege>
                <Girdi maxLength={500} value={belgeNo} onChange={e => setBelgeNo(e.target.value)} placeholder="İrsaliye veya fatura no" />
              </Alan>
            </FormIzgarasi>
            {cariler.hata && <Uyari>{cariler.hata}</Uyari>}
            {birim !== 'TRY' && <Uyari tur="bilgi">Maliyet, alış anındaki geçerli satış kuruyla TL’ye çevrilir; borç {BIRIMLER[birim].ad.toLocaleLowerCase('tr')} olarak kalır.</Uyari>}
          </Yuzey>

          <Yuzey baslik="Alınan ürünler" sag={<span className="ipucu">{satirlar.length} kalem</span>}>
            {satirlar.map((k, i) => {
              const partiMi = k.stokUrunId !== undefined;
              const parti = partiBul(k.stokUrunId);
              const satirToplam = oku(k.bedel).plus(oku(k.iscilik));
              return <div className="kalem" key={k.anahtar}>
                <div className="kalem-ust">
                  <span className="kalem-no">{i + 1}</span>
                  <Radyolar etiket={`${i + 1}. kalem türü`} ad={`kalem-tur-${k.anahtar}`} deger={partiMi ? 'parti' : 'yeni'} onChange={t => kaynakDegistir(k, t)}
                    secenekler={[{ deger: 'yeni', ad: 'Yeni tekil ürün' }, { deger: 'parti', ad: 'Stoktaki parti', pasif: !partiler.length }]} />
                  <div className="kalem-tutar">Satır toplamı<strong>{miktarYaz(birim, satirToplam.toString())}</strong></div>
                  <Dugme tur="simge" simge="sil" className="tehlike" etiket={`${i + 1}. kalemi kaldır`} disabled={satirlar.length === 1 || mesgul} onClick={() => setSatirlar(s => s.filter(x => x.anahtar !== k.anahtar))} />
                </div>
                <FormIzgarasi sutun={4}>
                  {partiMi ? <>
                    <Alan etiket="Stok partisi">
                      <Secim required value={k.stokUrunId ?? ''} onChange={e => partiSec(k, e.target.value)} bos="Parti seçin…" secenekler={partiler.map(u => ({ deger: u.id, ad: u.ad }))} />
                    </Alan>
                    <Alan etiket={parti?.tur === 'adet' ? 'Miktar (adet)' : 'Miktar (gram)'}>
                      <Girdi required sayisal="ondalik" ek={parti?.tur === 'adet' ? 'adet' : 'g'} value={k.miktar ?? '1'} onChange={e => degistir(k.anahtar, { miktar: e.target.value })} />
                    </Alan>
                  </> : <>
                    <Alan etiket="Ürün adı" genis>
                      <Girdi required maxLength={100} value={k.ad} onChange={e => degistir(k.anahtar, { ad: e.target.value })} placeholder="Örn. 22 ayar burma bilezik" />
                    </Alan>
                    <Alan etiket="Barkod" istege>
                      <Girdi className="mono" maxLength={32} value={k.barkod} onChange={e => degistir(k.anahtar, { barkod: e.target.value })} placeholder="Boşsa otomatik" />
                    </Alan>
                    <Alan etiket="Ürün grubu">
                      <Secim value={k.grupId ?? ''} onChange={e => degistir(k.anahtar, { grupId: e.target.value || null })} bos="Grupsuz" secenekler={ayarlar.gruplar.map(g => ({ deger: g.id, ad: g.ad }))} />
                    </Alan>
                    <Alan etiket="Ayar">
                      <Secim value={k.ayar} onChange={e => degistir(k.anahtar, { ayar: e.target.value })} secenekler={ayarSecenekleri} />
                    </Alan>
                    <Alan etiket="Gram">
                      <Girdi required sayisal="ondalik" ek="g" value={k.gram} onChange={e => degistir(k.anahtar, { gram: e.target.value })} placeholder="0,00" />
                    </Alan>
                  </>}
                  <Alan etiket="Mal bedeli">
                    <Girdi required sayisal="ondalik" ek={ek} value={k.bedel} onChange={e => degistir(k.anahtar, { bedel: e.target.value })} placeholder="0,00" />
                  </Alan>
                  <Alan etiket="İşçilik">
                    <Girdi required sayisal="ondalik" ek={ek} value={k.iscilik} onChange={e => degistir(k.anahtar, { iscilik: e.target.value })} placeholder="0,00" />
                  </Alan>
                  {!partiMi && <details className="kalem-fiyat" open={!!k.yontem || !!k.deger}>
                    <summary>Satış fiyatını bu ürüne özel belirle</summary>
                    <FormIzgarasi sutun={2}>
                      <Alan etiket="Satış yöntemi">
                        <Secim value={k.yontem ?? ''} onChange={e => degistir(k.anahtar, { yontem: e.target.value ? e.target.value as FiyatYontemi : null })} bos="Grubun yöntemini kullan" secenekler={YONTEM_SECENEKLERI} />
                      </Alan>
                      <Alan etiket="Satış değeri" istege={k.yontem !== 'sabit'}>
                        <Girdi required={k.yontem === 'sabit'} sayisal="ondalik" value={k.deger ?? ''} onChange={e => degistir(k.anahtar, { deger: e.target.value || null })} placeholder="Milyem, oran veya tutar" />
                      </Alan>
                    </FormIzgarasi>
                  </details>}
                </FormIzgarasi>
              </div>;
            })}
            <Dugme className="ekle-dugmesi" simge="arti" disabled={mesgul || satirlar.length >= 200} onClick={() => setSatirlar(s => [...s, yeniSatir()])}>Ürün ekle</Dugme>

            <details className="ek-islem">
              <summary>Hurda partisi listede yok mu? Yeni parti tanımlayın</summary>
              <FormIzgarasi sutun={2}>
                <Alan etiket="Ayar">
                  <Secim value={hurda.ayar} onChange={e => setHurda({ ...hurda, ayar: e.target.value })} secenekler={ayarSecenekleri} />
                </Alan>
                <Alan etiket="Gerçek milyem">
                  <Girdi sayisal="ondalik" value={hurda.milyem} onChange={e => setHurda({ ...hurda, milyem: e.target.value })} />
                </Alan>
              </FormIzgarasi>
              <DugmeGrubu>
                <Dugme simge="arti" yukleniyor={partiMesgul} disabled={!hurda.milyem.trim()} onClick={partiTanimla}>Partiyi tanımla</Dugme>
              </DugmeGrubu>
              <p className="alan-ipucu">Boş bir stok partisi oluşturur; miktar ve maliyet bu alışla kaydedilir. Partilerde FIFO uygulanır: en eski giriş önce kullanılır.</p>
            </details>
          </Yuzey>

          <Yuzey baslik="Ödeme ve ortak masraf">
            <FormIzgarasi sutun={2}>
              <Alan etiket="Şimdi ödenen" ipucu={<Dugme tur="metin" onClick={() => setOdeme(toplam.toString())}>Tamamını öde ({miktarYaz(birim, toplam.toString())})</Dugme>}>
                <Girdi required sayisal="ondalik" ek={ek} value={odeme} onChange={e => setOdeme(e.target.value)} />
              </Alan>
              <Alan etiket="Ödeme kaynağı" etiketsiz>
                {birim === 'HAS'
                  ? <span className="alis-sabit-deger">Fiziksel has stoku</span>
                  : <Radyolar etiket="Ödeme kaynağı" ad="alis-odeme-kaynagi" deger={odemeYontemi} onChange={v => { setOdemeHesapId(undefined); setOdemeYontemi(v); }} secenekler={[{ deger: 'nakit', ad: 'Kasa' }, { deger: 'banka', ad: 'Banka' }]} />}
              </Alan>
              {birim !== 'HAS' && <Alan etiket="Ödeme hesabı" genis>
                <HesapSecimi tur={odemeYontemi === 'banka' ? 'banka' : 'kasa'} birim={birim} value={odemeHesapId} onChange={setOdemeHesapId} />
              </Alan>}
              <div className="form-ara-baslik">Ortak alış masrafı</div>
              <Alan etiket="Masraf tutarı" ipucu="Kargo, sigorta gibi giderler; ürünlerin maliyetine bedel oranında dağıtılır, ayrıca gider sayılmaz.">
                <Girdi required sayisal="ondalik" ek="₺" value={masrafTL} onChange={e => setMasrafTL(e.target.value)} />
              </Alan>
              <Alan etiket="Ödendiği yer" etiketsiz>
                <Radyolar etiket="Masrafın ödendiği yer" ad="alis-masraf-yeri" deger={masrafHesap} onChange={v => { setMasrafHesapId(undefined); setMasrafHesap(v); }} secenekler={[{ deger: 'KASA', ad: 'Kasa' }, { deger: 'BANKA', ad: 'Banka' }]} />
              </Alan>
              <Alan etiket="Masraf hesabı" genis>
                <HesapSecimi tur={masrafHesap === 'BANKA' ? 'banka' : 'kasa'} birim="TRY" value={masrafHesapId} onChange={setMasrafHesapId} />
              </Alan>
            </FormIzgarasi>
          </Yuzey>
        </div>

        <aside className="alis-ozet" aria-label="Alış özeti">
          <h2>Alış özeti</h2>
          <p className={`ozet-tedarikci${tedarikci ? '' : ' bos-deger'}`}>{tedarikci?.ad ?? 'Tedarikçi seçilmedi'}</p>
          <div className="ozet-satir"><span>Kalem</span><strong>{satirlar.length}</strong></div>
          <div className="ozet-satir"><span>Toplam gram</span><strong>{gramYaz(toplamGram.toString())}</strong></div>
          <div className="ozet-satir"><span>Mal bedeli</span><strong>{miktarYaz(birim, malToplam.toString())}</strong></div>
          <div className="ozet-satir"><span>İşçilik</span><strong>{miktarYaz(birim, iscilikToplam.toString())}</strong></div>
          <div className="ozet-toplam"><span>Alış toplamı</span><strong>{miktarYaz(birim, toplam.toString())}</strong></div>
          <div className="ozet-satir"><span>Şimdi ödenen</span><strong>{miktarYaz(birim, oku(odeme).toString())}</strong></div>
          <div className="ozet-satir borc"><span>Tedarikçiye kalan borç</span><strong>{miktarYaz(birim, kalanBorc.toString())}</strong></div>
          <div className="ozet-satir"><span>Maliyete eklenecek masraf</span><strong>{tlYaz(oku(masrafTL).toString())}</strong></div>
          {eksikler.length > 0 && <p className="eksikler">{eksikler.join(' · ')}</p>}
          <Dugme type="submit" tur="birincil" className="kaydet" simge="tik" disabled={mesgul}>{kaydetMetni}</Dugme>
          <ul className="ozet-notlar">
            <li>{birim === 'TRY' ? 'TL maliyeti doğrudan kaydedilir.' : 'Maliyet alış anındaki kurla TL’ye çevrilir.'}</li>
            <li>Kayıt sonrası fiş değiştirilemez; düzeltme iptal ve yeni kayıtla yapılır.</li>
          </ul>
        </aside>
      </div>

      {/* Telefon/tablet: toplam ve kaydet ekranın altında hep görünür (CSS ile yalnız ≤960 px). */}
      <div className="alis-serit">
        <div className="alis-serit-ozet">
          <strong>{miktarYaz(birim, toplam.toString())}</strong>
          <span>{eksikler.length ? eksikler[0] : `Kalan borç ${miktarYaz(birim, kalanBorc.toString())}`}</span>
        </div>
        <Dugme type="submit" tur="birincil" simge="tik" disabled={mesgul} aria-label={kaydetMetni}>{mesgul ? 'Kaydediliyor…' : 'Kaydet'}</Dugme>
      </div>
    </Kume></form>
  </div>;
}
